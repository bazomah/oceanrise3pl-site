-- v47: Security & stability fixes from Final Independent Verification
-- 1) Immediate backend session revocation in app_role() and app_emp() via auth.sessions check
-- 2) Harden guard_profile_update(): protect CEO profile from any non-CEO modification (including status disable)
--    and automatically revoke active sessions on deactivation or role change
-- 3) Harden courier_location_ping_token(): verify courier profile is still active & not must_change
-- 4) Harden accident attachment validation (acc_files_ok / acc_docs_ok / acc_hr) with jsonb_paths_ok() ownership check
-- 5) Isolate company_docs (cr/vat/iban/address) in file_links with scope='company_doc' so only HR/CEO can download them,
--    closing exposure through accidents while allowing all HR editors to download colleague-uploaded company docs.

-- 1) Immediate session revocation check inside app_role() and app_emp()
CREATE OR REPLACE FUNCTION public.app_role()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
  select p.role
  from public.profiles p
  where p.id = auth.uid()
    and p.status = 'active'
    and not p.must_change
    and (
      nullif(auth.jwt() ->> 'session_id', '') is null
      or (
        (auth.jwt() ->> 'session_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and exists (
          select 1
          from auth.sessions s
          where s.id = (auth.jwt() ->> 'session_id')::uuid
            and s.user_id = auth.uid()
            and (s.not_after is null or s.not_after > now())
        )
      )
    )
$function$;

CREATE OR REPLACE FUNCTION public.app_emp()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
  select nullif(p.emp_id, '')
  from public.profiles p
  where p.id = auth.uid()
    and p.status = 'active'
    and not p.must_change
    and (
      nullif(auth.jwt() ->> 'session_id', '') is null
      or (
        (auth.jwt() ->> 'session_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and exists (
          select 1
          from auth.sessions s
          where s.id = (auth.jwt() ->> 'session_id')::uuid
            and s.user_id = auth.uid()
            and (s.not_after is null or s.not_after > now())
        )
      )
    )
$function$;

REVOKE EXECUTE ON FUNCTION public.app_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.app_role() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.app_emp() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.app_emp() TO authenticated;

-- 2) Harden guard_profile_update(): block any non-CEO modification of a CEO account & revoke sessions on disable/role change
CREATE OR REPLACE FUNCTION public.guard_profile_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare me uuid := auth.uid();
begin
  if me is not null then
    if old.id = me and (new.role is distinct from old.role or new.status is distinct from old.status) then
      raise exception 'you cannot change your own role or status' using errcode = '42501';
    end if;
    if new.role = 'ceo' and old.role is distinct from 'ceo' and public.app_role() is distinct from 'ceo' then
      raise exception 'only the CEO can give the CEO role' using errcode = '42501';
    end if;
    if old.role = 'ceo' and public.app_role() is distinct from 'ceo' then
      raise exception 'only the CEO can change a CEO account' using errcode = '42501';
    end if;
  end if;

  if (new.status is distinct from old.status and new.status <> 'active')
     or (new.role is distinct from old.role) then
    perform public.admin_revoke_user_sessions(new.id);
  end if;

  return new;
end
$function$;

-- 3) Harden courier_location_ping_token(): stop tracking immediately if courier profile is disabled or reset
CREATE OR REPLACE FUNCTION public.courier_location_ping_token(
  p_token text,
  p_lat double precision,
  p_lng double precision,
  p_acc integer
)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare s record;
begin
  if p_token is null or length(p_token) <> 48 then return 'ended'; end if;
  select sh.id, sh.user_id, sh.emp_id, sh.status
    into s
  from public.shifts sh
  join public.profiles p on p.id = sh.user_id
  where sh.track_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and sh.status = 'active'
    and p.status = 'active'
    and not p.must_change;
  if s.id is null then return 'ended'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'bad point' using errcode = '22023';
  end if;
  if exists (select 1 from public.courier_locations where user_id = s.user_id and state = 'on' and updated_at > now() - interval '20 seconds') then
    return 'ok';
  end if;
  insert into public.courier_locations (user_id, emp_id, shift_id, lat, lng, acc, state, updated_at)
  values (s.user_id, coalesce(s.emp_id, ''), s.id, p_lat, p_lng, p_acc, 'on', now())
  on conflict (user_id) do update
    set shift_id = excluded.shift_id, lat = excluded.lat, lng = excluded.lng, acc = excluded.acc, state = 'on', updated_at = now();
  insert into public.location_log (user_id, emp_id, shift_id, lat, lng, acc)
  values (s.user_id, coalesce(s.emp_id, ''), s.id, p_lat, p_lng, p_acc);
  return 'ok';
end
$function$;

-- 4) Harden accident attachment validation (acc_files_ok, acc_docs_ok, acc_hr) with jsonb_paths_ok() ownership & traversal checks
CREATE OR REPLACE FUNCTION public.acc_files_ok(p_files jsonb, p_folder text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare i int;
begin
  if p_files is null then return true; end if;
  if jsonb_typeof(p_files) <> 'array' then return false; end if;
  if jsonb_array_length(p_files) > 20 then return false; end if;
  for i in 0 .. jsonb_array_length(p_files) - 1 loop
    if split_part(coalesce(p_files->i->>'path', ''), '/', 1) is distinct from p_folder then return false; end if;
  end loop;
  return public.jsonb_paths_ok(p_files, '{}'::jsonb);
end
$function$;

CREATE OR REPLACE FUNCTION public.acc_docs_ok(p_docs jsonb, p_folder text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select not exists (
    select 1 from jsonb_each(coalesce(p_docs, '{}'::jsonb)) e
    where not public.acc_files_ok(e.value, p_folder)
  )
$function$;

REVOKE EXECUTE ON FUNCTION public.acc_files_ok(jsonb, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.acc_docs_ok(jsonb, text) FROM PUBLIC, anon, authenticated;

-- Update acc_hr to allow reusing existing official saved company_docs while blocking injection of arbitrary staff files
CREATE OR REPLACE FUNCTION public.acc_hr(
  p_id text,
  p_docs jsonb,
  p_claim_no text,
  p_insurer text,
  p_compensation boolean
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  a public.accidents := public.acc_office_take(p_id, 'people', 'hr');
  me jsonb := public.fleet_me();
  d jsonb;
  comp boolean := coalesce(p_compensation, true);
  v_saved jsonb := coalesce((select value->'docs' from public.settings where key = 'company_docs'), '{}'::jsonb);
  v_folder text := public.acc_office_folder();
  v_rec record;
  i int;
  v_seg text;
begin
  if not public.acc_has_docs(p_docs, array['cr','vat','iban','address']) then
    raise exception 'documents required' using errcode = '22023';
  end if;
  for v_rec in select key, value from jsonb_each(coalesce(p_docs, '{}'::jsonb)) loop
    if jsonb_typeof(v_rec.value) <> 'array' or jsonb_array_length(v_rec.value) > 10 then
      raise exception 'bad file' using errcode = '42501';
    end if;
    for i in 0 .. jsonb_array_length(v_rec.value) - 1 loop
      v_seg := split_part(coalesce(v_rec.value->i->>'path', ''), '/', 1);
      if v_seg is distinct from v_folder and v_seg is distinct from 'staff' then
        raise exception 'bad file' using errcode = '42501';
      end if;
    end loop;
  end loop;
  if not public.jsonb_paths_ok(p_docs, v_saved) then
    raise exception 'bad file' using errcode = '42501';
  end if;

  d := a.data || jsonb_build_object(
        'hr', jsonb_build_object(
          'docs', p_docs,
          'claimNo', left(btrim(coalesce(p_claim_no, '')), 60),
          'insurer', left(btrim(coalesce(p_insurer, '')), 80),
          'compensation', comp,
          'at', now(),
          'by', me->>'name'
        ),
        'stage', case when comp then 'finance' else 'closed' end
      );
  if not comp then
    d := d || jsonb_build_object('status', 'closed', 'closed', public.fleet_today(), 'outcome', 'no_compensation');
  end if;
  d := public.fleet_ev(d, case when comp then 'claimed' else 'closed' end);
  update public.accidents set data = d, updated_at = now() where id = p_id;
  insert into public.settings (key, value)
  values ('company_docs', jsonb_build_object('docs', p_docs, 'at', now(), 'by', me->>'name'))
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
end
$function$;

-- 5) Isolate company_docs in public.file_links via scope ('normal' vs 'company_doc')
ALTER TABLE public.file_links ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'normal';
ALTER TABLE public.file_links DROP CONSTRAINT IF EXISTS file_links_scope_check;
ALTER TABLE public.file_links ADD CONSTRAINT file_links_scope_check CHECK (scope IN ('normal', 'company_doc'));

CREATE OR REPLACE FUNCTION public.sync_file_links()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'DELETE' then
    delete from public.file_links where tbl = tg_table_name and row_id = old.id;
    return old;
  end if;

  if tg_op = 'UPDATE' and old.data is not distinct from new.data then
    return new;
  end if;

  delete from public.file_links where tbl = tg_table_name and row_id = new.id;

  if tg_table_name = 'accidents' then
    insert into public.file_links (path, tbl, row_id, scope)
    select distinct (x #>> '{}'), 'accidents', new.id, 'normal'
    from jsonb_path_query(coalesce(new.data, '{}'::jsonb) #- '{hr,docs}', '$.**.path') as x
    where jsonb_typeof(x) = 'string'
      and (x #>> '{}') <> ''
    on conflict (path, tbl, row_id) do nothing;

    insert into public.file_links (path, tbl, row_id, scope)
    select distinct (x #>> '{}'), 'accidents', new.id, 'company_doc'
    from jsonb_path_query(coalesce(new.data #> '{hr,docs}', '{}'::jsonb), '$.**.path') as x
    where jsonb_typeof(x) = 'string'
      and (x #>> '{}') <> ''
    on conflict (path, tbl, row_id) do update set scope = 'company_doc';
  else
    insert into public.file_links (path, tbl, row_id, scope)
    select distinct (x #>> '{}'), tg_table_name, new.id, 'normal'
    from jsonb_path_query(coalesce(new.data, '{}'::jsonb), '$.**.path') as x
    where jsonb_typeof(x) = 'string'
      and (x #>> '{}') <> ''
    on conflict (path, tbl, row_id) do nothing;
  end if;

  return new;
end
$function$;

CREATE OR REPLACE FUNCTION public.sync_company_docs_links()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'DELETE' then
    if old.key = 'company_docs' then
      delete from public.file_links where tbl = 'settings' and row_id = 'company_docs';
    end if;
    return old;
  end if;

  if new.key <> 'company_docs' then
    return new;
  end if;

  delete from public.file_links where tbl = 'settings' and row_id = 'company_docs';
  insert into public.file_links (path, tbl, row_id, scope)
  select distinct (x #>> '{}'), 'settings', 'company_docs', 'company_doc'
  from jsonb_path_query(coalesce(new.value, '{}'::jsonb), '$.**.path') as x
  where jsonb_typeof(x) = 'string'
    and (x #>> '{}') <> ''
  on conflict (path, tbl, row_id) do update set scope = 'company_doc';

  return new;
end
$function$;

REVOKE EXECUTE ON FUNCTION public.sync_company_docs_links() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_file_links_settings ON public.settings;
CREATE TRIGGER trg_file_links_settings
  AFTER INSERT OR UPDATE OR DELETE ON public.settings
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_company_docs_links();

DROP POLICY IF EXISTS file_links_read ON public.file_links;
CREATE POLICY file_links_read ON public.file_links
  FOR SELECT TO authenticated
  USING (
    (SELECT public.app_role()) IS NOT NULL
    AND (
      (scope = 'company_doc' AND (SELECT public.can_do('people', 'edit')))
      OR (
        scope = 'normal'
        AND (
          (tbl = 'requests' AND EXISTS (SELECT 1 FROM public.requests r WHERE r.id = file_links.row_id))
          OR (tbl = 'maint' AND EXISTS (SELECT 1 FROM public.maint m WHERE m.id = file_links.row_id))
          OR (tbl = 'accidents' AND EXISTS (SELECT 1 FROM public.accidents a WHERE a.id = file_links.row_id))
        )
      )
    )
  );

-- Re-sync all file_links cleanly with accurate scope
DELETE FROM public.file_links;

INSERT INTO public.file_links (path, tbl, row_id, scope)
SELECT DISTINCT (x #>> '{}'), 'requests', r.id, 'normal'
FROM public.requests r, jsonb_path_query(coalesce(r.data, '{}'::jsonb), '$.**.path') AS x
WHERE jsonb_typeof(x) = 'string' AND (x #>> '{}') <> ''
ON CONFLICT (path, tbl, row_id) DO NOTHING;

INSERT INTO public.file_links (path, tbl, row_id, scope)
SELECT DISTINCT (x #>> '{}'), 'maint', m.id, 'normal'
FROM public.maint m, jsonb_path_query(coalesce(m.data, '{}'::jsonb), '$.**.path') AS x
WHERE jsonb_typeof(x) = 'string' AND (x #>> '{}') <> ''
ON CONFLICT (path, tbl, row_id) DO NOTHING;

INSERT INTO public.file_links (path, tbl, row_id, scope)
SELECT DISTINCT (x #>> '{}'), 'accidents', a.id, 'normal'
FROM public.accidents a, jsonb_path_query(coalesce(a.data, '{}'::jsonb) #- '{hr,docs}', '$.**.path') AS x
WHERE jsonb_typeof(x) = 'string' AND (x #>> '{}') <> ''
ON CONFLICT (path, tbl, row_id) DO NOTHING;

INSERT INTO public.file_links (path, tbl, row_id, scope)
SELECT DISTINCT (x #>> '{}'), 'accidents', a.id, 'company_doc'
FROM public.accidents a, jsonb_path_query(coalesce(a.data #> '{hr,docs}', '{}'::jsonb), '$.**.path') AS x
WHERE jsonb_typeof(x) = 'string' AND (x #>> '{}') <> ''
ON CONFLICT (path, tbl, row_id) DO UPDATE SET scope = 'company_doc';

INSERT INTO public.file_links (path, tbl, row_id, scope)
SELECT DISTINCT (x #>> '{}'), 'settings', 'company_docs', 'company_doc'
FROM public.settings s, jsonb_path_query(coalesce(s.value, '{}'::jsonb), '$.**.path') AS x
WHERE s.key = 'company_docs' AND jsonb_typeof(x) = 'string' AND (x #>> '{}') <> ''
ON CONFLICT (path, tbl, row_id) DO UPDATE SET scope = 'company_doc';
