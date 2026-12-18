-- v40: office automatic check-out cases and staff device notifications. Everything rolls back.
begin;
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


do $t$
declare y date := att_today() - 1; td date := att_today(); out text := ''; got text; hr uuid := '9faa019c-498a-4867-8896-7f32f61e1561'; e5 uuid := '828a15c4-9b23-4985-979d-82c94f1228f7';
  cases text[][] := array[
    ['on time 09:00', '09:00', '', '', 'y'], ['late 10:00', '10:00', '', '', 'y'], ['early 08:00', '08:00', '', '', 'y'],
    ['after schedule 18:00', '18:00', '', '', 'y'], ['morning 08-12 then back 14:00', '08:00', '12:00', '14:00', 'y'], ['rest day now-8h10', 'now', '', '', 't'],
    ['rest day now-3h (still open)', 'now3', '', '', 't']];
  c text[]; wd date; ok boolean;
begin
  foreach c slice 1 in array cases loop
    begin
      wd := case when c[5] = 't' then td else y end;
      if c[2] = 'now' then insert into att_punches (emp_id, user_id, kind, at, work_date, loc, device, auto) values ('E-003', hr, 'in', now() - interval '8 hours 10 minutes', wd, 'office', 'test', false);
      elsif c[2] = 'now3' then insert into att_punches (emp_id, user_id, kind, at, work_date, loc, device, auto) values ('E-003', hr, 'in', now() - interval '3 hours', wd, 'office', 'test', false);
      else
        insert into att_punches (emp_id, user_id, kind, at, work_date, loc, device, auto) values ('E-003', hr, 'in', (wd + c[2]::time) at time zone 'Asia/Riyadh', wd, 'office', 'test', false);
        if c[3] <> '' then
          insert into att_punches (emp_id, user_id, kind, at, work_date, loc, device, auto) values ('E-003', hr, 'out', (wd + c[3]::time) at time zone 'Asia/Riyadh', wd, 'office', 'test', false),
                                                                                              ('E-003', hr, 'in', (wd + c[4]::time) at time zone 'Asia/Riyadh', wd, 'office', 'test', false);
        end if;
      end if;
      perform att_autoclose();
      select coalesce(string_agg(format('out %s (%s) late %s early %s worked %s notif %s', to_char(p.at at time zone 'Asia/Riyadh', 'HH24:MI'),
               (select data->>'why' from att_audit u where u.emp_id = 'E-003' and u.action = 'auto_out' order by id desc limit 1),
               a.late_min, a.early_min, a.worked_min,
               (select count(*) from notification_recipients r join notifications n on n.id = r.notification_id where r.user_id = hr and n.meta->>'key' like 'att_out:E-003:%')), ' '), 'NOT CLOSED')
        into got from att_punches p left join att_days a on a.emp_id = p.emp_id and a.d = p.work_date where p.emp_id = 'E-003' and p.work_date = wd and p.auto and p.device = 'auto' and p.at > now() - interval '2 days';
      out := out || c[1] || ': ' || got || E' | ';
      raise exception 'undo';
    exception when others then if sqlerrm <> 'undo' then out := out || c[1] || ': ERROR ' || sqlerrm || ' | '; end if;
    end;
  end loop;
  -- device notifications: staff and courier may turn them on, nobody signed out
  perform set_config('request.jwt.claims', json_build_object('sub', hr, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  ok := push_subscribe('https://fcm.googleapis.com/fcm/send/test-v40', repeat('A', 87), repeat('B', 22), 'test');
  execute 'reset role';
  out := out || 'staff push_subscribe=' || ok || ' rows=' || (select count(*) from push_subscriptions where endpoint = 'https://fcm.googleapis.com/fcm/send/test-v40' and user_id = hr) || ' | ';
  perform set_config('request.jwt.claims', '{}', true);
  execute 'set local role authenticated';
  begin perform push_subscribe('https://x.y/z', repeat('A', 87), repeat('B', 22), 't'); out := out || 'anon=ALLOWED'; exception when others then out := out || 'anon=denied'; end;
  execute 'reset role';
  raise exception 'RESULT %', out;
end $t$;