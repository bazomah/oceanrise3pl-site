-- v44: Phase 1 Security Hardening & Production Bug Fixes (staged — do not deploy until approved)
-- Covers:
--   C-2 : Convert settings_read RLS to strict allow-list (hides company_docs from non-HR)
--         + enforce attachment path ownership in guard_request_*/guard_maint_*/fin_files_ok
--   C-4 : Restrict employees RLS to HR/self + add employees_directory() (with Fleet driver docs)
--         + add fleet_set_emp_vehicle() RPC so Fleet can assign/handover vehicles safely
--   H-1 : Allow 'supplies' and 'doc_renew' in fin_pay()
--   H-2 : Enable Web Push for 'shift_closed' & 'cash_limit' in notify_push_claim() & hs_cash_notify()
--   H-3 : Fix notify_users() body truncation (1500 -> 1000) to match notifications_body_check
--   H-6 : Restrict storage bucket 'corr-inbox' size (15 MB) and safe MIME types
--   H-7 : Migrate zoho_boxes.refresh_token into Supabase Vault + service_role Vault helpers
--   M-1 : Add service_role-only admin_revoke_user_sessions(uuid) helper for provision reset/delete

-- =============================================================================
-- 1) C-2: Strict Allow-List for public.settings (hides company_docs from non-HR)
-- =============================================================================
drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings
  for select
  to authenticated
  using (
    (select public.app_role()) is not null
    and (
      (key = 'target')
      or (key = 'limits' and (select public.is_staff()))
      or (key = 'ops' and (select public.can_do('ops', 'view')))
      or (key = 'rates' and (select public.hs_money()))
      or (key = 'perms' and (select public.can_do_role('users', 'full')))
      or (key = 'company_docs' and (select public.can_do('people', 'edit')))
    )
  );

-- =============================================================================
-- 2) C-2: Prevent cross-user attachment path injection in requests/maint/finance
-- =============================================================================
create or replace function public.jsonb_paths_ok(p_new jsonb, p_old jsonb default '{}'::jsonb)
returns boolean
language plpgsql
stable
security definer
set search_path = 'public', 'storage'
as $fn$
declare
  v_path text;
  v_seg  text;
  v_uid  text := coalesce(auth.uid()::text, '');
  v_emp  text := public.app_emp();
  v_stf  boolean := public.is_staff();
begin
  -- Server/migration calls without a user JWT pass
  if auth.uid() is null then
    return true;
  end if;

  for v_path in
    select distinct (x #>> '{}')
    from jsonb_path_query(coalesce(p_new, '{}'::jsonb), '$.**.path') as x
    where jsonb_typeof(x) = 'string'
      and (x #>> '{}') <> ''
      and not exists (
        select 1
        from jsonb_path_query(coalesce(p_old, '{}'::jsonb), '$.**.path') as ox
        where jsonb_typeof(ox) = 'string'
          and (ox #>> '{}') = (x #>> '{}')
      )
  loop
    if length(v_path) > 300
       or left(v_path, 1) = '/'
       or position('..' in v_path) > 0
       or position('\' in v_path) > 0 then
      return false;
    end if;

    v_seg := split_part(v_path, '/', 1);
    if not ((v_stf and v_seg = 'staff') or (v_emp is not null and v_seg = v_emp)) then
      return false;
    end if;

    -- Block referencing any existing attachment object uploaded by a different user
    if exists (
      select 1
      from storage.objects o
      where o.bucket_id = 'attachments'
        and o.name = v_path
        and coalesce(o.owner_id, o.owner::text, '') <> v_uid
    ) then
      return false;
    end if;
  end loop;

  return true;
end
$fn$;

revoke execute on function public.jsonb_paths_ok(jsonb, jsonb) from public, anon, authenticated;

create or replace function public.fin_files_ok(f jsonb)
returns boolean
language sql
stable
security definer
set search_path = 'public'
as $fn$
  select jsonb_typeof(coalesce(f, '[]'::jsonb)) = 'array'
     and jsonb_array_length(coalesce(f, '[]'::jsonb)) <= 10
     and public.jsonb_paths_ok(coalesce(f, '[]'::jsonb), '{}'::jsonb)
$fn$;

revoke execute on function public.fin_files_ok(jsonb) from public, anon;
grant execute on function public.fin_files_ok(jsonb) to authenticated;

create or replace function public.guard_maint_insert()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $fn$
begin
  new.created_by := auth.uid();
  new.data := new.data - 'settle';
  if not public.jsonb_paths_ok(new.data, '{}'::jsonb) then
    raise exception 'bad file' using errcode = '42501';
  end if;
  return new;
end
$fn$;

create or replace function public.guard_maint_update()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $fn$
declare o jsonb := old.data; n jsonb := new.data; st jsonb;
begin
  if new.id <> old.id then raise exception 'id is fixed' using errcode = '42501'; end if;
  new.created_by := old.created_by;
  if fin_flag() then return new; end if;
  if not fleet_flag() and not public.jsonb_paths_ok(n, o) then
    raise exception 'bad file' using errcode = '42501';
  end if;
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
end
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
    wf := jsonb_build_array(jsonb_build_object('role', 'ceo', 'status', 'done', 'by', nm, 'at', current_date, 'note', '', 'auto', true),
                            jsonb_build_object('role', 'hrx', 'status', 'current'));
  else
    for i in 1..n loop
      if skip and i < n and r = any(step_roles(steps[i])) then
        wf := wf || jsonb_build_object('role', steps[i], 'status', 'done', 'by', nm, 'at', current_date, 'note', '', 'auto', true);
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

create or replace function public.guard_request_update()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $fn$
declare
  r text := app_role(); me text := auth.uid()::text;
  o jsonb := old.data; n jsonb := new.data;
  cur text; k int; len int; amt numeric; lim numeric;
  os text[]; ns text[]; oro text[]; nro text[]; i int; is_ceo boolean := can_do('approvals','full');
  is_notice boolean := coalesce(old.data->>'type','') = 'notice';
  final_ok boolean := false; esc boolean := false;
begin
  if r is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if new.id <> old.id then raise exception 'id is fixed' using errcode = '42501'; end if;
  new.created_by := old.created_by;
  if fin_flag() then return new; end if;
  if not public.jsonb_paths_ok(n, o) then
    raise exception 'bad file' using errcode = '42501';
  end if;
  if (o->>'type') is distinct from (n->>'type') then raise exception 'type is fixed' using errcode = '42501'; end if;
  if o->>'type' <> 'task' then
    select w->>'role', w.ord::int - 1 into cur, k
      from jsonb_array_elements(coalesce(o->'workflow','[]'::jsonb)) with ordinality w(w, ord)
      where w->>'status' = 'current' limit 1;
  end if;
  if (o->'amount') is distinct from (n->'amount') and not is_ceo then
    if not (coalesce(o->>'type','') in ('parts','supplies') and coalesce(o->>'status','') = 'pending' and cur = 'flm'
            and r = any(step_roles('flm')) and coalesce(nullif(n->>'amount','')::numeric, 0) >= 0) then
      raise exception 'amount is fixed' using errcode = '42501';
    end if;
  end if;
  if is_notice and (o->'deduct') is distinct from (n->'deduct') and not is_ceo then
    raise exception 'the deduction amount is fixed' using errcode = '42501';
  end if;
  if (n->>'createdBy') is distinct from (o->>'createdBy') then raise exception 'creator is fixed' using errcode = '42501'; end if;
  if (n->>'issuedBy') is distinct from (o->>'issuedBy') and not is_ceo then raise exception 'the issuer is fixed' using errcode = '42501'; end if;
  if new.emp_id is distinct from old.emp_id and not is_ceo then
    raise exception 'the employee of a request is fixed' using errcode = '42501';
  end if;
  if o->>'type' <> 'task' then
    if (o->'assignedTo') is distinct from (n->'assignedTo') or (o->'assignedName') is distinct from (n->'assignedName')
       or (o->'assignLog') is distinct from (n->'assignLog') then
      if is_notice then raise exception 'a notice cannot be delegated' using errcode = '42501'; end if;
      if not (is_ceo or (coalesce(o->>'status','') = 'pending' and cur is not null and can_do('approvals','approve')
                         and r = any(step_roles(cur)))) then
        raise exception 'you cannot assign this request' using errcode = '42501';
      end if;
    end if;
  end if;
  if (o->'workflow') is distinct from (n->'workflow') or (o->>'status') is distinct from (n->>'status') then
    if o->>'type' = 'task' then
      if not can_do('overview','edit') then raise exception 'not allowed' using errcode = '42501'; end if;
    else
      if cur is null or coalesce(o->>'status','') <> 'pending' or not can_do('approvals','approve')
         or not (r = any(step_roles(cur)) or (not is_notice and coalesce(o->>'assignedTo','') = me)) then
        raise exception 'you cannot decide this step' using errcode = '42501';
      end if;
      if coalesce(old.created_by::text, o->>'createdBy', '') = me then
        raise exception 'you cannot approve your own request' using errcode = '42501';
      end if;
      select array_agg(w->>'role' order by ord), array_agg(w->>'status' order by ord) into oro, os from jsonb_array_elements(o->'workflow') with ordinality x(w, ord);
      select array_agg(w->>'role' order by ord), array_agg(w->>'status' order by ord) into nro, ns from jsonb_array_elements(n->'workflow') with ordinality x(w, ord);
      len := array_length(os, 1);
      amt := coalesce(nullif(n->>'amount','')::numeric, 0);
      if nro is distinct from oro then
        if nro = oro || 'ceo'::text and k + 1 = len and ns[len] = 'done' and ns[len + 1] = 'current' and coalesce(n->>'status','') = 'pending'
           and amt > 0 and r <> 'ceo' then
          select nullif(value->>r,'')::numeric into lim from public.settings where key = 'limits';
          if lim is not null and amt <= lim then raise exception 'route is fixed' using errcode = '42501'; end if;
          esc := true;
        else
          raise exception 'route is fixed' using errcode = '42501';
        end if;
      end if;
      for i in 1..len loop
        if i < k + 1 and ns[i] is distinct from os[i] then
          raise exception 'earlier steps are fixed' using errcode = '42501';
        end if;
      end loop;
      if esc then
        null;
      elsif ns[k+1] = 'rejected' then
        if coalesce(n->>'status','') <> 'rejected' then raise exception 'a rejected step rejects the request' using errcode = '42501'; end if;
        for i in k+2..len loop
          if ns[i] is distinct from os[i] then raise exception 'later steps are fixed' using errcode = '42501'; end if;
        end loop;
      elsif ns[k+1] = 'done' then
        if k + 1 < len then
          if ns[k+2] is distinct from 'current' or coalesce(n->>'status','') <> 'pending' then
            raise exception 'the next step must become current' using errcode = '42501';
          end if;
          for i in k+3..len loop
            if ns[i] is distinct from os[i] then raise exception 'later steps are fixed' using errcode = '42501'; end if;
          end loop;
        elsif coalesce(n->>'status','') <> 'approved' then
          raise exception 'the last step approves the request' using errcode = '42501';
        else
          if amt > 0 and r <> 'ceo' then
            select nullif(value->>r,'')::numeric into lim from public.settings where key = 'limits';
            if lim is null or amt > lim then
              raise exception 'amount is above your approval limit' using errcode = '42501';
            end if;
          end if;
          final_ok := true;
        end if;
      else
        raise exception 'the current step must be decided' using errcode = '42501';
      end if;
    end if;
  end if;
  if ((o->'ded') is distinct from (n->'ded') and not (final_ok and is_notice)) or (o->'clear') is distinct from (n->'clear') or (o->'settle') is distinct from (n->'settle') then
    raise exception 'payment change not allowed' using errcode = '42501';
  end if;
  if (o->'pay') is distinct from (n->'pay') then
    if final_ok and o->'pay' is null and n->'pay'->>'status' = 'due'
       and coalesce(o->>'type','') in ('custody','advance','parts','custody_maint','expense','supplies','doc_renew') and coalesce(nullif(n->>'amount','')::numeric, 0) > 0 then
      new.data := new.data || jsonb_build_object('pay', jsonb_build_object('status', 'due', 'at', fin_today()));
      n := new.data;
    else
      raise exception 'payment change not allowed' using errcode = '42501';
    end if;
  end if;
  if o->>'type' <> 'task' and coalesce(o->>'status','') <> 'pending' and not is_ceo then
    if (o - '_delReason') is distinct from (n - '_delReason') then
      raise exception 'a decided request cannot be edited' using errcode = '42501';
    end if;
  end if;
  if not (can_do('approvals','approve') or can_do('people','edit') or can_do('finance','edit')) then
    if (o - '_delReason') is distinct from (n - '_delReason') then
      raise exception 'not allowed' using errcode = '42501';
    end if;
  end if;
  if is_notice and final_ok then
    if coalesce(nullif(o->>'deduct','')::numeric, 0) > 0 then
      new.data := new.data || jsonb_build_object('ded', jsonb_build_object('status', 'due', 'amount', (o->>'deduct')::numeric, 'at', fin_today()));
    else
      new.data := new.data - 'ded';
    end if;
  end if;
  return new;
end
$fn$;

-- =============================================================================
-- 3) C-4: Restrict public.employees RLS + employees_directory() + fleet_set_emp_vehicle()
-- =============================================================================
create or replace function public.employees_directory()
returns table(id text, data jsonb, created_at timestamptz, updated_at timestamptz)
language plpgsql
stable
security definer
set search_path = 'public'
as $fn$
declare
  v_role text := public.app_role();
  v_emp  text := public.app_emp();
  v_hr   boolean := public.can_do('people', 'view');
  v_flt  boolean := public.can_do('fleet', 'view');
  v_dir  boolean := false;
begin
  if v_role is null then
    return;
  end if;

  if v_hr then
    return query
      select e.id, e.data, e.created_at, e.updated_at
      from public.employees e
      order by e.created_at asc, e.id asc;
    return;
  end if;

  v_dir := public.is_staff() and (
    v_role in ('ops_manager', 'ops_supervisor', 'fleet_manager', 'fleet_supervisor', 'finance_manager', 'accountant', 'cashier')
    or public.can_do('ops', 'view')
    or v_flt
    or public.can_do('finance', 'view')
  );

  if not v_dir then
    return query
      select e.id, e.data, e.created_at, e.updated_at
      from public.employees e
      where e.id = v_emp
      order by e.created_at asc, e.id asc;
    return;
  end if;

  return query
    select
      e.id,
      case
        when e.id = v_emp then e.data
        else jsonb_strip_nulls(
          jsonb_build_object(
            'id', e.id,
            'name', e.data->'name',
            'nameEn', e.data->'nameEn',
            'dept', e.data->'dept',
            'job', e.data->'job',
            'kind', e.data->'kind',
            'phone', e.data->'phone',
            'rider', e.data->'rider',
            'vehicleId', e.data->'vehicleId',
            'status', e.data->'status',
            'nationality', e.data->'nationality'
          ) || case when v_flt then jsonb_build_object(
            'iqamaNo', e.data->'iqamaNo',
            'iqamaExpiry', e.data->'iqamaExpiry',
            'driverNo', e.data->'driverNo',
            'driverExpiry', e.data->'driverExpiry',
            'ajeerNo', e.data->'ajeerNo',
            'ajeerExpiry', e.data->'ajeerExpiry'
          ) else '{}'::jsonb end
        )
      end as data,
      e.created_at,
      e.updated_at
    from public.employees e
    order by e.created_at asc, e.id asc;
end
$fn$;

revoke execute on function public.employees_directory() from public, anon;
grant execute on function public.employees_directory() to authenticated;

create or replace function public.fleet_set_emp_vehicle(p_emp text, p_vehicle text)
returns boolean
language plpgsql
security definer
set search_path = 'public'
as $fn$
declare
  v_veh text := coalesce(btrim(p_vehicle), '');
begin
  if not (public.can_do('fleet', 'edit') or public.can_do('people', 'edit')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if coalesce(btrim(p_emp), '') = '' or not exists (select 1 from public.employees where id = p_emp) then
    raise exception 'employee not found' using errcode = 'P0002';
  end if;
  if v_veh <> '' and not exists (select 1 from public.vehicles where id = v_veh) then
    raise exception 'vehicle not found' using errcode = 'P0002';
  end if;

  update public.employees
  set data = jsonb_set(coalesce(data, '{}'::jsonb), '{vehicleId}', to_jsonb(v_veh), true),
      updated_at = now()
  where id = p_emp;
  return true;
end
$fn$;

revoke execute on function public.fleet_set_emp_vehicle(text, text) from public, anon;
grant execute on function public.fleet_set_emp_vehicle(text, text) to authenticated;

drop policy if exists emp_read on public.employees;
create policy emp_read on public.employees
  for select
  to authenticated
  using (
    (select public.app_role()) is not null
    and (
      (select public.can_do('people', 'view'))
      or id = (select public.app_emp())
    )
  );

drop policy if exists emp_upd on public.employees;
create policy emp_upd on public.employees
  for update
  to authenticated
  using ((select public.can_do('people', 'edit')))
  with check ((select public.can_do('people', 'edit')));

-- =============================================================================
-- 4) H-1: Allow 'supplies' and 'doc_renew' in public.fin_pay()
-- =============================================================================
create or replace function public.fin_pay(
  p_id text,
  p_method text,
  p_ref text default ''::text,
  p_note text default ''::text,
  p_files jsonb default '[]'::jsonb,
  p_doc text default 'proof'::text
)
returns jsonb
language plpgsql
security definer
set search_path = 'public'
as $fn$
declare r record; d jsonb; amt numeric; c jsonb; p jsonb;
begin
  if not public.can_do('finance', 'edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into r from public.requests where id = p_id for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  d := r.data; amt := round(coalesce(nullif(d->>'amount', '')::numeric, 0), 2);
  if coalesce(d->>'type', '') not in ('custody', 'advance', 'parts', 'custody_maint', 'expense', 'supplies', 'doc_renew')
     or coalesce(d->>'status', '') <> 'approved' or amt <= 0 then
    raise exception 'not payable' using errcode = '22023';
  end if;
  if coalesce(d->'pay'->>'status', 'due') <> 'due' then raise exception 'already paid' using errcode = '22023'; end if;
  if p_method not in ('transfer', 'cash', 'cheque') or p_doc not in ('proof', 'voucher', 'both') or not public.fin_files_ok(p_files) then
    raise exception 'bad input' using errcode = '22023';
  end if;
  if p_doc <> 'voucher' and jsonb_array_length(coalesce(p_files, '[]'::jsonb)) = 0 then raise exception 'proof required' using errcode = '22023'; end if;
  perform public.fin_check_open(public.fin_month());
  c := public.fin_req_claimant(d, r.emp_id);
  p := jsonb_build_object('status', 'sent', 'method', p_method, 'ref', left(coalesce(p_ref, ''), 80), 'note', left(coalesce(p_note, ''), 200),
         'files', coalesce(p_files, '[]'::jsonb), 'doc', p_doc, 'by', public.fin_name(), 'at', public.fin_today(), 'sentAt', now(), 'amount', amt);
  if p_doc <> 'proof' then
    p := p || jsonb_build_object('voucher', public.fin_voucher('pay', amt, 'oceanrise', c->>'name', public.fin_req_title(d), p_id, p_method, p->>'ref'));
  end if;
  perform set_config('app.fin', 'on', true);
  update public.requests set data = data || jsonb_build_object('pay', p), updated_at = now() where id = p_id;
  perform set_config('app.fin', '', true);
  return p;
end
$fn$;

-- =============================================================================
-- 5) H-2 & H-3: Fix notify_users body truncation (<=1000) & Web Push for shift_closed/cash_limit
-- =============================================================================
create or replace function public.notify_users(
  p_users uuid[],
  p_kind text,
  p_title text,
  p_body text,
  p_title_en text,
  p_body_en text,
  p_meta jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = 'public'
as $fn$
declare nid uuid; users uuid[];
begin
  select array_agg(distinct u) into users
  from unnest(p_users) u
  where u is not null
    and exists (select 1 from public.profiles p where p.id = u and p.status = 'active');
  if users is null then return null; end if;

  insert into public.notifications (kind, title, body, audience, sender_name, target_count, meta)
  values (
    p_kind,
    left(coalesce(nullif(p_title, ''), 'Ocean Rise'), 120),
    left(coalesce(nullif(p_body, ''), '—'), 1000),
    'one',
    'النظام · System',
    array_length(users, 1),
    coalesce(p_meta, '{}'::jsonb) || jsonb_build_object('title_en', left(coalesce(p_title_en, ''), 120), 'body_en', left(coalesce(p_body_en, ''), 1000))
  )
  returning id into nid;

  insert into public.notification_recipients (notification_id, user_id)
  select nid, u from unnest(users) u;

  perform net.http_post(
    url := 'https://cvldaddhjgaaqkacdfpe.supabase.co/functions/v1/notify-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-token', (select decrypted_secret from vault.decrypted_secrets where name = 'notify_push_token')),
    body := jsonb_build_object('nid', nid),
    timeout_milliseconds := 30000
  );
  return nid;
end
$fn$;

create or replace function public.notify_push_claim(p_token text, p_nid uuid)
returns jsonb
language plpgsql
security definer
set search_path = 'public'
as $fn$
declare n public.notifications;
begin
  if p_token is null or p_token is distinct from (select decrypted_secret from vault.decrypted_secrets where name = 'notify_push_token') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.notifications
  set meta = meta || jsonb_build_object('pushed_at', now())
  where id = p_nid
    and kind in ('request_update', 'notice', 'maint_update', 'shift_closed', 'cash_limit')
    and not (meta ? 'pushed_at')
  returning * into n;
  if n.id is null then return null; end if;
  return jsonb_build_object(
    'nid', n.id, 'kind', n.kind, 'title', n.title, 'body', n.body,
    'title_en', n.meta->>'title_en', 'body_en', n.meta->>'body_en',
    'users', (select coalesce(jsonb_agg(user_id), '[]'::jsonb) from public.notification_recipients where notification_id = n.id)
  );
end
$fn$;

create or replace function public.hs_cash_notify(p_date date)
returns integer
language plpgsql
security definer
set search_path = 'public'
as $fn$
declare x record; users uuid[]; n int := 0; lim numeric := public.hs_cash_limit();
begin
  for x in
    select r.rider_id, hs_n(r.data, 'current_wallet') w
    from public.hs_reports r
    where r.kind = 'wallet' and r.rep_date = p_date and hs_n(r.data, 'current_wallet') > lim
      and not exists (select 1 from public.hs_reports n2 where n2.kind = 'wallet' and n2.rider_id = r.rider_id and n2.rep_date > p_date)
  loop
    continue when exists (select 1 from public.notifications where kind = 'cash_limit' and meta->>'key' = x.rider_id || ':' || p_date);
    select array_agg(p.id) into users
    from public.profiles p
    join public.employees e on e.id = p.emp_id
    where p.status = 'active' and nullif(btrim(e.data->>'rider'), '') = x.rider_id;
    continue when users is null;

    perform public.notify_users(
      users,
      'cash_limit',
      'سلّم النقد',
      'رصيد المحفظة النقدية لديك ' || round(x.w, 2) || ' ريال حسب تقرير هنقرستيشن بتاريخ ' || p_date || '، وهو أعلى من الحد ' || lim || ' ريال. سلّم النقد للمالية في أقرب وقت.',
      'Hand in the cash',
      'Your cash wallet is ' || round(x.w, 2) || ' SAR in the HungerStation report of ' || p_date || ', above the ' || lim || ' SAR limit. Hand the cash to finance as soon as you can.',
      jsonb_build_object('key', x.rider_id || ':' || p_date, 'rider', x.rider_id, 'wallet', x.w, 'd', p_date, 'limit', lim)
    );
    n := n + 1;
  end loop;
  return n;
end
$fn$;

-- =============================================================================
-- 6) H-6: Restrict Storage bucket 'corr-inbox' (15 MB limit + safe MIME types)
-- =============================================================================
update storage.buckets
set file_size_limit = 15728640,
    allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/webp', 'image/gif',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/csv', 'text/plain'
    ]
where id = 'corr-inbox';

-- =============================================================================
-- 7) H-7: Move zoho_boxes.refresh_token into Supabase Vault
-- =============================================================================
alter table public.zoho_boxes
  add column if not exists refresh_secret_id uuid;

create or replace function public.zoho_box_set_token(p_dept text, p_token text)
returns void
language plpgsql
security definer
set search_path = 'public', 'vault'
as $fn$
declare
  v_sid uuid;
  v_name text := 'zoho_box_rt_' || p_dept;
begin
  if p_dept is null or p_token is null or btrim(p_token) = '' then
    raise exception 'bad input' using errcode = '22023';
  end if;
  select refresh_secret_id into v_sid from public.zoho_boxes where dept = p_dept for update;
  if not found then
    raise exception 'unknown box' using errcode = 'P0002';
  end if;
  if v_sid is null then
    select id into v_sid from vault.secrets where name = v_name limit 1;
  end if;
  if v_sid is null then
    v_sid := vault.create_secret(p_token, v_name, 'Zoho Mail OAuth refresh token for ' || p_dept);
  else
    perform vault.update_secret(v_sid, p_token, v_name, 'Zoho Mail OAuth refresh token for ' || p_dept);
  end if;
  update public.zoho_boxes
  set refresh_secret_id = v_sid,
      refresh_token = null
  where dept = p_dept;
end
$fn$;

revoke execute on function public.zoho_box_set_token(text, text) from public, anon, authenticated;
grant execute on function public.zoho_box_set_token(text, text) to service_role;

create or replace function public.zoho_box_token(p_dept text)
returns text
language sql
stable
security definer
set search_path = 'public', 'vault'
as $fn$
  select coalesce(
    (select ds.decrypted_secret from vault.decrypted_secrets ds where ds.id = b.refresh_secret_id),
    b.refresh_token
  )
  from public.zoho_boxes b
  where b.dept = p_dept
$fn$;

revoke execute on function public.zoho_box_token(text) from public, anon, authenticated;
grant execute on function public.zoho_box_token(text) to service_role;

-- Migrate any existing plaintext refresh_token rows into Vault immediately
do $$
declare r record;
begin
  for r in select dept, refresh_token from public.zoho_boxes where refresh_token is not null and btrim(refresh_token) <> '' loop
    perform public.zoho_box_set_token(r.dept, r.refresh_token);
  end loop;
end $$;

-- Update helpers & cron job that check whether a Zoho mailbox is connected
create or replace function public.mail_boxes()
returns jsonb
language sql
stable
security definer
set search_path = 'public'
as $fn$
  select case when not public.corr_ok() then '[]'::jsonb else coalesce(jsonb_agg(jsonb_build_object(
    'dept', dept, 'email', email, 'connected', (refresh_secret_id is not null or refresh_token is not null),
    'connected_at', connected_at, 'connected_name', connected_name,
    'can_link', public.mail_can_link(dept)) order by array_position(array['general','exec','hr','ops','fin'], dept)), '[]'::jsonb) end
  from public.zoho_boxes
$fn$;

create or replace function public.corr_mail_check(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = 'public'
as $fn$
declare c public.correspondence; b public.zoho_boxes; g public.zoho_boxes; last record; via text;
begin
  select * into c from public.correspondence where id = p_id;
  if c.id is null or not public.corr_ok() then return jsonb_build_object('ok', false, 'why', 'denied'); end if;
  if c.kind <> 'out' then return jsonb_build_object('ok', false, 'why', 'kind'); end if;
  if c.status not in ('approved', 'sent', 'archived') then return jsonb_build_object('ok', false, 'why', 'status'); end if;
  if not (c.dept = any(public.corr_my_depts())) then return jsonb_build_object('ok', false, 'why', 'denied'); end if;
  select * into b from public.zoho_boxes where dept = c.dept;
  if b.dept is null or (b.refresh_secret_id is null and b.refresh_token is null) then
    select * into g from public.zoho_boxes where dept = 'general';
    if g.refresh_secret_id is null and g.refresh_token is null then
      return jsonb_build_object('ok', false, 'why', case when b.dept is null then 'nobox' else 'unlinked' end, 'from', b.email);
    end if;
    b := g; via := 'general';
  end if;
  select to_emails, cc_emails into last from public.corr_mail where corr_id = p_id order by sent_at desc limit 1;
  return jsonb_build_object('ok', true, 'from', b.email, 'box', b.dept, 'via_general', via is not null, 'dept', c.dept, 'status', c.status, 'lang', c.lang, 'number', c.number, 'subject', c.subject,
    'to_external', c.to_external, 'last_to', last.to_emails, 'last_cc', last.cc_emails,
    'files', (select count(*) from public.corr_attachments a where a.corr_id = p_id));
end
$fn$;

create or replace function public.emp_mail_claim(p_limit integer)
returns setof public.emp_mail
language plpgsql
security definer
set search_path = 'public'
as $fn$
begin
  update public.emp_mail set status = 'expired', error = coalesce(error, 'mailbox not linked within 7 days')
   where status = 'pending' and created_at < now() - interval '7 days';
  update public.emp_mail set status = 'pending' where status = 'sending' and sent_at is null and created_at < now() - interval '15 minutes' and tries < 3;
  return query update public.emp_mail m set status = 'sending', tries = tries + 1
    where m.id in (select x.id from public.emp_mail x
                   where x.status = 'pending'
                     and (exists (select 1 from public.zoho_boxes b where b.dept = x.dept and (b.refresh_secret_id is not null or b.refresh_token is not null))
                          or exists (select 1 from public.zoho_boxes g where g.dept = 'general' and (g.refresh_secret_id is not null or g.refresh_token is not null)))
                   order by x.created_at limit p_limit for update of x skip locked)
    returning m.*;
end
$fn$;

-- Update corr-inbox cron job to check Vault-backed refresh_secret_id
select cron.schedule(
  'corr-inbox',
  '*/5 * * * *',
  $$
  select net.http_post(url := 'https://cvldaddhjgaaqkacdfpe.supabase.co/functions/v1/zoho-mail',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-zoho-token', (select decrypted_secret from vault.decrypted_secrets where name = 'zoho_admin_token')),
    body := '{"action":"pull"}'::jsonb, timeout_milliseconds := 120000)
  where exists (select 1 from public.zoho_boxes where refresh_secret_id is not null or refresh_token is not null)
  $$
);

-- =============================================================================
-- 8) M-1: Session revocation helper for provision reset/delete (service_role only)
-- =============================================================================
create or replace function public.admin_revoke_user_sessions(p_user uuid)
returns integer
language plpgsql
security definer
set search_path = 'auth', 'public'
as $fn$
declare n int := 0;
begin
  if p_user is null then return 0; end if;
  update auth.refresh_tokens set revoked = true where user_id = p_user::text and not coalesce(revoked, false);
  delete from auth.sessions where user_id = p_user;
  get diagnostics n = row_count;
  return n;
end
$fn$;

revoke execute on function public.admin_revoke_user_sessions(uuid) from public, anon, authenticated;
grant execute on function public.admin_revoke_user_sessions(uuid) to service_role;
