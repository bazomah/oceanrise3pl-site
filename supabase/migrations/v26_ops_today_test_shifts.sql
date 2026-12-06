-- v26: the "today" screen and the app hours count every shift the live map shows, test shifts included (marked as test),
-- the silent-location minutes count from the shift start when the last location is older than the shift,
-- and anyone with a running shift is listed even if his account is not a courier account.
create or replace function public.hs_app_hours(d1 date, d2 date)
returns table (rider_id text, d date, h numeric) language sql stable security definer set search_path = public as $$
  select nullif(btrim(e.data->>'rider'), ''), (sh.started_at at time zone 'Asia/Riyadh')::date,
         round(sum(extract(epoch from coalesce(sh.ended_at, now()) - sh.started_at) / 3600)::numeric, 2)
  from public.shifts sh
  join public.profiles p on p.id = sh.user_id
  join public.employees e on e.id = coalesce(nullif(sh.emp_id, ''), p.emp_id)
  where nullif(btrim(e.data->>'rider'), '') is not null
    and (sh.started_at at time zone 'Asia/Riyadh')::date between d1 and d2
  group by 1, 2 $$;
revoke all on function public.hs_app_hours(date, date) from public, anon, authenticated;

create or replace function public.ops_today()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare td date := public.ops_today_date(); hd date; res jsonb;
begin
  if public.app_role() is null or not public.hs_all() then return null; end if;
  select max(rep_date) into hd from public.hs_reports where kind = 'perf' and rep_date < td;
  with sh as (select distinct on (user_id) user_id, id, status, started_at, ended_at, is_test, emp_id from public.shifts
         where status = 'active' or (started_at at time zone 'Asia/Riyadh')::date = td
         order by user_id, (status = 'active') desc, started_at desc),
  c as (
    select p.id uid, p.name pname, coalesce(nullif(p.emp_id, ''), sh.emp_id) emp_id
    from public.profiles p left join sh on sh.user_id = p.id
    where p.status = 'active' and (p.role = 'courier' or sh.status = 'active')),
  c2 as (select c.*, e.data->>'name' ename, nullif(btrim(e.data->>'rider'), '') rider from c left join public.employees e on e.id = c.emp_id),
  lv as (select distinct coalesce(nullif(r.emp_id, ''), nullif(r.data->>'empId', '')) emp_id, r.created_by from public.requests r
         where r.data->>'type' = 'leave' and r.data->>'status' = 'approved'
           and td between (r.data->>'fromDate')::date and coalesce(nullif(r.data->>'to', ''), r.data->>'fromDate')::date),
  loc as (select user_id, max(updated_at) at from public.courier_locations group by user_id),
  hs as (select rider_id, sum(hs_n(data, 'no_shows')) no_shows, sum(hs_n(data, 'lost_hours')) lost_h, sum(hs_n(data, 'actual_working_hours')) actual_h,
                sum(hs_n(data, 'planned_working_hours')) planned_h, sum(hs_n(data, 'completed_deliveries')) completed
         from public.hs_reports where kind = 'perf' and rep_date = hd group by rider_id),
  ap as (select rider_id, sum(h) app_h from public.hs_app_hours(hd, hd) group by rider_id)
  select jsonb_build_object('today', td, 'hs_date', hd, 'now', now(),
    'couriers', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('uid', c2.uid, 'emp', c2.emp_id, 'name', coalesce(c2.ename, c2.pname), 'rider', c2.rider,
        'shift', sh.status, 'started', sh.started_at, 'ended', sh.ended_at, 'test', case when sh.is_test then true end,
        'leave', exists (select 1 from lv where (lv.emp_id is not null and lv.emp_id = c2.emp_id) or lv.created_by = c2.uid),
        'loc_at', loc.at,
        'silent', case when sh.status = 'active' then floor(extract(epoch from now() - greatest(coalesce(loc.at, sh.started_at), sh.started_at)) / 60)::int end))
        order by coalesce(c2.ename, c2.pname))
      from c2 left join sh on sh.user_id = c2.uid left join loc on loc.user_id = c2.uid), '[]'::jsonb),
    'hs', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('rider', h.rider_id, 'no_shows', h.no_shows, 'lost_h', h.lost_h, 'actual_h', h.actual_h,
        'planned_h', h.planned_h, 'completed', h.completed, 'app_h', ap.app_h)) order by h.rider_id)
      from hs h left join ap using (rider_id)), '[]'::jsonb))
  into res;
  return res;
end $$;
