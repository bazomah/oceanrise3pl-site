-- v43: a shift that is closed automatically (11 hours) still needs its hand-over photos
--   1) the shift closes at 11 hours as before, and is marked "photos due".
--   2) the courier cannot start a new shift until he photographs the vehicle; the photos keep their real time
--      and are marked late. The end time of the shift does not change.
--   3) the operations manager and the fleet manager are told the shift closed without photos.
--   4) two ways out, so nobody is stuck: another courier starts on the same vehicle (his start photos show its
--      condition), or a manager with edit rights on operations / fleet waives the photos and writes why.
-- Shifts closed before this migration are not touched (photos_state stays empty).

alter table public.shifts
  add column if not exists photos_state text check (photos_state in ('due', 'late', 'covered', 'waived')),
  add column if not exists photos_at    timestamptz,
  add column if not exists photos_by    text,
  add column if not exists photos_note  text;
create index if not exists shifts_photos_due_idx on public.shifts (user_id) where photos_state = 'due';

-- the courier's shift that still waits for photos ---------------------------------------------
create or replace function public.courier_shift_due() returns jsonb
 language sql stable security definer set search_path = public as $f$
  select jsonb_build_object('id', s.id, 'vehicle_id', s.vehicle_id, 'vehicle_label', s.vehicle_label, 'started_at', s.started_at, 'ended_at', s.ended_at)
  from public.shifts s
  where s.user_id = auth.uid() and s.photos_state = 'due' and public.app_role() = 'courier'
  order by s.ended_at desc limit 1
$f$;

-- late photos: same checks as the normal end photos (4 sides, uploaded by him in the last 3 hours) --------
create or replace function public.courier_shift_late_photos(p_photos jsonb) returns jsonb
 language plpgsql security definer set search_path = public as $f$
declare me uuid := auth.uid(); emp text := public.app_emp(); s public.shifts;
begin
  if me is null or public.app_role() is distinct from 'courier' or emp is null then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into s from public.shifts where user_id = me and photos_state = 'due' order by ended_at desc limit 1 for update;
  if s.id is null then raise exception 'no photos due' using errcode = '22023'; end if;
  insert into public.shift_photos (shift_id, user_id, emp_id, vehicle_id, kind, side, path, taken_at, lat, lng, acc, bytes)
    select shift_id, user_id, emp_id, vehicle_id, kind, side, path, taken_at, lat, lng, acc, bytes from public._shift_photo_rows(p_photos, 'end', s.id, emp, s.vehicle_id);
  update public.shifts set photos_state = 'late', photos_at = now(), photos_by = s.emp_name where id = s.id;
  return jsonb_build_object('id', s.id, 'photos_state', 'late');
end $f$;

-- a manager lets the courier go on without photos (vehicle in the workshop, taken back, ...) ---------------
create or replace function public.shift_photos_waive(p_shift uuid, p_note text) returns boolean
 language plpgsql security definer set search_path = public as $f$
declare nm text; who uuid;
begin
  if not (public.can_do('ops', 'edit') or public.can_do('fleet', 'edit')) then raise exception 'not allowed' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_note, ''))) < 3 then raise exception 'reason required' using errcode = '22023'; end if;
  select coalesce(nullif(name, ''), username) into nm from public.profiles where id = auth.uid();
  update public.shifts set photos_state = 'waived', photos_at = now(), photos_by = nm, photos_note = left(btrim(p_note), 300)
   where id = p_shift and photos_state = 'due' returning user_id into who;
  if who is null then raise exception 'no photos due' using errcode = '22023'; end if;
  return true;
end $f$;

revoke execute on function public.courier_shift_due(), public.courier_shift_late_photos(jsonb), public.shift_photos_waive(uuid, text) from public, anon;
grant execute on function public.courier_shift_due(), public.courier_shift_late_photos(jsonb), public.shift_photos_waive(uuid, text) to authenticated;

-- start: refused while photos are due; a start on a vehicle settles the photos another courier owes for it -----
create or replace function public.courier_shift_start(p_photos jsonb, p_lat double precision, p_lng double precision, p_acc integer)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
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
  if exists (select 1 from public.shifts where user_id = me and photos_state = 'due') then raise exception 'late photos required' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('shift-vehicle:' || v.id));
  if exists (select 1 from public.shifts where vehicle_id = v.id and status = 'active') then raise exception 'vehicle in use' using errcode = '22023'; end if;

  insert into public.shifts (user_id, emp_id, emp_name, vehicle_id, vehicle_label, start_lat, start_lng, start_acc, is_test)
  values (me, emp, coalesce(ename, ''), v.id, concat_ws(' · ', nullif(v.data->>'type', ''), nullif(v.data->>'plate', '')), p_lat, p_lng, p_acc,
          coalesce((v.data->>'_test')::boolean, false))
  returning * into s;
  insert into public.shift_photos (shift_id, user_id, emp_id, vehicle_id, kind, side, path, taken_at, lat, lng, acc, bytes)
    select shift_id, user_id, emp_id, vehicle_id, kind, side, path, taken_at, lat, lng, acc, bytes from public._shift_photo_rows(p_photos, 'start', s.id, emp, v.id);
  update public.shifts set photos_state = 'covered', photos_at = now(), photos_by = s.emp_name where vehicle_id = v.id and photos_state = 'due';

  insert into public.courier_locations (user_id, emp_id, shift_id, lat, lng, acc, state, updated_at)
  values (me, emp, s.id, p_lat, p_lng, p_acc, 'on', now())
  on conflict (user_id) do update set emp_id = excluded.emp_id, shift_id = excluded.shift_id, lat = excluded.lat, lng = excluded.lng,
     acc = excluded.acc, state = 'on', updated_at = now();
  insert into public.location_log (user_id, emp_id, shift_id, lat, lng, acc) values (me, emp, s.id, p_lat, p_lng, p_acc);
  return to_jsonb(s);
end $function$;

-- automatic close: marks the shift, asks the courier for the photos, tells the two managers -----------------
create or replace function public.shift_autoclose() returns integer
 language plpgsql security definer set search_path to 'public' as $function$
declare s public.shifts; lp record; n integer := 0; st text; en text; mgr uuid[]; veh text; lim interval := interval '11 hours'; warn interval := interval '10 hours 30 minutes';
begin
  -- 30 minutes before the limit: one reminder per shift to close it and photograph the vehicle
  for s in select * from public.shifts where status = 'active' and warned_at is null and started_at <= now() - warn and started_at > now() - lim for update skip locked loop
    update public.shifts set warned_at = now() where id = s.id;
    en := to_char((s.started_at + lim) at time zone 'Asia/Riyadh', 'HH12:MI AM');
    perform public.notify_users(array[s.user_id], 'shift_closed',
      'باقي 30 دقيقة على نهاية مناوبتك',
      format('باقي 30 دقيقة على نهاية مناوبتك (11 ساعة). أنهِ المناوبة وصوّر المركبة قبل الإقفال التلقائي الساعة %s.', replace(replace(en, 'AM', 'ص'), 'PM', 'م')),
      '30 minutes left in your shift',
      format('30 minutes left in your shift (11 hours). End the shift and photograph the vehicle before it closes automatically at %s.', en),
      jsonb_build_object('key', 'shift_warn:' || s.id, 'shift_id', s.id));
  end loop;
  for s in select * from public.shifts where status = 'active' and started_at <= now() - lim order by started_at for update skip locked loop
    select lat, lng, acc into lp from public.location_log where shift_id = s.id and at <= s.started_at + lim order by at desc limit 1;
    update public.shifts set status = 'ended', ended_at = s.started_at + lim, auto_closed = true, photos_state = 'due',
           end_lat = lp.lat, end_lng = lp.lng, end_acc = lp.acc
     where id = s.id;
    update public.courier_locations set state = 'off', shift_id = null, updated_at = now() where user_id = s.user_id and shift_id = s.id;
    st := to_char(s.started_at at time zone 'Asia/Riyadh', 'HH12:MI AM');
    en := to_char((s.started_at + lim) at time zone 'Asia/Riyadh', 'HH12:MI AM');
    veh := coalesce(nullif(s.vehicle_label, ''), s.vehicle_id, '—');
    perform public.notify_users(array[s.user_id], 'shift_closed',
      'أُغلقت مناوبتك تلقائياً، صوّر المركبة الآن',
      format('وصلت مناوبتك الحد الأعلى 11 ساعة فأُغلقت تلقائياً. البداية %s والنهاية %s. افتح التطبيق وصوّر المركبة من جهاتها الأربع، فلن تتمكن من بدء مناوبة جديدة قبل ذلك.', replace(replace(st, 'AM', 'ص'), 'PM', 'م'), replace(replace(en, 'AM', 'ص'), 'PM', 'م')),
      'Your shift was closed automatically: photograph the car now',
      format('Your shift reached the 11-hour limit and was closed automatically. Started %s, ended %s. Open the app and photograph the car from its 4 sides; you cannot start a new shift before that.', st, en),
      jsonb_build_object('key', 'shift_closed:' || s.id, 'shift_id', s.id));
    select array_agg(id) into mgr from public.profiles where status = 'active' and role in ('ops_manager', 'fleet_manager');
    if mgr is not null then
      perform public.notify_users(mgr, 'shift_closed',
        'مناوبة أُغلقت دون تصوير المركبة',
        format('أُغلقت مناوبة %s تلقائياً الساعة %s دون تصوير المركبة (%s). لن يتمكن من بدء مناوبة جديدة قبل تصويرها.', coalesce(nullif(s.emp_name, ''), s.emp_id), replace(replace(en, 'AM', 'ص'), 'PM', 'م'), veh),
        'A shift closed without car photos',
        format('The shift of %s closed automatically at %s without photos of the car (%s). He cannot start a new shift before taking them.', coalesce(nullif(s.emp_name, ''), s.emp_id), en, veh),
        jsonb_build_object('key', 'shift_nophotos:' || s.id, 'shift_id', s.id));
    end if;
    n := n + 1;
  end loop;
  return n;
end $function$;
