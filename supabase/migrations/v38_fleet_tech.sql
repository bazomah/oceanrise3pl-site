-- v38: fleet app, phase 1 (maintenance technician).
-- * new role "technician": a field employee whose employee number starts with M- (maintenance).
--   It signs in to the same mobile app as the couriers and sees the technician pages there.
--   Existing roles and their permissions are not changed; the technician gets fleet "view" so he can read vehicles
--   and maintenance reports; every change he makes goes through the functions below.
-- * couriers report a road breakdown or a mechanical fault from the app; the report goes straight to the technicians,
--   highest priority first (accident 1, road breakdown 2, mechanical 3, general maintenance 4).
-- * the technician: on the way -> arrived -> inspection (4 photos, fault, action: fixed / tow / spare part) -> done.
--   Everything is kept in the maintenance record (table maint) and in the vehicle's log.
-- * notifications go out in Arabic and English; the phone shows the language of the app.

-- ---------- the role ----------
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role = any (array[
  'ceo','hr_manager','hr_officer','gov_relations','ops_manager','ops_supervisor','fleet_manager','fleet_supervisor',
  'finance_manager','accountant','cashier','employee','courier','technician']));

-- a technician is a field employee like a courier (not office staff)
create or replace function public.is_staff()
 returns boolean language sql stable security definer set search_path to 'public' as $function$
  select coalesce(public.app_role() not in ('employee','courier','technician'), false) $function$;

-- permissions of the new role only (the other roles are left exactly as they are)
update public.settings set value = value || jsonb_build_object('technician', jsonb_build_object(
  'overview','none','people','none','fleet','view','ops','none','licenses','none','approvals','none','finance','none',
  'attendance','none','reports','none','alerts','view','portal','edit','users','none','settings','none'))
where key = 'perms' and not (value ? 'technician');

-- ---------- the maintenance guard: changes made by the fleet functions below are allowed ----------
create or replace function public.fleet_flag()
 returns boolean language sql stable as $function$ select coalesce(current_setting('app.fleet', true), '') = 'on' $function$;

create or replace function public.guard_maint_update()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare o jsonb := old.data; n jsonb := new.data; st jsonb;
begin
  if new.id <> old.id then raise exception 'id is fixed' using errcode = '42501'; end if;
  new.created_by := old.created_by;
  if fin_flag() then return new; end if;
  if coalesce(o->>'status','') <> 'closed' and coalesce(n->>'status','') = 'closed' then
    if o->'settle' is null or o->'settle'->>'status' = 'due' then
      st := fin_calc_settle(new.id, n);
      new.data := case when st is null then n - 'settle' else n || jsonb_build_object('settle', st) end;
    elsif o ? 'settle' then
      new.data := n || jsonb_build_object('settle', o->'settle');
    end if;
    n := new.data;
  elsif (o->'settle') is distinct from (n->'settle') then
    raise exception 'the settlement is changed only by finance' using errcode = '42501';
  end if;
  -- v38: the technician's steps come from the fleet functions, which check who may do what
  if fleet_flag() then return new; end if;
  if coalesce(o->>'status','') = 'requested' and coalesce(n->>'status','') <> 'requested' then
    if coalesce(n->>'status','') not in ('open','declined') then raise exception 'a reported fault is accepted or declined first' using errcode = '42501'; end if;
    if not can_do('fleet','approve') then raise exception 'only the fleet manager decides' using errcode = '42501'; end if;
    if old.created_by = auth.uid() then raise exception 'you cannot approve your own request' using errcode = '42501'; end if;
  end if;
  if can_do('fleet','edit') then return new; end if;
  if (o - '_delReason') is distinct from (n - '_delReason') or new.emp_id is distinct from old.emp_id then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return new;
end $function$;

-- ---------- helpers ----------
create or replace function public.fleet_today() returns date language sql stable as $f$ select (now() at time zone 'Asia/Riyadh')::date $f$;

create or replace function public.fleet_techs() returns uuid[] language sql stable security definer set search_path to 'public' as $f$
  select coalesce(array_agg(id), '{}') from public.profiles where role = 'technician' and status = 'active' $f$;

create or replace function public.fleet_managers() returns uuid[] language sql stable security definer set search_path to 'public' as $f$
  select coalesce(array_agg(id), '{}') from public.profiles where role in ('fleet_manager','fleet_supervisor') and status = 'active' $f$;

-- 1 accident · 2 road breakdown · 3 mechanical fault (and older reports) · 4 general maintenance
create or replace function public.fleet_rank(k text) returns int language sql immutable as $f$
  select case k when 'accident' then 1 when 'breakdown' then 2 when 'mechanical' then 3 when 'service' then 4 else 3 end $f$;

create or replace function public.fleet_next_id() returns text language sql volatile security definer set search_path to 'public' as $f$
  select 'M-' || lpad((coalesce(max(nullif(regexp_replace(id, '\D', '', 'g'), '')::int), 0) + 1)::text, 3, '0') from public.maint $f$;

create or replace function public.fleet_cat(k text, c text, en boolean) returns text language sql immutable as $f$
  select case when en then case c
      when 'no_start' then 'does not start' when 'battery' then 'battery' when 'tire' then 'tyre' when 'overheat' then 'overheating'
      when 'fuel' then 'out of fuel' when 'engine' then 'engine' when 'brakes' then 'brakes' when 'ac' then 'air conditioning'
      when 'electrical' then 'electrical' when 'noise' then 'strange noise' when 'leak' then 'oil or water leak' else 'other' end
    else case c
      when 'no_start' then 'لا تعمل' when 'battery' then 'البطارية' when 'tire' then 'الإطار' when 'overheat' then 'ارتفاع الحرارة'
      when 'fuel' then 'نفاد الوقود' when 'engine' then 'المحرك' when 'brakes' then 'المكابح' when 'ac' then 'التكييف'
      when 'electrical' then 'الكهرباء' when 'noise' then 'صوت غير طبيعي' when 'leak' then 'تسريب زيت أو ماء' else 'أخرى' end end $f$;

create or replace function public.fleet_me() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('uid', p.id, 'name', coalesce(nullif(e.data->>'name',''), nullif(p.name,''), p.username), 'empId', coalesce(p.emp_id, ''))
  from public.profiles p left join public.employees e on e.id = nullif(p.emp_id, '') where p.id = auth.uid() $f$;

create or replace function public.fleet_ev(d jsonb, ev text, extra jsonb default '{}'::jsonb) returns jsonb language sql stable as $f$
  select d || jsonb_build_object('timeline', coalesce(d->'timeline', '[]'::jsonb) || jsonb_build_array(
    jsonb_build_object('at', now(), 'ev', ev, 'by', public.fleet_me()->>'name') || extra)) $f$;

-- the vehicle's log, as the dashboard writes it
create or replace function public.fleet_vlog(p_vid text, p_text text, p_status text default null, p_last boolean default false)
 returns void language plpgsql security definer set search_path to 'public' as $f$
begin
  if coalesce(p_vid, '') = '' then return; end if;
  update public.vehicles set
    data = data
      || jsonb_build_object('log', coalesce(data->'log', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('date', public.fleet_today(), 'text', p_text)))
      || case when p_status is null then '{}'::jsonb else jsonb_build_object('status', p_status) end
      || case when p_last then jsonb_build_object('lastMaintenance', public.fleet_today()) else '{}'::jsonb end,
    updated_at = now()
  where id = p_vid;
end $f$;

-- a vehicle goes back to "ready" once nothing is open on it
create or replace function public.fleet_vready(p_vid text) returns void language plpgsql security definer set search_path to 'public' as $f$
begin
  if coalesce(p_vid, '') = '' then return; end if;
  if not exists (select 1 from public.maint where data->>'vehicleId' = p_vid and data->>'status' in ('open','purchased')) then
    update public.vehicles set data = data || '{"status":"ready"}'::jsonb, updated_at = now() where id = p_vid and data->>'status' = 'maintenance';
  end if;
end $f$;

-- ---------- courier: report a road breakdown or a mechanical fault ----------
create or replace function public.courier_fault_report(p_kind text, p_cat text, p_issue text, p_vehicle text, p_plate text,
  p_files jsonb, p_lat double precision, p_lng double precision, p_acc integer)
 returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare me jsonb := public.fleet_me(); r text := public.app_role(); nid text; d jsonb; v jsonb; plate text; i int;
begin
  if auth.uid() is null or r is null or r not in ('courier','employee') then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_kind not in ('breakdown','mechanical') then raise exception 'bad kind' using errcode = '22023'; end if;
  p_issue := left(btrim(coalesce(p_issue, '')), 500);
  if p_issue = '' then raise exception 'issue required' using errcode = '22023'; end if;
  if p_lat is not null and (p_lat not between -90 and 90 or p_lng is null or p_lng not between -180 and 180) then raise exception 'bad point' using errcode = '22023'; end if;
  if p_files is null or jsonb_typeof(p_files) <> 'array' then p_files := '[]'::jsonb; end if;
  if jsonb_array_length(p_files) > 8 then raise exception 'too many files' using errcode = '22023'; end if;
  -- his own folder only
  for i in 0 .. jsonb_array_length(p_files) - 1 loop
    if split_part(coalesce(p_files->i->>'path', ''), '/', 1) is distinct from (me->>'empId') then raise exception 'bad file' using errcode = '42501'; end if;
  end loop;
  select data into v from public.vehicles where id = nullif(p_vehicle, '');
  plate := coalesce(nullif(v->>'plate', ''), left(btrim(coalesce(p_plate, '')), 20));
  if v is null and plate = '' then raise exception 'vehicle required' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('maint-id'));
  nid := public.fleet_next_id();
  d := jsonb_build_object('id', nid, 'kind', p_kind, 'cat', coalesce(nullif(p_cat, ''), 'other'), 'issue', p_issue,
    'vehicleId', coalesce(v->>'id', ''), 'plate', plate, 'priority', case p_kind when 'breakdown' then 'high' else 'medium' end,
    'rank', public.fleet_rank(p_kind), 'status', 'open', 'stage', 'new', 'source', 'app', 'opened', public.fleet_today(), 'accepted', public.fleet_today(),
    'by', me->>'name', 'byUser', auth.uid(), 'empId', me->>'empId', 'files', p_files, 'reportedAt', now(),
    'loc', case when p_lat is null then null else jsonb_build_object('lat', p_lat, 'lng', p_lng, 'acc', p_acc, 'at', now()) end);
  d := public.fleet_ev(d, 'reported');
  insert into public.maint (id, emp_id, data) values (nid, coalesce(me->>'empId', ''), d);
  if v is not null then
    perform public.fleet_vlog(v->>'id', 'بلاغ ' || case p_kind when 'breakdown' then 'تعطل على الطريق' else 'عطل ميكانيكي' end || ': ' || left(p_issue, 80), 'maintenance');
  end if;
  perform public.notify_users(public.fleet_techs(), 'maint_update',
    case p_kind when 'breakdown' then 'بلاغ تعطّل على الطريق ' else 'بلاغ عطل ميكانيكي ' end || nid,
    'أبلغ ' || (me->>'name') || ' عن ' || case p_kind when 'breakdown' then 'تعطّل مركبته على الطريق' else 'عطل ميكانيكي في مركبته' end
      || ' (' || public.fleet_cat(p_kind, p_cat, false) || ').' || E'\n' || 'المركبة: ' || coalesce(nullif(plate, ''), '—') || E'\n' || p_issue,
    case p_kind when 'breakdown' then 'Road breakdown ' else 'Mechanical fault ' end || nid,
    (me->>'name') || ' reported ' || case p_kind when 'breakdown' then 'a breakdown on the road' else 'a mechanical fault' end
      || ' (' || public.fleet_cat(p_kind, p_cat, true) || ').' || E'\n' || 'Vehicle: ' || coalesce(nullif(plate, ''), '—') || E'\n' || p_issue,
    jsonb_build_object('ref', nid, 'ref_kind', 'maint'));
  return d;
end $f$;

-- ---------- technician: the queue, highest priority first ----------
create or replace function public.tech_queue()
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin
  if public.app_role() is distinct from 'technician' then raise exception 'not allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(x.j order by x.rk, x.created_at) from (
    select m.created_at, coalesce((m.data->>'rank')::int, public.fleet_rank(m.data->>'kind')) rk,
      m.data || jsonb_build_object(
        'courier', jsonb_build_object('name', coalesce(nullif(e.data->>'name', ''), m.data->>'by'), 'phone', coalesce(e.data->>'phone', '')),
        'vehicle', case when v.id is null then null else jsonb_build_object('id', v.id, 'type', v.data->>'type', 'plate', v.data->>'plate') end,
        'live', (select jsonb_build_object('lat', l.lat, 'lng', l.lng, 'at', l.updated_at) from public.courier_locations l
                 where l.user_id::text = m.data->>'byUser' and l.updated_at > now() - interval '30 minutes' and l.state = 'on')) j
    from public.maint m
    left join public.employees e on e.id = nullif(m.data->>'empId', '')
    left join public.vehicles v on v.id = nullif(m.data->>'vehicleId', '')
    where m.data->>'status' in ('requested','open','purchased')) x), '[]'::jsonb);
end $f$;

-- one record for a technician step, locked; checks the role and that the record is still open
create or replace function public.tech_take(p_id text) returns public.maint language plpgsql security definer set search_path to 'public' as $f$
declare m public.maint;
begin
  if public.app_role() is distinct from 'technician' then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into m from public.maint where id = p_id for update;
  if m.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if m.data->>'status' not in ('requested','open','purchased') then raise exception 'closed' using errcode = '22023'; end if;
  perform set_config('app.fleet', 'on', true);
  return m;
end $f$;

create or replace function public.tech_notify_reporter(d jsonb, ar_t text, ar_b text, en_t text, en_b text) returns void
 language plpgsql security definer set search_path to 'public' as $f$
begin
  if coalesce(d->>'byUser', '') ~ '^[0-9a-f-]{36}$' then
    perform public.notify_users(array[(d->>'byUser')::uuid], 'maint_update', ar_t, ar_b, en_t, en_b, jsonb_build_object('ref', d->>'id', 'ref_kind', 'maint'));
  end if;
end $f$;

-- on the way to the courier (the record is his from now on)
create or replace function public.tech_enroute(p_id text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare m public.maint := public.tech_take(p_id); me jsonb := public.fleet_me(); d jsonb;
begin
  if coalesce(m.data->>'stage', 'new') not in ('new','enroute') then raise exception 'wrong step' using errcode = '22023'; end if;
  if m.data->'tech'->>'uid' is not null and m.data->'tech'->>'uid' <> auth.uid()::text then raise exception 'taken' using errcode = '22023'; end if;
  d := m.data || jsonb_build_object('stage', 'enroute', 'enrouteAt', now(), 'tech', me,
        'status', case when m.data->>'status' = 'requested' then 'open' else m.data->>'status' end,
        'accepted', coalesce(m.data->>'accepted', public.fleet_today()::text), 'assignedTo', me->>'uid', 'assignedName', me->>'name', 'technician', me->>'name');
  d := public.fleet_ev(d, 'enroute');
  update public.maint set data = d, updated_at = now() where id = p_id;
  perform public.tech_notify_reporter(d, 'الفنيّ في طريقه إليك',
    'توجّه الفنيّ ' || (me->>'name') || ' إلى موقعك لمعاينة البلاغ ' || p_id || '. ابقَ بالقرب من المركبة إن أمكن.',
    'The technician is on the way',
    'Technician ' || (me->>'name') || ' is heading to your location to inspect report ' || p_id || '. Please stay near the vehicle if you can.');
  return d;
end $f$;

create or replace function public.tech_arrived(p_id text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare m public.maint := public.tech_take(p_id); me jsonb := public.fleet_me(); d jsonb;
begin
  if coalesce(m.data->>'stage', '') <> 'enroute' then raise exception 'wrong step' using errcode = '22023'; end if;
  if m.data->'tech'->>'uid' <> auth.uid()::text then raise exception 'taken' using errcode = '22023'; end if;
  d := public.fleet_ev(m.data || jsonb_build_object('stage', 'arrived', 'arrivedAt', now()), 'arrived');
  update public.maint set data = d, updated_at = now() where id = p_id;
  perform public.tech_notify_reporter(d, 'وصل الفنيّ',
    'وصل الفنيّ ' || (me->>'name') || ' إلى موقعك وبدأ معاينة المركبة (البلاغ ' || p_id || ').',
    'The technician has arrived',
    'Technician ' || (me->>'name') || ' has reached your location and started inspecting the vehicle (report ' || p_id || ').');
  return d;
end $f$;

-- the inspection: four photos (front, back, right, left), the fault and what was done
create or replace function public.tech_inspect(p_id text, p_photos jsonb, p_fault text, p_action text, p_notes text, p_part text)
 returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare m public.maint := public.tech_take(p_id); me jsonb := public.fleet_me(); d jsonb; i int; side text; sides text[] := '{}'; plate text; vid text;
begin
  -- a road breakdown is inspected on site, after "arrived"; a mechanical fault may be inspected at any time
  if coalesce(m.data->>'kind', '') = 'breakdown' and coalesce(m.data->>'stage', '') <> 'arrived' then raise exception 'wrong step' using errcode = '22023'; end if;
  if m.data->'tech'->>'uid' is not null and m.data->'tech'->>'uid' <> auth.uid()::text then raise exception 'taken' using errcode = '22023'; end if;
  if coalesce(m.data->>'stage', 'new') in ('tow','part','done') then raise exception 'wrong step' using errcode = '22023'; end if;
  if p_action not in ('fixed','tow','part') then raise exception 'bad action' using errcode = '22023'; end if;
  if p_fault not in ('engine','battery','tire','electrical','brakes','cooling','transmission','other') then raise exception 'bad fault' using errcode = '22023'; end if;
  if p_photos is null or jsonb_typeof(p_photos) <> 'array' then raise exception 'photos required' using errcode = '22023'; end if;
  for i in 0 .. jsonb_array_length(p_photos) - 1 loop
    side := p_photos->i->>'side';
    if split_part(coalesce(p_photos->i->>'path', ''), '/', 1) is distinct from (me->>'empId') then raise exception 'bad file' using errcode = '42501'; end if;
    if side in ('front','back','right','left') then sides := array_append(sides, side); end if;
  end loop;
  if not (sides @> array['front','back','right','left']) then raise exception 'four photos required' using errcode = '22023'; end if;
  if p_action = 'part' and btrim(coalesce(p_part, '')) = '' then raise exception 'part required' using errcode = '22023'; end if;
  d := m.data || jsonb_build_object(
    'tech', coalesce(m.data->'tech', me), 'assignedTo', me->>'uid', 'assignedName', me->>'name', 'technician', me->>'name',
    'inspect', jsonb_build_object('photos', p_photos, 'fault', p_fault, 'action', p_action, 'notes', left(btrim(coalesce(p_notes, '')), 1000),
                                  'part', left(btrim(coalesce(p_part, '')), 200), 'at', now(), 'by', me->>'name'),
    'stage', case p_action when 'fixed' then 'done' else p_action end,
    'towNeeded', p_action = 'tow', 'waitPart', p_action = 'part',
    'files', coalesce(m.data->'files', '[]'::jsonb) || p_photos,
    'note', left(btrim(coalesce(p_notes, '')), 1000));
  if p_action = 'fixed' then d := d || jsonb_build_object('status', 'closed', 'closed', public.fleet_today()); end if;
  if d->>'status' = 'requested' then d := d || jsonb_build_object('status', 'open', 'accepted', public.fleet_today()); end if;
  d := public.fleet_ev(d, 'inspected', jsonb_build_object('action', p_action));
  update public.maint set data = d, updated_at = now() where id = p_id;
  vid := d->>'vehicleId'; plate := coalesce(nullif(d->>'plate', ''), '—');
  if p_action = 'fixed' then
    perform public.fleet_vlog(vid, 'اكتملت الصيانة: ' || left(coalesce(d->>'issue', ''), 80), null, true);
    perform public.fleet_vready(vid);
    -- the courier is told by the maintenance trigger ("fixed and closed")
  else
    perform public.fleet_vlog(vid, case p_action when 'tow' then 'معاينة الفني: تحتاج المركبة إلى سحب' else 'معاينة الفني: تحتاج المركبة إلى قطعة غيار: ' || left(p_part, 80) end, 'maintenance');
    perform public.tech_notify_reporter(d,
      case p_action when 'tow' then 'تحتاج المركبة إلى سحب' else 'تحتاج المركبة إلى قطعة غيار' end,
      'انتهت معاينة البلاغ ' || p_id || '. ' || case p_action when 'tow' then 'سيُرتَّب سحب المركبة إلى الورشة.' else 'ستُصلَح المركبة بعد توفير القطعة: ' || p_part || '.' end,
      case p_action when 'tow' then 'The vehicle needs towing' else 'The vehicle needs a spare part' end,
      'Report ' || p_id || ' was inspected. ' || case p_action when 'tow' then 'Towing to the workshop will be arranged.' else 'It will be repaired once the part is available: ' || p_part || '.' end);
    perform public.notify_users(public.fleet_managers(), 'maint_update',
      case p_action when 'tow' then 'مركبة تحتاج إلى سحب ' else 'مركبة تحتاج إلى قطعة غيار ' end || plate,
      'البلاغ ' || p_id || ' · ' || coalesce(d->>'issue', '') || E'\n' || 'الفني: ' || (me->>'name') || case p_action when 'part' then E'\n' || 'القطعة: ' || p_part else '' end,
      case p_action when 'tow' then 'Vehicle needs towing ' else 'Vehicle needs a spare part ' end || plate,
      'Report ' || p_id || ' · ' || coalesce(d->>'issue', '') || E'\n' || 'Technician: ' || (me->>'name') || case p_action when 'part' then E'\n' || 'Part: ' || p_part else '' end,
      jsonb_build_object('ref', p_id, 'ref_kind', 'maint'));
  end if;
  return d;
end $f$;

-- after towing or after fitting the part: the repair is done
create or replace function public.tech_finish(p_id text, p_notes text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare m public.maint := public.tech_take(p_id); me jsonb := public.fleet_me(); d jsonb;
begin
  if coalesce(m.data->>'stage', '') not in ('tow','part','work') then raise exception 'wrong step' using errcode = '22023'; end if;
  d := m.data || jsonb_build_object('stage', 'done', 'status', 'closed', 'closed', public.fleet_today(), 'towNeeded', false, 'waitPart', false,
       'finish', jsonb_build_object('notes', left(btrim(coalesce(p_notes, '')), 1000), 'at', now(), 'by', me->>'name'));
  d := public.fleet_ev(d, 'finished');
  update public.maint set data = d, updated_at = now() where id = p_id;
  perform public.fleet_vlog(d->>'vehicleId', 'اكتملت الصيانة: ' || left(coalesce(d->>'issue', ''), 80), null, true);
  perform public.fleet_vready(d->>'vehicleId');
  return d;
end $f$;

-- general maintenance done by the technician (oil, filters, light or medium faults); done now or still in the workshop
create or replace function public.tech_service(p_vehicle text, p_type text, p_notes text, p_files jsonb, p_km integer, p_done boolean)
 returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare me jsonb := public.fleet_me(); v jsonb; nid text; d jsonb; lbl text; i int;
begin
  if public.app_role() is distinct from 'technician' then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_type not in ('oil','filter','oil_filter','tires','light','medium','other') then raise exception 'bad type' using errcode = '22023'; end if;
  select data into v from public.vehicles where id = p_vehicle;
  if v is null then raise exception 'vehicle required' using errcode = '22023'; end if;
  if p_files is null or jsonb_typeof(p_files) <> 'array' then p_files := '[]'::jsonb; end if;
  for i in 0 .. jsonb_array_length(p_files) - 1 loop
    if split_part(coalesce(p_files->i->>'path', ''), '/', 1) is distinct from (me->>'empId') then raise exception 'bad file' using errcode = '42501'; end if;
  end loop;
  if p_type in ('light','medium','other') and btrim(coalesce(p_notes, '')) = '' then raise exception 'notes required' using errcode = '22023'; end if;
  if p_km is not null and (p_km < 0 or p_km > 3000000) then raise exception 'bad km' using errcode = '22023'; end if;
  lbl := case p_type when 'oil' then 'تغيير زيت' when 'filter' then 'تغيير فلتر' when 'oil_filter' then 'تغيير زيت وفلتر' when 'tires' then 'إطارات'
         when 'light' then 'عطل خفيف' when 'medium' then 'عطل متوسط' else 'صيانة' end;
  perform pg_advisory_xact_lock(hashtext('maint-id'));
  nid := public.fleet_next_id();
  d := jsonb_build_object('id', nid, 'kind', 'service', 'cat', p_type, 'issue', lbl || coalesce(' — ' || nullif(left(btrim(coalesce(p_notes, '')), 300), ''), ''),
    'vehicleId', p_vehicle, 'plate', v->>'plate', 'priority', 'low', 'rank', 4, 'source', 'tech',
    'status', case when coalesce(p_done, true) then 'closed' else 'open' end, 'stage', case when coalesce(p_done, true) then 'done' else 'work' end,
    'opened', public.fleet_today(), 'accepted', public.fleet_today(), 'closed', case when coalesce(p_done, true) then public.fleet_today()::text end,
    'by', me->>'name', 'byUser', me->>'uid', 'empId', me->>'empId', 'tech', me, 'assignedTo', me->>'uid', 'assignedName', me->>'name', 'technician', me->>'name',
    'files', p_files, 'km', p_km, 'note', left(btrim(coalesce(p_notes, '')), 1000));
  d := public.fleet_ev(d, case when coalesce(p_done, true) then 'service' else 'service_open' end);
  insert into public.maint (id, emp_id, data) values (nid, coalesce(me->>'empId', ''), d);
  if coalesce(p_done, true) then perform public.fleet_vlog(p_vehicle, lbl || ' (الفني ' || (me->>'name') || ')' || coalesce(' · ' || p_km || ' كم', ''), null, true);
  else perform public.fleet_vlog(p_vehicle, 'في الورشة: ' || lbl, 'maintenance'); end if;
  return d;
end $f$;

revoke all on function public.courier_fault_report(text, text, text, text, text, jsonb, double precision, double precision, integer) from public, anon;
revoke all on function public.tech_queue() from public, anon;
revoke all on function public.tech_enroute(text) from public, anon;
revoke all on function public.tech_arrived(text) from public, anon;
revoke all on function public.tech_inspect(text, jsonb, text, text, text, text) from public, anon;
revoke all on function public.tech_finish(text, text) from public, anon;
revoke all on function public.tech_service(text, text, text, jsonb, integer, boolean) from public, anon;
grant execute on function public.courier_fault_report(text, text, text, text, text, jsonb, double precision, double precision, integer) to authenticated;
grant execute on function public.tech_queue() to authenticated;
grant execute on function public.tech_enroute(text) to authenticated;
grant execute on function public.tech_arrived(text) to authenticated;
grant execute on function public.tech_inspect(text, jsonb, text, text, text, text) to authenticated;
grant execute on function public.tech_finish(text, text) to authenticated;
grant execute on function public.tech_service(text, text, text, jsonb, integer, boolean) to authenticated;
-- internal helpers are not called from the app
revoke all on function public.tech_take(text) from public, anon, authenticated;
revoke all on function public.tech_notify_reporter(jsonb, text, text, text, text) from public, anon, authenticated;
revoke all on function public.fleet_vlog(text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.fleet_vready(text) from public, anon, authenticated;
revoke all on function public.fleet_next_id() from public, anon, authenticated;
revoke all on function public.fleet_techs() from public, anon, authenticated;
revoke all on function public.fleet_managers() from public, anon, authenticated;
