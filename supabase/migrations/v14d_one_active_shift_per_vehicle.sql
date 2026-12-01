-- v14d: one running shift per vehicle (owner's decision). A second courier cannot start a shift on a car
-- that is already out; he can once the first courier ends his shift (hands the car back).
create unique index if not exists shifts_one_active_vehicle on public.shifts (vehicle_id) where status = 'active';
-- courier_shift_start (same as v14) gains, after the "shift already active" check:
--   perform pg_advisory_xact_lock(hashtext('shift-vehicle:' || v.id));
--   if exists (select 1 from public.shifts where vehicle_id = v.id and status = 'active') then raise exception 'vehicle in use' using errcode = '22023'; end if;
-- (full function body applied in the database; identical to v14 plus the two lines above)

-- v14e: lets the app say "the car is out with another courier" BEFORE the camera opens (yes/no only, no names)
create or replace function public.courier_vehicle_free() returns boolean
language sql stable security definer set search_path = public as $$
  select case when public.app_role() is distinct from 'courier' then null else not exists (
    select 1 from public.shifts s
    where s.status = 'active' and s.user_id <> auth.uid()
      and s.vehicle_id = (select nullif(btrim(e.data->>'vehicleId'), '') from public.employees e where e.id = public.app_emp())) end
$$;
revoke all on function public.courier_vehicle_free() from public, anon;
grant execute on function public.courier_vehicle_free() to authenticated;
