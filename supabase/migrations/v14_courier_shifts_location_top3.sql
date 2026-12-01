-- =====================================================================
-- v14: courier shifts (4 live-camera photos at start and at end, with
--      metadata), live location tied to the shift, the monthly top 3
--      (names only), and automatic deletion of shift photos after 7 days.
-- Used by app/courier-v2. Nothing here changes existing tables, accounts,
-- roles or policies; it only adds new objects.
--
-- Who sees what (row level security):
--   courier            -> only his own shifts, photos and location
--   ops view / fleet view (ceo, ops_manager, ops_supervisor,
--   fleet_manager, fleet_supervisor) -> all shifts, photos and locations
-- Writes happen only through the functions below (no direct insert/update).
-- =====================================================================

-- ---------- who may read shift data ----------
create or replace function public.shift_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select public.app_role() is not null and (public.can_do('ops', 'view') or public.can_do('fleet', 'view'))
$$;

-- ---------- shifts ----------
create table if not exists public.shifts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null,
  emp_id        text not null,
  vehicle_id    text not null,
  vehicle_label text not null default '',
  status        text not null default 'active' check (status in ('active', 'ended')),
  started_at    timestamptz not null default now(),
  ended_at      timestamptz,
  start_lat     double precision not null,
  start_lng     double precision not null,
  start_acc     integer,
  end_lat       double precision,
  end_lng       double precision,
  end_acc       integer,
  is_test       boolean not null default false,   -- shifts on a test vehicle, removable with one delete
  created_at    timestamptz not null default now()
);
create unique index if not exists shifts_one_active on public.shifts (user_id) where status = 'active';
create unique index if not exists shifts_one_active_vehicle on public.shifts (vehicle_id) where status = 'active';   -- v14d
create index if not exists shifts_emp_idx on public.shifts (emp_id, started_at desc);
create index if not exists shifts_vehicle_idx on public.shifts (vehicle_id, started_at desc);
alter table public.shifts enable row level security;
drop policy if exists shifts_read on public.shifts;
create policy shifts_read on public.shifts for select to authenticated using (
  user_id = (select auth.uid()) and (select public.app_role()) is not null or (select public.shift_staff())
);

-- ---------- photo metadata (one row per photo; the file itself is in storage) ----------
create table if not exists public.shift_photos (
  id          bigserial primary key,
  shift_id    uuid not null references public.shifts (id) on delete cascade,
  user_id     uuid not null,
  emp_id      text not null,
  vehicle_id  text not null,
  kind        text not null check (kind in ('start', 'end')),
  side        text not null check (side in ('front', 'right', 'back', 'left')),
  path        text not null unique,
  taken_at    timestamptz not null,
  lat         double precision,
  lng         double precision,
  acc         integer,
  bytes       integer,
  created_at  timestamptz not null default now(),
  removed_at  timestamptz                     -- set when the file is deleted after 7 days (the row stays as a record)
);
create unique index if not exists shift_photos_one_side on public.shift_photos (shift_id, kind, side);
create index if not exists shift_photos_emp_idx on public.shift_photos (emp_id, taken_at desc);
alter table public.shift_photos enable row level security;
drop policy if exists shift_photos_read on public.shift_photos;
create policy shift_photos_read on public.shift_photos for select to authenticated using (
  user_id = (select auth.uid()) and (select public.app_role()) is not null or (select public.shift_staff())
);

-- ---------- live location: last point per courier + a short history ----------
create table if not exists public.courier_locations (
  user_id    uuid primary key,
  emp_id     text not null default '',
  shift_id   uuid,
  lat        double precision,
  lng        double precision,
  acc        integer,
  state      text not null default 'off' check (state in ('on', 'off', 'denied')),
  updated_at timestamptz not null default now()
);
create table if not exists public.location_log (
  id       bigserial primary key,
  user_id  uuid not null,
  emp_id   text not null default '',
  shift_id uuid,
  lat      double precision not null,
  lng      double precision not null,
  acc      integer,
  at       timestamptz not null default now()
);
create index if not exists location_log_user_at on public.location_log (user_id, at desc);
create index if not exists location_log_shift on public.location_log (shift_id, at);
create index if not exists location_log_at on public.location_log (at);
alter table public.courier_locations enable row level security;
alter table public.location_log enable row level security;
drop policy if exists locations_read on public.courier_locations;
create policy locations_read on public.courier_locations for select to authenticated using (
  user_id = (select auth.uid()) and (select public.app_role()) is not null or (select public.shift_staff())
);
drop policy if exists location_log_read on public.location_log;
create policy location_log_read on public.location_log for select to authenticated using (
  user_id = (select auth.uid()) and (select public.app_role()) is not null or (select public.shift_staff())
);

-- the browser may only read these tables; every write goes through the functions below
revoke insert, update, delete, truncate on public.shifts, public.shift_photos, public.courier_locations, public.location_log from anon, authenticated;
revoke all on public.shifts, public.shift_photos, public.courier_locations, public.location_log from anon;
revoke all on sequence public.shift_photos_id_seq, public.location_log_id_seq from anon, authenticated;

-- ---------- photo storage (private bucket, jpeg only, 1 MB max per photo) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shift-photos', 'shift-photos', false, 1048576, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];

drop policy if exists shift_photos_insert on storage.objects;
create policy shift_photos_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'shift-photos'
  and (select public.app_role()) = 'courier'
  and (storage.foldername(name))[1] = (select public.app_emp())
);
drop policy if exists shift_photos_select on storage.objects;
create policy shift_photos_select on storage.objects for select to authenticated using (
  bucket_id = 'shift-photos' and (
    ((select public.app_role()) = 'courier' and (storage.foldername(name))[1] = (select public.app_emp()))
    or (select public.shift_staff()))
);
-- no update or delete policies: a photo cannot be replaced or removed from the app

-- ---------- functions used by the courier app ----------
create or replace function public.courier_shift_current() returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(s) from public.shifts s
  where s.user_id = auth.uid() and s.status = 'active' and public.app_role() = 'courier' limit 1
$$;

-- checks the 4 photos sent by the app and returns them as rows ready to insert
create or replace function public._shift_photo_rows(p jsonb, p_kind text, p_shift uuid, p_emp text, p_vehicle text)
returns setof public.shift_photos language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); x jsonb; o record; n int := 0; r public.shift_photos;
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) <> 4 then raise exception 'four photos required' using errcode = '22023'; end if;
  if (select count(distinct x2->>'side') from jsonb_array_elements(p) x2 where x2->>'side' in ('front', 'right', 'back', 'left')) <> 4 then
    raise exception 'four photos required' using errcode = '22023';
  end if;
  for x in select * from jsonb_array_elements(p) loop
    if split_part(coalesce(x->>'path', ''), '/', 1) <> p_emp then raise exception 'bad photo path' using errcode = '42501'; end if;
    -- the file must really be in the bucket, uploaded by this courier, within the last 3 hours
    select ob.created_at, coalesce((ob.metadata->>'size')::int, 0) as bytes into o
      from storage.objects ob
     where ob.bucket_id = 'shift-photos' and ob.name = x->>'path' and ob.owner_id = me::text and ob.created_at > now() - interval '3 hours';
    if not found then raise exception 'photo not uploaded' using errcode = '22023'; end if;
    r := null;
    r.shift_id := p_shift; r.user_id := me; r.emp_id := p_emp; r.vehicle_id := p_vehicle; r.kind := p_kind;
    r.side := x->>'side'; r.path := x->>'path';
    r.taken_at := least(now(), greatest(o.created_at - interval '3 hours', coalesce(nullif(x->>'at', '')::timestamptz, o.created_at)));
    r.lat := case when jsonb_typeof(x->'lat') = 'number' and (x->>'lat')::float8 between -90 and 90 then (x->>'lat')::float8 end;
    r.lng := case when jsonb_typeof(x->'lng') = 'number' and (x->>'lng')::float8 between -180 and 180 then (x->>'lng')::float8 end;
    r.acc := case when jsonb_typeof(x->'acc') = 'number' and (x->>'acc')::float8 between 0 and 100000 then round((x->>'acc')::float8)::int end;
    r.bytes := o.bytes; r.created_at := now();
    return next r;
  end loop;
end $$;

create or replace function public.courier_shift_start(p_photos jsonb, p_lat double precision, p_lng double precision, p_acc integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); emp text := public.app_emp(); vid text; v record; s public.shifts;
begin
  if me is null or public.app_role() is distinct from 'courier' or emp is null then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'location required' using errcode = '22023';
  end if;
  -- the vehicle comes from the courier's employee file, never from the browser
  select nullif(btrim(e.data->>'vehicleId'), '') into vid from public.employees e where e.id = emp;
  select x.id, x.data into v from public.vehicles x where x.id = vid;
  if vid is null or v.id is null then raise exception 'no vehicle' using errcode = '22023'; end if;
  if exists (select 1 from public.shifts where user_id = me and status = 'active') then raise exception 'shift already active' using errcode = '22023'; end if;
  -- one running shift per vehicle (added in v14d)
  perform pg_advisory_xact_lock(hashtext('shift-vehicle:' || v.id));
  if exists (select 1 from public.shifts where vehicle_id = v.id and status = 'active') then raise exception 'vehicle in use' using errcode = '22023'; end if;

  insert into public.shifts (user_id, emp_id, vehicle_id, vehicle_label, start_lat, start_lng, start_acc, is_test)
  values (me, emp, v.id, concat_ws(' · ', nullif(v.data->>'type', ''), nullif(v.data->>'plate', '')), p_lat, p_lng, p_acc,
          coalesce((v.data->>'_test')::boolean, false))
  returning * into s;
  insert into public.shift_photos (shift_id, user_id, emp_id, vehicle_id, kind, side, path, taken_at, lat, lng, acc, bytes)
    select shift_id, user_id, emp_id, vehicle_id, kind, side, path, taken_at, lat, lng, acc, bytes from public._shift_photo_rows(p_photos, 'start', s.id, emp, v.id);

  insert into public.courier_locations (user_id, emp_id, shift_id, lat, lng, acc, state, updated_at)
  values (me, emp, s.id, p_lat, p_lng, p_acc, 'on', now())
  on conflict (user_id) do update set emp_id = excluded.emp_id, shift_id = excluded.shift_id, lat = excluded.lat, lng = excluded.lng,
     acc = excluded.acc, state = 'on', updated_at = now();
  insert into public.location_log (user_id, emp_id, shift_id, lat, lng, acc) values (me, emp, s.id, p_lat, p_lng, p_acc);
  return to_jsonb(s);
end $$;

create or replace function public.courier_shift_end(p_photos jsonb, p_lat double precision, p_lng double precision, p_acc integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); emp text := public.app_emp(); s public.shifts; okpos boolean;
begin
  if me is null or public.app_role() is distinct from 'courier' or emp is null then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into s from public.shifts where user_id = me and status = 'active' for update;
  if s.id is null then raise exception 'no active shift' using errcode = '22023'; end if;
  insert into public.shift_photos (shift_id, user_id, emp_id, vehicle_id, kind, side, path, taken_at, lat, lng, acc, bytes)
    select shift_id, user_id, emp_id, vehicle_id, kind, side, path, taken_at, lat, lng, acc, bytes from public._shift_photo_rows(p_photos, 'end', s.id, emp, s.vehicle_id);
  okpos := p_lat is not null and p_lng is not null and p_lat between -90 and 90 and p_lng between -180 and 180;
  update public.shifts set status = 'ended', ended_at = now(),
         end_lat = case when okpos then p_lat end, end_lng = case when okpos then p_lng end, end_acc = case when okpos then p_acc end
   where id = s.id returning * into s;
  if okpos then insert into public.location_log (user_id, emp_id, shift_id, lat, lng, acc) values (me, emp, s.id, p_lat, p_lng, p_acc); end if;
  update public.courier_locations set state = 'off', shift_id = null,
         lat = case when okpos then p_lat else lat end, lng = case when okpos then p_lng else lng end,
         acc = case when okpos then p_acc else acc end, updated_at = now()
   where user_id = me;
  return to_jsonb(s);
end $$;

-- one point roughly every minute while a shift is running; outside a shift nothing is stored
create or replace function public.courier_location_ping(p_lat double precision, p_lng double precision, p_acc integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); emp text := public.app_emp(); sid uuid;
begin
  if me is null or public.app_role() is distinct from 'courier' then raise exception 'not allowed' using errcode = '42501'; end if;
  select id into sid from public.shifts where user_id = me and status = 'active';
  if sid is null then return false; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'bad point' using errcode = '22023'; end if;
  -- flood guard: at most one stored point every 20 seconds
  if exists (select 1 from public.courier_locations where user_id = me and state = 'on' and updated_at > now() - interval '20 seconds') then return true; end if;
  insert into public.courier_locations (user_id, emp_id, shift_id, lat, lng, acc, state, updated_at)
  values (me, coalesce(emp, ''), sid, p_lat, p_lng, p_acc, 'on', now())
  on conflict (user_id) do update set shift_id = excluded.shift_id, lat = excluded.lat, lng = excluded.lng, acc = excluded.acc, state = 'on', updated_at = now();
  insert into public.location_log (user_id, emp_id, shift_id, lat, lng, acc) values (me, coalesce(emp, ''), sid, p_lat, p_lng, p_acc);
  return true;
end $$;

-- the phone reports that location was switched off (or back on) during a shift
create or replace function public.courier_location_state(p_state text) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); sid uuid;
begin
  if me is null or public.app_role() is distinct from 'courier' then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_state not in ('on', 'denied') then raise exception 'bad state' using errcode = '22023'; end if;
  select id into sid from public.shifts where user_id = me and status = 'active';
  if sid is null then return false; end if;
  insert into public.courier_locations (user_id, emp_id, shift_id, state, updated_at) values (me, coalesce(public.app_emp(), ''), sid, p_state, now())
  on conflict (user_id) do update set shift_id = excluded.shift_id, state = excluded.state,
     updated_at = case when excluded.state = 'denied' then now() else courier_locations.updated_at end;
  return true;
end $$;

-- top 3 of the month so far (updates as each day's reports arrive), NAMES ONLY:
-- completed orders desc -> category (A best, then B, C, D, F) -> total km desc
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

revoke all on function public.shift_staff(), public.courier_shift_current(),
  public._shift_photo_rows(jsonb, text, uuid, text, text),
  public.courier_shift_start(jsonb, double precision, double precision, integer),
  public.courier_shift_end(jsonb, double precision, double precision, integer),
  public.courier_location_ping(double precision, double precision, integer),
  public.courier_location_state(text), public.courier_top3() from public, anon;
revoke all on function public._shift_photo_rows(jsonb, text, uuid, text, text) from authenticated;
grant execute on function public.shift_staff(), public.courier_shift_current(),
  public.courier_shift_start(jsonb, double precision, double precision, integer),
  public.courier_shift_end(jsonb, double precision, double precision, integer),
  public.courier_location_ping(double precision, double precision, integer),
  public.courier_location_state(text), public.courier_top3() to authenticated;

-- ---------- automatic deletion: shift photos after 7 days, location history after 30 days ----------
-- The files are removed through the Storage API by the edge function "shift-retention"
-- (direct SQL deletes are blocked by Supabase and would leave the files behind).
-- pg_cron calls it every hour with a random token kept in Vault; the token never leaves the database.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

do $$ begin
  if not exists (select 1 from vault.secrets where name = 'shift_retention_token') then
    perform vault.create_secret(replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 'shift_retention_token', 'token the hourly job sends to the shift-retention edge function');
  end if;
end $$;

create or replace function public.shift_retention_due(p_token text, p_limit integer default 500)
returns setof text language plpgsql stable security definer set search_path = public as $$
begin
  if p_token is null or p_token is distinct from (select decrypted_secret from vault.decrypted_secrets where name = 'shift_retention_token') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query select o.name from storage.objects o
    where o.bucket_id = 'shift-photos' and o.created_at < now() - interval '7 days'
    order by o.created_at limit least(greatest(coalesce(p_limit, 500), 1), 1000);
end $$;

create or replace function public.shift_retention_done(p_token text, p_paths text[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare n_photos int; n_log int;
begin
  if p_token is null or p_token is distinct from (select decrypted_secret from vault.decrypted_secrets where name = 'shift_retention_token') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.shift_photos set removed_at = now() where path = any (coalesce(p_paths, '{}')) and removed_at is null;
  get diagnostics n_photos = row_count;
  delete from public.location_log where at < now() - interval '30 days';
  get diagnostics n_log = row_count;
  return jsonb_build_object('photos', n_photos, 'location_points', n_log);
end $$;

revoke all on function public.shift_retention_due(text, integer), public.shift_retention_done(text, text[]) from public, anon, authenticated;
grant execute on function public.shift_retention_due(text, integer), public.shift_retention_done(text, text[]) to service_role;

do $$ begin
  if exists (select 1 from cron.job where jobname = 'shift-retention') then perform cron.unschedule('shift-retention'); end if;
  perform cron.schedule('shift-retention', '17 * * * *', $job$
    select net.http_post(
      url := 'https://cvldaddhjgaaqkacdfpe.supabase.co/functions/v1/shift-retention',
      headers := jsonb_build_object('Content-Type', 'application/json',
                   'x-retention-token', (select decrypted_secret from vault.decrypted_secrets where name = 'shift_retention_token')),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000)
  $job$);
end $$;
