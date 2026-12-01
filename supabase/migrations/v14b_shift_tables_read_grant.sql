-- v14b: new tables in this project do not get default privileges, so the signed-in role needs SELECT
-- explicitly. Row level security (v14) still decides which rows each person sees; writes stay function-only.
grant select on public.shifts, public.shift_photos, public.courier_locations, public.location_log to authenticated;
