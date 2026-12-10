-- v28: hotspots. No city grid: the places come from where couriers actually wait.
--  1. stops: in an ended shift, the courier stays within 60 m for 2 to 20 minutes (pickup at a restaurant or a drop-off).
--  2. hotspots: stops of the last 28 days within 250 m of each other become one hotspot, scored per time of day.
--  3. a courier sees only hotspots with at least 10 stops from at least 2 couriers (test shifts: 2 stops, 1 courier, marked test).
--  Couriers never see names or other couriers' positions; staff see the coverage of each courier.

create table if not exists public.loc_stops (
  id bigserial primary key,
  shift_id uuid not null, user_id uuid not null, emp_id text, is_test boolean not null default false,
  lat double precision not null, lng double precision not null,
  started_at timestamptz not null, ended_at timestamptz not null,
  d date not null, band text not null,
  unique (shift_id, started_at));
create index if not exists loc_stops_d on public.loc_stops (d);
alter table public.loc_stops enable row level security;
revoke all on public.loc_stops from anon, authenticated;

create table if not exists public.hotspots (
  scope text not null,              -- 'real' (no test shifts) or 'all'
  id integer not null,
  lat double precision not null, lng double precision not null, radius integer not null,
  stops integer not null, couriers integer not null, days integer not null,
  bands jsonb not null,             -- stops per time band
  prod numeric,                     -- HungerStation orders per hour of the couriers on the days they stopped here
  test_only boolean not null,
  updated_at timestamptz not null default now(),
  primary key (scope, id));
alter table public.hotspots enable row level security;
revoke all on public.hotspots from anon, authenticated;

alter table public.shifts add column if not exists stops_done boolean not null default false;

create or replace function public.geo_m(a_lat double precision, a_lng double precision, b_lat double precision, b_lng double precision)
returns double precision language sql immutable as $$
  select 2 * 6371000 * asin(sqrt(power(sin(radians(b_lat - a_lat) / 2), 2)
       + cos(radians(a_lat)) * cos(radians(b_lat)) * power(sin(radians(b_lng - a_lng) / 2), 2))) $$;

create or replace function public.hot_band(ts timestamptz) returns text language sql immutable as $$
  select case when h < 6 then 'late' when h < 11 then 'morning' when h < 16 then 'lunch' when h < 19 then 'afternoon' else 'dinner' end
  from (select extract(hour from ts at time zone 'Asia/Riyadh')::int h) x $$;

-- stops of one shift
create or replace function public.loc_detect_stops(p_shift uuid) returns integer
language plpgsql security definer set search_path to 'public' as $$
declare s public.shifts; p record; g_lat double precision; g_lng double precision; g_n integer := 0; g_t0 timestamptz; g_t1 timestamptz; n integer := 0;
begin
  select * into s from public.shifts where id = p_shift;
  if s.id is null then return 0; end if;
  for p in select lat, lng, at from public.location_log where shift_id = p_shift and coalesce(acc, 0) <= 100 order by at loop
    if g_n > 0 and public.geo_m(g_lat, g_lng, p.lat, p.lng) <= 60 and p.at - g_t1 <= interval '4 minutes' then
      g_lat := (g_lat * g_n + p.lat) / (g_n + 1); g_lng := (g_lng * g_n + p.lng) / (g_n + 1); g_n := g_n + 1; g_t1 := p.at;
    else
      if g_n >= 2 and g_t1 - g_t0 between interval '2 minutes' and interval '20 minutes' then
        insert into public.loc_stops (shift_id, user_id, emp_id, is_test, lat, lng, started_at, ended_at, d, band)
        values (s.id, s.user_id, s.emp_id, s.is_test, g_lat, g_lng, g_t0, g_t1, (g_t0 at time zone 'Asia/Riyadh')::date, public.hot_band(g_t0))
        on conflict do nothing; n := n + 1;
      end if;
      g_lat := p.lat; g_lng := p.lng; g_n := 1; g_t0 := p.at; g_t1 := p.at;
    end if;
  end loop;
  if g_n >= 2 and g_t1 - g_t0 between interval '2 minutes' and interval '20 minutes' then
    insert into public.loc_stops (shift_id, user_id, emp_id, is_test, lat, lng, started_at, ended_at, d, band)
    values (s.id, s.user_id, s.emp_id, s.is_test, g_lat, g_lng, g_t0, g_t1, (g_t0 at time zone 'Asia/Riyadh')::date, public.hot_band(g_t0))
    on conflict do nothing; n := n + 1;
  end if;
  update public.shifts set stops_done = true where id = p_shift;
  return n;
end $$;

-- rebuild the hotspots from the stops of the last 28 days
create or replace function public.hotspots_rebuild() returns integer
language plpgsql security definer set search_path to 'public' as $$
declare sc text; st record; cr record; best integer; bestd double precision; dd double precision; nid integer; total integer := 0;
begin
  for sc in select unnest(array['real', 'all']) loop
    create temp table if not exists _hs_c (id integer primary key, lat double precision, lng double precision, n integer) on commit drop;
    create temp table if not exists _hs_m (stop_id bigint primary key, cid integer) on commit drop;
    truncate _hs_c; truncate _hs_m; nid := 0;
    -- densest stops first, so a hotspot centres on the busy place and not on its edge
    for st in
      select s.id, s.lat, s.lng from public.loc_stops s
      where s.d >= (now() at time zone 'Asia/Riyadh')::date - 28 and (sc = 'all' or not s.is_test)
      order by (select count(*) from public.loc_stops o where o.d >= (now() at time zone 'Asia/Riyadh')::date - 28 and (sc = 'all' or not o.is_test)
                 and abs(o.lat - s.lat) < 0.003 and abs(o.lng - s.lng) < 0.003 and public.geo_m(s.lat, s.lng, o.lat, o.lng) <= 250) desc, s.id
    loop
      best := null; bestd := 1e9;
      for cr in select * from _hs_c where abs(lat - st.lat) < 0.003 and abs(lng - st.lng) < 0.003 loop
        dd := public.geo_m(cr.lat, cr.lng, st.lat, st.lng);
        if dd <= 250 and dd < bestd then best := cr.id; bestd := dd; end if;
      end loop;
      if best is null then nid := nid + 1; insert into _hs_c values (nid, st.lat, st.lng, 1); best := nid;
      else update _hs_c set lat = (lat * n + st.lat) / (n + 1), lng = (lng * n + st.lng) / (n + 1), n = n + 1 where id = best; end if;
      insert into _hs_m values (st.id, best);
    end loop;
    delete from public.hotspots where scope = sc;
    insert into public.hotspots (scope, id, lat, lng, radius, stops, couriers, days, bands, prod, test_only)
    select sc, c.id, c.lat, c.lng,
           greatest(120, least(300, (select ceil(max(public.geo_m(c.lat, c.lng, s.lat, s.lng)))::int from _hs_m m join public.loc_stops s on s.id = m.stop_id where m.cid = c.id))),
           count(*), count(distinct s.user_id), count(distinct s.d),
           (select jsonb_object_agg(b, k) from (select s2.band b, count(*) k from _hs_m m2 join public.loc_stops s2 on s2.id = m2.stop_id where m2.cid = c.id group by s2.band) x),
           (select round(avg(o.v)::numeric, 2) from (
              select distinct on (e.data->>'rider', s3.d) public.hs_n(h.data, 'completed_deliveries') / nullif(public.hs_n(h.data, 'actual_working_hours'), 0) v
              from _hs_m m3 join public.loc_stops s3 on s3.id = m3.stop_id
              join public.employees e on e.id = s3.emp_id
              join public.hs_reports h on h.kind = 'perf' and h.rep_date = s3.d and h.rider_id = nullif(btrim(e.data->>'rider'), '')
              where m3.cid = c.id) o where o.v is not null),
           bool_and(s.is_test)
    from _hs_c c join _hs_m m on m.cid = c.id join public.loc_stops s on s.id = m.stop_id
    group by c.id, c.lat, c.lng;
    get diagnostics nid = row_count; total := total + nid;
  end loop;
  return total;
end $$;

create or replace function public.hotspots_run() returns integer
language plpgsql security definer set search_path to 'public' as $$
declare r record;
begin
  for r in select id from public.shifts where status = 'ended' and not stops_done order by ended_at limit 500 loop
    perform public.loc_detect_stops(r.id);
  end loop;
  delete from public.loc_stops where d < (now() at time zone 'Asia/Riyadh')::date - 90;
  return public.hotspots_rebuild();
end $$;

-- level of a hotspot within its scope and time band: strong = at least 60% of the busiest one in that band
create or replace function public.hotspots_rows(p_scope text, p_band text)
returns table (id integer, lat double precision, lng double precision, radius integer, stops integer, band_stops integer, couriers integer, days integer,
               prod numeric, test_only boolean, eligible boolean, level text, bands jsonb, updated_at timestamptz)
language sql stable security definer set search_path to 'public' as $$
  with h as (
    select h.*, coalesce((h.bands ->> p_band)::int, 0) bs,
           case when h.test_only then h.stops >= 2 else h.stops >= 10 and h.couriers >= 2 end ok
    from public.hotspots h where h.scope = p_scope),
  r as (select h.*, max(bs) over (partition by ok) mx from h)
  select id, lat, lng, radius, stops, bs, couriers, days, prod, test_only, ok,
         case when bs = 0 then 'none' when bs >= 0.6 * mx then 'high' else 'mid' end, bands, updated_at
  from r order by bs desc, stops desc $$;
revoke all on function public.hotspots_rows(text, text) from public, anon, authenticated;

-- staff (who can open the live tracking page)
create or replace function public.hotspots_staff(p_band text, p_test boolean default false)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare sc text := case when p_test then 'all' else 'real' end; res jsonb;
begin
  if not public.shift_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  with hs as (select * from public.hotspots_rows(sc, coalesce(p_band, public.hot_band(now())))),
  strong as (select * from hs where eligible and level = 'high'),
  pts as (select l.user_id, l.lat, l.lng from public.location_log l join public.shifts s on s.id = l.shift_id
          where l.at >= now() - interval '7 days' and (p_test or not s.is_test)),
  cov as (select p.user_id, count(*) n,
                 count(*) filter (where exists (select 1 from strong g where abs(g.lat - p.lat) < 0.005 and abs(g.lng - p.lng) < 0.005
                                                 and public.geo_m(g.lat, g.lng, p.lat, p.lng) <= 400)) near
          from pts p group by p.user_id)
  select jsonb_build_object('band', coalesce(p_band, public.hot_band(now())), 'scope', sc,
    'updated', (select max(updated_at) from public.hotspots where scope = sc),
    'stops28', (select count(*) from public.loc_stops where d >= (now() at time zone 'Asia/Riyadh')::date - 28 and (p_test or not is_test)),
    'spots', coalesce((select jsonb_agg(to_jsonb(hs)) from hs), '[]'::jsonb),
    'coverage', coalesce((select jsonb_agg(jsonb_build_object('uid', c.user_id, 'name', coalesce(e.data->>'name', pr.name), 'emp', pr.emp_id,
                         'points', c.n, 'near', c.near, 'share', round(100.0 * c.near / nullif(c.n, 0))) order by c.near::numeric / nullif(c.n, 0), c.n desc)
                         from cov c join public.profiles pr on pr.id = c.user_id left join public.employees e on e.id = pr.emp_id), '[]'::jsonb))
  into res;
  return res;
end $$;
revoke all on function public.hotspots_staff(text, boolean) from public, anon;
grant execute on function public.hotspots_staff(text, boolean) to authenticated;

-- courier: hotspots for the time of day now (no names, no other couriers). On a test shift the test hotspots show, marked test.
create or replace function public.courier_hotspots()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); tst boolean; b text := public.hot_band(now());
begin
  if me is null or public.app_role() is distinct from 'courier' then raise exception 'not allowed' using errcode = '42501'; end if;
  select is_test into tst from public.shifts where user_id = me and status = 'active' order by started_at desc limit 1;
  return jsonb_build_object('band', b, 'test', coalesce(tst, false),
    'spots', coalesce((select jsonb_agg(jsonb_build_object('lat', round(lat::numeric, 5), 'lng', round(lng::numeric, 5), 'r', radius, 'level', level, 'test', test_only))
                       from public.hotspots_rows(case when tst then 'all' else 'real' end, b)
                       where eligible and level in ('high', 'mid')), '[]'::jsonb));
end $$;
revoke all on function public.courier_hotspots() from public, anon;
grant execute on function public.courier_hotspots() to authenticated;

revoke all on function public.loc_detect_stops(uuid), public.hotspots_rebuild(), public.hotspots_run() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'hotspots';
select cron.schedule('hotspots', '41 * * * *', 'select public.hotspots_run()');
