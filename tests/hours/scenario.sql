-- v40: courier acknowledgement and mail counts (the attendance cases are in scenario_att.sql). Everything rolls back.
begin;
-- v40: working hours.
-- * Couriers: when the courier starts a shift he is told that actual working hours are 8, followed by up to 3 optional
--   hours paid by productivity; his acknowledgement is kept on the shift (time and text version). The 30-minute warning
--   and the automatic close at 11 hours stay as they were.

alter table public.shifts add column if not exists ack_at timestamptz;
alter table public.shifts add column if not exists ack_ver int;

-- the courier acknowledges the hours notice for his running shift
create or replace function public.courier_shift_ack(p_ver int)
 returns boolean language plpgsql security definer set search_path to 'public' as $f$
begin
  if auth.uid() is null or public.app_role() is distinct from 'courier' then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.shifts set ack_at = coalesce(ack_at, now()), ack_ver = coalesce(ack_ver, greatest(1, coalesce(p_ver, 1)))
   where user_id = auth.uid() and status = 'active';
  return found;
end $f$;
revoke all on function public.courier_shift_ack(int) from public, anon;
grant execute on function public.courier_shift_ack(int) to authenticated;

-- * Office employees: the system checks the employee out once he has been at work 8 hours (from his check-in, counting
--   earlier check-ins of the same day), and never before the end of his schedule:
--     on time 09:00 -> 17:00;  late 10:00 -> 18:00 (he completes his 8 hours);  early 08:00 -> 17:00 (end of schedule);
--     check-in after the schedule ended, a rest day or no schedule -> 8 hours after the check-in.
--   The limit is the attendance setting max_work_min (480 by default). Punches stay immutable: the automatic check-out is a
--   new punch marked auto, and the employee's own check-out still replaces it. The employee gets a notice with the time;
--   it reaches his phone or computer only if he turned on device notifications himself (see push_subscribe below).

-- minutes between check-in and check-out already closed today, before the open check-in
create or replace function public.att_closed_min(p_emp text, p_d date, p_before timestamptz)
 returns int language sql stable security definer set search_path to 'public' as $f$
  select coalesce(sum(extract(epoch from o - i) / 60), 0)::int from (
    select at i, (select min(q.at) from public.att_punches q where q.emp_id = p.emp_id and q.work_date = p.work_date and q.kind = 'out' and q.at > p.at) o
      from public.att_punches p where p.emp_id = p_emp and p.work_date = p_d and p.kind = 'in' and p.at < p_before) z
  where o is not null and o <= p_before and o > i
$f$;
revoke all on function public.att_closed_min(text, date, timestamptz) from public, anon, authenticated;

create or replace function public.att_autoclose()
 returns integer language plpgsql security definer set search_path to 'public' as $function$
declare x record; r jsonb; s_start timestamptz; s_end timestamptz; k int := 0; cap int; t_out timestamptz; why text; tm text;
begin
  cap := public.att_set_num('max_work_min', 480);
  for x in select distinct on (emp_id) * from public.att_punches where work_date >= public.att_today() - 2 order by emp_id, at desc, id desc loop
    continue when x.kind <> 'in' or not public.att_tracked(x.emp_id);
    r := public.att_rule(x.emp_id, x.work_date);
    s_end := null;
    if r is not null and coalesce((r->>'work')::boolean, false) and public.att_hhmm(r->>'start') and public.att_hhmm(r->>'end') then
      s_start := (x.work_date + (r->>'start')::time) at time zone 'Asia/Riyadh';
      s_end := (x.work_date + (r->>'end')::time) at time zone 'Asia/Riyadh';
      if s_end <= s_start then s_end := s_end + interval '1 day'; end if;
    end if;
    -- 8 hours at work today, then the end of the schedule if that is later
    t_out := x.at + make_interval(mins => greatest(0, cap - public.att_closed_min(x.emp_id, x.work_date, x.at)));
    why := 'max_hours';
    if s_end is not null and x.at < s_end and s_end > t_out then t_out := s_end; why := 'schedule'; end if;
    continue when now() < t_out;
    insert into public.att_punches (emp_id, user_id, kind, at, work_date, loc, device, auto)
    values (x.emp_id, x.user_id, 'out', t_out, x.work_date, 'off', 'auto', true);
    perform public.att_compute(x.emp_id, x.work_date);
    perform public.att_log('auto_out', x.emp_id, x.work_date, jsonb_build_object('at', t_out, 'why', why));
    tm := to_char(t_out at time zone 'Asia/Riyadh', 'HH12:MI AM');
    perform public.notify_users(array[x.user_id], 'notice',
      'سُجّل انصرافك تلقائياً',
      case when why = 'schedule'
        then format('انتهى دوامك ولم تسجّل انصرافك، فسجّله النظام تلقائياً الساعة %s.', replace(replace(tm, 'AM', 'ص'), 'PM', 'م'))
        else format('أكملت %s ساعات عمل، فسجّل النظام انصرافك تلقائياً الساعة %s.', cap / 60, replace(replace(tm, 'AM', 'ص'), 'PM', 'م')) end,
      'You were checked out automatically',
      case when why = 'schedule'
        then format('Your working day ended and you did not check out, so the system checked you out at %s.', tm)
        else format('You completed %s working hours, so the system checked you out at %s.', cap / 60, tm) end,
      jsonb_build_object('key', 'att_out:' || x.emp_id || ':' || x.work_date || ':' || extract(epoch from t_out)::bigint));
    k := k + 1;
  end loop;
  return k;
end $function$;

-- * Device notifications for every signed-in employee, not only couriers: the employee turns them on himself from
--   "بوابتي" in the dashboard; nothing is sent to a device he did not turn on.
create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_ua text default null)
 returns boolean language plpgsql security definer set search_path to 'public' as $function$
declare uid uuid := auth.uid();
begin
  if uid is null or public.app_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_endpoint !~ '^https://' or char_length(p_endpoint) > 1000
     or p_p256dh !~ '^[A-Za-z0-9_-]{80,100}$' or p_auth !~ '^[A-Za-z0-9_-]{16,30}$' then
    raise exception 'invalid subscription' using errcode = '22023';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (uid, p_endpoint, p_p256dh, p_auth, left(p_ua, 300))
  on conflict (endpoint) do update
    set user_id = uid, p256dh = excluded.p256dh, auth = excluded.auth, user_agent = excluded.user_agent,
        status = 'active', fail_count = 0, last_error = null, updated_at = now();
  delete from public.push_subscriptions
   where user_id = uid and id in (select id from public.push_subscriptions where user_id = uid order by updated_at desc offset 10);
  return true;
end $function$;

-- * Correspondence: email that is new and not yet opened, counted apart for the general mailbox (info@) and the
--   department mailboxes, so the dashboard can show the two tabs, a badge and a "new email" alert.
create or replace function public.corr_me()
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); my text[]; t date := public.corr_today(); res jsonb;
begin
  if not public.corr_ok() then return jsonb_build_object('ok', false); end if;
  my := public.corr_my_depts();
  select jsonb_build_object(
    'ok', true, 'uid', me, 'name', public.corr_me_name(), 'role', public.app_role(), 'ceo', public.corr_ceo(),
    'depts', to_jsonb(public.corr_own_depts()),
    'dele', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'dept', d.dept, 'starts', d.starts, 'ends', d.ends)) from public.corr_delegations d
                      where d.to_user = me and d.ended_at is null and t between d.starts and d.ends), '[]'::jsonb),
    'refs', exists (select 1 from public.corr_referrals where to_user = me),
    'counts', jsonb_build_object(
      'inbox', (select count(*) from public.correspondence c cross join lateral unnest(public.corr_targets(c)) x(dept)
                 where c.kind = 'int' and c.status in ('sent', 'archived') and x.dept = any(my)
                   and not exists (select 1 from public.corr_receipts r where r.corr_id = c.id and r.dept = x.dept)),
      'refs', (select count(*) from public.corr_referrals where to_user = me and response is null),
      'pending', (select count(*) from public.correspondence where status = 'pending' and dept = any(my)),
      'overdue', (select count(*) from public.correspondence c where c.status in ('sent', 'archived') and c.due_date < t and c.replied_at is null and c.superseded_by is null
                   and (public.corr_ceo() or c.dept = any(my) or public.corr_targets(c) && my))
    ),
    'mail', (select jsonb_build_object(
        'gen', count(*) filter (where m.dept is null and m.status = 'new' and not (m.seen ? me::text)),
        'dept', count(*) filter (where m.dept is not null and m.status = 'new' and not (m.seen ? me::text)),
        'last', coalesce(max(m.id), 0))
      from public.corr_inbox m where public.corr_inbox_can(m.dept))
  ) into res;
  return res;
end $function$;

do $t$
declare sid uuid; s record; ok boolean; n int; dd record; me jsonb; me2 jsonb; nn int; pid bigint; out text := '';
  cu uuid := '42adb00d-7aa0-4533-a5ae-348894878471'; ceo uuid := '0f1fabb4-66da-45bb-a1be-ab16fc1296d8'; hr uuid := '9faa019c-498a-4867-8896-7f32f61e1561';
begin
  insert into shifts (user_id, emp_id, vehicle_id, vehicle_label, status, started_at, start_lat, start_lng, is_test)
  values (cu, 'E-001', 'V-T40', 'test', 'active', now(), 24.7, 46.7, true) returning id into sid;
  -- 4) acknowledgement: courier yes, other roles no
  perform set_config('request.jwt.claims', json_build_object('sub', cu, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  ok := courier_shift_ack(1);
  execute 'reset role';
  select * into s from shifts where id = sid;
  out := out || format('ack=%s at=%s ver=%s | ', ok, s.ack_at is not null, s.ack_ver);
  perform set_config('request.jwt.claims', json_build_object('sub', hr, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform courier_shift_ack(1); out := out || 'hrAck=ALLOWED | '; exception when others then out := out || 'hrAck=denied | '; end;
  execute 'reset role';
  -- 7) mail counts: general and department
  perform set_config('request.jwt.claims', json_build_object('sub', ceo, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated'; me := corr_me(); execute 'reset role';
  insert into corr_inbox (box, box_email, dept, zoho_id, from_email, subject, received_at, status) values ('general', 'info@oceanrise3pl.com', null, 'T40a', 'a@x.com', 'g', now(), 'new');
  insert into corr_inbox (box, box_email, dept, zoho_id, from_email, subject, received_at, status) values ('hr', 'hr@oceanrise3pl.com', 'hr', 'T40b', 'b@x.com', 'h', now(), 'new');
  execute 'set local role authenticated'; me2 := corr_me(); execute 'reset role';
  out := out || format('ceo gen %s->%s dept %s->%s last up=%s | ', me->'mail'->>'gen', me2->'mail'->>'gen', me->'mail'->>'dept', me2->'mail'->>'dept', (me2->'mail'->>'last')::bigint > (me->'mail'->>'last')::bigint);
  perform set_config('request.jwt.claims', json_build_object('sub', hr, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated'; me2 := corr_me(); execute 'reset role';
  out := out || format('hr mail=%s', me2->'mail');
  raise exception 'RESULT %', out;
end $t$;
