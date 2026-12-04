-- =====================================================================
-- applied to Supabase as four migrations: v19a_attendance_tables, v19b_attendance_core, v19c_attendance_hr, v19d_attendance_read
-- v19: attendance for office staff (الحضور والانصراف) — phase 1
--   * self-service clock in / out: time from the server, never the phone; device, browser and network address
--     taken from the request; location only when the company turns it on (work is online, so it starts off)
--   * schedules with history (a change is a new rule from a date), assignment per employee from a date,
--     official holidays and Ramadan periods
--   * one computed line per employee per day: HR status > holiday > approved leave > rest day > present > absent;
--     absence only after the day's schedule ended, never without a schedule
--   * original punches are never changed or deleted; HR corrections are separate records with reason, author and time,
--     and can be voided only by another record; every HR action goes to a hash-chained audit log
--   * permissions: a new page "attendance" in the existing matrix (ceo full, hr_manager full, hr_officer edit, others none);
--     every linked office employee sees and clocks only their own records
-- Couriers are outside this system (they have shifts in the courier app).
-- =====================================================================

-- ---------------------------------------------------------------- tables
create table if not exists public.att_settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now(), updated_by uuid);
insert into public.att_settings (key, value) values ('location', '"off"'), ('ot_min', '15'), ('absent_after_min', '60'), ('ramadan_schedule', 'null')
on conflict (key) do nothing;

create table if not exists public.att_emp (
  emp_id text primary key references public.employees(id) on delete cascade,
  ramadan boolean not null default true, tracked boolean not null default true,
  updated_by uuid, updated_at timestamptz not null default now()
);
create table if not exists public.att_schedules (
  id serial primary key, name text not null, kind text not null default 'normal' check (kind in ('normal', 'ramadan')),
  active boolean not null default true, created_by uuid, created_at timestamptz not null default now()
);
-- a schedule's rules with history: the rule in force on a date is the latest valid_from on or before it
create table if not exists public.att_rules (
  id serial primary key, schedule_id int not null references public.att_schedules(id),
  valid_from date not null, grace_min int not null default 15 check (grace_min between 0 and 240),
  early_min int not null default 0 check (early_min between 0 and 240),
  break_min int not null default 0 check (break_min between 0 and 240), break_paid boolean not null default false,
  days jsonb not null, created_by uuid, created_at timestamptz not null default now(),
  unique (schedule_id, valid_from)
);
create table if not exists public.att_assign (
  id serial primary key, emp_id text not null references public.employees(id) on delete cascade,
  schedule_id int not null references public.att_schedules(id), ramadan_schedule_id int references public.att_schedules(id),
  valid_from date not null, reason text not null default '', created_by uuid, created_at timestamptz not null default now()
);
create index if not exists att_assign_emp_idx on public.att_assign (emp_id, valid_from desc, id desc);
create table if not exists public.att_calendar (
  id serial primary key, kind text not null check (kind in ('holiday', 'ramadan')), name text not null default '',
  d_from date not null, d_to date not null, created_by uuid, created_at timestamptz not null default now(),
  cancelled_at timestamptz, cancelled_by uuid, cancel_reason text, check (d_to >= d_from)
);
create table if not exists public.att_punches (
  id bigserial primary key, emp_id text not null, user_id uuid not null, kind text not null check (kind in ('in', 'out')),
  at timestamptz not null default now(), work_date date not null,
  client_at timestamptz, skew_s int, lat double precision, lng double precision, acc int, loc text not null default 'off',
  ip text, ua text, device text, idem text, created_at timestamptz not null default now()
);
create index if not exists att_punch_emp_idx on public.att_punches (emp_id, work_date, at);
create unique index if not exists att_punch_idem_idx on public.att_punches (user_id, idem) where idem is not null;
create table if not exists public.att_adjust (
  id bigserial primary key, emp_id text not null, d date not null,
  kind text not null check (kind in ('set_in', 'set_out', 'status', 'void')), value jsonb not null default '{}'::jsonb,
  before jsonb, reason text not null, source text not null default 'hr', by_user uuid, by_name text not null default '',
  at timestamptz not null default now()
);
create index if not exists att_adjust_emp_idx on public.att_adjust (emp_id, d);
create table if not exists public.att_days (
  emp_id text not null, d date not null, status text not null, sched jsonb,
  first_in timestamptz, last_out timestamptz, worked_min int not null default 0, expected_min int not null default 0,
  late_min int not null default 0, early_min int not null default 0, ot_min int not null default 0,
  open boolean not null default false, missing_out boolean not null default false, leave_kind text, holiday text,
  adjusted boolean not null default false, final boolean not null default false, computed_at timestamptz not null default now(),
  primary key (emp_id, d)
);
create index if not exists att_days_d_idx on public.att_days (d);
create table if not exists public.att_audit (
  id bigserial primary key, at timestamptz not null default now(), actor uuid, actor_name text not null default '',
  action text not null, emp_id text, d date, data jsonb not null default '{}'::jsonb, prev_hash text, hash text
);

-- ---------------------------------------------------------------- protection: originals and logs are never changed or deleted
create or replace function public.att_no_change() returns trigger language plpgsql set search_path = public as $$
begin raise exception 'attendance records cannot be changed or deleted' using errcode = '42501'; end $$;
drop trigger if exists att_punches_lock on public.att_punches;
create trigger att_punches_lock before update or delete on public.att_punches for each row execute function public.att_no_change();
drop trigger if exists att_adjust_lock on public.att_adjust;
create trigger att_adjust_lock before update or delete on public.att_adjust for each row execute function public.att_no_change();
drop trigger if exists att_audit_lock on public.att_audit;
create trigger att_audit_lock before update or delete on public.att_audit for each row execute function public.att_no_change();
-- each audit line carries a hash of itself and of the line before it: a line changed or removed behind the system breaks the chain
-- the hash does not depend on the session's time zone or date style
create or replace function public.att_hash(prev text, p_at timestamptz, p_actor uuid, p_action text, p_emp text, p_d date, p_data jsonb) returns text
language sql immutable set search_path = public as $$
  select encode(sha256(convert_to(coalesce(prev, '') || '|' || to_char(extract(epoch from p_at), 'FM9999999999999.999999') || '|' || coalesce(p_actor::text, '') || '|' ||
         p_action || '|' || coalesce(p_emp, '') || '|' || coalesce(to_char(p_d, 'YYYY-MM-DD'), '') || '|' || p_data::text, 'UTF8')), 'hex') $$;
create or replace function public.att_audit_chain() returns trigger language plpgsql set search_path = public as $$
declare prev text;
begin
  perform pg_advisory_xact_lock(hashtext('att_audit_chain'));
  select hash into prev from public.att_audit order by id desc limit 1;
  new.prev_hash := prev;
  new.hash := public.att_hash(prev, new.at, new.actor, new.action, new.emp_id, new.d, new.data);
  return new;
end $$;
drop trigger if exists att_audit_hash on public.att_audit;
create trigger att_audit_hash before insert on public.att_audit for each row execute function public.att_audit_chain();

-- ---------------------------------------------------------------- helpers
create or replace function public.att_today() returns date language sql stable set search_path = public as $$ select (now() at time zone 'Asia/Riyadh')::date $$;
create or replace function public.att_lvl(lvl text) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() is not null and public.app_role() <> 'courier' and public.can_do('attendance', lvl), false) $$;
create or replace function public.att_my_emp() returns text language sql stable security definer set search_path = public as $$
  select e.id from public.employees e where e.id = public.app_emp() and coalesce(public.app_role(), 'courier') <> 'courier' $$;
create or replace function public.att_name() returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(btrim(name), ''), username, '') from public.profiles where id = auth.uid() $$;
-- employees in the system: linked to an active office account (not a courier) and not switched off by HR
create or replace function public.att_tracked(p_emp text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.emp_id = p_emp and p.status = 'active' and p.role <> 'courier')
     and coalesce((select tracked from public.att_emp where emp_id = p_emp), true) $$;
create or replace function public.att_set_num(k text, def int) returns int language sql stable security definer set search_path = public as $$
  select coalesce((select (value #>> '{}')::int from public.att_settings where key = k and jsonb_typeof(value) = 'number'), def) $$;
create or replace function public.att_log(p_action text, p_emp text, p_d date, p_data jsonb) returns void language sql security definer set search_path = public as $$
  insert into public.att_audit (actor, actor_name, action, emp_id, d, data) values (auth.uid(), coalesce(public.att_name(), 'system'), p_action, p_emp, p_d, coalesce(p_data, '{}'::jsonb)) $$;
create or replace function public.att_deny(msg text default 'not allowed') returns void language plpgsql set search_path = public as $$ begin raise exception '%', msg using errcode = '42501'; end $$;
create or replace function public.att_bad(msg text) returns void language plpgsql set search_path = public as $$ begin raise exception '%', msg using errcode = '22023'; end $$;
create or replace function public.att_hhmm(t text) returns boolean language sql immutable set search_path = public as $$ select coalesce(t ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$', false) $$;

-- approved leave covering a date (leave requests of the existing requests page)
create or replace function public.att_leave(p_emp text, p_d date) returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(r.data->>'leaveKind', ''), 'leave') from public.requests r
   where (r.emp_id = p_emp or r.data->>'empId' = p_emp) and r.data->>'type' = 'leave' and r.data->>'status' = 'approved'
     and coalesce(r.data->>'fromDate', '') ~ '^\d{4}-\d{2}-\d{2}$' and coalesce(r.data->>'to', '') ~ '^\d{4}-\d{2}-\d{2}$'
     and p_d between (r.data->>'fromDate')::date and (r.data->>'to')::date
   order by r.id limit 1 $$;
create or replace function public.att_holiday(p_d date) returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(name, ''), 'holiday') from public.att_calendar where kind = 'holiday' and cancelled_at is null and p_d between d_from and d_to order by id limit 1 $$;
-- the schedule rule in force for an employee on a date (Ramadan schedule inside a Ramadan period, for employees it applies to)
create or replace function public.att_rule(p_emp text, p_d date) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a public.att_assign; sid int; ru public.att_rules; dy jsonb; nm text;
begin
  select * into a from public.att_assign where emp_id = p_emp and valid_from <= p_d order by valid_from desc, id desc limit 1;
  if a.id is null then return null; end if;
  sid := a.schedule_id;
  if exists (select 1 from public.att_calendar where kind = 'ramadan' and cancelled_at is null and p_d between d_from and d_to)
     and coalesce((select ramadan from public.att_emp where emp_id = p_emp), true) then
    sid := coalesce(a.ramadan_schedule_id, (select (value #>> '{}')::int from public.att_settings where key = 'ramadan_schedule' and jsonb_typeof(value) = 'number'), sid);
  end if;
  select * into ru from public.att_rules where schedule_id = sid and valid_from <= p_d order by valid_from desc limit 1;
  if ru.id is null then return null; end if;
  select name into nm from public.att_schedules where id = sid;
  dy := ru.days -> extract(dow from p_d)::int;
  return jsonb_build_object('schedule_id', sid, 'rule_id', ru.id, 'name', nm, 'work', coalesce((dy->>'work')::boolean, false),
    'start', dy->>'start', 'end', dy->>'end', 'grace', ru.grace_min, 'early', ru.early_min, 'brk', ru.break_min, 'paid', ru.break_paid);
end $$;

-- ---------------------------------------------------------------- the day's line for one employee (the only writer of att_days)
create or replace function public.att_compute(p_emp text, p_d date) returns public.att_days language plpgsql security definer set search_path = public as $$
declare
  r jsonb; v_today date := public.att_today(); s_start timestamptz; s_end timestamptz; ins timestamptz[] := '{}'; outs timestamptz[] := '{}';
  p record; a record; n int; i int; worked int := 0; net int := 0; expd int := 0; late int := 0; early int := 0; ot int := 0;
  v_status text; man text; hol text; lv text; is_open boolean := false; miss boolean := false; adj boolean := false;
  absent_after int := public.att_set_num('absent_after_min', 60); v_otmin int := public.att_set_num('ot_min', 15); res public.att_days;
  f_in timestamptz; l_out timestamptz;
begin
  r := public.att_rule(p_emp, p_d);
  if r is not null and coalesce((r->>'work')::boolean, false) and public.att_hhmm(r->>'start') and public.att_hhmm(r->>'end') then
    s_start := (p_d + (r->>'start')::time) at time zone 'Asia/Riyadh';
    s_end := (p_d + (r->>'end')::time) at time zone 'Asia/Riyadh';
    if s_end <= s_start then s_end := s_end + interval '1 day'; end if;
  end if;
  -- sessions from the punches
  for p in select kind, at from public.att_punches where emp_id = p_emp and work_date = p_d order by at, id loop
    if p.kind = 'in' then ins := ins || p.at; outs := outs || null::timestamptz;
    else n := coalesce(array_length(ins, 1), 0); if n > 0 and outs[n] is null then outs[n] := p.at; end if; end if;
  end loop;
  -- HR corrections (a void cancels an earlier correction); first all set_in, then set_out, last status
  for a in select x.* from public.att_adjust x where x.emp_id = p_emp and x.d = p_d and x.kind <> 'void'
             and not exists (select 1 from public.att_adjust v where v.kind = 'void' and v.emp_id = p_emp and (v.value->>'id')::bigint = x.id)
           order by case x.kind when 'set_in' then 1 when 'set_out' then 2 else 3 end, x.id loop
    adj := true;
    if a.kind = 'set_in' then
      if coalesce(array_length(ins, 1), 0) > 0 then ins[1] := (a.value->>'at')::timestamptz; else ins := array[(a.value->>'at')::timestamptz]; outs := array[null::timestamptz]; end if;
    elsif a.kind = 'set_out' then
      n := coalesce(array_length(ins, 1), 0); if n > 0 then outs[n] := (a.value->>'at')::timestamptz; end if;
    elsif a.kind = 'status' then
      man := nullif(a.value->>'status', 'clear');
    end if;
  end loop;
  n := coalesce(array_length(ins, 1), 0);
  for i in 1..n loop
    if outs[i] is not null and outs[i] > ins[i] then worked := worked + (extract(epoch from outs[i] - ins[i]) / 60)::int; end if;
  end loop;
  if n > 0 then f_in := ins[1]; l_out := outs[n]; is_open := outs[n] is null; end if;
  -- unpaid break is taken off a day of five hours or more
  net := worked;
  if r is not null and not coalesce((r->>'paid')::boolean, false) and worked >= 300 then net := greatest(0, worked - coalesce((r->>'brk')::int, 0)); end if;
  if s_start is not null then expd := greatest(0, (extract(epoch from s_end - s_start) / 60)::int - case when coalesce((r->>'paid')::boolean, false) then 0 else coalesce((r->>'brk')::int, 0) end); end if;
  hol := public.att_holiday(p_d); lv := public.att_leave(p_emp, p_d);
  if man is not null then v_status := man;
  elsif hol is not null then v_status := 'holiday';
  elsif lv is not null then v_status := 'leave';
  elsif r is null then v_status := case when n > 0 then 'present' else 'unscheduled' end;
  elsif s_start is null then v_status := 'rest';
  elsif n > 0 then v_status := 'present';
  elsif p_d < v_today or now() > s_end + make_interval(mins => absent_after) then v_status := 'absent';
  else v_status := 'pending';
  end if;
  -- late, early leave and overtime only on a working day with time recorded
  if v_status = 'present' and s_start is not null then
    if f_in > s_start + make_interval(mins => coalesce((r->>'grace')::int, 0)) then late := (extract(epoch from f_in - s_start) / 60)::int; end if;
    if l_out is not null and l_out < s_end - make_interval(mins => coalesce((r->>'early')::int, 0)) then early := (extract(epoch from s_end - l_out) / 60)::int; end if;
    if net - expd >= v_otmin then ot := net - expd; end if;
  elsif v_status in ('holiday', 'rest') or (v_status = 'present' and s_start is null and r is not null) then
    ot := net;
  end if;
  if v_status = 'mission' then net := greatest(net, expd); end if;
  miss := is_open and (p_d < v_today or (s_end is not null and now() > s_end + interval '4 hours'));
  insert into public.att_days as t (emp_id, d, status, sched, first_in, last_out, worked_min, expected_min, late_min, early_min, ot_min, open, missing_out, leave_kind, holiday, adjusted, final, computed_at)
  values (p_emp, p_d, v_status, r, f_in, l_out, net, expd, late, early, ot, is_open and not miss, miss, lv, hol, adj, p_d < v_today, now())
  on conflict (emp_id, d) do update set status = excluded.status, sched = excluded.sched, first_in = excluded.first_in, last_out = excluded.last_out,
    worked_min = excluded.worked_min, expected_min = excluded.expected_min, late_min = excluded.late_min, early_min = excluded.early_min,
    ot_min = excluded.ot_min, open = excluded.open, missing_out = excluded.missing_out, leave_kind = excluded.leave_kind, holiday = excluded.holiday,
    adjusted = excluded.adjusted, final = excluded.final, computed_at = excluded.computed_at
  returning * into res;
  return res;
end $$;

-- recompute a range for one employee or everyone (capped, so a request cannot run for ever)
create or replace function public.att_recompute(p_emp text, p_from date, p_to date) returns int language plpgsql security definer set search_path = public as $$
declare e text; dd date; n int := 0; top date := least(p_to, public.att_today());
begin
  if p_from is null or top < p_from or top - p_from > 92 then return 0; end if;
  for e in select x.id from public.employees x where (p_emp is null or x.id = p_emp) and public.att_tracked(x.id) loop
    dd := p_from;
    while dd <= top loop perform public.att_compute(e, dd); n := n + 1; dd := dd + 1; end loop;
  end loop;
  return n;
end $$;
-- nightly: close yesterday (and the day before, in case a night was missed)
create or replace function public.att_nightly() returns int language sql security definer set search_path = public as $$
  select public.att_recompute(null, public.att_today() - 2, public.att_today() - 1) $$;

-- ---------------------------------------------------------------- clock in / out
create or replace function public.att_punch(p_kind text, p jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid(); v_emp text := public.att_my_emp(); v_idem text := nullif(left(coalesce(p->>'idem', ''), 64), '');
  lastp public.att_punches; np public.att_punches; wd date := public.att_today(); yr jsonb; ye timestamptz;
  hdr jsonb; v_ip text; v_ua text; v_loc text := 'off'; v_lat double precision; v_lng double precision; v_acc int; v_client timestamptz; locmode text;
  v_day public.att_days;
begin
  if me is null or coalesce(public.app_role(), 'courier') = 'courier' then perform public.att_deny(); end if;
  if v_emp is null then perform public.att_bad('no_employee'); end if;
  if not public.att_tracked(v_emp) then perform public.att_bad('not_tracked'); end if;
  if p_kind not in ('in', 'out') then perform public.att_bad('kind'); end if;
  perform pg_advisory_xact_lock(hashtext('att:' || v_emp));
  if v_idem is not null then
    select * into np from public.att_punches where user_id = me and idem = v_idem;
    if np.id is not null then
      select * into v_day from public.att_days where emp_id = v_emp and d = np.work_date;
      return jsonb_build_object('punch', to_jsonb(np), 'day', to_jsonb(v_day), 'repeat', true);
    end if;
  end if;
  select * into lastp from public.att_punches where emp_id = v_emp order by at desc, id desc limit 1;
  -- a session left open more than 16 hours is stale: it stays "no check-out" for HR to correct, and a new check-in is allowed
  if p_kind = 'in' and lastp.kind = 'in' and lastp.at > now() - interval '16 hours' then perform public.att_bad('open'); end if;
  if p_kind = 'out' and (lastp.id is null or lastp.kind = 'out') then perform public.att_bad('not_open'); end if;
  if p_kind = 'out' and lastp.at <= now() - interval '16 hours' then perform public.att_bad('stale'); end if;
  if lastp.id is not null and lastp.at > now() - interval '60 seconds' then perform public.att_bad('too_soon'); end if;
  if p_kind = 'out' then wd := lastp.work_date;
  else
    -- clocking in after midnight inside yesterday's night shift belongs to yesterday
    yr := public.att_rule(v_emp, wd - 1);
    if yr is not null and coalesce((yr->>'work')::boolean, false) and public.att_hhmm(yr->>'start') and public.att_hhmm(yr->>'end') and (yr->>'end')::time <= (yr->>'start')::time then
      ye := ((wd - 1) + (yr->>'end')::time) at time zone 'Asia/Riyadh' + interval '1 day';
      if now() < ye then wd := wd - 1; end if;
    end if;
  end if;
  begin hdr := nullif(current_setting('request.headers', true), '')::jsonb; exception when others then hdr := null; end;
  v_ip := left(coalesce(hdr->>'cf-connecting-ip', btrim(split_part(coalesce(hdr->>'x-forwarded-for', ''), ',', 1)), ''), 64);
  v_ua := left(coalesce(hdr->>'user-agent', ''), 300);
  select value #>> '{}' into locmode from public.att_settings where key = 'location';
  if coalesce(locmode, 'off') <> 'off' then
    v_loc := coalesce(nullif(p->>'loc', ''), 'unavailable');
    if v_loc not in ('ok', 'denied', 'unavailable', 'timeout', 'unsupported') then v_loc := 'unavailable'; end if;
    if v_loc = 'ok' then
      begin
        v_lat := (p->>'lat')::double precision; v_lng := (p->>'lng')::double precision; v_acc := round((p->>'acc')::numeric)::int;
        if v_lat not between -90 and 90 or v_lng not between -180 and 180 then v_lat := null; v_lng := null; v_loc := 'unavailable'; end if;
      exception when others then v_lat := null; v_lng := null; v_acc := null; v_loc := 'unavailable'; end;
    end if;
  end if;
  begin v_client := (p->>'client_at')::timestamptz; exception when others then v_client := null; end;
  insert into public.att_punches (emp_id, user_id, kind, work_date, client_at, skew_s, lat, lng, acc, loc, ip, ua, device, idem)
  values (v_emp, me, p_kind, wd, v_client, case when v_client is null then null else (extract(epoch from now() - v_client))::int end,
          v_lat, v_lng, v_acc, v_loc, nullif(v_ip, ''), nullif(v_ua, ''), nullif(left(coalesce(p->>'device', ''), 64), ''), v_idem)
  returning * into np;
  v_day := public.att_compute(v_emp, wd);
  return jsonb_build_object('punch', to_jsonb(np), 'day', to_jsonb(v_day));
end $$;

-- ---------------------------------------------------------------- the signed-in person in the attendance system
create or replace function public.att_me() returns jsonb language plpgsql security definer set search_path = public as $$
declare v_emp text := public.att_my_emp(); t date := public.att_today(); dy public.att_days; op public.att_punches; e jsonb;
begin
  if coalesce(public.app_role(), 'courier') = 'courier' then return jsonb_build_object('ok', false); end if;
  if v_emp is not null and public.att_tracked(v_emp) then
    select * into op from public.att_punches where emp_id = v_emp order by at desc, id desc limit 1;
    if op.kind = 'in' and op.work_date < t then perform public.att_compute(v_emp, op.work_date); end if;
    if op.kind = 'in' and op.at <= now() - interval '16 hours' then op := null; end if;
    dy := public.att_compute(v_emp, t);
    select jsonb_build_object('id', x.id, 'name', x.data->>'name', 'job', x.data->>'job', 'dept', x.data->>'dept') into e from public.employees x where x.id = v_emp;
  end if;
  return jsonb_build_object('ok', true, 'emp', e, 'linked', v_emp is not null, 'tracked', v_emp is not null and public.att_tracked(v_emp),
    'today', t, 'day', to_jsonb(dy), 'open', case when op.kind = 'in' then to_jsonb(op) end, 'rule', case when v_emp is not null then public.att_rule(v_emp, t) end,
    'view', public.att_lvl('view'), 'edit', public.att_lvl('edit'), 'full', public.att_lvl('full'),
    'location', (select value #>> '{}' from public.att_settings where key = 'location'), 'now', now());
end $$;

-- ---------------------------------------------------------------- HR: the day board, people, corrections
create or replace function public.att_board(p_d date) returns jsonb language plpgsql security definer set search_path = public as $$
declare res jsonb;
begin
  if not public.att_lvl('view') then perform public.att_deny(); end if;
  if p_d is null or p_d > public.att_today() then perform public.att_bad('date'); end if;
  perform public.att_recompute(null, p_d, p_d);
  select coalesce(jsonb_agg(jsonb_build_object('emp_id', e.id, 'name', e.data->>'name', 'dept', e.data->>'dept', 'job', e.data->>'job', 'day', to_jsonb(d))
           order by e.data->>'name'), '[]'::jsonb) into res
    from public.employees e left join public.att_days d on d.emp_id = e.id and d.d = p_d
   where public.att_tracked(e.id);
  return jsonb_build_object('d', p_d, 'rows', res);
end $$;

create or replace function public.att_people() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.att_lvl('view') then perform public.att_deny(); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('emp_id', e.id, 'name', e.data->>'name', 'dept', e.data->>'dept', 'job', e.data->>'job',
      'linked', exists (select 1 from public.profiles p where p.emp_id = e.id and p.status = 'active' and p.role <> 'courier'),
      'courier', exists (select 1 from public.profiles p where p.emp_id = e.id and p.role = 'courier'),
      'tracked', coalesce(ae.tracked, true), 'ramadan', coalesce(ae.ramadan, true),
      'assign', (select to_jsonb(a) from public.att_assign a where a.emp_id = e.id and a.valid_from <= public.att_today() order by a.valid_from desc, a.id desc limit 1),
      'next', (select to_jsonb(a) from public.att_assign a where a.emp_id = e.id and a.valid_from > public.att_today() order by a.valid_from, a.id limit 1))
    order by e.data->>'name') from public.employees e left join public.att_emp ae on ae.emp_id = e.id
    where not exists (select 1 from public.profiles p where p.emp_id = e.id and p.role = 'courier')), '[]'::jsonb);
end $$;

create or replace function public.att_adjust_add(p_emp text, p_d date, p_kind text, p_value jsonb, p_reason text) returns jsonb language plpgsql security definer set search_path = public as $$
declare bf public.att_days; ad public.att_adjust; t timestamptz; dy public.att_days;
begin
  if not public.att_lvl('edit') then perform public.att_deny(); end if;
  if p_emp = public.att_my_emp() and public.app_role() <> 'ceo' then perform public.att_deny('own record'); end if;
  if not exists (select 1 from public.employees where id = p_emp) or not public.att_tracked(p_emp) then perform public.att_bad('employee'); end if;
  if p_d is null or p_d > public.att_today() or p_d < public.att_today() - 400 then perform public.att_bad('date'); end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 or length(p_reason) > 500 then perform public.att_bad('reason'); end if;
  if p_kind in ('set_in', 'set_out') then
    begin t := (p_value->>'at')::timestamptz; exception when others then perform public.att_bad('time'); end;
    if t is null or t < (p_d::timestamp at time zone 'Asia/Riyadh') - interval '12 hours' or t > (p_d::timestamp at time zone 'Asia/Riyadh') + interval '36 hours' or t > now() then perform public.att_bad('time'); end if;
    p_value := jsonb_build_object('at', t);
  elsif p_kind = 'status' then
    if coalesce(p_value->>'status', '') not in ('absent', 'excused', 'mission', 'clear') then perform public.att_bad('status'); end if;
    p_value := jsonb_build_object('status', p_value->>'status');
  else perform public.att_bad('kind');
  end if;
  bf := public.att_compute(p_emp, p_d);
  insert into public.att_adjust (emp_id, d, kind, value, before, reason, source, by_user, by_name)
  values (p_emp, p_d, p_kind, p_value, to_jsonb(bf), btrim(p_reason), 'hr', auth.uid(), coalesce(public.att_name(), '')) returning * into ad;
  dy := public.att_compute(p_emp, p_d);
  perform public.att_log('adjust', p_emp, p_d, jsonb_build_object('id', ad.id, 'kind', p_kind, 'value', p_value, 'reason', btrim(p_reason), 'before', to_jsonb(bf), 'after', to_jsonb(dy)));
  return jsonb_build_object('adjust', to_jsonb(ad), 'day', to_jsonb(dy));
end $$;

create or replace function public.att_adjust_void(p_id bigint, p_reason text) returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.att_adjust; ad public.att_adjust; dy public.att_days;
begin
  if not public.att_lvl('edit') then perform public.att_deny(); end if;
  select * into a from public.att_adjust where id = p_id and kind <> 'void';
  if a.id is null then perform public.att_bad('not found'); end if;
  if a.emp_id = public.att_my_emp() and public.app_role() <> 'ceo' then perform public.att_deny('own record'); end if;
  if exists (select 1 from public.att_adjust v where v.kind = 'void' and (v.value->>'id')::bigint = p_id) then perform public.att_bad('already'); end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 or length(p_reason) > 500 then perform public.att_bad('reason'); end if;
  insert into public.att_adjust (emp_id, d, kind, value, before, reason, source, by_user, by_name)
  values (a.emp_id, a.d, 'void', jsonb_build_object('id', p_id), (select to_jsonb(x) from public.att_days x where x.emp_id = a.emp_id and x.d = a.d), btrim(p_reason), 'hr', auth.uid(), coalesce(public.att_name(), ''))
  returning * into ad;
  dy := public.att_compute(a.emp_id, a.d);
  perform public.att_log('void', a.emp_id, a.d, jsonb_build_object('id', ad.id, 'voids', p_id, 'reason', btrim(p_reason), 'after', to_jsonb(dy)));
  return jsonb_build_object('adjust', to_jsonb(ad), 'day', to_jsonb(dy));
end $$;

-- ---------------------------------------------------------------- HR: schedules, assignment, calendar, settings (full level)
create or replace function public.att_days_ok(p jsonb) returns boolean language plpgsql immutable set search_path = public as $$
declare i int; x jsonb;
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) <> 7 then return false; end if;
  for i in 0..6 loop
    x := p -> i;
    if jsonb_typeof(x) <> 'object' then return false; end if;
    if coalesce((x->>'work')::boolean, false) and not (public.att_hhmm(x->>'start') and public.att_hhmm(x->>'end') and x->>'start' <> x->>'end') then return false; end if;
  end loop;
  return true;
exception when others then return false;
end $$;

create or replace function public.att_schedule_save(p_id int, p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.att_schedules; ru public.att_rules; vf date; old jsonb;
begin
  if not public.att_lvl('full') then perform public.att_deny(); end if;
  if length(btrim(coalesce(p->>'name', ''))) < 2 or length(p->>'name') > 80 then perform public.att_bad('name'); end if;
  if not public.att_days_ok(p->'days') then perform public.att_bad('days'); end if;
  vf := coalesce(nullif(p->>'valid_from', '')::date, public.att_today());
  if p_id is null then
    insert into public.att_schedules (name, kind, created_by) values (btrim(p->>'name'), case when p->>'kind' = 'ramadan' then 'ramadan' else 'normal' end, auth.uid()) returning * into s;
  else
    select * into s from public.att_schedules where id = p_id;
    if s.id is null then perform public.att_bad('not found'); end if;
    old := (select to_jsonb(r) from public.att_rules r where r.schedule_id = p_id and r.valid_from <= vf order by r.valid_from desc limit 1);
    -- a rule already in force in the past is never rewritten: a change starts from a date
    if exists (select 1 from public.att_rules where schedule_id = p_id and valid_from = vf) and vf < public.att_today() then perform public.att_bad('past'); end if;
    update public.att_schedules set name = btrim(p->>'name'), active = coalesce((p->>'active')::boolean, true) where id = p_id returning * into s;
  end if;
  insert into public.att_rules (schedule_id, valid_from, grace_min, early_min, break_min, break_paid, days, created_by)
  values (s.id, vf, coalesce((p->>'grace_min')::int, 15), coalesce((p->>'early_min')::int, 0), coalesce((p->>'break_min')::int, 0), coalesce((p->>'break_paid')::boolean, false), p->'days', auth.uid())
  on conflict (schedule_id, valid_from) do update set grace_min = excluded.grace_min, early_min = excluded.early_min, break_min = excluded.break_min,
    break_paid = excluded.break_paid, days = excluded.days, created_by = excluded.created_by, created_at = now()
  returning * into ru;
  perform public.att_log(case when p_id is null then 'schedule_new' else 'schedule_change' end, null, vf, jsonb_build_object('schedule', to_jsonb(s), 'rule', to_jsonb(ru), 'before', old));
  if vf <= public.att_today() then perform public.att_recompute(e.emp_id, vf, public.att_today()) from (select distinct emp_id from public.att_assign where schedule_id = s.id or ramadan_schedule_id = s.id) e; end if;
  return jsonb_build_object('schedule', to_jsonb(s), 'rule', to_jsonb(ru));
end $$;

create or replace function public.att_assign_set(p_emp text, p_schedule int, p_ramadan int, p_from date, p_reason text) returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.att_assign; old jsonb;
begin
  if not public.att_lvl('full') then perform public.att_deny(); end if;
  if not exists (select 1 from public.employees where id = p_emp) then perform public.att_bad('employee'); end if;
  if not exists (select 1 from public.att_schedules where id = p_schedule and active) or (p_ramadan is not null and not exists (select 1 from public.att_schedules where id = p_ramadan)) then perform public.att_bad('schedule'); end if;
  if p_from is null or p_from < public.att_today() - 92 then perform public.att_bad('date'); end if;
  old := (select to_jsonb(x) from public.att_assign x where x.emp_id = p_emp and x.valid_from <= p_from order by x.valid_from desc, x.id desc limit 1);
  insert into public.att_assign (emp_id, schedule_id, ramadan_schedule_id, valid_from, reason, created_by)
  values (p_emp, p_schedule, p_ramadan, p_from, left(coalesce(p_reason, ''), 300), auth.uid()) returning * into a;
  perform public.att_log('assign', p_emp, p_from, jsonb_build_object('assign', to_jsonb(a), 'before', old));
  if p_from <= public.att_today() then perform public.att_recompute(p_emp, p_from, public.att_today()); end if;
  return to_jsonb(a);
end $$;

create or replace function public.att_emp_set(p_emp text, p_ramadan boolean, p_tracked boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare x public.att_emp; old jsonb;
begin
  if not public.att_lvl('full') then perform public.att_deny(); end if;
  if not exists (select 1 from public.employees where id = p_emp) then perform public.att_bad('employee'); end if;
  old := (select to_jsonb(z) from public.att_emp z where z.emp_id = p_emp);
  insert into public.att_emp (emp_id, ramadan, tracked, updated_by) values (p_emp, coalesce(p_ramadan, true), coalesce(p_tracked, true), auth.uid())
  on conflict (emp_id) do update set ramadan = excluded.ramadan, tracked = excluded.tracked, updated_by = excluded.updated_by, updated_at = now()
  returning * into x;
  perform public.att_log('employee_flags', p_emp, null, jsonb_build_object('after', to_jsonb(x), 'before', old));
  return to_jsonb(x);
end $$;

create or replace function public.att_calendar_add(p_kind text, p_name text, p_from date, p_to date) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.att_calendar;
begin
  if not public.att_lvl('full') then perform public.att_deny(); end if;
  if p_kind not in ('holiday', 'ramadan') or p_from is null or p_to is null or p_to < p_from or p_to - p_from > 60 then perform public.att_bad('dates'); end if;
  insert into public.att_calendar (kind, name, d_from, d_to, created_by) values (p_kind, left(coalesce(p_name, ''), 100), p_from, p_to, auth.uid()) returning * into c;
  perform public.att_log('calendar_add', null, p_from, to_jsonb(c));
  if p_from <= public.att_today() then perform public.att_recompute(null, greatest(p_from, public.att_today() - 92), least(p_to, public.att_today())); end if;
  return to_jsonb(c);
end $$;
create or replace function public.att_calendar_cancel(p_id int, p_reason text) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.att_calendar;
begin
  if not public.att_lvl('full') then perform public.att_deny(); end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then perform public.att_bad('reason'); end if;
  update public.att_calendar set cancelled_at = now(), cancelled_by = auth.uid(), cancel_reason = left(btrim(p_reason), 300) where id = p_id and cancelled_at is null returning * into c;
  if c.id is null then perform public.att_bad('not found'); end if;
  perform public.att_log('calendar_cancel', null, c.d_from, to_jsonb(c));
  if c.d_from <= public.att_today() then perform public.att_recompute(null, greatest(c.d_from, public.att_today() - 92), least(c.d_to, public.att_today())); end if;
  return to_jsonb(c);
end $$;

create or replace function public.att_setting_set(p_key text, p_value jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare old jsonb;
begin
  if not public.att_lvl('full') then perform public.att_deny(); end if;
  if p_key not in ('location', 'ot_min', 'absent_after_min', 'ramadan_schedule') then perform public.att_bad('key'); end if;
  if p_key = 'location' and coalesce(p_value #>> '{}', '') not in ('off', 'ask') then perform public.att_bad('value'); end if;
  if p_key in ('ot_min', 'absent_after_min') and (jsonb_typeof(p_value) <> 'number' or (p_value #>> '{}')::int not between 0 and 600) then perform public.att_bad('value'); end if;
  if p_key = 'ramadan_schedule' and not (p_value = 'null'::jsonb or (jsonb_typeof(p_value) = 'number' and exists (select 1 from public.att_schedules where id = (p_value #>> '{}')::int))) then perform public.att_bad('value'); end if;
  old := (select value from public.att_settings where key = p_key);
  insert into public.att_settings (key, value, updated_by) values (p_key, p_value, auth.uid())
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
  perform public.att_log('setting', null, null, jsonb_build_object('key', p_key, 'value', p_value, 'before', old));
  return p_value;
end $$;

-- the audit chain check: returns the first broken line, or null when the chain is whole
create or replace function public.att_audit_check() returns bigint language plpgsql stable security definer set search_path = public as $$
declare x record; prev text;
begin
  if not public.att_lvl('view') then perform public.att_deny(); end if;
  for x in select * from public.att_audit order by id loop
    if x.prev_hash is distinct from prev or x.hash is distinct from public.att_hash(prev, x.at, x.actor, x.action, x.emp_id, x.d, x.data) then return x.id; end if;
    prev := x.hash;
  end loop;
  return null;
end $$;

-- ---------------------------------------------------------------- row level security: read only; own records, or the attendance page
alter table public.att_settings enable row level security;
alter table public.att_emp enable row level security;
alter table public.att_schedules enable row level security;
alter table public.att_rules enable row level security;
alter table public.att_assign enable row level security;
alter table public.att_calendar enable row level security;
alter table public.att_punches enable row level security;
alter table public.att_adjust enable row level security;
alter table public.att_days enable row level security;
alter table public.att_audit enable row level security;
drop policy if exists att_settings_read on public.att_settings;
create policy att_settings_read on public.att_settings for select to authenticated using (coalesce((select public.app_role()), 'courier') <> 'courier');
drop policy if exists att_sched_read on public.att_schedules;
create policy att_sched_read on public.att_schedules for select to authenticated using (coalesce((select public.app_role()), 'courier') <> 'courier');
drop policy if exists att_rules_read on public.att_rules;
create policy att_rules_read on public.att_rules for select to authenticated using (coalesce((select public.app_role()), 'courier') <> 'courier');
drop policy if exists att_cal_read on public.att_calendar;
create policy att_cal_read on public.att_calendar for select to authenticated using (coalesce((select public.app_role()), 'courier') <> 'courier');
drop policy if exists att_emp_read on public.att_emp;
create policy att_emp_read on public.att_emp for select to authenticated using (emp_id = (select public.att_my_emp()) or (select public.att_lvl('view')));
drop policy if exists att_assign_read on public.att_assign;
create policy att_assign_read on public.att_assign for select to authenticated using (emp_id = (select public.att_my_emp()) or (select public.att_lvl('view')));
drop policy if exists att_punches_read on public.att_punches;
create policy att_punches_read on public.att_punches for select to authenticated using (emp_id = (select public.att_my_emp()) or (select public.att_lvl('view')));
drop policy if exists att_adjust_read on public.att_adjust;
create policy att_adjust_read on public.att_adjust for select to authenticated using (emp_id = (select public.att_my_emp()) or (select public.att_lvl('view')));
drop policy if exists att_days_read on public.att_days;
create policy att_days_read on public.att_days for select to authenticated using (emp_id = (select public.att_my_emp()) or (select public.att_lvl('view')));
drop policy if exists att_audit_read on public.att_audit;
create policy att_audit_read on public.att_audit for select to authenticated using ((select public.att_lvl('view')));

revoke all on public.att_settings, public.att_emp, public.att_schedules, public.att_rules, public.att_assign, public.att_calendar,
  public.att_punches, public.att_adjust, public.att_days, public.att_audit from anon;
revoke insert, update, delete, truncate on public.att_settings, public.att_emp, public.att_schedules, public.att_rules, public.att_assign, public.att_calendar,
  public.att_punches, public.att_adjust, public.att_days, public.att_audit from authenticated;
grant select on public.att_settings, public.att_emp, public.att_schedules, public.att_rules, public.att_assign, public.att_calendar,
  public.att_punches, public.att_adjust, public.att_days, public.att_audit to authenticated;

do $$ declare f text; begin
  foreach f in array array['att_no_change()', 'att_audit_chain()', 'att_today()', 'att_lvl(text)', 'att_my_emp()', 'att_name()', 'att_tracked(text)', 'att_set_num(text,int)',
    'att_log(text,text,date,jsonb)', 'att_deny(text)', 'att_bad(text)', 'att_hhmm(text)', 'att_hash(text,timestamptz,uuid,text,text,date,jsonb)', 'att_leave(text,date)', 'att_holiday(date)', 'att_rule(text,date)',
    'att_compute(text,date)', 'att_recompute(text,date,date)', 'att_nightly()', 'att_days_ok(jsonb)',
    'att_punch(text,jsonb)', 'att_me()', 'att_board(date)', 'att_people()', 'att_adjust_add(text,date,text,jsonb,text)', 'att_adjust_void(bigint,text)',
    'att_schedule_save(int,jsonb)', 'att_assign_set(text,int,int,date,text)', 'att_emp_set(text,boolean,boolean)', 'att_calendar_add(text,text,date,date)',
    'att_calendar_cancel(int,text)', 'att_setting_set(text,jsonb)', 'att_audit_check()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
  end loop;
  foreach f in array array['att_today()', 'att_lvl(text)', 'att_my_emp()', 'att_punch(text,jsonb)', 'att_me()', 'att_board(date)', 'att_people()',
    'att_adjust_add(text,date,text,jsonb,text)', 'att_adjust_void(bigint,text)', 'att_schedule_save(int,jsonb)', 'att_assign_set(text,int,int,date,text)',
    'att_emp_set(text,boolean,boolean)', 'att_calendar_add(text,text,date,date)', 'att_calendar_cancel(int,text)', 'att_setting_set(text,jsonb)', 'att_audit_check()'] loop
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------- a starting schedule HR can change, and the nightly job
insert into public.att_schedules (id, name, kind) values (1, 'الدوام الأساسي', 'normal'), (2, 'دوام رمضان', 'ramadan') on conflict (id) do nothing;
select setval(pg_get_serial_sequence('public.att_schedules', 'id'), greatest((select max(id) from public.att_schedules), 1));
insert into public.att_rules (schedule_id, valid_from, grace_min, early_min, break_min, break_paid, days) values
 (1, '2026-01-01', 15, 0, 60, false, '[{"work":true,"start":"09:00","end":"17:00"},{"work":true,"start":"09:00","end":"17:00"},{"work":true,"start":"09:00","end":"17:00"},{"work":true,"start":"09:00","end":"17:00"},{"work":true,"start":"09:00","end":"17:00"},{"work":false},{"work":false}]'),
 (2, '2026-01-01', 15, 0, 0, false, '[{"work":true,"start":"10:00","end":"16:00"},{"work":true,"start":"10:00","end":"16:00"},{"work":true,"start":"10:00","end":"16:00"},{"work":true,"start":"10:00","end":"16:00"},{"work":true,"start":"10:00","end":"16:00"},{"work":false},{"work":false}]')
on conflict (schedule_id, valid_from) do nothing;
update public.att_settings set value = '2' where key = 'ramadan_schedule' and value = 'null'::jsonb;

do $$ begin
  if exists (select 1 from cron.job where jobname = 'att-nightly') then perform cron.unschedule('att-nightly'); end if;
  perform cron.schedule('att-nightly', '35 21 * * *', 'select public.att_nightly()');   -- 00:35 Riyadh
end $$;

-- ---------------------------------------------------------------- the new page in the existing permission matrix (nothing else changes)
update public.settings set value = (
  select jsonb_object_agg(r, case when jsonb_typeof(v) <> 'object' or v ? 'attendance' then v else v || jsonb_build_object('attendance',
           case r when 'ceo' then 'full' when 'hr_manager' then 'full' when 'hr_officer' then 'edit' else 'none' end) end)
  from jsonb_each(value) as e(r, v))
where key = 'perms' and jsonb_typeof(value) = 'object';
-- ---------------------------------------------------------------- reading: one employee's month, and one day in detail (own records, or the attendance page)
create or replace function public.att_month(p_emp text, p_month date) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_emp text := coalesce(nullif(p_emp, ''), public.att_my_emp()); m1 date; m2 date;
begin
  if v_emp is null then perform public.att_bad('employee'); end if;
  if not (v_emp = public.att_my_emp() or public.att_lvl('view')) then perform public.att_deny(); end if;
  if p_month is null then perform public.att_bad('date'); end if;
  m1 := date_trunc('month', p_month)::date; m2 := (m1 + interval '1 month')::date - 1;
  if m1 <= public.att_today() and public.att_tracked(v_emp) then perform public.att_recompute(v_emp, m1, m2); end if;
  return jsonb_build_object('emp', v_emp, 'month', m1,
    'days', coalesce((select jsonb_agg(to_jsonb(x) order by x.d) from public.att_days x where x.emp_id = v_emp and x.d between m1 and m2), '[]'::jsonb),
    'punches', coalesce((select jsonb_agg(to_jsonb(x) order by x.at, x.id) from public.att_punches x where x.emp_id = v_emp and x.work_date between m1 and m2), '[]'::jsonb),
    'adjust', coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from public.att_adjust x where x.emp_id = v_emp and x.d between m1 and m2), '[]'::jsonb));
end $$;
create or replace function public.att_day(p_emp text, p_d date) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_emp text := coalesce(nullif(p_emp, ''), public.att_my_emp()); dy public.att_days;
begin
  if v_emp is null then perform public.att_bad('employee'); end if;
  if not (v_emp = public.att_my_emp() or public.att_lvl('view')) then perform public.att_deny(); end if;
  if p_d is null or p_d > public.att_today() then perform public.att_bad('date'); end if;
  if public.att_tracked(v_emp) then dy := public.att_compute(v_emp, p_d); else select * into dy from public.att_days where emp_id = v_emp and d = p_d; end if;
  return jsonb_build_object('emp', (select jsonb_build_object('id', e.id, 'name', e.data->>'name', 'dept', e.data->>'dept', 'job', e.data->>'job') from public.employees e where e.id = v_emp),
    'day', to_jsonb(dy), 'own', v_emp = public.att_my_emp(),
    'punches', coalesce((select jsonb_agg(to_jsonb(x) order by x.at, x.id) from public.att_punches x where x.emp_id = v_emp and x.work_date = p_d), '[]'::jsonb),
    'adjust', coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from public.att_adjust x where x.emp_id = v_emp and x.d = p_d), '[]'::jsonb));
end $$;
-- the last lines of the audit log, for HR
create or replace function public.att_audit_list(p_limit int default 50) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.att_lvl('view') then perform public.att_deny(); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'at', a.at, 'actor_name', a.actor_name, 'action', a.action, 'emp_id', a.emp_id,
      'emp_name', (select e.data->>'name' from public.employees e where e.id = a.emp_id), 'd', a.d, 'reason', a.data->>'reason', 'kind', a.data->>'kind',
      'value', a.data->'value', 'key', a.data->>'key') order by a.id desc)
    from (select * from public.att_audit order by id desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) a), '[]'::jsonb);
end $$;
revoke all on function public.att_month(text,date), public.att_day(text,date), public.att_audit_list(int) from public, anon;
grant execute on function public.att_month(text,date), public.att_day(text,date), public.att_audit_list(int) to authenticated;
