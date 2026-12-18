-- v39: fleet app, phase 2 (accidents).
-- The courier reports an accident from the app (safety first, where the damage is and how bad, how it happened,
-- four photos, location). The technician goes to him, corrects the description so the courier can show it to
-- traffic police or Najm, writes the technical state (drivable, towing, notes) and refers the case.
-- Then: fleet manager (registration, licence, accident report from Najm or traffic, repair estimate, fault share)
--   -> 100 % on the company's driver: the case closes with the fleet papers;
--   -> otherwise HR (commercial registration, VAT certificate, IBAN letter, national address, claim) confirms the claim
--      -> compensation expected: finance records it and closes the case; none: the case closes.
-- Each step is done through the functions below; nobody writes the table directly.

create table if not exists public.accidents (
  id text primary key,
  emp_id text not null default '',
  data jsonb not null default '{}'::jsonb,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.accidents enable row level security;
drop policy if exists acc_read on public.accidents;
create policy acc_read on public.accidents for select to authenticated using (
  (select public.app_role()) is not null and (
    (select public.can_do('fleet', 'view')) or (select public.can_do('people', 'view')) or (select public.can_do('finance', 'view'))
    or emp_id = (select public.app_emp()) or (select public.app_role()) = 'technician'));
grant select on public.accidents to authenticated;
drop trigger if exists audit_accidents on public.accidents;
create trigger audit_accidents after insert or delete or update on public.accidents for each row execute function public.audit_row();

-- files kept in an accident can be opened by whoever can read the accident
create or replace function public.can_read_file(p text)
 returns boolean language sql stable set search_path to 'public' as $function$
  select exists (select 1 from public.requests r where jsonb_path_exists(r.data, '$.** ? (@.path == $p)', jsonb_build_object('p', p)))
      or exists (select 1 from public.maint m where jsonb_path_exists(m.data, '$.** ? (@.path == $p)', jsonb_build_object('p', p)))
      or exists (select 1 from public.accidents a where jsonb_path_exists(a.data, '$.** ? (@.path == $p)', jsonb_build_object('p', p))) $function$;

-- active users whose role reaches a level on a page (for notifications)
create or replace function public.acc_users(p_page text, p_lvl text) returns uuid[] language sql stable security definer set search_path to 'public' as $f$
  select coalesce(array_agg(p.id), '{}') from public.profiles p
  where p.status = 'active' and public.lv_rank(((select value from public.settings where key = 'perms') -> p.role) ->> p_page) >= public.lv_rank(p_lvl) $f$;

create or replace function public.acc_next_id() returns text language sql volatile security definer set search_path to 'public' as $f$
  select 'A-' || lpad((coalesce(max(nullif(regexp_replace(id, '\D', '', 'g'), '')::int), 0) + 1)::text, 3, '0') from public.accidents $f$;

-- files must sit in the caller's own folder (the dashboard's staff folder for office users)
create or replace function public.acc_files_ok(p_files jsonb, p_folder text) returns boolean language plpgsql immutable as $f$
declare i int;
begin
  if p_files is null then return true; end if;
  if jsonb_typeof(p_files) <> 'array' then return false; end if;
  for i in 0 .. jsonb_array_length(p_files) - 1 loop
    if split_part(coalesce(p_files->i->>'path', ''), '/', 1) is distinct from p_folder then return false; end if;
  end loop;
  return true;
end $f$;

create or replace function public.acc_notify(p_users uuid[], d jsonb, ar_t text, ar_b text, en_t text, en_b text) returns void
 language plpgsql security definer set search_path to 'public' as $f$
begin
  perform public.notify_users(p_users, 'maint_update', ar_t, ar_b, en_t, en_b, jsonb_build_object('ref', d->>'id', 'ref_kind', 'accident'));
end $f$;
create or replace function public.acc_reporter(d jsonb) returns uuid[] language sql immutable as $f$
  select case when coalesce(d->>'byUser', '') ~ '^[0-9a-f-]{36}$' then array[(d->>'byUser')::uuid] else '{}'::uuid[] end $f$;

-- ---------- courier: report ----------
create or replace function public.courier_accident_report(p jsonb)
 returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare me jsonb := public.fleet_me(); r text := public.app_role(); nid text; d jsonb; v jsonb; plate text; i int; side text; sides text[] := '{}';
  zones jsonb; injury boolean := coalesce((p->>'injury')::boolean, false); lat double precision := (p->>'lat')::double precision; lng double precision := (p->>'lng')::double precision;
begin
  if auth.uid() is null or r is null or r not in ('courier','employee') then raise exception 'not allowed' using errcode = '42501'; end if;
  zones := coalesce(p->'zones', '[]'::jsonb);
  if jsonb_typeof(zones) <> 'array' or jsonb_array_length(zones) = 0
     or exists (select 1 from jsonb_array_elements_text(zones) z where z not in ('front','back','right','left','roof','under')) then
    raise exception 'zones required' using errcode = '22023'; end if;
  if coalesce(p->>'severity', '') not in ('light','medium','severe') then raise exception 'severity required' using errcode = '22023'; end if;
  if coalesce(p->>'how', '') not in ('rear','front','side','junction','object','reversing','parked','other') then raise exception 'how required' using errcode = '22023'; end if;
  if btrim(coalesce(p->>'desc', '')) = '' then raise exception 'description required' using errcode = '22023'; end if;
  if lat is not null and (lat not between -90 and 90 or lng is null or lng not between -180 and 180) then raise exception 'bad point' using errcode = '22023'; end if;
  if jsonb_typeof(coalesce(p->'photos', 'null')) <> 'array' then raise exception 'photos required' using errcode = '22023'; end if;
  if not public.acc_files_ok(p->'photos', me->>'empId') or not public.acc_files_ok(coalesce(p->'extra', '[]'), me->>'empId') then raise exception 'bad file' using errcode = '42501'; end if;
  for i in 0 .. jsonb_array_length(p->'photos') - 1 loop
    side := p->'photos'->i->>'side'; if side in ('front','back','right','left') then sides := array_append(sides, side); end if;
  end loop;
  if not (sides @> array['front','back','right','left']) then raise exception 'four photos required' using errcode = '22023'; end if;
  if jsonb_array_length(coalesce(p->'extra', '[]')) > 6 then raise exception 'too many files' using errcode = '22023'; end if;
  select data into v from public.vehicles where id = nullif(p->>'vehicleId', '');
  plate := coalesce(nullif(v->>'plate', ''), left(btrim(coalesce(p->>'plate', '')), 20));
  if v is null and plate = '' then raise exception 'vehicle required' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('accident-id'));
  nid := public.acc_next_id();
  d := jsonb_build_object('id', nid, 'kind', 'accident', 'rank', 1, 'priority', 'high', 'status', 'open', 'stage', 'new',
    'opened', public.fleet_today(), 'reportedAt', now(), 'by', me->>'name', 'byUser', auth.uid(), 'empId', me->>'empId',
    'vehicleId', coalesce(v->>'id', ''), 'plate', plate,
    'injury', injury, 'injuryNote', left(btrim(coalesce(p->>'injuryNote', '')), 300),
    'damage', jsonb_build_object('zones', zones, 'severity', p->>'severity', 'drivable', coalesce((p->>'drivable')::boolean, true)),
    'how', jsonb_build_object('type', p->>'how', 'parties', greatest(0, least(9, coalesce((p->>'parties')::int, 1))), 'otherPlate', left(btrim(coalesce(p->>'otherPlate', '')), 30)),
    'desc', left(btrim(p->>'desc'), 1500), 'photos', p->'photos', 'extra', coalesce(p->'extra', '[]'::jsonb),
    'loc', case when lat is null then null else jsonb_build_object('lat', lat, 'lng', lng, 'acc', (p->>'acc')::int, 'at', now()) end);
  d := public.fleet_ev(d, 'reported');
  insert into public.accidents (id, emp_id, data) values (nid, coalesce(me->>'empId', ''), d);
  if v is not null then
    perform public.fleet_vlog(v->>'id', 'حادث ' || nid || ' (' || case p->>'severity' when 'light' then 'خفيف' when 'medium' then 'متوسط' else 'شديد' end || ')',
      case when coalesce((p->>'drivable')::boolean, true) then null else 'maintenance' end);
  end if;
  perform public.acc_notify(public.fleet_techs() || public.fleet_managers() || case when injury then public.acc_users('people', 'edit') else '{}'::uuid[] end, d,
    'حادث مروري ' || nid || case when injury then ' · توجد إصابة' else '' end,
    'أبلغ ' || (me->>'name') || ' عن حادث بالمركبة ' || coalesce(nullif(plate, ''), '—') || '.' || E'\n' || left(btrim(p->>'desc'), 300),
    'Traffic accident ' || nid || case when injury then ' · injury reported' else '' end,
    (me->>'name') || ' reported an accident with vehicle ' || coalesce(nullif(plate, ''), '—') || '.' || E'\n' || left(btrim(p->>'desc'), 300));
  return d;
end $f$;

-- ---------- technician ----------
create or replace function public.acc_take(p_id text, p_stages text[]) returns public.accidents language plpgsql security definer set search_path to 'public' as $f$
declare a public.accidents;
begin
  if public.app_role() is distinct from 'technician' then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into a from public.accidents where id = p_id for update;
  if a.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if coalesce(a.data->>'stage', '') <> all (p_stages) then raise exception 'wrong step' using errcode = '22023'; end if;
  if a.data->'tech'->>'uid' is not null and a.data->'tech'->>'uid' <> auth.uid()::text then raise exception 'taken' using errcode = '22023'; end if;
  return a;
end $f$;

create or replace function public.acc_enroute(p_id text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a public.accidents := public.acc_take(p_id, array['new','enroute']); me jsonb := public.fleet_me(); d jsonb;
begin
  d := public.fleet_ev(a.data || jsonb_build_object('stage', 'enroute', 'enrouteAt', now(), 'tech', me), 'enroute');
  update public.accidents set data = d, updated_at = now() where id = p_id;
  perform public.acc_notify(public.acc_reporter(d), d, 'الفنيّ في طريقه إليك',
    'توجّه الفنيّ ' || (me->>'name') || ' إلى موقع الحادث ' || p_id || '. ابقَ في مكان آمن بالقرب من المركبة.',
    'The technician is on the way',
    'Technician ' || (me->>'name') || ' is heading to the accident ' || p_id || '. Please wait somewhere safe near the vehicle.');
  return d;
end $f$;

create or replace function public.acc_arrived(p_id text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a public.accidents := public.acc_take(p_id, array['enroute']); me jsonb := public.fleet_me(); d jsonb;
begin
  d := public.fleet_ev(a.data || jsonb_build_object('stage', 'arrived', 'arrivedAt', now()), 'arrived');
  update public.accidents set data = d, updated_at = now() where id = p_id;
  perform public.acc_notify(public.acc_reporter(d), d, 'وصل الفنيّ',
    'وصل الفنيّ ' || (me->>'name') || ' إلى موقع الحادث ' || p_id || ' وبدأ المعاينة.',
    'The technician has arrived', 'Technician ' || (me->>'name') || ' has reached the accident ' || p_id || ' and started the inspection.');
  return d;
end $f$;

-- the technician's review: corrected description (shown by the courier to traffic police or Najm), technical state, referral
create or replace function public.acc_triage(p_id text, p_corrected text, p_drivable boolean, p_tow boolean, p_notes text, p_photos jsonb)
 returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a public.accidents := public.acc_take(p_id, array['arrived']); me jsonb := public.fleet_me(); d jsonb;
begin
  if btrim(coalesce(p_corrected, '')) = '' then raise exception 'description required' using errcode = '22023'; end if;
  if btrim(coalesce(p_notes, '')) = '' then raise exception 'notes required' using errcode = '22023'; end if;
  if not public.acc_files_ok(coalesce(p_photos, '[]'), me->>'empId') then raise exception 'bad file' using errcode = '42501'; end if;
  d := a.data || jsonb_build_object('stage', 'fleet', 'tri', jsonb_build_object(
      'corrected', left(btrim(p_corrected), 1500), 'drivable', coalesce(p_drivable, true), 'tow', coalesce(p_tow, false),
      'notes', left(btrim(p_notes), 1000), 'photos', coalesce(p_photos, '[]'::jsonb), 'at', now(), 'by', me->>'name'));
  d := public.fleet_ev(d, 'referred');
  update public.accidents set data = d, updated_at = now() where id = p_id;
  perform public.fleet_vlog(d->>'vehicleId', 'معاينة الفني للحادث ' || p_id || ': ' || case when coalesce(p_tow, false) then 'تحتاج إلى سحب' when coalesce(p_drivable, true) then 'صالحة للسير' else 'غير صالحة للسير' end,
    case when coalesce(p_tow, false) or not coalesce(p_drivable, true) then 'maintenance' end);
  perform public.acc_notify(public.acc_reporter(d), d, 'وصف الحادث جاهز',
    'راجع الفنيّ وصف الحادث ' || p_id || ' واعتمده. افتح البلاغ واعرض الوصف على المرور أو نجم.',
    'The accident description is ready', 'The technician reviewed and approved the description of accident ' || p_id || '. Open the report and show it to the traffic police or Najm.');
  perform public.acc_notify(public.fleet_managers() || public.acc_users('fleet', 'edit') || public.acc_users('people', 'edit'), d,
    'حادث محال إليكم ' || p_id,
    'أحال الفنيّ ' || (me->>'name') || ' الحادث ' || p_id || ' (المركبة ' || coalesce(nullif(d->>'plate', ''), '—') || '). المطلوب الآن من الأسطول: الاستمارة والرخصة وتقرير الحادث وتقدير المركبة ونسبة الخطأ.',
    'Accident referred to you ' || p_id,
    'Technician ' || (me->>'name') || ' referred accident ' || p_id || ' (vehicle ' || coalesce(nullif(d->>'plate', ''), '—') || '). Next, the fleet: registration, licence, accident report, repair estimate and fault share.');
  return d;
end $f$;

-- ---------- office steps ----------
create or replace function public.acc_office_take(p_id text, p_page text, p_stage text) returns public.accidents language plpgsql security definer set search_path to 'public' as $f$
declare a public.accidents;
begin
  if not public.can_do(p_page, 'edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into a from public.accidents where id = p_id for update;
  if a.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if coalesce(a.data->>'stage', '') <> p_stage then raise exception 'wrong step' using errcode = '22023'; end if;
  return a;
end $f$;
create or replace function public.acc_has_docs(p_docs jsonb, p_keys text[]) returns boolean language sql immutable as $f$
  select p_docs is not null and jsonb_typeof(p_docs) = 'object'
     and not exists (select 1 from unnest(p_keys) k where jsonb_typeof(p_docs->k) is distinct from 'array' or jsonb_array_length(p_docs->k) = 0) $f$;
create or replace function public.acc_docs_ok(p_docs jsonb, p_folder text) returns boolean language sql immutable as $f$
  select not exists (select 1 from jsonb_each(coalesce(p_docs, '{}'::jsonb)) e where not public.acc_files_ok(e.value, p_folder)) $f$;
create or replace function public.acc_office_folder() returns text language sql stable security definer set search_path to 'public' as $f$
  select case when public.is_staff() then 'staff' else coalesce(public.app_emp(), '-') end $f$;

-- fleet: documents and the fault share
create or replace function public.acc_fleet(p_id text, p_docs jsonb, p_report_type text, p_report_no text, p_estimate numeric, p_fault int)
 returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a public.accidents := public.acc_office_take(p_id, 'fleet', 'fleet'); me jsonb := public.fleet_me(); d jsonb; closed boolean;
begin
  if not public.acc_has_docs(p_docs, array['registration','license','report','estimate']) then raise exception 'documents required' using errcode = '22023'; end if;
  if not public.acc_docs_ok(p_docs, public.acc_office_folder()) then raise exception 'bad file' using errcode = '42501'; end if;
  if p_report_type not in ('najm','traffic') then raise exception 'report type required' using errcode = '22023'; end if;
  if p_fault not in (0, 25, 50, 75, 100) then raise exception 'fault share required' using errcode = '22023'; end if;
  if p_estimate is not null and (p_estimate < 0 or p_estimate > 10000000) then raise exception 'bad amount' using errcode = '22023'; end if;
  closed := p_fault = 100;
  d := a.data || jsonb_build_object('fleet', jsonb_build_object('docs', p_docs, 'reportType', p_report_type, 'reportNo', left(btrim(coalesce(p_report_no, '')), 40),
          'estimate', p_estimate, 'fault', p_fault, 'at', now(), 'by', me->>'name'),
        'stage', case when closed then 'closed' else 'hr' end);
  if closed then d := d || jsonb_build_object('status', 'closed', 'closed', public.fleet_today(), 'outcome', 'company_fault'); end if;
  d := public.fleet_ev(d, case when closed then 'closed' else 'fleet_done' end, jsonb_build_object('fault', p_fault));
  update public.accidents set data = d, updated_at = now() where id = p_id;
  if closed then
    perform public.fleet_vlog(d->>'vehicleId', 'أُغلق ملف الحادث ' || p_id || ' (الخطأ 100% على سائق الشركة)');
    perform public.acc_notify(public.acc_reporter(d), d, 'أُغلق ملف الحادث ' || p_id, 'أُغلق ملف الحادث ' || p_id || '.', 'Accident ' || p_id || ' closed', 'The file of accident ' || p_id || ' was closed.');
  else
    perform public.acc_notify(public.acc_users('people', 'edit'), d, 'مطالبة حادث بانتظار الموارد البشرية ' || p_id,
      'أكمل الأسطول أوراق الحادث ' || p_id || ' (نسبة خطأ سائق الشركة ' || p_fault || '%). المطلوب: السجل التجاري والشهادة الضريبية وخطاب الآيبان والعنوان الوطني، ثم تأكيد رفع المطالبة.',
      'Accident claim waiting for HR ' || p_id,
      'The fleet completed the papers of accident ' || p_id || ' (company driver at fault ' || p_fault || '%). Needed: commercial registration, VAT certificate, IBAN letter, national address, then confirm the claim.');
  end if;
  return d;
end $f$;

-- HR: company documents and the claim
create or replace function public.acc_hr(p_id text, p_docs jsonb, p_claim_no text, p_insurer text, p_compensation boolean)
 returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a public.accidents := public.acc_office_take(p_id, 'people', 'hr'); me jsonb := public.fleet_me(); d jsonb; comp boolean := coalesce(p_compensation, true);
begin
  if not public.acc_has_docs(p_docs, array['cr','vat','iban','address']) then raise exception 'documents required' using errcode = '22023'; end if;
  if not public.acc_docs_ok(p_docs, public.acc_office_folder()) and not public.acc_docs_ok(p_docs, 'staff') then raise exception 'bad file' using errcode = '42501'; end if;
  d := a.data || jsonb_build_object('hr', jsonb_build_object('docs', p_docs, 'claimNo', left(btrim(coalesce(p_claim_no, '')), 60), 'insurer', left(btrim(coalesce(p_insurer, '')), 80),
          'compensation', comp, 'at', now(), 'by', me->>'name'),
        'stage', case when comp then 'finance' else 'closed' end);
  if not comp then d := d || jsonb_build_object('status', 'closed', 'closed', public.fleet_today(), 'outcome', 'no_compensation'); end if;
  d := public.fleet_ev(d, case when comp then 'claimed' else 'closed' end);
  update public.accidents set data = d, updated_at = now() where id = p_id;
  -- the company's papers are kept for the next claim
  insert into public.settings (key, value) values ('company_docs', jsonb_build_object('docs', p_docs, 'at', now(), 'by', me->>'name'))
    on conflict (key) do update set value = excluded.value;
  if comp then
    perform public.acc_notify(public.acc_users('finance', 'edit'), d, 'تعويض حادث بانتظار المالية ' || p_id,
      'رفعت الموارد البشرية مطالبة الحادث ' || p_id || coalesce(' (رقم المطالبة ' || nullif(btrim(p_claim_no), '') || ')', '') || '. سجّل مبلغ التعويض عند استلامه لإغلاق الملف.',
      'Accident compensation waiting for finance ' || p_id,
      'HR filed the claim for accident ' || p_id || coalesce(' (claim ' || nullif(btrim(p_claim_no), '') || ')', '') || '. Record the compensation when it arrives to close the file.');
  else
    perform public.fleet_vlog(d->>'vehicleId', 'أُغلق ملف الحادث ' || p_id || ' (بلا تعويض)');
    perform public.acc_notify(public.acc_reporter(d), d, 'أُغلق ملف الحادث ' || p_id, 'أُغلق ملف الحادث ' || p_id || '.', 'Accident ' || p_id || ' closed', 'The file of accident ' || p_id || ' was closed.');
  end if;
  return d;
end $f$;

-- the company's papers saved from the last claim (for HR)
create or replace function public.acc_company_docs() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin
  if not public.can_do('people', 'edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  return (select value from public.settings where key = 'company_docs');
end $f$;

-- finance: the compensation received
create or replace function public.acc_finance(p_id text, p_amount numeric, p_ref text, p_date date, p_files jsonb)
 returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a public.accidents := public.acc_office_take(p_id, 'finance', 'finance'); me jsonb := public.fleet_me(); d jsonb;
begin
  if p_amount is null or p_amount <= 0 or p_amount > 10000000 then raise exception 'amount required' using errcode = '22023'; end if;
  if not public.acc_files_ok(coalesce(p_files, '[]'), public.acc_office_folder()) then raise exception 'bad file' using errcode = '42501'; end if;
  d := a.data || jsonb_build_object('fin', jsonb_build_object('amount', p_amount, 'ref', left(btrim(coalesce(p_ref, '')), 60), 'date', coalesce(p_date, public.fleet_today()),
          'files', coalesce(p_files, '[]'::jsonb), 'at', now(), 'by', me->>'name'),
        'stage', 'closed', 'status', 'closed', 'closed', public.fleet_today(), 'outcome', 'compensated');
  d := public.fleet_ev(d, 'compensated');
  update public.accidents set data = d, updated_at = now() where id = p_id;
  perform public.fleet_vlog(d->>'vehicleId', 'أُغلق ملف الحادث ' || p_id || ' (استُلم التعويض)');
  perform public.acc_notify(public.fleet_managers() || public.acc_users('people', 'edit'), d, 'استُلم تعويض الحادث ' || p_id,
    'سجّلت المالية تعويض الحادث ' || p_id || ' وأُغلق الملف.', 'Compensation received for accident ' || p_id, 'Finance recorded the compensation for accident ' || p_id || ' and closed the file.');
  return d;
end $f$;

-- ---------- the technician's queue now also lists accidents (top priority) ----------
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
    where m.data->>'status' in ('requested','open','purchased')
    union all
    select a.created_at, 1,
      a.data || jsonb_build_object(
        'courier', jsonb_build_object('name', coalesce(nullif(e.data->>'name', ''), a.data->>'by'), 'phone', coalesce(e.data->>'phone', '')),
        'vehicle', case when v.id is null then null else jsonb_build_object('id', v.id, 'type', v.data->>'type', 'plate', v.data->>'plate') end,
        'live', (select jsonb_build_object('lat', l.lat, 'lng', l.lng, 'at', l.updated_at) from public.courier_locations l
                 where l.user_id::text = a.data->>'byUser' and l.updated_at > now() - interval '30 minutes' and l.state = 'on')) j
    from public.accidents a
    left join public.employees e on e.id = nullif(a.data->>'empId', '')
    left join public.vehicles v on v.id = nullif(a.data->>'vehicleId', '')
    where a.data->>'stage' in ('new','enroute','arrived')) x), '[]'::jsonb);
end $f$;

revoke all on function public.courier_accident_report(jsonb) from public, anon;
revoke all on function public.acc_enroute(text) from public, anon;
revoke all on function public.acc_arrived(text) from public, anon;
revoke all on function public.acc_triage(text, text, boolean, boolean, text, jsonb) from public, anon;
revoke all on function public.acc_fleet(text, jsonb, text, text, numeric, int) from public, anon;
revoke all on function public.acc_hr(text, jsonb, text, text, boolean) from public, anon;
revoke all on function public.acc_finance(text, numeric, text, date, jsonb) from public, anon;
revoke all on function public.acc_company_docs() from public, anon;
grant execute on function public.courier_accident_report(jsonb) to authenticated;
grant execute on function public.acc_enroute(text) to authenticated;
grant execute on function public.acc_arrived(text) to authenticated;
grant execute on function public.acc_triage(text, text, boolean, boolean, text, jsonb) to authenticated;
grant execute on function public.acc_fleet(text, jsonb, text, text, numeric, int) to authenticated;
grant execute on function public.acc_hr(text, jsonb, text, text, boolean) to authenticated;
grant execute on function public.acc_finance(text, numeric, text, date, jsonb) to authenticated;
grant execute on function public.acc_company_docs() to authenticated;
revoke all on function public.acc_take(text, text[]) from public, anon, authenticated;
revoke all on function public.acc_office_take(text, text, text) from public, anon, authenticated;
revoke all on function public.acc_notify(uuid[], jsonb, text, text, text, text) from public, anon, authenticated;
revoke all on function public.acc_users(text, text) from public, anon, authenticated;
revoke all on function public.acc_next_id() from public, anon, authenticated;
