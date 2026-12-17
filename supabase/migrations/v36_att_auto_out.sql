-- v36: automatic check-out at the end of the shift.
-- An employee still checked in when the shift ends gets an automatic "out" at the shift's end time (marked auto).
-- If he really leaves later and checks out himself, his own check-out replaces the automatic one.
alter table public.att_punches add column if not exists auto boolean not null default false;
alter table public.att_days add column if not exists auto_out boolean not null default false;

create or replace function public.att_compute(p_emp text, p_d date)
 returns att_days language plpgsql security definer set search_path to 'public' as $function$
declare
  r jsonb; v_today date := public.att_today(); s_start timestamptz; s_end timestamptz; ins timestamptz[] := '{}'; outs timestamptz[] := '{}'; aut boolean[] := '{}';
  p record; a record; n int; i int; worked int := 0; net int := 0; expd int := 0; late int := 0; early int := 0; ot int := 0;
  v_status text; man text; hol text; lv text; is_open boolean := false; miss boolean := false; adj boolean := false; v_auto boolean := false;
  absent_after int := public.att_set_num('absent_after_min', 60); v_otmin int := public.att_set_num('ot_min', 15); res public.att_days;
  f_in timestamptz; l_out timestamptz;
begin
  r := public.att_rule(p_emp, p_d);
  if r is not null and coalesce((r->>'work')::boolean, false) and public.att_hhmm(r->>'start') and public.att_hhmm(r->>'end') then
    s_start := (p_d + (r->>'start')::time) at time zone 'Asia/Riyadh';
    s_end := (p_d + (r->>'end')::time) at time zone 'Asia/Riyadh';
    if s_end <= s_start then s_end := s_end + interval '1 day'; end if;
  end if;
  for p in select kind, at, auto from public.att_punches where emp_id = p_emp and work_date = p_d order by at, id loop
    if p.kind = 'in' then ins := ins || p.at; outs := outs || null::timestamptz; aut := aut || false;
    else
      n := coalesce(array_length(ins, 1), 0);
      -- the employee's own check-out replaces an automatic one
      if n > 0 and (outs[n] is null or (aut[n] and not p.auto)) then outs[n] := p.at; aut[n] := p.auto; end if;
    end if;
  end loop;
  for a in select x.* from public.att_adjust x where x.emp_id = p_emp and x.d = p_d and x.kind <> 'void'
             and not exists (select 1 from public.att_adjust v where v.kind = 'void' and v.emp_id = p_emp and (v.value->>'id')::bigint = x.id)
           order by case x.kind when 'set_in' then 1 when 'set_out' then 2 else 3 end, x.id loop
    adj := true;
    if a.kind = 'set_in' then
      if coalesce(array_length(ins, 1), 0) > 0 then ins[1] := (a.value->>'at')::timestamptz; else ins := array[(a.value->>'at')::timestamptz]; outs := array[null::timestamptz]; aut := array[false]; end if;
    elsif a.kind = 'set_out' then
      n := coalesce(array_length(ins, 1), 0); if n > 0 then outs[n] := (a.value->>'at')::timestamptz; aut[n] := false; end if;
    elsif a.kind = 'status' then
      man := nullif(a.value->>'status', 'clear');
    end if;
  end loop;
  n := coalesce(array_length(ins, 1), 0);
  for i in 1..n loop
    if outs[i] is not null and outs[i] > ins[i] then worked := worked + (extract(epoch from outs[i] - ins[i]) / 60)::int; end if;
  end loop;
  if n > 0 then f_in := ins[1]; l_out := outs[n]; is_open := outs[n] is null; v_auto := outs[n] is not null and coalesce(aut[n], false); end if;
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
  if v_status = 'present' and s_start is not null then
    if f_in > s_start + make_interval(mins => coalesce((r->>'grace')::int, 0)) then late := (extract(epoch from f_in - s_start) / 60)::int; end if;
    if l_out is not null and l_out < s_end - make_interval(mins => coalesce((r->>'early')::int, 0)) then early := (extract(epoch from s_end - l_out) / 60)::int; end if;
    if net - expd >= v_otmin then ot := net - expd; end if;
  elsif v_status in ('holiday', 'rest') or (v_status = 'present' and s_start is null and r is not null) then
    ot := net;
  end if;
  if v_status = 'mission' then net := greatest(net, expd); end if;
  miss := is_open and (p_d < v_today or (s_end is not null and now() > s_end + interval '4 hours'));
  insert into public.att_days as t (emp_id, d, status, sched, first_in, last_out, worked_min, expected_min, late_min, early_min, ot_min, open, missing_out, leave_kind, holiday, adjusted, final, computed_at, auto_out)
  values (p_emp, p_d, v_status, r, f_in, l_out, net, expd, late, early, ot, is_open and not miss, miss, lv, hol, adj, p_d < v_today, now(), v_auto)
  on conflict (emp_id, d) do update set status = excluded.status, sched = excluded.sched, first_in = excluded.first_in, last_out = excluded.last_out,
    worked_min = excluded.worked_min, expected_min = excluded.expected_min, late_min = excluded.late_min, early_min = excluded.early_min,
    ot_min = excluded.ot_min, open = excluded.open, missing_out = excluded.missing_out, leave_kind = excluded.leave_kind, holiday = excluded.holiday,
    adjusted = excluded.adjusted, final = excluded.final, computed_at = excluded.computed_at, auto_out = excluded.auto_out
  returning * into res;
  return res;
end $function$;

-- every 5 minutes: whoever is still checked in after his shift ended gets an automatic check-out at the shift's end time
create or replace function public.att_autoclose()
 returns integer language plpgsql security definer set search_path to 'public' as $function$
declare x record; r jsonb; s_start timestamptz; s_end timestamptz; k int := 0;
begin
  for x in select distinct on (emp_id) * from public.att_punches where work_date >= public.att_today() - 2 order by emp_id, at desc, id desc loop
    continue when x.kind <> 'in' or not public.att_tracked(x.emp_id);
    r := public.att_rule(x.emp_id, x.work_date);
    continue when r is null or not coalesce((r->>'work')::boolean, false) or not public.att_hhmm(r->>'start') or not public.att_hhmm(r->>'end');
    s_start := (x.work_date + (r->>'start')::time) at time zone 'Asia/Riyadh';
    s_end := (x.work_date + (r->>'end')::time) at time zone 'Asia/Riyadh';
    if s_end <= s_start then s_end := s_end + interval '1 day'; end if;
    -- checked in after the shift ended (extra work): left as it is
    continue when now() < s_end or x.at >= s_end;
    insert into public.att_punches (emp_id, user_id, kind, at, work_date, loc, device, auto)
    values (x.emp_id, x.user_id, 'out', s_end, x.work_date, 'off', 'auto', true);
    perform public.att_compute(x.emp_id, x.work_date);
    perform public.att_log('auto_out', x.emp_id, x.work_date, jsonb_build_object('at', s_end));
    k := k + 1;
  end loop;
  return k;
end $function$;
revoke all on function public.att_autoclose() from public, anon, authenticated;

-- a check-out by the employee is accepted after an automatic one (it replaces it)
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.att_punch(text,jsonb)'::regprocedure);
  n := replace(d, $a$if p_kind = 'out' and (lastp.id is null or lastp.kind = 'out') then perform public.att_bad('not_open'); end if;$a$,
                  $b$if p_kind = 'out' and (lastp.id is null or (lastp.kind = 'out' and not lastp.auto)) then perform public.att_bad('not_open'); end if;$b$);
  if n = d then raise exception 'att_punch: rule not found'; end if;
  execute n;
  -- att_me also tells the page about a recent automatic check-out
  d := pg_get_functiondef('public.att_me()'::regprocedure);
  n := replace(d, $a$'open', case when op.kind = 'in' then to_jsonb(op) end,$a$,
                  $b$'open', case when op.kind = 'in' then to_jsonb(op) end, 'auto', case when op.kind = 'out' and op.auto and op.at > now() - interval '16 hours' then to_jsonb(op) end,$b$);
  if n = d then raise exception 'att_me: open not found'; end if;
  execute n;
end $$;

select cron.schedule('att-autoclose', '*/5 * * * *', $$select public.att_autoclose()$$);
