begin;
-- v40: courier working hours.
-- * When the courier starts a shift he is told that actual working hours are 8, followed by up to 3 optional hours
--   paid by productivity; his acknowledgement is kept on the shift (time and text version).
-- * Reminders during the shift: after 5 hours, take a break of at least half an hour (Labour Law, art. 101);
--   after 8 hours, the actual working hours are over and the next hours are optional. The 30-minute warning and the
--   automatic close at 11 hours stay as they were.

alter table public.shifts add column if not exists ack_at timestamptz;
alter table public.shifts add column if not exists ack_ver int;
alter table public.shifts add column if not exists n5_at timestamptz;
alter table public.shifts add column if not exists n8_at timestamptz;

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

create or replace function public.shift_autoclose()
 returns integer language plpgsql security definer set search_path to 'public' as $function$
declare s public.shifts; lp record; n integer := 0; st text; en text; lim interval := interval '11 hours'; warn interval := interval '10 hours 30 minutes';
begin
  -- v40: after 5 hours, a break of at least half an hour
  for s in select * from public.shifts where status = 'active' and n5_at is null and started_at <= now() - interval '5 hours' and started_at > now() - interval '8 hours' for update skip locked loop
    update public.shifts set n5_at = now() where id = s.id;
    perform public.notify_users(array[s.user_id], 'shift_closed',
      'حان وقت الاستراحة',
      'مضت 5 ساعات على بدء مناوبتك. خذ استراحة لا تقل عن نصف ساعة للصلاة والطعام والراحة.',
      'Time for a break',
      'Your shift started 5 hours ago. Take a break of at least half an hour to pray, eat and rest.',
      jsonb_build_object('key', 'shift_break:' || s.id, 'shift_id', s.id));
  end loop;
  -- v40: after 8 hours, the actual working hours are over; the next 3 hours are optional and paid by productivity
  for s in select * from public.shifts where status = 'active' and n8_at is null and started_at <= now() - interval '8 hours' and started_at > now() - warn for update skip locked loop
    update public.shifts set n8_at = now() where id = s.id;
    perform public.notify_users(array[s.user_id], 'shift_closed',
      'انتهت ساعات العمل الفعلية',
      'أتممت 8 ساعات عمل فعلية. الساعات التالية حتى 3 ساعات اختيارية وتُحتسب بالإنتاجية، ولك أن تنهي المناوبة الآن.',
      'Your actual working hours are done',
      'You have completed 8 actual working hours. The next hours, up to 3, are optional and paid by productivity; you may end the shift now.',
      jsonb_build_object('key', 'shift_8h:' || s.id, 'shift_id', s.id));
  end loop;
  -- 30 minutes before the limit: one reminder per shift to close it and photograph the vehicle
  for s in select * from public.shifts where status = 'active' and warned_at is null and started_at <= now() - warn and started_at > now() - lim for update skip locked loop
    update public.shifts set warned_at = now() where id = s.id;
    en := to_char((s.started_at + lim) at time zone 'Asia/Riyadh', 'HH12:MI AM');
    perform public.notify_users(array[s.user_id], 'shift_closed',
      'باقي 30 دقيقة على نهاية مناوبتك',
      format('باقي 30 دقيقة على نهاية مناوبتك (11 ساعة). أنهِ المناوبة وصوّر المركبة قبل الإقفال التلقائي الساعة %s.', replace(replace(en, 'AM', 'ص'), 'PM', 'م')),
      '30 minutes left in your shift',
      format('30 minutes left in your shift (11 hours). End the shift and photograph the vehicle before it closes automatically at %s.', en),
      jsonb_build_object('key', 'shift_warn:' || s.id, 'shift_id', s.id));
  end loop;
  for s in select * from public.shifts where status = 'active' and started_at <= now() - lim order by started_at for update skip locked loop
    select lat, lng, acc into lp from public.location_log where shift_id = s.id and at <= s.started_at + lim order by at desc limit 1;
    update public.shifts set status = 'ended', ended_at = s.started_at + lim, auto_closed = true,
           end_lat = lp.lat, end_lng = lp.lng, end_acc = lp.acc
     where id = s.id;
    update public.courier_locations set state = 'off', shift_id = null, updated_at = now() where user_id = s.user_id and shift_id = s.id;
    st := to_char(s.started_at at time zone 'Asia/Riyadh', 'HH12:MI AM');
    en := to_char((s.started_at + lim) at time zone 'Asia/Riyadh', 'HH12:MI AM');
    perform public.notify_users(array[s.user_id], 'shift_closed',
      'أُغلقت مناوبتك تلقائياً',
      format('وصلت مناوبتك الحد الأعلى 11 ساعة فأُغلقت تلقائياً. البداية %s والنهاية %s.', replace(replace(st, 'AM', 'ص'), 'PM', 'م'), replace(replace(en, 'AM', 'ص'), 'PM', 'م')),
      'Your shift was closed automatically',
      format('Your shift reached the 11-hour limit and was closed automatically. Started %s, ended %s.', st, en),
      jsonb_build_object('key', 'shift_closed:' || s.id, 'shift_id', s.id));
    n := n + 1;
  end loop;
  return n;
end $function$;

-- * Office employees: the system checks the employee out once 8 actual working hours are reached
--   (8 hours of work after the unpaid break, as att_compute counts them), whichever comes first with the end of the
--   schedule. Covers a check-in after the schedule ended, a rest day and an employee with no schedule, which were left
--   open before. The limit is the attendance setting max_work_min (480 by default). Punches stay immutable: the
--   automatic check-out is a new punch marked auto, and the employee's own check-out still replaces it.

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
declare x record; r jsonb; s_start timestamptz; s_end timestamptz; k int := 0; cap int; brk int; t_cap timestamptz; t_out timestamptz; why text;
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
    -- 8 hours of work: the unpaid break is not work, so presence may reach 8 hours plus the break
    brk := case when r is not null and not coalesce((r->>'paid')::boolean, false) then coalesce((r->>'brk')::int, 0) else 0 end;
    t_cap := x.at + make_interval(mins => greatest(0, cap + brk - public.att_closed_min(x.emp_id, x.work_date, x.at)));
    -- the end of the schedule still closes a check-in made before it; a check-in after it runs to the 8-hour limit
    if s_end is not null and x.at < s_end and s_end <= t_cap then t_out := s_end; why := 'schedule'; else t_out := t_cap; why := 'max_hours'; end if;
    continue when now() < t_out;
    insert into public.att_punches (emp_id, user_id, kind, at, work_date, loc, device, auto)
    values (x.emp_id, x.user_id, 'out', t_out, x.work_date, 'off', 'auto', true);
    perform public.att_compute(x.emp_id, x.work_date);
    perform public.att_log('auto_out', x.emp_id, x.work_date, jsonb_build_object('at', t_out, 'why', why));
    if why = 'max_hours' and x.user_id is not null then
      perform public.notify_users(array[x.user_id], 'notice',
        'سُجّل انصرافك تلقائياً',
        format('أكملت %s ساعات عمل فعلية، فسجّل النظام انصرافك تلقائياً الساعة %s.', cap / 60, replace(replace(to_char(t_out at time zone 'Asia/Riyadh', 'HH12:MI AM'), 'AM', 'ص'), 'PM', 'م')),
        'You were checked out automatically',
        format('You completed %s actual working hours, so the system checked you out at %s.', cap / 60, to_char(t_out at time zone 'Asia/Riyadh', 'HH12:MI AM')),
        jsonb_build_object('key', 'att_max:' || x.emp_id || ':' || x.work_date));
    end if;
    k := k + 1;
  end loop;
  return k;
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
  -- 1) courier shift: 5-hour break reminder
  insert into shifts (user_id, emp_id, vehicle_id, vehicle_label, status, started_at, start_lat, start_lng, is_test)
  values (cu, 'E-001', 'V-T40', 'test', 'active', now() - interval '5 hours 10 minutes', 24.7, 46.7, true) returning id into sid;
  perform shift_autoclose();
  select * into s from shifts where id = sid;
  out := out || format('n5=%s n8=%s warn=%s status=%s | ', s.n5_at is not null, s.n8_at is not null, s.warned_at is not null, s.status);
  select count(*) into nn from notifications n join notification_recipients r on r.notification_id = n.id where r.user_id = cu and n.meta->>'key' = 'shift_break:' || sid;
  out := out || 'breakNotif=' || nn || ' | ';
  perform shift_autoclose();
  select count(*) into nn from notifications n join notification_recipients r on r.notification_id = n.id where r.user_id = cu and n.meta->>'key' = 'shift_break:' || sid;
  out := out || 'breakOnce=' || nn || ' | ';
  -- 2) after 8 hours
  update shifts set started_at = now() - interval '8 hours 5 minutes' where id = sid;
  perform shift_autoclose();
  select * into s from shifts where id = sid;
  select count(*) into nn from notifications n join notification_recipients r on r.notification_id = n.id where r.user_id = cu and n.meta->>'key' = 'shift_8h:' || sid;
  out := out || format('n8=%s 8hNotif=%s status=%s | ', s.n8_at is not null, nn, s.status);
  -- 3) 10h35: warning, still active; 11h05: closed
  update shifts set started_at = now() - interval '10 hours 35 minutes' where id = sid;
  perform shift_autoclose(); select * into s from shifts where id = sid;
  out := out || format('warn=%s status=%s | ', s.warned_at is not null, s.status);
  update shifts set started_at = now() - interval '11 hours 5 minutes' where id = sid;
  perform shift_autoclose(); select * into s from shifts where id = sid;
  out := out || format('closed=%s auto=%s | ', s.status, s.auto_closed);
  -- 4) acknowledgement: courier yes, other roles no
  update shifts set status = 'active', ended_at = null, auto_closed = false, started_at = now() where id = sid;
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
  -- 5) office employee: check-in on a rest day (today) 9h10 ago -> auto out at 8 working hours + 1h unpaid break
  insert into att_punches (emp_id, user_id, kind, at, work_date, loc, device, auto)
  values ('E-003', hr, 'in', now() - interval '9 hours 10 minutes', att_today(), 'office', 'test', false) returning id into pid;
  n := att_autoclose();
  select * into dd from att_days where emp_id = 'E-003' and d = att_today();
  out := out || format('attClosed=%s worked=%s auto=%s open=%s outAfterIn=%s | ', n, dd.worked_min, dd.auto_out, dd.open,
    (select round(extract(epoch from (select at from att_punches where emp_id='E-003' and kind='out' and auto and work_date=att_today() order by id desc limit 1) - (now() - interval '9 hours 10 minutes'))/60)));
  select count(*) into nn from att_audit where emp_id = 'E-003' and action = 'auto_out' and (data->>'why') = 'max_hours';
  out := out || 'log=' || nn || ' | ';
  -- 6) check-in 3h ago: not closed yet
  insert into att_punches (emp_id, user_id, kind, at, work_date, loc, device, auto)
  values ('E-005', '828a15c4-9b23-4985-979d-82c94f1228f7', 'in', now() - interval '3 hours', att_today(), 'office', 'test', false);
  n := att_autoclose();
  out := out || 'short=' || n || ' | ';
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
