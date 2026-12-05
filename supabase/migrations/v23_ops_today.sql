-- =====================================================================
-- v23: operations page notes (the yellow and red marks on the operations review)
--   * hs_ops_meta(d1, d2)  per courier: month-to-date orders (monthly target), revenue rank (amounts only for money roles),
--                          quality this month and last month (at-risk list), app shift hours (matched against HungerStation hours),
--                          and the violations of the range with their follow-up state
--   * ops_today()          now from the app (shift started / not started / on leave / location silent 30+ min)
--                          and the latest HungerStation day up to yesterday (no-shows, lost hours, app vs HungerStation hours)
--   * hs_follow            violation follow-up; only the operations manager closes one (hs_follow_close)
--   * cash over 500 SAR    after a wallet upload each courier above the limit gets a notice in the app inbox (once per report day);
--                          hs_cash_over() lists them for the operations manager and finance in the dashboard alerts
-- =====================================================================
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind = any (array['circular', 'admin', 'general', 'task_new', 'task_update', 'schedule', 'loc_stale', 'cash_limit']));

create or replace function public.hs_cash_limit() returns numeric language sql immutable as $$ select 500::numeric $$;
create or replace function public.ops_today_date() returns date language sql stable as $$ select (now() at time zone 'Asia/Riyadh')::date $$;

/* app shift hours of one rider number, per Riyadh day (test shifts left out) */
create or replace function public.hs_app_hours(d1 date, d2 date)
returns table (rider_id text, d date, h numeric) language sql stable security definer set search_path = public as $$
  select nullif(btrim(e.data->>'rider'), ''), (sh.started_at at time zone 'Asia/Riyadh')::date,
         round(sum(extract(epoch from coalesce(sh.ended_at, now()) - sh.started_at) / 3600)::numeric, 2)
  from public.shifts sh
  join public.profiles p on p.id = sh.user_id
  join public.employees e on e.id = coalesce(sh.emp_id, p.emp_id)
  where not coalesce(sh.is_test, false) and nullif(btrim(e.data->>'rider'), '') is not null
    and (sh.started_at at time zone 'Asia/Riyadh')::date between d1 and d2
  group by 1, 2 $$;
revoke all on function public.hs_app_hours(date, date) from public, anon, authenticated;

/* ---------- violation follow-up ---------- */
create table if not exists public.hs_follow (
  rider_id text not null, rep_date date not null, k text not null default '',
  note text, closed_by uuid, closed_name text, closed_at timestamptz not null default now(),
  primary key (rider_id, rep_date, k)
);
alter table public.hs_follow enable row level security;
revoke all on public.hs_follow from anon, authenticated;
grant select on public.hs_follow to authenticated;
drop policy if exists hs_follow_read on public.hs_follow;
create policy hs_follow_read on public.hs_follow for select to authenticated using ((select public.hs_all()));

create or replace function public.hs_follow_close(p_rider text, p_date date, p_k text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.app_role() is distinct from 'ops_manager' then raise exception 'only the operations manager closes' using errcode = '42501'; end if;
  if not exists (select 1 from public.hs_reports where kind = 'actions' and rider_id = p_rider and rep_date = p_date and k = coalesce(p_k, '')) then
    raise exception 'no such violation' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_note, ''))) = 0 then raise exception 'note required' using errcode = '22023'; end if;
  insert into public.hs_follow (rider_id, rep_date, k, note, closed_by, closed_name)
  values (p_rider, p_date, coalesce(p_k, ''), left(btrim(p_note), 500), auth.uid(), (select name from public.profiles where id = auth.uid()))
  on conflict do nothing;
  if not found then raise exception 'already closed' using errcode = '22023'; end if;
  insert into public.audit_log (user_id, user_name, role, tbl, row_id, action, fields)
  values (auth.uid(), (select name from public.profiles where id = auth.uid()), public.app_role(), 'hs_follow', p_rider || ' ' || p_date, 'close', array[coalesce(p_k, '')]);
end $$;
revoke all on function public.hs_follow_close(text, date, text, text) from public, anon;
grant execute on function public.hs_follow_close(text, date, text, text) to authenticated;

/* ---------- extra numbers for the operations page ---------- */
create or replace function public.hs_ops_meta(d1 date, d2 date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare money boolean; rt jsonb; ms date := date_trunc('month', d2)::date; res jsonb;
begin
  if public.app_role() is null or not public.hs_all() or d2 - d1 > 400 then return null; end if;
  money := public.hs_money();
  rt := coalesce((select value from public.settings where key = 'rates'), '{}'::jsonb);
  with
  perf as (select rider_id, sum(hs_n(data, 'completed_deliveries')) completed from public.hs_reports where kind = 'perf' and rep_date between d1 and d2 group by rider_id),
  dist as (select rider_id, sum(hs_n(data, 'payable_km')) km_pay, sum(hs_n(data, 'completed_deliveries')) km_orders from public.hs_reports where kind = 'distance' and rep_date between d1 and d2 group by rider_id),
  seg as (select distinct on (rider_id) rider_id, data->>'segment' segment from public.hs_reports where kind = 'quality' and rep_date between d1 and d2 order by rider_id, rep_date desc),
  mtd as (select rider_id, sum(hs_n(data, 'completed_deliveries')) mtd, count(distinct rep_date) mdays from public.hs_reports where kind = 'perf' and rep_date between ms and d2 group by rider_id),
  ids as (select rider_id from perf union select rider_id from dist union select rider_id from mtd),
  rev as (
    select ids.rider_id, coalesce(perf.completed, dist.km_orders, 0) * coalesce((rt->>'order')::numeric, 8)
         + coalesce(dist.km_pay, 0) * coalesce((rt->>'km')::numeric, 1.15)
         + coalesce(perf.completed, dist.km_orders, 0) * coalesce(case seg.segment when 'A' then coalesce((rt->>'segA')::numeric, 2.75) when 'B' then coalesce((rt->>'segB')::numeric, 2.25)
              when 'C' then coalesce((rt->>'segC')::numeric, 1.75) when 'D' then coalesce((rt->>'segD')::numeric, 1.25) when 'F' then coalesce((rt->>'segF')::numeric, 0) end, 0) rev
    from ids left join perf using (rider_id) left join dist using (rider_id) left join seg using (rider_id)),
  ranked as (select rider_id, round(rev, 2) rev, rank() over (order by rev desc) rk from rev),
  /* quality: the newest report of each month, then this month and the one before */
  qm as (select distinct on (rider_id, mon) rider_id, mon, rep_date, data
         from (select rider_id, coalesce(nullif(data->>'month', ''), to_char(rep_date, 'YYYY-MM')) mon, rep_date, data from public.hs_reports where kind = 'quality' and rep_date <= d2) z
         order by rider_id, mon, rep_date desc),
  qr as (select *, row_number() over (partition by rider_id order by rep_date desc) rn from qm),
  qj as (select rider_id, jsonb_strip_nulls(jsonb_build_object('mon', mon, 'at', rep_date, 'segment', data->>'segment', 'dq', hs_n(data, 'final_delivery_quality_score'),
           'ontime', hs_n(data, 'on_time_delivery_score'), 'gross', hs_n(data, 'gross_orders'), 'done', hs_n(data, 'completed_orders'), 'failed', hs_n(data, 'failed_orders_by_rider'))) j, rn from qr where rn <= 2),
  app as (select rider_id, sum(h) app_h, jsonb_object_agg(d, h) app_days from public.hs_app_hours(d1, d2) group by rider_id),
  allr as (select rider_id from ids union select rider_id from qj union select rider_id from app)
  select jsonb_build_object(
    'riders', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('rider', a.rider_id, 'mtd', m.mtd, 'mdays', m.mdays, 'rank', rk.rk,
                 'rev', case when money then rk.rev end, 'q', (select j from qj where qj.rider_id = a.rider_id and rn = 1), 'qp', (select j from qj where qj.rider_id = a.rider_id and rn = 2),
                 'app_h', app.app_h, 'app_days', app.app_days)))
              from allr a left join mtd m using (rider_id) left join ranked rk using (rider_id) left join app using (rider_id)), '[]'::jsonb),
    'viol', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('r', x.rider_id, 'd', x.rep_date, 'k', x.k, 'i', coalesce(x.data->>'issue_ar', x.data->>'issue'),
                 'a', coalesce(x.data->>'required_action_ar', x.data->>'required_action'), 'closed', f.closed_at, 'by', f.closed_name, 'note', f.note)) order by f.closed_at is not null, x.rep_date desc, x.rider_id)
              from public.hs_reports x left join public.hs_follow f on f.rider_id = x.rider_id and f.rep_date = x.rep_date and f.k = x.k
              where x.kind = 'actions' and x.rep_date between d1 and d2), '[]'::jsonb),
    'month_from', ms, 'money', money)
  into res;
  return res;
end $$;
revoke all on function public.hs_ops_meta(date, date) from public, anon;
grant execute on function public.hs_ops_meta(date, date) to authenticated;

/* ---------- the "today" screen ---------- */
create or replace function public.ops_today()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare td date := public.ops_today_date(); hd date; res jsonb;
begin
  if public.app_role() is null or not public.hs_all() then return null; end if;
  select max(rep_date) into hd from public.hs_reports where kind = 'perf' and rep_date < td;
  with c as (
    select p.id uid, p.name pname, p.emp_id, e.data->>'name' ename, nullif(btrim(e.data->>'rider'), '') rider
    from public.profiles p left join public.employees e on e.id = p.emp_id
    where p.role = 'courier' and p.status = 'active'),
  sh as (select distinct on (user_id) user_id, id, status, started_at, ended_at from public.shifts
         where not coalesce(is_test, false) and (status = 'active' or (started_at at time zone 'Asia/Riyadh')::date = td)
         order by user_id, (status = 'active') desc, started_at desc),
  lv as (select distinct coalesce(nullif(r.emp_id, ''), nullif(r.data->>'empId', '')) emp_id, r.created_by from public.requests r
         where r.data->>'type' = 'leave' and r.data->>'status' = 'approved'
           and td between (r.data->>'fromDate')::date and coalesce(nullif(r.data->>'to', ''), r.data->>'fromDate')::date),
  loc as (select user_id, max(updated_at) at from public.courier_locations group by user_id),
  hs as (select rider_id, sum(hs_n(data, 'no_shows')) no_shows, sum(hs_n(data, 'lost_hours')) lost_h, sum(hs_n(data, 'actual_working_hours')) actual_h,
                sum(hs_n(data, 'planned_working_hours')) planned_h, sum(hs_n(data, 'completed_deliveries')) completed
         from public.hs_reports where kind = 'perf' and rep_date = hd group by rider_id),
  ap as (select rider_id, sum(h) app_h from public.hs_app_hours(hd, hd) group by rider_id)
  select jsonb_build_object('today', td, 'hs_date', hd, 'now', now(),
    'couriers', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('uid', c.uid, 'emp', c.emp_id, 'name', coalesce(c.ename, c.pname), 'rider', c.rider,
        'shift', sh.status, 'started', sh.started_at, 'ended', sh.ended_at,
        'leave', exists (select 1 from lv where (lv.emp_id is not null and lv.emp_id = c.emp_id) or lv.created_by = c.uid),
        'loc_at', loc.at,
        'silent', case when sh.status = 'active' then floor(extract(epoch from now() - coalesce(loc.at, sh.started_at)) / 60)::int end))
        order by coalesce(c.ename, c.pname))
      from c left join sh on sh.user_id = c.uid left join loc on loc.user_id = c.uid), '[]'::jsonb),
    'hs', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('rider', h.rider_id, 'no_shows', h.no_shows, 'lost_h', h.lost_h, 'actual_h', h.actual_h,
        'planned_h', h.planned_h, 'completed', h.completed, 'app_h', ap.app_h)) order by h.rider_id)
      from hs h left join ap using (rider_id)), '[]'::jsonb))
  into res;
  return res;
end $$;
revoke all on function public.ops_today() from public, anon;
grant execute on function public.ops_today() to authenticated;

/* ---------- cash held above the limit ---------- */
create or replace function public.hs_cash_over()
returns jsonb language sql stable security definer set search_path = public as $$
  select case when public.app_role() is null or not public.hs_all() then null else coalesce((
    select jsonb_agg(jsonb_build_object('rider', rider_id, 'wallet', w, 'd', rep_date) order by w desc)
    from (select distinct on (rider_id) rider_id, hs_n(data, 'current_wallet') w, rep_date from public.hs_reports where kind = 'wallet' order by rider_id, rep_date desc) z
    where w > public.hs_cash_limit()), '[]'::jsonb) end $$;
revoke all on function public.hs_cash_over() from public, anon;
grant execute on function public.hs_cash_over() to authenticated;

/* one inbox notice per courier above the limit for the newest wallet day just uploaded (re-uploading the same day sends nothing new) */
create or replace function public.hs_cash_notify(p_date date)
returns int language plpgsql security definer set search_path = public as $$
declare x record; nid uuid; n int := 0; lim numeric := public.hs_cash_limit();
begin
  for x in select r.rider_id, hs_n(r.data, 'current_wallet') w from public.hs_reports r
           where r.kind = 'wallet' and r.rep_date = p_date and hs_n(r.data, 'current_wallet') > lim
             and not exists (select 1 from public.hs_reports n where n.kind = 'wallet' and n.rider_id = r.rider_id and n.rep_date > p_date) loop
    continue when exists (select 1 from public.notifications where kind = 'cash_limit' and meta->>'key' = x.rider_id || ':' || p_date);
    continue when not exists (select 1 from public.profiles p join public.employees e on e.id = p.emp_id
                              where p.status = 'active' and nullif(btrim(e.data->>'rider'), '') = x.rider_id);
    insert into public.notifications (kind, title, body, audience, sender_name, target_count, meta)
    values ('cash_limit', 'سلّم النقد · Hand in the cash',
            'رصيد المحفظة النقدية لديك ' || round(x.w, 2) || ' ريال حسب تقرير هنقرستيشن بتاريخ ' || p_date || '، وهو أعلى من الحد ' || lim || ' ريال. سلّم النقد للمالية في أقرب وقت.' || E'\n\n' ||
            'Your cash wallet is ' || round(x.w, 2) || ' SAR in the HungerStation report of ' || p_date || ', above the ' || lim || ' SAR limit. Hand the cash to finance as soon as you can.',
            'one', 'النظام · System', 0, jsonb_build_object('key', x.rider_id || ':' || p_date, 'rider', x.rider_id, 'wallet', x.w, 'd', p_date, 'limit', lim))
    returning id into nid;
    insert into public.notification_recipients (notification_id, user_id)
    select nid, p.id from public.profiles p join public.employees e on e.id = p.emp_id
    where p.status = 'active' and nullif(btrim(e.data->>'rider'), '') = x.rider_id;
    update public.notifications set target_count = (select count(*) from public.notification_recipients where notification_id = nid) where id = nid;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.hs_cash_notify(date) from public, anon, authenticated;

