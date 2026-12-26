-- v45: المرحلة الثانية — استقرار التزامن، فهارس الأداء، جدول file_links المفهرس، تحسين الحضور، وتوحيد التوقيت
-- ملاحظة: لا يغيّر هذا الترحيل صلاحيات أي دور (الـ CEO وجميع الأدوار تحتفظ بكامل صلاحياتها).

-- =============================================================================
-- 1) دالة توقيت الرياض الموحَّدة (M-5)
-- =============================================================================
create or replace function public.riyadh_today()
returns date
language sql
stable
set search_path = 'public'
as $fn$
  select (now() at time zone 'Asia/Riyadh')::date
$fn$;

revoke execute on function public.riyadh_today() from public, anon;
grant execute on function public.riyadh_today() to authenticated;

-- =============================================================================
-- 2) جدول مرفقات مفهرس file_links بديل المسح الكامل في can_read_file() (M-2)
-- =============================================================================
create table if not exists public.file_links (
  path   text not null,
  tbl    text not null check (tbl in ('requests', 'maint', 'accidents')),
  row_id text not null,
  primary key (path, tbl, row_id)
);

create index if not exists file_links_tbl_row_idx on public.file_links (tbl, row_id);

alter table public.file_links enable row level security;

drop policy if exists file_links_read on public.file_links;
create policy file_links_read on public.file_links
  for select
  to authenticated
  using (
    (select public.app_role()) is not null
    and (
      (tbl = 'requests'  and exists (select 1 from public.requests  r where r.id = row_id))
      or (tbl = 'maint'  and exists (select 1 from public.maint     m where m.id = row_id))
      or (tbl = 'accidents' and exists (select 1 from public.accidents a where a.id = row_id))
    )
  );

revoke all on table public.file_links from public, anon;
grant select on table public.file_links to authenticated;

create or replace function public.sync_file_links()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $fn$
begin
  if tg_op = 'DELETE' then
    delete from public.file_links where tbl = tg_table_name and row_id = old.id;
    return old;
  end if;

  if tg_op = 'UPDATE' and old.data is not distinct from new.data then
    return new;
  end if;

  delete from public.file_links where tbl = tg_table_name and row_id = new.id;

  insert into public.file_links (path, tbl, row_id)
  select distinct (x #>> '{}'), tg_table_name, new.id
  from jsonb_path_query(coalesce(new.data, '{}'::jsonb), '$.**.path') as x
  where jsonb_typeof(x) = 'string'
    and (x #>> '{}') <> ''
  on conflict do nothing;

  return new;
end
$fn$;

revoke execute on function public.sync_file_links() from public, anon, authenticated;

drop trigger if exists trg_file_links_requests on public.requests;
create trigger trg_file_links_requests
  after insert or update of data or delete on public.requests
  for each row execute function public.sync_file_links();

drop trigger if exists trg_file_links_maint on public.maint;
create trigger trg_file_links_maint
  after insert or update of data or delete on public.maint
  for each row execute function public.sync_file_links();

drop trigger if exists trg_file_links_accidents on public.accidents;
create trigger trg_file_links_accidents
  after insert or update of data or delete on public.accidents
  for each row execute function public.sync_file_links();

-- تعبئة فورية لكافة المرفقات القائمة حالياً
insert into public.file_links (path, tbl, row_id)
select distinct (x #>> '{}'), 'requests', r.id
from public.requests r, lateral jsonb_path_query(coalesce(r.data, '{}'::jsonb), '$.**.path') as x
where jsonb_typeof(x) = 'string' and (x #>> '{}') <> ''
on conflict do nothing;

insert into public.file_links (path, tbl, row_id)
select distinct (x #>> '{}'), 'maint', m.id
from public.maint m, lateral jsonb_path_query(coalesce(m.data, '{}'::jsonb), '$.**.path') as x
where jsonb_typeof(x) = 'string' and (x #>> '{}') <> ''
on conflict do nothing;

insert into public.file_links (path, tbl, row_id)
select distinct (x #>> '{}'), 'accidents', a.id
from public.accidents a, lateral jsonb_path_query(coalesce(a.data, '{}'::jsonb), '$.**.path') as x
where jsonb_typeof(x) = 'string' and (x #>> '{}') <> ''
on conflict do nothing;

-- تحديث can_read_file لتستخدم الفهرس الأساسي O(log n) مع تطبيق RLS جدول file_links تلقائياً (SECURITY INVOKER)
create or replace function public.can_read_file(p text)
returns boolean
language sql
stable
set search_path = 'public'
as $fn$
  select exists (
    select 1
    from public.file_links fl
    where fl.path = p
  )
$fn$;

-- =============================================================================
-- 3) فهارس الأداء المفقودة على الجداول الأساسية (M-2)
-- =============================================================================
create index if not exists requests_emp_id_idx on public.requests (emp_id);
create index if not exists requests_created_by_idx on public.requests (created_by);
create index if not exists requests_type_status_idx on public.requests ((data->>'type'), (data->>'status'));
create index if not exists requests_updated_at_idx on public.requests (updated_at desc);

create index if not exists maint_emp_id_idx on public.maint (emp_id);
create index if not exists maint_vehicle_id_idx on public.maint ((data->>'vehicleId'));
create index if not exists maint_status_idx on public.maint ((data->>'status'));
create index if not exists maint_updated_at_idx on public.maint (updated_at desc);

create index if not exists accidents_emp_id_idx on public.accidents (emp_id);

create index if not exists employees_rider_idx
  on public.employees (btrim(data->>'rider'))
  where nullif(btrim(data->>'rider'), '') is not null;

create index if not exists employees_vehicle_id_idx
  on public.employees ((data->>'vehicleId'))
  where nullif(data->>'vehicleId', '') is not null;

-- =============================================================================
-- 4) توليد الأرقام التسلسلية الآمن من الخادم (H-5)
-- =============================================================================
create table if not exists public.id_counters (
  kind     text primary key,
  last_val bigint not null default 0
);

alter table public.id_counters enable row level security;
revoke all on table public.id_counters from public, anon, authenticated;

-- تهيئة العدّادات من أكبر رقم موجود حالياً في كل جدول
insert into public.id_counters (kind, last_val)
values
  ('req',  coalesce((select max(nullif(regexp_replace(id, '\D', '', 'g'), '')::bigint) from public.requests  where id like 'REQ-%'), 0)),
  ('mnt',  coalesce((select max(nullif(regexp_replace(id, '\D', '', 'g'), '')::bigint) from public.maint     where id like 'M-%'), 0)),
  ('emp',  coalesce((select max(nullif(regexp_replace(id, '\D', '', 'g'), '')::bigint) from public.employees where id like 'E-%'), 0)),
  ('empc', coalesce((select max(nullif(regexp_replace(id, '\D', '', 'g'), '')::bigint) from public.employees where id like 'C-%'), 0)),
  ('empm', coalesce((select max(nullif(regexp_replace(id, '\D', '', 'g'), '')::bigint) from public.employees where id like 'M-%'), 0)),
  ('veh',  coalesce((select max(nullif(regexp_replace(id, '\D', '', 'g'), '')::bigint) from public.vehicles  where id like 'V-%'), 0)),
  ('lic',  coalesce((select max(nullif(regexp_replace(id, '\D', '', 'g'), '')::bigint) from public.licenses  where id like 'L-%'), 0))
on conflict (kind) do update
  set last_val = greatest(public.id_counters.last_val, excluded.last_val);

create or replace function public.next_record_id(p_kind text)
returns text
language plpgsql
security definer
set search_path = 'public'
as $fn$
declare
  v_prefix text;
  v_width  int;
  v_tbl    text;
  v_cur    bigint := 0;
  v_next   bigint;
  v_exists boolean;
  v_id     text;
begin
  if public.app_role() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  case p_kind
    when 'req'  then v_prefix := 'REQ-'; v_width := 4; v_tbl := 'requests';
    when 'mnt'  then v_prefix := 'M-';   v_width := 3; v_tbl := 'maint';
    when 'emp'  then v_prefix := 'E-';   v_width := 3; v_tbl := 'employees';
    when 'empc' then v_prefix := 'C-';   v_width := 3; v_tbl := 'employees';
    when 'empm' then v_prefix := 'M-';   v_width := 3; v_tbl := 'employees';
    when 'veh'  then v_prefix := 'V-';   v_width := 3; v_tbl := 'vehicles';
    when 'lic'  then v_prefix := 'L-';   v_width := 3; v_tbl := 'licenses';
    else raise exception 'unknown id kind' using errcode = '22023';
  end case;

  -- قفل صف العدّاد لمنع أي تصادم عند التسجيل المتزامن
  insert into public.id_counters (kind, last_val) values (p_kind, 0) on conflict do nothing;
  select last_val into v_cur from public.id_counters where kind = p_kind for update;

  -- مزامنة العدّاد في حال أُدرج رقم أعلى مباشرة
  execute format(
    'select coalesce(max(nullif(regexp_replace(id, ''\D'', '''', ''g''), '''')::bigint), 0) from public.%I where id like $1',
    v_tbl
  ) into v_next using v_prefix || '%';

  v_next := greatest(v_cur, v_next) + 1;

  loop
    v_id := v_prefix || lpad(v_next::text, v_width, '0');
    execute format('select exists (select 1 from public.%I where id = $1)', v_tbl) into v_exists using v_id;
    exit when not v_exists;
    v_next := v_next + 1;
  end loop;

  update public.id_counters set last_val = v_next where kind = p_kind;
  return v_id;
end
$fn$;

revoke execute on function public.next_record_id(text) from public, anon;
grant execute on function public.next_record_id(text) to authenticated;

-- =============================================================================
-- 5) بصمة التغيير لكل جدول لدعم المزامنة الانتقائية الذكية في لوحة التحكم (M-2)
-- =============================================================================
create or replace function public.data_stamp_tables()
returns jsonb
language sql
stable
security definer
set search_path = 'public'
as $fn$
  select case when public.app_role() is null then null else jsonb_build_object(
    'employees', (select count(*)::text || ':' || coalesce(max(updated_at)::text, '') from public.employees),
    'vehicles',  (select count(*)::text || ':' || coalesce(max(updated_at)::text, '') from public.vehicles),
    'licenses',  (select count(*)::text || ':' || coalesce(max(updated_at)::text, '') from public.licenses),
    'requests',  (select count(*)::text || ':' || coalesce(max(updated_at)::text, '') from public.requests),
    'maint',     (select count(*)::text || ':' || coalesce(max(updated_at)::text, '') from public.maint),
    'settings',  (select count(*)::text || ':' || coalesce(max(updated_at)::text, '') from public.settings),
    'profiles',  (select md5(coalesce(string_agg(id::text || '|' || coalesce(name,'') || '|' || role || '|' || status || '|' || coalesce(emp_id,''), ';' order by id), '')) from public.profiles),
    'grants',    (select count(*)::text || ':' || coalesce(max(id)::text, '') from public.perm_grants)
  ) end
$fn$;

revoke execute on function public.data_stamp_tables() from public, anon;
grant execute on function public.data_stamp_tables() to authenticated;

-- =============================================================================
-- 6) تحسين أداء قراءة الحضور: عدم إعادة حساب الأيام المغلقة (final = true) (M-2)
-- =============================================================================
create or replace function public.att_ensure(p_emp text, p_from date, p_to date)
returns integer
language plpgsql
security definer
set search_path = 'public'
as $fn$
declare
  e text;
  dd date;
  n int := 0;
  top date := least(p_to, public.att_today());
begin
  if p_from is null or top < p_from or top - p_from > 92 then return 0; end if;
  for e in select x.id from public.employees x where (p_emp is null or x.id = p_emp) and public.att_tracked(x.id) loop
    dd := p_from;
    while dd <= top loop
      if not exists (select 1 from public.att_days d where d.emp_id = e and d.d = dd and d.final) then
        perform public.att_compute(e, dd);
        n := n + 1;
      end if;
      dd := dd + 1;
    end loop;
  end loop;
  return n;
end
$fn$;

revoke execute on function public.att_ensure(text, date, date) from public, anon, authenticated;

create or replace function public.att_board(p_d date)
returns jsonb
language plpgsql
security definer
set search_path = 'public'
as $fn$
declare res jsonb;
begin
  if not public.att_lvl('view') then perform public.att_deny(); end if;
  if p_d is null or p_d > public.att_today() then perform public.att_bad('date'); end if;
  perform public.att_ensure(null, p_d, p_d);
  select coalesce(jsonb_agg(jsonb_build_object('emp_id', e.id, 'name', e.data->>'name', 'dept', e.data->>'dept', 'job', e.data->>'job', 'day', to_jsonb(d))
           order by e.data->>'name'), '[]'::jsonb) into res
    from public.employees e left join public.att_days d on d.emp_id = e.id and d.d = p_d
   where public.att_tracked(e.id);
  return jsonb_build_object('d', p_d, 'rows', res);
end
$fn$;

create or replace function public.att_month(p_emp text, p_month date)
returns jsonb
language plpgsql
security definer
set search_path = 'public'
as $fn$
declare v_emp text := coalesce(nullif(p_emp, ''), public.att_my_emp()); m1 date; m2 date;
begin
  if v_emp is null then perform public.att_bad('employee'); end if;
  if not (v_emp = public.att_my_emp() or public.att_lvl('view')) then perform public.att_deny(); end if;
  if p_month is null then perform public.att_bad('date'); end if;
  m1 := date_trunc('month', p_month)::date; m2 := (m1 + interval '1 month')::date - 1;
  if m1 <= public.att_today() and public.att_tracked(v_emp) then perform public.att_ensure(v_emp, m1, m2); end if;
  return jsonb_build_object('emp', v_emp, 'month', m1,
    'days', coalesce((select jsonb_agg(to_jsonb(x) order by x.d) from public.att_days x where x.emp_id = v_emp and x.d between m1 and m2), '[]'::jsonb),
    'punches', coalesce((select jsonb_agg(to_jsonb(x) order by x.at, x.id) from public.att_punches x where x.emp_id = v_emp and x.work_date between m1 and m2), '[]'::jsonb),
    'adjust', coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from public.att_adjust x where x.emp_id = v_emp and x.d between m1 and m2), '[]'::jsonb));
end
$fn$;

-- =============================================================================
-- 7) توحيد التوقيت إلى الرياض + إصلاحات المنطق والقيود (M-5, M-7)
-- =============================================================================
create or replace function public.can_do(page text, lvl text)
returns boolean
language sql
stable
security definer
set search_path = 'public'
as $fn$
  select public.app_role() is not null and greatest(
    public.role_level(page),
    coalesce((select max(public.lv_rank(g.level)) from public.perm_grants g
              where g.user_id = auth.uid() and g.page = can_do.page and public.riyadh_today() between g.starts and g.ends), 0)
  ) >= greatest(public.lv_rank(lvl), 1)
$fn$;

create or replace function public.courier_top3()
returns jsonb
language sql
stable
security definer
set search_path = 'public'
as $fn$
  with b as (
    select * from public.hs_reports
    where rep_date >= date_trunc('month', public.riyadh_today())::date
      and rep_date <= public.riyadh_today()
  ),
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
$fn$;

create or replace function public.guard_request_insert()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $fn$
declare
  r text := app_role(); ty text := new.data->>'type'; me uuid := auth.uid();
  steps text[]; wf jsonb := '[]'::jsonb; skip boolean := true; i int; n int; ok boolean; nm text;
  td date := public.riyadh_today();
begin
  if r is null then raise exception 'not signed in' using errcode = '42501'; end if;
  new.created_by := me;
  ok := case
    when ty = 'task' then can_do('overview','edit')
    when ty in ('leave','advance','custody','general') then (new.emp_id = '' and is_staff()) or new.emp_id = coalesce(app_emp(),'#') or can_do('people','edit')
    when ty in ('balance','iqama_renew','license_renew','doc_renew') then can_do('people','full')
    when ty = 'notice' then can_do('people','edit') or r in ('ceo','ops_manager','fleet_manager','finance_manager')
    when ty in ('parts','supplies') then can_do('fleet','edit') or r = 'technician'
    when ty = 'custody_maint' then can_do('fleet','edit')
    when ty = 'hire_courier' then can_do('ops','full')
    when ty = 'expense' then r in ('ceo','ops_manager')
    when ty = 'ops_request' then r in ('ceo','ops_manager')
    else false end;
  if not coalesce(ok, false) then raise exception 'you cannot create this request' using errcode = '42501'; end if;
  if not public.jsonb_paths_ok(new.data, '{}'::jsonb) then
    raise exception 'bad file' using errcode = '42501';
  end if;
  if new.data ?| array['pay','ded','clear','settle'] then
    raise exception 'new requests must be pending' using errcode = '42501';
  end if;
  if ty = 'task' then
    new.data := new.data || jsonb_build_object('createdBy', me::text);
    return new;
  end if;
  if coalesce(new.data->>'status','') <> 'pending' then
    raise exception 'new requests must be pending' using errcode = '42501';
  end if;
  perform public.req_check(ty, new.data, new.emp_id);
  if ty = 'notice' then
    if coalesce(new.emp_id, '') = '' then raise exception 'a notice needs an employee' using errcode = '22023'; end if;
    if jsonb_typeof(new.data->'deduct') is distinct from 'number' or (new.data->>'deduct')::numeric < 0 then
      new.data := new.data || jsonb_build_object('deduct', 0);
    end if;
    select coalesce(nullif(name,''), r) into nm from public.profiles where id = me;
    new.data := new.data || jsonb_build_object('issuedBy', nm, 'issuedRole', r);
  end if;
  select coalesce(nullif(name,''), r) into nm from public.profiles where id = me;
  steps := wf_route(ty, new.emp_id, coalesce(nullif(new.data->>'amount','')::numeric, 0)); n := array_length(steps, 1);
  if ty = 'notice' and r = 'ceo' then
    wf := jsonb_build_array(jsonb_build_object('role', 'ceo', 'status', 'done', 'by', nm, 'at', td, 'note', '', 'auto', true),
                            jsonb_build_object('role', 'hrx', 'status', 'current'));
  else
    for i in 1..n loop
      if skip and i < n and r = any(step_roles(steps[i])) then
        wf := wf || jsonb_build_object('role', steps[i], 'status', 'done', 'by', nm, 'at', td, 'note', '', 'auto', true);
      else
        wf := wf || jsonb_build_object('role', steps[i], 'status', case when skip then 'current' else 'pending' end);
        skip := false;
      end if;
    end loop;
  end if;
  new.data := new.data || jsonb_build_object('workflow', wf, 'createdBy', me::text);
  return new;
end
$fn$;

create or replace function public.hs_import(p_kind text, p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = 'public'
as $fn$
declare n int; ds text[];
begin
  if not public.can_do('ops','edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_kind not in ('perf','quality','wallet','distance','actions') then raise exception 'bad kind' using errcode = '22023'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 or jsonb_array_length(p_rows) > 5000 then raise exception 'bad rows' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_array_elements(p_rows) x
             where coalesce(x->>'r','') !~ '^[0-9]{1,15}$' or coalesce(x->>'d','') !~ '^\d{4}-\d{2}-\d{2}$'
                or jsonb_typeof(x->'data') is distinct from 'object' or octet_length((x->'data')::text) > 4000
                or length(coalesce(x->>'k','')) > 200) then
    raise exception 'bad row' using errcode = '22023'; end if;
  select array_agg(distinct x->>'d' order by x->>'d') into ds from jsonb_array_elements(p_rows) x;
  if exists (select 1 from unnest(ds) d where d::date > public.riyadh_today() + 1 or d::date < date '2020-01-01') then raise exception 'bad date' using errcode = '22023'; end if;
  delete from public.hs_reports where kind = p_kind and rep_date = any (ds::date[]);
  insert into public.hs_reports (kind, rep_date, rider_id, k, data)
  select distinct on ((x->>'d')::date, x->>'r', coalesce(x->>'k',''))
         p_kind, (x->>'d')::date, x->>'r', coalesce(x->>'k',''), x->'data'
  from jsonb_array_elements(p_rows) with ordinality as t(x, i)
  order by (x->>'d')::date, x->>'r', coalesce(x->>'k',''), i desc;
  get diagnostics n = row_count;
  insert into public.audit_log (user_id, user_name, role, tbl, row_id, action, fields)
  values (auth.uid(), (select name from public.profiles where id = auth.uid()), public.app_role(), 'hs_reports', p_kind, 'import', ds);
  if p_kind = 'wallet' then perform public.hs_cash_notify(ds[array_length(ds, 1)]::date); end if;
  return n;
end
$fn$;

-- إضافة فحص app_role وتقليص الحقول العليا في my_ops()
create or replace function public.my_ops()
returns jsonb
language sql
stable
security definer
set search_path = 'public'
as $fn$
  select case
    when public.app_role() is null or s.value is null or jsonb_typeof(s.value) <> 'object' then null
    else jsonb_strip_nulls(jsonb_build_object(
      'at', s.value->'at',
      'cols', s.value->'cols',
      'rows', coalesce((
        select jsonb_agg(x)
        from jsonb_array_elements(coalesce(s.value->'rows', '[]'::jsonb)) x
        where public.app_emp() <> ''
          and (
            x->>'empId' = public.app_emp()
            or lower(regexp_replace(coalesce(x->>'name', ''), '\s+', '', 'g')) =
               (select lower(regexp_replace(coalesce(e.data->>'name', ''), '\s+', '', 'g'))
                from public.employees e where e.id = public.app_emp())
          )
      ), '[]'::jsonb)
    ))
  end
  from public.settings s
  where s.key = 'ops'
$fn$;

-- إضافة 'attendance' إلى perm_grants_page_check ليتمكن الـ CEO من تفويض الحضور مؤقتاً
alter table public.perm_grants drop constraint if exists perm_grants_page_check;
alter table public.perm_grants add constraint perm_grants_page_check
  check (page = any (array[
    'overview', 'people', 'fleet', 'ops', 'licenses', 'approvals',
    'finance', 'attendance', 'reports', 'alerts', 'portal', 'users', 'settings'
  ]));

-- السماح للـ CEO بإغلاق متابعة المخالفات بجانب مدير العمليات
create or replace function public.hs_follow_close(p_rider text, p_date date, p_k text, p_note text)
returns void
language plpgsql
security definer
set search_path = 'public'
as $fn$
begin
  if public.app_role() not in ('ops_manager', 'ceo') then raise exception 'only the operations manager closes' using errcode = '42501'; end if;
  if not exists (select 1 from public.hs_reports where kind = 'actions' and rider_id = p_rider and rep_date = p_date and k = coalesce(p_k, '')) then
    raise exception 'no such violation' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_note, ''))) = 0 then raise exception 'note required' using errcode = '22023'; end if;
  insert into public.hs_follow (rider_id, rep_date, k, note, closed_by, closed_name)
  values (p_rider, p_date, coalesce(p_k, ''), left(btrim(p_note), 500), auth.uid(), (select name from public.profiles where id = auth.uid()))
  on conflict do nothing;
  if not found then raise exception 'already closed' using errcode = '22023'; end if;
  insert into public.audit_log (user_id, user_name, role, tbl, row_id, action, fields)
  values (auth.uid(), (select name from public.profiles where id = auth.uid()), public.app_role(), 'hs_follow', p_rider || ' ' || p_date, 'close', array[coalesce(p_k, '')]);
end
$fn$;

-- مفتاح أجنبي آمن لـ shifts.user_id -> auth.users(id)
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'shifts_user_id_fkey' and conrelid = 'public.shifts'::regclass) then
    alter table public.shifts
      add constraint shifts_user_id_fkey
      foreign key (user_id) references auth.users(id) on delete cascade;
  end if;
end $$;
