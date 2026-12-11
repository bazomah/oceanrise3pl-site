-- v35: the Android app sends location from its own native service, even when the app screen is frozen in the background.
-- At shift start (and whenever the app opens during a shift) the courier's app asks for a tracking token for THAT shift.
-- The service sends points with this token only: it works while that shift is active, nothing else.
-- Only the token's hash is stored. Opening the app again gives a new token (the old one stops working).
alter table public.shifts add column if not exists track_hash text;
create index if not exists shifts_track_hash on public.shifts (track_hash) where track_hash is not null;

create or replace function public.courier_track_token()
returns text language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare me uuid := auth.uid(); sid uuid; tok text;
begin
  if me is null or public.app_role() is distinct from 'courier' then raise exception 'not allowed' using errcode = '42501'; end if;
  select id into sid from public.shifts where user_id = me and status = 'active';
  if sid is null then return null; end if;
  tok := encode(extensions.gen_random_bytes(24), 'hex');
  update public.shifts set track_hash = encode(extensions.digest(tok, 'sha256'), 'hex') where id = sid;
  return tok;
end $$;
revoke all on function public.courier_track_token() from public, anon;
grant execute on function public.courier_track_token() to authenticated;

-- 'ok' | 'ended' (shift over or token replaced: the app stops tracking)
create or replace function public.courier_location_ping_token(p_token text, p_lat double precision, p_lng double precision, p_acc integer)
returns text language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare s record;
begin
  if p_token is null or length(p_token) <> 48 then return 'ended'; end if;
  select id, user_id, emp_id, status into s from public.shifts where track_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if s.id is null or s.status <> 'active' then return 'ended'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'bad point' using errcode = '22023'; end if;
  if exists (select 1 from public.courier_locations where user_id = s.user_id and state = 'on' and updated_at > now() - interval '20 seconds') then return 'ok'; end if;
  insert into public.courier_locations (user_id, emp_id, shift_id, lat, lng, acc, state, updated_at)
  values (s.user_id, coalesce(s.emp_id, ''), s.id, p_lat, p_lng, p_acc, 'on', now())
  on conflict (user_id) do update set shift_id = excluded.shift_id, lat = excluded.lat, lng = excluded.lng, acc = excluded.acc, state = 'on', updated_at = now();
  insert into public.location_log (user_id, emp_id, shift_id, lat, lng, acc) values (s.user_id, coalesce(s.emp_id, ''), s.id, p_lat, p_lng, p_acc);
  return 'ok';
end $$;
revoke all on function public.courier_location_ping_token(text, double precision, double precision, integer) from public;
grant execute on function public.courier_location_ping_token(text, double precision, double precision, integer) to anon, authenticated;
