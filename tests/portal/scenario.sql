-- v41 scenarios: every case rolls back. Run in one transaction.
begin;
-- v41: request portal by department.
-- * Every request type has its own route, built by the database when the request is saved:
--     leave            the employee's department manager -> HR manager
--     advance, custody the employee's department manager -> finance
--     document renewal HR manager -> finance when it has a cost, otherwise -> CEO
--     hiring a courier HR -> CEO                  (unchanged)
--     operating expense finance                   (raised by the operations manager)
--     parts, supplies  fleet manager -> finance
--     notice           HR (warning, deduction or administrative violation) -> CEO (unchanged)
--     operational / administrative request, general request -> CEO
--   The department manager is found from the employee's department: operations -> operations manager, fleet -> fleet
--   manager, hr -> HR manager, admin -> CEO. A step that belongs to the person raising the request is passed, as before.
-- * Money: a step approves only within the approver's limit (settings 'limits'). When the last approver is not the CEO
--   and the amount is above his limit, approving sends the request on to the CEO instead of closing it.
--   Review steps before the last one are no longer limited: they do not approve the money.
-- * Parts and supplies may be raised without a price (by a technician); the fleet manager sets the cost on his step.
-- * Who may raise each type is checked here, and the main fields of each form are checked here too.
-- * Requests already saved keep their own route: nothing in this file changes them.

-- the department manager step for an employee
create or replace function public.dept_step(p_emp text)
 returns text language sql stable security definer set search_path to 'public' as $f$
  select case public.emp_dept(p_emp) when 'operations' then 'opm' when 'fleet' then 'flm' when 'hr' then 'hrm' when 'admin' then 'ceo' else null end
$f$;

-- the route of a new request (the steps in order, consecutive repeats removed)
create or replace function public.wf_route(ty text, p_emp text, p_amount numeric)
 returns text[] language plpgsql stable security definer set search_path to 'public' as $f$
declare dm text := case when coalesce(p_emp, '') <> '' then public.dept_step(p_emp) end; s text[]; o text[] := '{}'; x text;
begin
  s := case ty
    when 'leave'         then array[dm, 'hrm']
    when 'advance'       then array[dm, 'fim']
    when 'custody'       then array[dm, 'fim']
    when 'balance'       then array['hrm', 'ceo']
    when 'doc_renew'     then case when coalesce(p_amount, 0) > 0 then array['hrm', 'fim'] else array['hrm', 'ceo'] end
    when 'iqama_renew'   then array['hrm', 'ceo']
    when 'license_renew' then array['flm']
    when 'hire_courier'  then array['hr', 'ceo']
    when 'expense'       then array['fim']
    when 'parts'         then array['flm', 'fim']
    when 'supplies'      then array['flm', 'fim']
    when 'custody_maint' then array['flm', 'fim']
    when 'notice'        then array['hrx', 'ceo']
    when 'ops_request'   then array['ceo']
    else array['ceo'] end;
  foreach x in array s loop
    continue when x is null;
    if array_length(o, 1) is null or o[array_length(o, 1)] <> x then o := o || x; end if;
  end loop;
  return o;
end $f$;
-- kept for anything that still asks for the plain route of a type
create or replace function public.wf_for(ty text)
 returns text[] language sql stable set search_path to 'public' as $f$ select public.wf_route(ty, null, 0) $f$;

-- the checks of each form
create or replace function public.req_check(ty text, d jsonb, p_emp text)
 returns void language plpgsql stable security definer set search_path to 'public' as $f$
declare k text; days int; amt numeric := coalesce(nullif(d->>'amount', '')::numeric, 0);
begin
  if amt < 0 then raise exception 'the amount cannot be negative' using errcode = '22023'; end if;
  if ty = 'leave' then
    k := coalesce(d->>'leaveKind', 'annual');
    if k not in ('annual', 'sick', 'emergency', 'marriage', 'newborn', 'bereavement', 'bereavement_sibling', 'hajj', 'maternity', 'exam', 'iddah', 'unpaid') then
      raise exception 'unknown leave type' using errcode = '22023'; end if;
    if nullif(d->>'fromDate', '') is null or nullif(d->>'to', '') is null or (d->>'to')::date < (d->>'fromDate')::date then
      raise exception 'leave dates are not valid' using errcode = '22023'; end if;
    days := (d->>'to')::date - (d->>'fromDate')::date + 1;
    if (k = 'marriage' and days > 5) or (k = 'newborn' and days > 3) or (k = 'bereavement' and days > 5) or (k = 'bereavement_sibling' and days > 3)
       or (k = 'hajj' and days > 15) or (k = 'maternity' and days > 84) or (k = 'iddah' and days > 130) then
      raise exception 'leave is longer than the law allows for this type' using errcode = '22023'; end if;
  elsif ty in ('advance', 'expense') then
    if amt <= 0 then raise exception 'an amount is required' using errcode = '22023'; end if;
    if ty = 'expense' and coalesce(d->>'category', '') = '' then raise exception 'the expense type is required' using errcode = '22023'; end if;
  elsif ty = 'parts' then
    if coalesce(btrim(d->>'partName'), '') = '' and coalesce(btrim(d->>'items'), '') = '' then raise exception 'the part name is required' using errcode = '22023'; end if;
    if d ? 'qty' and coalesce(nullif(d->>'qty', '')::numeric, 0) <= 0 then raise exception 'the quantity is required' using errcode = '22023'; end if;
  elsif ty = 'supplies' then
    if coalesce(d->>'supplyKind', '') not in ('supplies', 'equipment', 'tech_need') then raise exception 'unknown supplies type' using errcode = '22023'; end if;
    if coalesce(btrim(d->>'itemName'), '') = '' then raise exception 'the item is required' using errcode = '22023'; end if;
  elsif ty = 'doc_renew' then
    if coalesce(d->>'doc', '') not in ('iqama', 'ajeer', 'driver', 'istimara', 'insurance', 'inspection', 'opcard', 'license', 'other') then
      raise exception 'unknown document' using errcode = '22023'; end if;
    if d->>'doc' in ('iqama', 'ajeer', 'driver') and coalesce(p_emp, '') = '' then raise exception 'an employee is required' using errcode = '22023'; end if;
    if d->>'doc' in ('istimara', 'insurance', 'inspection', 'opcard') and coalesce(d->>'vehicleId', '') = '' then raise exception 'a vehicle is required' using errcode = '22023'; end if;
  elsif ty = 'notice' then
    if coalesce(d->>'noticeKind', 'warning') not in ('warning', 'deduction', 'violation') then raise exception 'unknown notice type' using errcode = '22023'; end if;
  end if;
end $f$;

create or replace function public.guard_request_insert()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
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
    -- the person who issued it is recorded by the database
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
end $function$;

create or replace function public.guard_request_update()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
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
  if (o->>'type') is distinct from (n->>'type') then raise exception 'type is fixed' using errcode = '42501'; end if;
  if o->>'type' <> 'task' then
    select w->>'role', w.ord::int - 1 into cur, k
      from jsonb_array_elements(coalesce(o->'workflow','[]'::jsonb)) with ordinality w(w, ord)
      where w->>'status' = 'current' limit 1;
  end if;
  if (o->'amount') is distinct from (n->'amount') and not is_ceo then
    -- the fleet manager sets the cost of parts and supplies on his own step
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
        -- the only change allowed: the last approver is above his limit, so the CEO is added as the next step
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
          -- the last step approves the money: only within the approver's limit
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
end $function$;

-- who may read: finance sees the money requests, the fleet supervisor the fleet requests
drop policy if exists req_read on public.requests;
create policy req_read on public.requests for select using (
  ((select app_role()) is not null)
  and ((emp_id = (select app_emp())) or (created_by = (select auth.uid()))
       or (coalesce(data->>'assignedTo','') = ((select auth.uid()))::text)
       or ((select is_staff()) and (select can_do('approvals','view')))
       or ((select can_do('finance','view')) and (data->>'type') = any (array['advance','custody','parts','custody_maint','expense','supplies','doc_renew']))
       or (((select app_role()) = 'ops_supervisor') and (emp_dept(emp_id) = 'operations'))
       or (((select app_role()) = 'fleet_supervisor') and ((emp_dept(emp_id) = 'fleet') or (data->>'type') = any (array['parts','custody_maint','supplies']))))
  and (not hr_private((data->>'type'), emp_id, created_by)));

create or replace function public.req_type_name(t text, l text)
 returns text language sql immutable as $f$
  select case l when 'en' then case t when 'leave' then 'leave' when 'advance' then 'advance' when 'custody' then 'custody' when 'general' then 'general'
                               when 'balance' then 'leave balance' when 'expense' then 'operating expense' when 'parts' then 'spare parts'
                               when 'supplies' then 'maintenance supplies' when 'doc_renew' then 'document renewal' when 'ops_request' then 'operational'
                               when 'hire_courier' then 'courier hiring' else 'request' end
          else case t when 'leave' then 'إجازة' when 'advance' then 'سلفة' when 'custody' then 'عهدة' when 'general' then 'عام'
                      when 'balance' then 'رصيد إجازات' when 'expense' then 'مصروف تشغيلي' when 'parts' then 'قطع غيار'
                      when 'supplies' then 'مستلزمات صيانة' when 'doc_renew' then 'تجديد وثيقة' when 'ops_request' then 'تشغيلي'
                      when 'hire_courier' then 'توظيف مندوب' else 'طلب' end end $f$;

-- the decision reaches the employee of the request, or the person who raised it when it is not about an employee
-- (a technician's parts request, an operating expense); a notice names its kind
create or replace function public.notify_request_change()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare o jsonb := old.data; n jsonb := new.data; users uuid[]; amt numeric; ded boolean; viol boolean; note text; why_ar text; why_en text;
begin
  if coalesce(o->>'status', '') <> 'pending' or coalesce(n->>'status', '') not in ('approved', 'rejected') then return new; end if;
  select array_agg(p.id) into users from public.profiles p
   where p.status = 'active' and ((coalesce(new.emp_id, '') <> '' and p.emp_id = new.emp_id) or (coalesce(new.emp_id, '') = '' and p.id = new.created_by));
  if users is null then return new; end if;
  note := nullif(btrim(coalesce(n->>'note', (select w->>'note' from jsonb_array_elements(coalesce(n->'workflow', '[]'::jsonb)) w where w->>'status' in ('done', 'rejected') and coalesce(w->>'note', '') <> '' order by w->>'at' desc nulls last limit 1), '')), '');
  if n->>'type' = 'notice' then
    if n->>'status' <> 'approved' or coalesce(new.emp_id, '') = '' then return new; end if;
    amt := coalesce((n->>'deduct')::numeric, 0); ded := amt > 0 or n->>'noticeKind' = 'deduction'; viol := n->>'noticeKind' = 'violation';
    why_ar := coalesce(nullif(n->>'details', ''), '—'); why_en := coalesce(nullif(n->>'detailsEn', ''), why_ar);
    perform public.notify_users(users, 'notice',
      case when ded then 'صدر بحقك إشعار خصم' when viol then 'صدرت بحقك مخالفة إدارية' else 'صدر بحقك إنذار' end,
      case when amt > 0 then 'إشعار خصم بمبلغ ' || amt || ' ريال من راتبك.' || E'\n' else '' end || 'السبب: ' || why_ar || E'\n' || 'رقم الإشعار ' || new.id || '. افتح التطبيق للاطلاع عليه وطباعته.',
      case when ded then 'A deduction notice was issued to you' when viol then 'An administrative violation was recorded against you' else 'A warning notice was issued to you' end,
      case when amt > 0 then 'A deduction of ' || amt || ' SAR from your salary.' || E'\n' else '' end || 'Reason: ' || why_en || E'\n' || 'Notice ' || new.id || '. Open the app to read and print it.',
      jsonb_build_object('ref', new.id, 'ref_kind', 'request'));
    return new;
  end if;
  if n->>'type' = 'task' then return new; end if;
  perform public.notify_users(users, 'request_update',
    case n->>'status' when 'approved' then 'تم اعتماد طلبك' else 'تم رفض طلبك' end,
    'طلبك (' || public.req_type_name(n->>'type', 'ar') || ') رقم ' || new.id || case n->>'status' when 'approved' then ' تم اعتماده.' else ' تم رفضه.' end
      || coalesce(E'\n' || 'الملاحظة: ' || note, ''),
    case n->>'status' when 'approved' then 'Your request was approved' else 'Your request was rejected' end,
    'Your ' || public.req_type_name(n->>'type', 'en') || ' request ' || new.id || case n->>'status' when 'approved' then ' was approved.' else ' was rejected.' end
      || coalesce(E'\n' || 'Note: ' || note, ''),
    jsonb_build_object('ref', new.id, 'ref_kind', 'request'));
  return new;
end $function$;

create or replace function pg_temp.as_(u uuid) returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true); end $$;
-- approve the current step as the signed-in user; esc adds the CEO step instead of closing
create or replace function pg_temp.ok_(p_id text, esc boolean default false, p_amount numeric default null) returns text language plpgsql as $$
declare d jsonb; wf jsonb; i int; n int; cur int; last boolean;
begin
  select data into d from requests where id = p_id;
  wf := d->'workflow'; n := jsonb_array_length(wf);
  select (ord - 1)::int into cur from jsonb_array_elements(wf) with ordinality x(w, ord) where w->>'status' = 'current';
  wf := jsonb_set(wf, array[cur::text, 'status'], '"done"');
  last := cur + 1 = n;
  if not last then wf := jsonb_set(wf, array[(cur+1)::text, 'status'], '"current"'); d := d || jsonb_build_object('status', 'pending');
  elsif esc then wf := wf || jsonb_build_array(jsonb_build_object('role', 'ceo', 'status', 'current')); d := d || jsonb_build_object('status', 'pending');
  else d := d || jsonb_build_object('status', 'approved'); if coalesce((d->>'amount')::numeric, 0) > 0 and d->>'type' <> 'notice' then d := d || jsonb_build_object('pay', jsonb_build_object('status','due')); end if; end if;
  d := d || jsonb_build_object('workflow', wf);
  if p_amount is not null then d := d || jsonb_build_object('amount', p_amount); end if;
  execute 'set local role authenticated';
  begin update requests set data = d where id = p_id; exception when others then execute 'reset role'; return 'ERR:' || sqlerrm; end;
  execute 'reset role';
  return 'ok';
end $$;
create or replace function pg_temp.new_(u uuid, p_id text, p_emp text, d jsonb) returns text language plpgsql as $$
begin
  perform pg_temp.as_(u); execute 'set local role authenticated';
  begin insert into requests (id, emp_id, data) values (p_id, p_emp, d || jsonb_build_object('id', p_id, 'status', 'pending', 'date', current_date));
  exception when others then execute 'reset role'; return 'ERR:' || sqlerrm; end;
  execute 'reset role'; return 'ok';
end $$;
create or replace function pg_temp.f(p_id text, k text) returns text language sql as $$ select coalesce(data #>> string_to_array(k, '.'), '-') from requests where id = p_id $$;
create or replace function pg_temp.route(p_id text) returns text language sql as $$
  select string_agg((w->>'role') || ':' || (w->>'status'), ' > ' order by ord) || ' [' || (select data->>'status' from requests where id = p_id) || ']'
  from requests r, jsonb_array_elements(r.data->'workflow') with ordinality x(w, ord) where r.id = p_id $$;
do $t$
declare o text := ''; before text; after text;
  ceo uuid := '0f1fabb4-66da-45bb-a1be-ab16fc1296d8'; hrm uuid := '4193a1c4-f43c-42ee-b79b-928fd9638b2f'; fim uuid := '32fc6849-4cc3-487c-b316-3302a54cdffb';
  opm uuid := '5e496cb2-67a8-4a13-9f79-a4db5c3ec377'; flm uuid := '98297dbd-e17d-4ac2-a1bc-ca39568d3da8'; tech uuid := 'f7cbc7af-02c1-42b0-90a6-fc3f4a2ff8ec';
  cou uuid := '42adb00d-7aa0-4533-a5ae-348894878471'; emp5 uuid := '828a15c4-9b23-4985-979d-82c94f1228f7';
begin
  select md5(string_agg(id || data::text, ',' order by id)) into before from requests;
  -- 1) leave of a courier (operations): operations manager then HR
  o := o || E'\n1 leave: ' || pg_temp.new_(cou, 'T41-1', 'E-001', '{"type":"leave","leaveKind":"annual","fromDate":"2027-01-10","to":"2027-01-11","days":2}') || ' ' || pg_temp.route('T41-1');
  perform pg_temp.as_(opm); o := o || ' | opm ' || pg_temp.ok_('T41-1') || ' ' || pg_temp.route('T41-1');
  perform pg_temp.as_(hrm); o := o || ' | hrm ' || pg_temp.ok_('T41-1') || ' ' || pg_temp.route('T41-1');
  o := o || E'\n2 marriage 6 days: ' || pg_temp.new_(cou, 'T41-2', 'E-001', '{"type":"leave","leaveKind":"marriage","fromDate":"2027-01-10","to":"2027-01-15"}');
  o := o || E'\n2b hajj 12 days: ' || pg_temp.new_(cou, 'T41-2b', 'E-001', '{"type":"leave","leaveKind":"hajj","fromDate":"2027-05-20","to":"2027-05-31"}') || ' ' || coalesce(pg_temp.route('T41-2b'), '');
  -- 3) advance: department manager then finance; finance within limit closes it
  o := o || E'\n3 advance: ' || pg_temp.new_(cou, 'T41-3', 'E-001', '{"type":"advance","amount":1500}') || ' ' || pg_temp.route('T41-3');
  perform pg_temp.as_(opm); o := o || ' | opm ' || pg_temp.ok_('T41-3');
  perform pg_temp.as_(fim); o := o || ' | fim ' || pg_temp.ok_('T41-3') || ' ' || pg_temp.route('T41-3') ;
  o := o || ' pay=' || pg_temp.f('T41-3', 'pay.status');
  o := o || E'\n3b advance without amount: ' || pg_temp.new_(cou, 'T41-3b', 'E-001', '{"type":"advance"}');
  -- 4) operating expense: operations manager raises, finance reviews; above finance limit goes to the CEO
  o := o || E'\n4x expense by HR manager: ' || pg_temp.new_(hrm, 'T41-4x', '', '{"type":"expense","amount":100,"category":"fuel"}');
  o := o || E'\n4 expense 3000: ' || pg_temp.new_(opm, 'T41-4', '', '{"type":"expense","amount":3000,"category":"fuel","dept":"operations"}') || ' ' || pg_temp.route('T41-4');
  perform pg_temp.as_(fim); o := o || ' | fim ' || pg_temp.ok_('T41-4') || ' ' || pg_temp.route('T41-4');
  o := o || ' pay=' || pg_temp.f('T41-4', 'pay.status');
  o := o || E'\n4b expense 30000: ' || pg_temp.new_(opm, 'T41-4b', '', '{"type":"expense","amount":30000,"category":"rent","dept":"operations"}');
  perform pg_temp.as_(fim); o := o || ' | fim close ' || pg_temp.ok_('T41-4b') || ' | fim escalate ' || pg_temp.ok_('T41-4b', true) || ' ' || pg_temp.route('T41-4b');
  perform pg_temp.as_(ceo); o := o || ' | ceo ' || pg_temp.ok_('T41-4b') || ' ' || pg_temp.route('T41-4b');
  o := o || E'\n4c expense by courier: ' || pg_temp.new_(cou, 'T41-4c', '', '{"type":"expense","amount":100,"category":"fuel"}');
  o := o || E'\n4d fim escalates under limit: ' || pg_temp.new_(opm, 'T41-4d', '', '{"type":"expense","amount":500,"category":"fuel"}');
  perform pg_temp.as_(fim); o := o || ' ' || pg_temp.ok_('T41-4d', true);
  -- 5) parts by the technician without a price: fleet manager sets the cost, then finance
  o := o || E'\n5 parts by technician: ' || pg_temp.new_(tech, 'T41-5', '', '{"type":"parts","partName":"فحمات فرامل","qty":2,"vehicleId":"V-001","priority":"high","reason":"تآكل"}') || ' ' || pg_temp.route('T41-5');
  perform pg_temp.as_(flm); o := o || ' | flm sets 450 ' || pg_temp.ok_('T41-5', false, 450) || ' ' || pg_temp.route('T41-5');
  perform pg_temp.as_(fim); o := o || ' | fim ' || pg_temp.ok_('T41-5') || ' ' || pg_temp.route('T41-5') || ' amount=' || (select data->>'amount' from requests where id='T41-5');
  o := o || E'\n5b supplies by technician: ' || pg_temp.new_(tech, 'T41-5b', '', '{"type":"supplies","supplyKind":"supplies","itemName":"زيت محرك","qty":4}') || ' ' || pg_temp.route('T41-5b');
  perform pg_temp.as_(fim); o := o || ' | fim jumps the fleet step ' || pg_temp.ok_('T41-5b');
  o := o || E'\n5d technician raises an expense: ' || pg_temp.new_(tech, 'T41-5d', '', '{"type":"expense","amount":100,"category":"fuel"}');
  -- 6) HR services refused to others
  o := o || E'\n6 doc renewal by courier: ' || pg_temp.new_(cou, 'T41-6', 'E-001', '{"type":"doc_renew","doc":"iqama"}');
  o := o || E'\n6b doc renewal by ops manager: ' || pg_temp.new_(opm, 'T41-6b', 'E-001', '{"type":"doc_renew","doc":"iqama"}');
  o := o || E'\n6c iqama by HR no cost: ' || pg_temp.new_(hrm, 'T41-6c', 'E-001', '{"type":"doc_renew","doc":"iqama"}') || ' ' || pg_temp.route('T41-6c');
  o := o || E'\n6d istimara by HR with cost: ' || pg_temp.new_(hrm, 'T41-6d', '', '{"type":"doc_renew","doc":"istimara","vehicleId":"V-001","amount":250}') || ' ' || pg_temp.route('T41-6d');
  o := o || E'\n6e istimara without vehicle: ' || pg_temp.new_(hrm, 'T41-6e', '', '{"type":"doc_renew","doc":"istimara"}');
  -- 7) hiring: operations manager -> HR -> CEO
  o := o || E'\n7 hire: ' || pg_temp.new_(opm, 'T41-7', '', '{"type":"hire_courier","count":3}') || ' ' || pg_temp.route('T41-7');
  -- 8) penalties: nothing deducted before the last approval
  o := o || E'\n8 deduction by ops manager: ' || pg_temp.new_(opm, 'T41-8', 'E-001', '{"type":"notice","noticeKind":"deduction","deduct":200,"details":"تأخير","detailsEn":"late"}') || ' ' || pg_temp.route('T41-8')
          ;
  o := o || ' issuedBy=' || pg_temp.f('T41-8', 'issuedBy') || ' ded=' || pg_temp.f('T41-8', 'ded.status');
  perform pg_temp.as_(hrm); o := o || ' | hr ' || pg_temp.ok_('T41-8');
  o := o || ' ded=' || pg_temp.f('T41-8', 'ded.status');
  perform pg_temp.as_(ceo); o := o || ' | ceo ' || pg_temp.ok_('T41-8');
  o := o || ' ded=' || pg_temp.f('T41-8', 'ded.status') || ' ' || pg_temp.f('T41-8', 'ded.amount');
  o := o || E'\n8b violation by courier: ' || pg_temp.new_(cou, 'T41-8b', 'E-001', '{"type":"notice","noticeKind":"violation","details":"x"}');
  o := o || E'\n8c unknown notice kind: ' || pg_temp.new_(hrm, 'T41-8c', 'E-001', '{"type":"notice","noticeKind":"fire","details":"x"}');
  -- 9) the technician is told the decision on his own request
  o := o || E'\n9 tech notified: ' || (select count(*) from notification_recipients r join notifications n on n.id = r.notification_id where r.user_id = tech and n.meta->>'ref' = 'T41-5');
  o := o || E'\n9b ops request: ' || pg_temp.new_(opm, 'T41-9', '', '{"type":"ops_request","details":"x"}') || ' ' || pg_temp.route('T41-9') || ' / by courier ' || pg_temp.new_(cou, 'T41-9b', '', '{"type":"ops_request","details":"x"}');
  -- 10) old requests untouched
  select md5(string_agg(id || data::text, ',' order by id)) into after from requests where id not like 'T41-%';
  o := o || E'\n10 old requests unchanged: ' || (before = after);
  raise exception 'RESULT %', o;
end $t$;
