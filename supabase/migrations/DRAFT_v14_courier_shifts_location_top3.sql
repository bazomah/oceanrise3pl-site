-- =====================================================================
-- DRAFT · NOT APPLIED · needs the owner's approval before it runs
-- v14: courier shifts (4 photos at start and end), live location tied
--      to the shift, and the daily top 3 (names only).
-- Used by app/courier-v2. Nothing here changes existing tables,
-- accounts, roles or policies.
-- =====================================================================

-- ---------- shifts ----------
create table if not exists public.shifts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid(),
  emp_id       text not null,
  vehicle_id   text not null default '',
  status       text not null default 'active' check (status in ('active', 'ended')),
  started_at   timestamptz not null default now(),
  ended_at     timestamptz,
  start_photos jsonb not null,           -- [{side, path, at}] x4
  end_photos   jsonb,
  start_pos    jsonb,                    -- {lat, lng, acc}
  end_pos      jsonb,
  is_test      boolean not null default false,   -- trial rows, removed with one delete
  created_at   timestamptz not null default now()
);
create unique index if not exists shifts_one_active on public.shifts (user_id) where status = 'active';
create index if not exists shifts_vehicle_idx on public.shifts (vehicle_id, started_at desc);
alter table public.shifts enable row level security;
create policy shifts_read on public.shifts for select to authenticated using (
  public.app_role() is not null and (user_id = (select auth.uid()) or (select public.can_do('ops', 'view')) or (select public.can_do('fleet', 'view')))
);
-- no insert/update/delete policies: rows change only through the functions below

-- ---------- live location (last point + short history) ----------
create table if not exists public.courier_locations (
  user_id    uuid primary key,
  emp_id     text not null default '',
  lat        double precision,
  lng        double precision,
  acc        integer,
  state      text not null default 'off' check (state in ('on', 'off', 'denied')),
  updated_at timestamptz not null default now()
);
create table if not exists public.location_log (
  id      bigserial primary key,
  user_id uuid not null,
  shift_id uuid,
  lat     double precision not null,
  lng     double precision not null,
  acc     integer,
  at      timestamptz not null default now()
);
create index if not exists location_log_user_at on public.location_log (user_id, at desc);
alter table public.courier_locations enable row level security;
alter table public.location_log enable row level security;
create policy locations_read on public.courier_locations for select to authenticated using (
  public.app_role() is not null and (user_id = (select auth.uid()) or (select public.can_do('ops', 'view')))
);
create policy location_log_read on public.location_log for select to authenticated using (
  public.app_role() is not null and (select public.can_do('ops', 'view'))
);

-- ---------- photos bucket (private) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shift-photos', 'shift-photos', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;
create policy shift_photos_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'shift-photos' and public.app_role() = 'courier' and (storage.foldername(name))[1] = public.app_emp()
);
create policy shift_photos_read on storage.objects for select to authenticated using (
  bucket_id = 'shift-photos' and public.app_role() is not null and (
    (storage.foldername(name))[1] = public.app_emp() or public.can_do('fleet', 'view') or public.can_do('ops', 'view'))
);

-- ---------- functions used by the courier app ----------
create or replace function public.courier_shift_current() returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(s) - 'start_photos' - 'end_photos'
  from public.shifts s where s.user_id = auth.uid() and s.status = 'active' limit 1
$$;

create or replace function public._shift_photos_ok(p jsonb) returns boolean
language sql immutable set search_path = public as $$
  select jsonb_typeof(p) = 'array' and jsonb_array_length(p) = 4
     and (select count(distinct x->>'side') from jsonb_array_elements(p) x where x->>'side' in ('front', 'right', 'back', 'left')) = 4
     and not exists (select 1 from jsonb_array_elements(p) x where coalesce(x->>'path', '') = '')
$$;

create or replace function public.courier_shift_start(p_vehicle text, p_photos jsonb, p_lat double precision, p_lng double precision, p_acc integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); emp text := public.app_emp(); row public.shifts;
begin
  if me is null or public.app_role() is distinct from 'courier' or emp is null then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_lat is null or p_lng is null then raise exception 'location required' using errcode = '22023'; end if;
  if not public._shift_photos_ok(p_photos) then raise exception 'four photos required' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_array_elements(p_photos) x where split_part(x->>'path', '/', 1) <> emp) then raise exception 'bad photo path' using errcode = '42501'; end if;
  insert into public.shifts (user_id, emp_id, vehicle_id, start_photos, start_pos)
  values (me, emp, coalesce(p_vehicle, ''), p_photos, jsonb_build_object('lat', p_lat, 'lng', p_lng, 'acc', p_acc))
  returning * into row;
  insert into public.courier_locations (user_id, emp_id, lat, lng, acc, state, updated_at) values (me, emp, p_lat, p_lng, p_acc, 'on', now())
  on conflict (user_id) do update set lat = excluded.lat, lng = excluded.lng, acc = excluded.acc, state = 'on', updated_at = now();
  return to_jsonb(row) - 'start_photos' - 'end_photos';
end $$;

create or replace function public.courier_shift_end(p_photos jsonb, p_lat double precision, p_lng double precision, p_acc integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); emp text := public.app_emp(); row public.shifts;
begin
  if me is null or public.app_role() is distinct from 'courier' then raise exception 'not allowed' using errcode = '42501'; end if;
  if not public._shift_photos_ok(p_photos) then raise exception 'four photos required' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_array_elements(p_photos) x where split_part(x->>'path', '/', 1) <> emp) then raise exception 'bad photo path' using errcode = '42501'; end if;
  update public.shifts set status = 'ended', ended_at = now(), end_photos = p_photos,
         end_pos = case when p_lat is null then null else jsonb_build_object('lat', p_lat, 'lng', p_lng, 'acc', p_acc) end
   where user_id = me and status = 'active' returning * into row;
  if row.id is null then raise exception 'no active shift' using errcode = '22023'; end if;
  update public.courier_locations set state = 'off', updated_at = now() where user_id = me;
  return to_jsonb(row) - 'start_photos' - 'end_photos';
end $$;

create or replace function public.courier_location_ping(p_lat double precision, p_lng double precision, p_acc integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); sid uuid;
begin
  if me is null or public.app_role() is distinct from 'courier' then raise exception 'not allowed' using errcode = '42501'; end if;
  select id into sid from public.shifts where user_id = me and status = 'active';
  if sid is null then return false; end if;                         -- no shift: nothing is stored
  if p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'bad point' using errcode = '22023'; end if;
  if exists (select 1 from public.courier_locations where user_id = me and updated_at > now() - interval '20 seconds' and state = 'on') then return true; end if;
  insert into public.courier_locations (user_id, emp_id, lat, lng, acc, state, updated_at) values (me, coalesce(public.app_emp(), ''), p_lat, p_lng, p_acc, 'on', now())
  on conflict (user_id) do update set lat = excluded.lat, lng = excluded.lng, acc = excluded.acc, state = 'on', updated_at = now();
  insert into public.location_log (user_id, shift_id, lat, lng, acc) values (me, sid, p_lat, p_lng, p_acc);
  return true;
end $$;

create or replace function public.courier_location_state(p_state text) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or public.app_role() is distinct from 'courier' then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_state not in ('on', 'denied') then raise exception 'bad state' using errcode = '22023'; end if;
  if not exists (select 1 from public.shifts where user_id = me and status = 'active') then return false; end if;
  insert into public.courier_locations (user_id, emp_id, state, updated_at) values (me, coalesce(public.app_emp(), ''), p_state, now())
  on conflict (user_id) do update set state = excluded.state, updated_at = now();
  return true;
end $$;

-- daily top 3, month to date, NAMES ONLY (no order counts ever leave the server)
-- order: completed orders desc -> category (segment A best ... F) -> total km desc
-- ASSUMPTION to confirm with the owner: segment A is the highest category.
create or replace function public.courier_top3() returns jsonb
language sql stable security definer set search_path = public as $$
  with b as (select * from public.hs_reports where rep_date >= date_trunc('month', current_date)::date and rep_date <= current_date),
  perf as (select rider_id, sum(public.hs_n(data, 'completed_deliveries')) completed from b where kind = 'perf' group by rider_id),
  dist as (select rider_id, sum(public.hs_n(data, 'total_km')) km from b where kind = 'distance' group by rider_id),
  q as (select distinct on (rider_id) rider_id, upper(coalesce(data->>'segment', '')) seg from b where kind = 'quality' order by rider_id, rep_date desc),
  r as (
    select e.data->>'name' as name, p.completed, coalesce(d.km, 0) km,
           case q.seg when 'A' then 1 when 'B' then 2 when 'C' then 3 when 'D' then 4 when 'F' then 5 else 9 end seg_rank
    from perf p
    join public.employees e on btrim(e.data->>'rider') = p.rider_id
    left join dist d using (rider_id) left join q using (rider_id)
    where coalesce(p.completed, 0) > 0
  ),
  top as (select name, row_number() over (order by completed desc, seg_rank asc, km desc, name) rk from r)
  select case when public.app_role() is null then null else jsonb_build_object(
    'day', (select max(rep_date) from b),
    'list', coalesce((select jsonb_agg(jsonb_build_object('rank', rk, 'name', name) order by rk) from top where rk <= 3), '[]'::jsonb)) end
$$;

revoke all on function public.courier_shift_current(), public.courier_shift_start(text, jsonb, double precision, double precision, integer),
  public.courier_shift_end(jsonb, double precision, double precision, integer), public.courier_location_ping(double precision, double precision, integer),
  public.courier_location_state(text), public.courier_top3(), public._shift_photos_ok(jsonb) from public, anon;
grant execute on function public.courier_shift_current(), public.courier_shift_start(text, jsonb, double precision, double precision, integer),
  public.courier_shift_end(jsonb, double precision, double precision, integer), public.courier_location_ping(double precision, double precision, integer),
  public.courier_location_state(text), public.courier_top3() to authenticated;

-- ---------- retention (keeps the free storage plan enough) ----------
-- location history: 30 days. Shift photos: 30 days unless a dispute flag is added later.
-- Scheduling (pg_cron) is left out on purpose until the owner approves it.
create or replace function public.courier_retention() returns void
language sql security definer set search_path = public as $$
  delete from public.location_log where at < now() - interval '30 days';
$$;
revoke all on function public.courier_retention() from public, anon, authenticated;
