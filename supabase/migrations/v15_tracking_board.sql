-- =====================================================================
-- v15: data for the management tracking board (app/dashbord/tracking).
--   * shifts.emp_name: the courier's name at shift start (history stays readable even if the file changes)
--   * shift_events: when location was switched off / back on during a shift (alerts with history)
--   * retention: shift_events older than 90 days are removed by the hourly job
-- Adds new objects and replaces two v14 functions; nothing existing is removed.
-- =====================================================================

alter table public.shifts add column if not exists emp_name text not null default '';
create index if not exists shifts_started_idx on public.shifts (started_at desc);

create table if not exists public.shift_events (
  id       bigserial primary key,
  shift_id uuid not null references public.shifts (id) on delete cascade,
  user_id  uuid not null,
  emp_id   text not null default '',
  kind     text not null check (kind in ('loc_off', 'loc_on')),
  at       timestamptz not null default now()
);
create index if not exists shift_events_shift on public.shift_events (shift_id, at);
create index if not exists shift_events_at on public.shift_events (at desc);
alter table public.shift_events enable row level security;
drop policy if exists shift_events_read on public.shift_events;
create policy shift_events_read on public.shift_events for select to authenticated using (
  user_id = (select auth.uid()) and (select public.app_role()) is not null or (select public.shift_staff())
);
revoke all on public.shift_events from anon;
revoke insert, update, delete, truncate on public.shift_events from authenticated;
grant select on public.shift_events to authenticated;
revoke all on sequence public.shift_events_id_seq from anon, authenticated;

-- start: same as v14 + v14d, and keeps the courier's name on the shift
create or replace function public.courier_shift_start(p_photos jsonb, p_lat double precision, p_lng double precision, p_acc integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); emp text := public.app_emp(); vid text; ename text; v record; s public.shifts;
begin
  if me is null or public.app_role() is distinct from 'courier' or emp is null then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'location required' using errcode = '22023';
  end if;
  select nullif(btrim(e.data->>'vehicleId'), ''), coalesce(nullif(btrim(e.data->>'name'), ''), '') into vid, ename from public.employees e where e.id = emp;
  if ename = '' then select coalesce(p.name, '') into ename from public.profiles p where p.id = me; end if;
  select x.id, x.data into v from public.vehicles x where x.id = vid;
  if vid is null or v.id is null then raise exception 'no vehicle' using errcode = '22023'; end if;
  if exists (select 1 from public.shifts where user_id = me and status = 'active') then raise exception 'shift already active' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('shift-vehicle:' || v.id));
  if exists (select 1 from public.shifts where vehicle_id = v.id and status = 'active') then raise exception 'vehicle in use' using errcode = '22023'; end if;

  insert into public.shifts (user_id, emp_id, emp_name, vehicle_id, vehicle_label, start_lat, start_lng, start_acc, is_test)
  values (me, emp, coalesce(ename, ''), v.id, concat_ws(' · ', nullif(v.data->>'type', ''), nullif(v.data->>'plate', '')), p_lat, p_lng, p_acc,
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

-- location switched off / back on: current state + one event row per real change
create or replace function public.courier_location_state(p_state text) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); emp text := coalesce(public.app_emp(), ''); sid uuid; prev text;
begin
  if me is null or public.app_role() is distinct from 'courier' then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_state not in ('on', 'denied') then raise exception 'bad state' using errcode = '22023'; end if;
  select id into sid from public.shifts where user_id = me and status = 'active';
  if sid is null then return false; end if;
  select state into prev from public.courier_locations where user_id = me;
  insert into public.courier_locations (user_id, emp_id, shift_id, state, updated_at) values (me, emp, sid, p_state, now())
  on conflict (user_id) do update set shift_id = excluded.shift_id, state = excluded.state,
     updated_at = case when excluded.state = 'denied' then now() else courier_locations.updated_at end;
  if p_state = 'denied' and prev is distinct from 'denied' then
    insert into public.shift_events (shift_id, user_id, emp_id, kind) values (sid, me, emp, 'loc_off');
  elsif p_state = 'on' and prev = 'denied' then
    insert into public.shift_events (shift_id, user_id, emp_id, kind) values (sid, me, emp, 'loc_on');
  end if;
  return true;
end $$;

-- the hourly job also trims old events
create or replace function public.shift_retention_done(p_token text, p_paths text[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare n_photos int; n_log int; n_ev int;
begin
  if p_token is null or p_token is distinct from (select decrypted_secret from vault.decrypted_secrets where name = 'shift_retention_token') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.shift_photos set removed_at = now() where path = any (coalesce(p_paths, '{}')) and removed_at is null;
  get diagnostics n_photos = row_count;
  delete from public.location_log where at < now() - interval '30 days';
  get diagnostics n_log = row_count;
  delete from public.shift_events where at < now() - interval '90 days';
  get diagnostics n_ev = row_count;
  return jsonb_build_object('photos', n_photos, 'location_points', n_log, 'events', n_ev);
end $$;

revoke all on function public.courier_shift_start(jsonb, double precision, double precision, integer), public.courier_location_state(text) from public, anon;
grant execute on function public.courier_shift_start(jsonb, double precision, double precision, integer), public.courier_location_state(text) to authenticated;
revoke all on function public.shift_retention_done(text, text[]) from public, anon, authenticated;
grant execute on function public.shift_retention_done(text, text[]) to service_role;
