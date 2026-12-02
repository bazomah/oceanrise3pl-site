-- =====================================================================
-- v16: warning / deduction notices (owner's decision, 2026-12-02)
--   * route: HR manager, then the CEO (two approvals). The creator's own step counts as done:
--       hr_officer creates  -> HR manager -> CEO
--       hr_manager creates  -> (HR done)  -> CEO
--       CEO creates         -> (CEO done) -> HR manager
--   * Operations (and anyone else) can view a notice but can never approve or reject it:
--       notices cannot be delegated, and only the step's own role decides (no "assigned to me" path)
--   * on final approval the database records the deduction on the request: data.ded = {status:'due', amount, at}
--     (emp_id = the courier). Finance then marks it deducted: data.ded.status 'done' + month (amount fixed).
--   * the deduction amount is fixed after creation (CEO excepted), like other amounts
-- Only these rules change; every other request type behaves exactly as before.
-- =====================================================================

-- new step: HR manager only (the CEO keeps his own separate step)
create or replace function public.step_roles(step text)
returns text[] language sql immutable set search_path to 'public' as $$
  select case step
    when 'hrm'    then array['hr_manager','ceo']
    when 'hrx'    then array['hr_manager']
    when 'hr'     then array['hr_manager','hr_officer','ceo']
    when 'ceo'    then array['ceo']
    when 'fim'    then array['finance_manager','ceo']
    when 'flm'    then array['fleet_manager','ceo']
    when 'opm'    then array['ops_manager','ceo']
    when 'ops'    then array['ops_manager','ceo']
    when 'fleet'  then array['fleet_manager','ceo']
    when 'direct' then array['ops_manager','fleet_manager','ceo']
    else array[]::text[] end $$;

create or replace function public.wf_for(ty text)
returns text[] language sql immutable set search_path to 'public' as $$
  select case ty
    when 'leave'         then array['hrm']
    when 'balance'       then array['hrm','ceo']
    when 'iqama_renew'   then array['hrm','ceo']
    when 'license_renew' then array['flm']
    when 'parts'         then array['ceo','fim']
    when 'hire_courier'  then array['hr','ceo']
    when 'expense'       then array['ceo','fim']
    when 'advance'       then array['ceo','fim']
    when 'custody'       then array['ceo','fim']
    when 'custody_maint' then array['ceo','fim']
    when 'notice'        then array['hrx','ceo']
    else array['ceo'] end $$;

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
    when ty in ('balance','iqama_renew','license_renew') then can_do('people','full')
    when ty = 'notice' then can_do('people','edit')
    when ty in ('parts','custody_maint') then can_do('fleet','edit')
    when ty = 'hire_courier' then can_do('ops','full')
    when ty = 'expense' then r in ('ceo','hr_manager','ops_manager','fleet_manager','finance_manager')
    else false end;
  if not coalesce(ok, false) then raise exception 'you cannot create this request' using errcode = '42501'; end if;
  if ty = 'task' then
    new.data := new.data || jsonb_build_object('createdBy', me::text);
    return new;
  end if;
  if coalesce(new.data->>'status','') <> 'pending' or new.data ? 'pay' or new.data ? 'ded' then
    raise exception 'new requests must be pending' using errcode = '42501';
  end if;
  if ty = 'notice' then
    if coalesce(new.emp_id, '') = '' then raise exception 'a notice needs an employee' using errcode = '22023'; end if;
    if jsonb_typeof(new.data->'deduct') is distinct from 'number' or (new.data->>'deduct')::numeric < 0 then
      new.data := new.data || jsonb_build_object('deduct', 0);
    end if;
  end if;
  select coalesce(nullif(name,''), r) into nm from public.profiles where id = me;
  steps := wf_for(ty); n := array_length(steps, 1);
  if ty = 'notice' and r = 'ceo' then
    -- the CEO issuing a notice is his approval; HR manager still approves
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
  cur text; k int; len int; amt numeric; lim numeric; my_name text;
  os text[]; ns text[]; i int; is_ceo boolean := can_do('approvals','full');
  is_notice boolean := coalesce(old.data->>'type','') = 'notice';
  final_ok boolean := false;
begin
  if r is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if new.id <> old.id then raise exception 'id is fixed' using errcode = '42501'; end if;
  new.created_by := old.created_by;
  if (o->>'type') is distinct from (n->>'type') then raise exception 'type is fixed' using errcode = '42501'; end if;
  if (o->'amount') is distinct from (n->'amount') and not is_ceo then
    raise exception 'amount is fixed' using errcode = '42501';
  end if;
  if is_notice and (o->'deduct') is distinct from (n->'deduct') and not is_ceo then
    raise exception 'the deduction amount is fixed' using errcode = '42501';
  end if;
  if (n->>'createdBy') is distinct from (o->>'createdBy') then raise exception 'creator is fixed' using errcode = '42501'; end if;
  if new.emp_id is distinct from old.emp_id and not is_ceo then
    raise exception 'the employee of a request is fixed' using errcode = '42501';
  end if;

  if o->>'type' <> 'task' then
    select w->>'role', w.ord::int - 1 into cur, k
      from jsonb_array_elements(coalesce(o->'workflow','[]'::jsonb)) with ordinality w(w, ord)
      where w->>'status' = 'current' limit 1;

    -- assignment (delegating the current step); notices are never delegated
    if (o->'assignedTo') is distinct from (n->'assignedTo') or (o->'assignedName') is distinct from (n->'assignedName')
       or (o->'assignLog') is distinct from (n->'assignLog') then
      if is_notice then raise exception 'a notice cannot be delegated' using errcode = '42501'; end if;
      if not (is_ceo or (coalesce(o->>'status','') = 'pending' and cur is not null and can_do('approvals','approve')
                         and r = any(step_roles(cur)))) then
        raise exception 'you cannot assign this request' using errcode = '42501';
      end if;
    end if;
  end if;

  -- an approval decision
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
      if (select jsonb_agg(w->'role') from jsonb_array_elements(coalesce(n->'workflow','[]'::jsonb)) w)
         is distinct from (select jsonb_agg(w->'role') from jsonb_array_elements(coalesce(o->'workflow','[]'::jsonb)) w) then
        raise exception 'route is fixed' using errcode = '42501';
      end if;
      select array_agg(w->>'status' order by ord) into os from jsonb_array_elements(o->'workflow') with ordinality x(w, ord);
      select array_agg(w->>'status' order by ord) into ns from jsonb_array_elements(n->'workflow') with ordinality x(w, ord);
      len := array_length(os, 1);
      for i in 1..len loop
        if i < k + 1 and ns[i] is distinct from os[i] then
          raise exception 'earlier steps are fixed' using errcode = '42501';
        end if;
      end loop;
      if ns[k+1] = 'rejected' then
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
          final_ok := true;
        end if;
      else
        raise exception 'the current step must be decided' using errcode = '42501';
      end if;
      amt := coalesce(nullif(o->>'amount','')::numeric, 0);
      if amt > 0 and r <> 'ceo' and ns[k+1] = 'done' then
        select nullif(value->>r,'')::numeric into lim from public.settings where key = 'limits';
        if lim is null or amt > lim then
          raise exception 'amount is above your approval limit' using errcode = '42501';
        end if;
      end if;
    end if;
  end if;

  -- deductions: the database writes them on final approval; finance only marks them deducted
  if is_notice and not final_ok and (o->'ded') is distinct from (n->'ded') then
    if not (can_do('finance','edit') and coalesce(o->>'status','') = 'approved' and o ? 'ded'
            and (n->'ded'->'amount') = (o->'ded'->'amount') and coalesce(n->'ded'->>'status','') in ('due','done')) then
      raise exception 'deduction change not allowed' using errcode = '42501';
    end if;
  end if;

  if (o->'pay') is distinct from (n->'pay') and not can_do('finance','edit')
     and not (o->'pay' is null and n->'pay'->>'status' = 'due' and o->>'status' = 'pending' and n->>'status' = 'approved') then
    select name into my_name from public.profiles where id = auth.uid();
    if not coalesce((o->'pay'->>'status' = 'sent' and n->'pay'->>'status' = 'done'
            and ((old.emp_id <> '' and old.emp_id = app_emp())
                 or (old.emp_id = '' and is_staff() and coalesce(o->>'holderName', o->>'from') in (my_name, o->>'from')))), false) then
      raise exception 'payment change not allowed' using errcode = '42501';
    end if;
  end if;

  if o->>'type' <> 'task' and coalesce(o->>'status','') <> 'pending' and not is_ceo then
    if (o - 'pay' - '_delReason' - 'ded') is distinct from (n - 'pay' - '_delReason' - 'ded') then
      raise exception 'a decided request cannot be edited' using errcode = '42501';
    end if;
  end if;

  if not (can_do('approvals','approve') or can_do('people','edit') or can_do('finance','edit')) then
    if (o - 'pay' - '_delReason') is distinct from (n - 'pay' - '_delReason') then
      raise exception 'not allowed' using errcode = '42501';
    end if;
  end if;

  -- record the deduction on the courier's request when the last approval lands
  if is_notice and final_ok then
    if coalesce(nullif(o->>'deduct','')::numeric, 0) > 0 then
      new.data := new.data || jsonb_build_object('ded', jsonb_build_object('status', 'due', 'amount', (o->>'deduct')::numeric, 'at', current_date));
    else
      new.data := new.data - 'ded';
    end if;
  end if;
  return new;
end $function$;
