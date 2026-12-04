-- v22b: money fields change only through the finance functions of v22.
-- Applied together with the dashboard that calls those functions.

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
  if ty = 'notice' then
    if coalesce(new.emp_id, '') = '' then raise exception 'a notice needs an employee' using errcode = '22023'; end if;
    if jsonb_typeof(new.data->'deduct') is distinct from 'number' or (new.data->>'deduct')::numeric < 0 then
      new.data := new.data || jsonb_build_object('deduct', 0);
    end if;
  end if;
  select coalesce(nullif(name,''), r) into nm from public.profiles where id = me;
  steps := wf_for(ty); n := array_length(steps, 1);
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
  os text[]; ns text[]; i int; is_ceo boolean := can_do('approvals','full');
  is_notice boolean := coalesce(old.data->>'type','') = 'notice';
  final_ok boolean := false;
begin
  if r is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if new.id <> old.id then raise exception 'id is fixed' using errcode = '42501'; end if;
  new.created_by := old.created_by;
  -- the finance functions have already checked everything
  if fin_flag() then return new; end if;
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

  -- money fields: only the finance functions change them (the final approval opens the payment)
  if ((o->'ded') is distinct from (n->'ded') and not (final_ok and is_notice)) or (o->'clear') is distinct from (n->'clear') or (o->'settle') is distinct from (n->'settle') then
    raise exception 'payment change not allowed' using errcode = '42501';
  end if;
  if (o->'pay') is distinct from (n->'pay') then
    if final_ok and o->'pay' is null and n->'pay'->>'status' = 'due'
       and coalesce(o->>'type','') in ('custody','advance','parts','custody_maint','expense') and coalesce(nullif(o->>'amount','')::numeric, 0) > 0 then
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

create or replace function public.guard_maint_insert()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin new.created_by := auth.uid(); new.data := new.data - 'settle'; return new; end $function$;

create or replace function public.guard_maint_update()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare o jsonb := old.data; n jsonb := new.data; st jsonb;
begin
  if new.id <> old.id then raise exception 'id is fixed' using errcode = '42501'; end if;
  new.created_by := old.created_by;
  if fin_flag() then return new; end if;
  -- the settlement belongs to the database: it is worked out when the order closes, then changed only by the finance functions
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
