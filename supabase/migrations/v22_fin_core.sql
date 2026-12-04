-- v22: finance core. Every money step goes through a database function, gets a fixed reference,
-- lands in one events table (the feed for the external accounting program), and respects closed months.
-- This file only ADDS things; the stricter guards are in v22b (applied together with the new dashboard).

-- ---------- small helpers ----------
create or replace function public.fin_today() returns date language sql stable as
$$ select (now() at time zone 'Asia/Riyadh')::date $$;
create or replace function public.fin_month() returns text language sql stable as
$$ select to_char(now() at time zone 'Asia/Riyadh', 'YYYY-MM') $$;
create or replace function public.fin_name() returns text language sql stable security definer set search_path = public as
$$ select coalesce((select coalesce(nullif(name, ''), username) from public.profiles where id = auth.uid()), '') $$;
create or replace function public.fin_flag() returns boolean language sql stable as
$$ select coalesce(current_setting('app.fin', true), '') = 'on' $$;

-- ---------- voucher numbers: one counter in the database, never reused ----------
create sequence if not exists public.fin_voucher_seq;
do $$
declare mx int;
begin
  select coalesce(max(nullif(regexp_replace(v, '\D', '', 'g'), '')::int), 0) into mx from (
    select data->'pay'->'voucher'->>'no' v from public.requests
    union all select data->'settle'->'voucher'->>'no' from public.requests
    union all select data->'settle'->'voucher'->>'no' from public.maint) x;
  if mx > 0 then perform setval('public.fin_voucher_seq', mx, true); end if;
end $$;
revoke all on sequence public.fin_voucher_seq from anon, authenticated;

create or replace function public.fin_voucher(p_dir text, p_amount numeric, p_from text, p_to text, p_purpose text, p_ref text, p_method text, p_reference text)
returns jsonb language sql volatile security definer set search_path = public as $$
  select jsonb_build_object('no', 'RV-' || lpad(nextval('public.fin_voucher_seq')::text, 5, '0'),
    'issuedAt', public.fin_today(), 'issuedBy', public.fin_name(), 'status', 'draft', 'dir', p_dir,
    'amount', p_amount, 'from', coalesce(p_from, ''), 'to', coalesce(p_to, ''), 'purpose', left(coalesce(p_purpose, ''), 120),
    'ref', p_ref, 'method', coalesce(p_method, ''), 'reference', coalesce(p_reference, ''))
$$;

-- ---------- months ----------
create table if not exists public.fin_periods (
  month text primary key check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  status text not null check (status in ('closed', 'open')),
  closed_by uuid, closed_name text, closed_at timestamptz,
  reopened_by uuid, reopened_name text, reopened_at timestamptz
);
alter table public.fin_periods enable row level security;
drop policy if exists fin_periods_read on public.fin_periods;
create policy fin_periods_read on public.fin_periods for select using ((select public.can_do('finance', 'view')));
revoke insert, update, delete on public.fin_periods from anon, authenticated;

create or replace function public.fin_month_closed(m text) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.fin_periods where month = m and status = 'closed') $$;

-- ---------- events: one row per completed money movement ----------
create table if not exists public.fin_events (
  id bigserial primary key,
  ref text generated always as ('FE-' || lpad(id::text, 6, '0')) stored,
  kind text not null check (kind in ('pay', 'collect', 'deduction', 'clear')),
  src text not null check (src in ('request', 'maint')),
  src_id text not null,
  src_type text not null,
  emp_id text not null default '',
  party text not null default '',
  vehicle_id text not null default '',
  maint_id text not null default '',
  category text not null default '',
  dept text not null default '',
  method text not null default '',
  amount numeric(14,2) not null check (amount > 0),
  period text not null,
  event_date date not null,
  voucher_no text not null default '',
  description text not null default '',
  created_at timestamptz not null default now(),
  created_by uuid,
  created_name text not null default '',
  export_status text not null default 'pending' check (export_status in ('pending', 'exported')),
  batch text, exported_at timestamptz, exported_by uuid,
  unique (src, src_id, src_type, kind)
);
create index if not exists fin_events_period on public.fin_events (period);
alter table public.fin_events enable row level security;
drop policy if exists fin_events_read on public.fin_events;
create policy fin_events_read on public.fin_events for select using ((select public.can_do('finance', 'view')));
revoke insert, update, delete on public.fin_events from anon, authenticated;
revoke all on sequence public.fin_events_id_seq from anon, authenticated;

-- ---------- account codes and cost centres of the external program ----------
create table if not exists public.fin_map (
  key text primary key check (key ~ '^(type|kind|cat|veh|dept):[A-Za-z0-9_-]+$'),
  account text not null default '',
  cost_center text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.fin_map enable row level security;
drop policy if exists fin_map_read on public.fin_map;
create policy fin_map_read on public.fin_map for select using ((select public.can_do('finance', 'view')));
revoke insert, update, delete on public.fin_map from anon, authenticated;

create or replace function public.fin_map_set(p_rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare x jsonb; n int := 0;
begin
  if not public.can_do('finance', 'edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'bad rows' using errcode = '22023'; end if;
  for x in select * from jsonb_array_elements(p_rows) loop
    if coalesce(btrim(x->>'account'), '') = '' and coalesce(btrim(x->>'cost_center'), '') = '' then
      delete from public.fin_map where key = x->>'key';
    else
      insert into public.fin_map(key, account, cost_center, updated_at, updated_by)
      values (x->>'key', left(btrim(coalesce(x->>'account', '')), 40), left(btrim(coalesce(x->>'cost_center', '')), 40), now(), auth.uid())
      on conflict (key) do update set account = excluded.account, cost_center = excluded.cost_center, updated_at = now(), updated_by = auth.uid();
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------- who receives, and is the caller that person ----------
create or replace function public.fin_req_claimant(d jsonb, p_emp text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('empId', coalesce(p_emp, ''), 'name',
    coalesce(nullif((select e.data->>'name' from public.employees e where e.id = p_emp), ''), nullif(d->>'holderName', ''), d->>'from', ''))
$$;
create or replace function public.fin_req_title(d jsonb) returns text language sql immutable as
$$ select left(case when d->>'type' = 'task' then coalesce(d->>'title', '') else coalesce(nullif(d->>'details', ''), d->>'type', '') end, 90) $$;

-- The receiver confirms. When the receiver has no account in the system, only the CEO confirms for them.
create or replace function public.fin_is_claimant(p_emp text, p_user text, p_name text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if public.app_role() is null then return false; end if;
  if coalesce(p_user, '') <> '' then return coalesce(p_user = auth.uid()::text, false); end if;
  if coalesce(p_emp, '') <> '' and exists (select 1 from public.profiles where emp_id = p_emp and status = 'active') then
    return coalesce(p_emp = public.app_emp(), false);
  end if;
  if coalesce(p_emp, '') = '' and coalesce(p_name, '') <> ''
     and exists (select 1 from public.profiles where coalesce(nullif(name, ''), username) = p_name and status = 'active') then
    return coalesce(public.is_staff() and public.fin_name() = p_name, false);
  end if;
  return coalesce(public.app_role() = 'ceo', false);
end $$;

create or replace function public.fin_check_open(m text) returns void language plpgsql stable security definer set search_path = public as $$
begin
  if m is null or m !~ '^\d{4}-(0[1-9]|1[0-2])$' then raise exception 'bad month' using errcode = '22023'; end if;
  if public.fin_month_closed(m) then raise exception 'period closed' using errcode = '22023'; end if;
end $$;

create or replace function public.fin_files_ok(f jsonb) returns boolean language sql immutable as
$$ select jsonb_typeof(coalesce(f, '[]'::jsonb)) = 'array' and jsonb_array_length(coalesce(f, '[]'::jsonb)) <= 10 $$;

create or replace function public.fin_add_event(p jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.fin_events(kind, src, src_id, src_type, emp_id, party, vehicle_id, maint_id, category, dept, method, amount,
                                period, event_date, voucher_no, description, created_by, created_name)
  values (p->>'kind', p->>'src', p->>'src_id', p->>'src_type', coalesce(p->>'emp_id', ''), coalesce(p->>'party', ''),
          coalesce(p->>'vehicle_id', ''), coalesce(p->>'maint_id', ''), coalesce(p->>'category', ''), coalesce(p->>'dept', ''),
          coalesce(p->>'method', ''), (p->>'amount')::numeric, p->>'period', public.fin_today(), coalesce(p->>'voucher_no', ''),
          coalesce(p->>'description', ''), auth.uid(), public.fin_name())
  on conflict (src, src_id, src_type, kind) do nothing;
end $$;

-- ---------- requests: finance pays, the receiver confirms ----------
create or replace function public.fin_pay(p_id text, p_method text, p_ref text default '', p_note text default '', p_files jsonb default '[]'::jsonb, p_doc text default 'proof')
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record; d jsonb; amt numeric; c jsonb; p jsonb;
begin
  if not public.can_do('finance', 'edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into r from public.requests where id = p_id for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  d := r.data; amt := round(coalesce(nullif(d->>'amount', '')::numeric, 0), 2);
  if coalesce(d->>'type', '') not in ('custody', 'advance', 'parts', 'custody_maint', 'expense') or coalesce(d->>'status', '') <> 'approved' or amt <= 0 then
    raise exception 'not payable' using errcode = '22023'; end if;
  if coalesce(d->'pay'->>'status', 'due') <> 'due' then raise exception 'already paid' using errcode = '22023'; end if;
  if p_method not in ('transfer', 'cash', 'cheque') or p_doc not in ('proof', 'voucher', 'both') or not public.fin_files_ok(p_files) then
    raise exception 'bad input' using errcode = '22023'; end if;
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
end $$;

create or replace function public.fin_ack(p_id text, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record; d jsonb; p jsonb; v jsonb; c jsonb; amt numeric; nd jsonb; veh text; nm text := public.fin_name();
begin
  select * into r from public.requests where id = p_id for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  d := r.data; p := d->'pay';
  if coalesce(p->>'status', '') <> 'sent' then raise exception 'nothing to confirm' using errcode = '22023'; end if;
  c := public.fin_req_claimant(d, r.emp_id);
  if not public.fin_is_claimant(r.emp_id, '', c->>'name') then raise exception 'only the receiver confirms' using errcode = '42501'; end if;
  perform public.fin_check_open(public.fin_month());
  amt := round(coalesce(nullif(p->>'amount', '')::numeric, nullif(d->>'amount', '')::numeric, 0), 2);
  p := p || jsonb_build_object('status', 'done', 'ackBy', nm, 'ackAt', now()) || case when coalesce(p_note, '') <> '' then jsonb_build_object('ackNote', left(p_note, 200)) else '{}'::jsonb end;
  v := coalesce(p->'voucher', public.fin_voucher('pay', amt, 'oceanrise', c->>'name', public.fin_req_title(d), p_id, p->>'method', p->>'ref'));
  v := v || jsonb_build_object('status', 'issued', 'ackBy', nm, 'ackAt', p->'ackAt');
  p := p || jsonb_build_object('voucher', v);
  nd := d || jsonb_build_object('pay', p);
  -- an advance is taken back in full from the next salary: Finance sees it with the deductions
  if d->>'type' = 'advance' and not (d ? 'ded') then
    nd := nd || jsonb_build_object('ded', jsonb_build_object('status', 'due', 'amount', amt, 'at', public.fin_today(), 'kind', 'advance'));
  end if;
  perform set_config('app.fin', 'on', true);
  update public.requests set data = nd, updated_at = now() where id = p_id;
  perform set_config('app.fin', '', true);
  select data->>'vehicleId' into veh from public.maint where id = d->>'maintId';
  perform public.fin_add_event(jsonb_build_object('kind', 'pay', 'src', 'request', 'src_id', p_id, 'src_type', d->>'type',
    'emp_id', r.emp_id, 'party', c->>'name', 'vehicle_id', coalesce(veh, ''), 'maint_id', coalesce(d->>'maintId', ''),
    'category', coalesce(d->>'category', ''), 'dept', coalesce(d->>'dept', public.emp_dept(r.emp_id), ''), 'method', p->>'method',
    'amount', amt, 'period', public.fin_month(), 'voucher_no', v->>'no', 'description', public.fin_req_title(d)));
  return p;
end $$;

-- ---------- settlements (maintenance orders and general custody): finance records, the holder confirms ----------
create or replace function public.fin_settle(p_src text, p_id text, p_method text, p_ref text default '', p_note text default '', p_files jsonb default '[]'::jsonb, p_doc text default 'proof')
returns jsonb language plpgsql security definer set search_path = public as $$
declare d jsonb; s jsonb; dir text; amt numeric; ttl text; col boolean;
begin
  if not public.can_do('finance', 'edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_src = 'maint' then select data into d from public.maint where id = p_id for update;
  elsif p_src = 'request' then select data into d from public.requests where id = p_id and data->>'type' = 'custody' for update;
  else raise exception 'bad input' using errcode = '22023'; end if;
  if d is null then raise exception 'not found' using errcode = 'P0002'; end if;
  s := d->'settle';
  if s is null or coalesce(s->>'status', '') <> 'due' then raise exception 'nothing to settle' using errcode = '22023'; end if;
  dir := s->>'dir'; amt := round((s->>'amount')::numeric, 2); col := dir = 'return';
  if (col and p_method not in ('cash', 'transfer', 'salary', 'carry')) or (not col and p_method not in ('reimb', 'transfer'))
     or p_doc not in ('proof', 'voucher', 'both') or not public.fin_files_ok(p_files) then raise exception 'bad input' using errcode = '22023'; end if;
  if p_method not in ('salary', 'carry') and p_doc <> 'voucher' and jsonb_array_length(coalesce(p_files, '[]'::jsonb)) = 0 then
    raise exception 'proof required' using errcode = '22023'; end if;
  perform public.fin_check_open(public.fin_month());
  ttl := p_id || ' · ' || case when p_src = 'maint' then coalesce(d->>'issue', '') else public.fin_req_title(d) end;
  s := s || jsonb_build_object('status', 'sent', 'method', p_method, 'ref', left(coalesce(p_ref, ''), 80), 'note', left(coalesce(p_note, ''), 200),
       'files', coalesce(p_files, '[]'::jsonb), 'sentAt', now(), 'settledAt', public.fin_today(), 'settledBy', public.fin_name());
  if p_doc <> 'proof' or p_method in ('salary', 'carry') then
    s := s || jsonb_build_object('voucher', public.fin_voucher(case when col then 'collect' else 'pay' end, amt,
           case when col then s->>'holder' else 'oceanrise' end, case when col then 'oceanrise' else s->>'holder' end, ttl, p_id, p_method, s->>'ref'));
  end if;
  perform set_config('app.fin', 'on', true);
  if p_src = 'maint' then update public.maint set data = data || jsonb_build_object('settle', s), updated_at = now() where id = p_id;
  else update public.requests set data = data || jsonb_build_object('settle', s), updated_at = now() where id = p_id; end if;
  perform set_config('app.fin', '', true);
  return s;
end $$;

create or replace function public.fin_ack_settle(p_src text, p_id text, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare d jsonb; s jsonb; v jsonb; amt numeric; col boolean; ttl text; nm text := public.fin_name(); emp text;
begin
  if p_src = 'maint' then select data, emp_id into d, emp from public.maint where id = p_id for update;
  elsif p_src = 'request' then select data, emp_id into d, emp from public.requests where id = p_id and data->>'type' = 'custody' for update;
  else raise exception 'bad input' using errcode = '22023'; end if;
  if d is null then raise exception 'not found' using errcode = 'P0002'; end if;
  s := d->'settle';
  if s is null or coalesce(s->>'status', '') <> 'sent' then raise exception 'nothing to confirm' using errcode = '22023'; end if;
  if not public.fin_is_claimant(s->>'empId', s->>'userId', s->>'holder') then raise exception 'only the receiver confirms' using errcode = '42501'; end if;
  perform public.fin_check_open(public.fin_month());
  amt := round((s->>'amount')::numeric, 2); col := s->>'dir' = 'return';
  ttl := p_id || ' · ' || case when p_src = 'maint' then coalesce(d->>'issue', '') else public.fin_req_title(d) end;
  s := s || jsonb_build_object('status', 'settled', 'ackBy', nm, 'ackAt', now()) || case when coalesce(p_note, '') <> '' then jsonb_build_object('ackNote', left(p_note, 200)) else '{}'::jsonb end;
  v := coalesce(s->'voucher', public.fin_voucher(case when col then 'collect' else 'pay' end, amt,
         case when col then s->>'holder' else 'oceanrise' end, case when col then 'oceanrise' else s->>'holder' end, ttl, p_id, s->>'method', s->>'ref'));
  v := v || jsonb_build_object('status', 'issued', 'ackBy', nm, 'ackAt', s->'ackAt');
  s := s || jsonb_build_object('voucher', v);
  perform set_config('app.fin', 'on', true);
  if p_src = 'maint' then update public.maint set data = data || jsonb_build_object('settle', s), updated_at = now() where id = p_id;
  else update public.requests set data = data || jsonb_build_object('settle', s), updated_at = now() where id = p_id; end if;
  perform set_config('app.fin', '', true);
  perform public.fin_add_event(jsonb_build_object('kind', case when col then 'collect' else 'pay' end, 'src', p_src, 'src_id', p_id,
    'src_type', case when p_src = 'maint' then 'maint_settle' else 'custody_clear' end, 'emp_id', coalesce(s->>'empId', ''), 'party', coalesce(s->>'holder', ''),
    'vehicle_id', case when p_src = 'maint' then coalesce(d->>'vehicleId', '') else '' end, 'maint_id', case when p_src = 'maint' then p_id else '' end,
    'dept', coalesce(public.emp_dept(s->>'empId'), ''), 'method', s->>'method', 'amount', amt, 'period', public.fin_month(), 'voucher_no', v->>'no', 'description', ttl));
  return s;
end $$;

-- ---------- deductions (warning notices and advances): finance marks them taken from a payroll month ----------
create or replace function public.fin_deduct(p_id text, p_month text, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record; d jsonb; x jsonb; amt numeric;
begin
  if not public.can_do('finance', 'edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into r from public.requests where id = p_id for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  d := r.data; x := d->'ded';
  if d->>'type' not in ('notice', 'advance') or coalesce(d->>'status', '') <> 'approved' or coalesce(x->>'status', '') <> 'due' then
    raise exception 'nothing to deduct' using errcode = '22023'; end if;
  perform public.fin_check_open(p_month);
  amt := round((x->>'amount')::numeric, 2);
  x := x || jsonb_build_object('status', 'done', 'month', p_month, 'by', public.fin_name(), 'doneAt', public.fin_today(), 'note', left(coalesce(p_note, ''), 200));
  perform set_config('app.fin', 'on', true);
  update public.requests set data = data || jsonb_build_object('ded', x), updated_at = now() where id = p_id;
  perform set_config('app.fin', '', true);
  if amt > 0 then
    perform public.fin_add_event(jsonb_build_object('kind', 'deduction', 'src', 'request', 'src_id', p_id, 'src_type', d->>'type',
      'emp_id', r.emp_id, 'party', coalesce(nullif(d->>'subjectName', ''), public.fin_req_claimant(d, r.emp_id)->>'name'),
      'dept', coalesce(public.emp_dept(r.emp_id), ''), 'amount', amt, 'period', p_month, 'description', public.fin_req_title(d)));
  end if;
  return x;
end $$;

-- ---------- general custody: the holder submits a clearance, finance approves ----------
create or replace function public.fin_clear_submit(p_id text, p_spent numeric, p_files jsonb default '[]'::jsonb, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record; d jsonb; c jsonb; cl jsonb; sp numeric := round(coalesce(p_spent, -1), 2);
begin
  select * into r from public.requests where id = p_id for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  d := r.data;
  if d->>'type' <> 'custody' or coalesce(d->>'status', '') <> 'approved' or coalesce(d->'pay'->>'status', '') <> 'done' then
    raise exception 'nothing to clear' using errcode = '22023'; end if;
  if coalesce(d->'clear'->>'status', '') in ('review', 'approved') or d ? 'settle' then raise exception 'already submitted' using errcode = '22023'; end if;
  c := public.fin_req_claimant(d, r.emp_id);
  if not public.fin_is_claimant(r.emp_id, '', c->>'name') then raise exception 'only the holder clears' using errcode = '42501'; end if;
  if sp < 0 or sp > 10000000 or not public.fin_files_ok(p_files) then raise exception 'bad input' using errcode = '22023'; end if;
  if sp > 0 and jsonb_array_length(coalesce(p_files, '[]'::jsonb)) = 0 then raise exception 'invoices required' using errcode = '22023'; end if;
  cl := jsonb_build_object('status', 'review', 'spent', sp, 'files', coalesce(p_files, '[]'::jsonb), 'note', left(coalesce(p_note, ''), 300),
        'at', public.fin_today(), 'by', public.fin_name(), 'byId', auth.uid()::text);
  perform set_config('app.fin', 'on', true);
  update public.requests set data = data || jsonb_build_object('clear', cl), updated_at = now() where id = p_id;
  perform set_config('app.fin', '', true);
  return cl;
end $$;

create or replace function public.fin_clear_decide(p_id text, p_ok boolean, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record; d jsonb; cl jsonb; c jsonb; amt numeric; sp numeric; diff numeric; nd jsonb;
begin
  if not public.can_do('finance', 'edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into r from public.requests where id = p_id for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  d := r.data; cl := d->'clear';
  if coalesce(cl->>'status', '') <> 'review' then raise exception 'nothing to decide' using errcode = '22023'; end if;
  if cl->>'byId' = auth.uid()::text then raise exception 'you cannot approve your own clearance' using errcode = '42501'; end if;
  cl := cl || jsonb_build_object('status', case when p_ok then 'approved' else 'rejected' end, 'decidedBy', public.fin_name(), 'decidedAt', now(), 'decisionNote', left(coalesce(p_note, ''), 200));
  nd := d || jsonb_build_object('clear', cl);
  if p_ok then
    perform public.fin_check_open(public.fin_month());
    c := public.fin_req_claimant(d, r.emp_id);
    amt := round(coalesce(nullif(d->'pay'->>'amount', '')::numeric, nullif(d->>'amount', '')::numeric, 0), 2);
    sp := round((cl->>'spent')::numeric, 2); diff := amt - sp;
    if diff <> 0 then
      nd := nd || jsonb_build_object('settle', jsonb_build_object('issued', amt, 'spent', sp, 'amount', abs(diff), 'dir', case when diff > 0 then 'return' else 'reimburse' end,
              'empId', r.emp_id, 'userId', '', 'holder', c->>'name', 'status', 'due', 'at', public.fin_today()));
    end if;
  end if;
  perform set_config('app.fin', 'on', true);
  update public.requests set data = nd, updated_at = now() where id = p_id;
  perform set_config('app.fin', '', true);
  if p_ok and sp > 0 then
    perform public.fin_add_event(jsonb_build_object('kind', 'clear', 'src', 'request', 'src_id', p_id, 'src_type', 'custody',
      'emp_id', r.emp_id, 'party', c->>'name', 'dept', coalesce(public.emp_dept(r.emp_id), ''), 'amount', sp, 'period', public.fin_month(),
      'description', public.fin_req_title(d)));
  end if;
  return cl;
end $$;

-- ---------- closing a month: the finance manager closes, only the CEO reopens ----------
create or replace function public.fin_close_month(p_month text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.app_role() not in ('finance_manager', 'ceo') then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_month is null or p_month !~ '^\d{4}-(0[1-9]|1[0-2])$' or p_month > public.fin_month() then raise exception 'bad month' using errcode = '22023'; end if;
  insert into public.fin_periods(month, status, closed_by, closed_name, closed_at) values (p_month, 'closed', auth.uid(), public.fin_name(), now())
  on conflict (month) do update set status = 'closed', closed_by = auth.uid(), closed_name = public.fin_name(), closed_at = now();
end $$;
create or replace function public.fin_reopen_month(p_month text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.app_role() <> 'ceo' then raise exception 'only the CEO reopens a month' using errcode = '42501'; end if;
  update public.fin_periods set status = 'open', reopened_by = auth.uid(), reopened_name = public.fin_name(), reopened_at = now() where month = p_month and status = 'closed';
  if not found then raise exception 'month is not closed' using errcode = '22023'; end if;
end $$;

-- ---------- export for the external program ----------
-- Read any time; marking a month as exported needs the month closed first.
create or replace function public.fin_export(p_month text, p_mark boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare out jsonb; b text;
begin
  if not public.can_do('finance', 'view') then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_month is null or p_month !~ '^\d{4}-(0[1-9]|1[0-2])$' then raise exception 'bad month' using errcode = '22023'; end if;
  if p_mark then
    if not public.can_do('finance', 'edit') then raise exception 'not allowed' using errcode = '42501'; end if;
    if not public.fin_month_closed(p_month) then raise exception 'close the month first' using errcode = '22023'; end if;
    b := 'EXP-' || replace(p_month, '-', '') || '-' || to_char(now() at time zone 'Asia/Riyadh', 'DDHH24MISS');
    update public.fin_events set export_status = 'exported', batch = b, exported_at = now(), exported_by = auth.uid()
     where period = p_month and export_status = 'pending';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'ref', e.ref, 'date', e.event_date, 'period', e.period, 'kind', e.kind, 'type', e.src_type, 'source', e.src_id,
      'account', coalesce(nullif(mc.account, ''), nullif(mt.account, ''), nullif(mk.account, ''), ''),
      'cost_center', coalesce(nullif(mv.cost_center, ''), nullif(md.cost_center, ''), nullif(mt.cost_center, ''), ''),
      'amount', e.amount, 'emp_id', e.emp_id, 'party', e.party, 'vehicle_id', e.vehicle_id, 'maint_id', e.maint_id,
      'category', e.category, 'dept', e.dept, 'method', e.method, 'voucher', e.voucher_no, 'description', e.description,
      'status', e.export_status, 'batch', e.batch) order by e.id), '[]'::jsonb) into out
    from public.fin_events e
    left join public.fin_map mc on mc.key = 'cat:' || e.category
    left join public.fin_map mt on mt.key = 'type:' || e.src_type
    left join public.fin_map mk on mk.key = 'kind:' || e.kind
    left join public.fin_map mv on mv.key = 'veh:' || e.vehicle_id
    left join public.fin_map md on md.key = 'dept:' || e.dept
   where e.period = p_month;
  return out;
end $$;

-- ---------- maintenance: the settlement is worked out by the database when an order is closed ----------
create or replace function public.fin_calc_settle(p_id text, n jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare issued numeric; spent numeric; diff numeric; h record; emp text := ''; uid text := ''; nm text := ''; pr record;
begin
  select coalesce(sum(nullif(data->>'amount', '')::numeric), 0) into issued from public.requests
   where data->>'maintId' = p_id and data->>'type' in ('custody_maint', 'parts') and data->>'status' = 'approved';
  spent := coalesce(nullif(nullif(n->'invoice'->>'amount', '')::numeric, 0), nullif(n->>'cost', '')::numeric, 0);
  diff := round(issued - spent, 2);
  if issued = 0 or diff = 0 then return null; end if;
  select emp_id, data->>'holderName' hn into h from public.requests
   where data->>'maintId' = p_id and data->>'type' in ('custody_maint', 'parts') and data->>'status' = 'approved'
     and (coalesce(emp_id, '') <> '' or coalesce(data->>'holderName', '') <> '')
   order by created_at desc, id desc limit 1;
  if found then
    emp := coalesce(h.emp_id, '');
    nm := coalesce(nullif((select e.data->>'name' from public.employees e where e.id = h.emp_id), ''), h.hn, '');
  elsif coalesce(n->>'assignedTo', '') <> '' then
    select * into pr from public.profiles where id::text = n->>'assignedTo';
    if found then
      emp := coalesce(pr.emp_id, ''); uid := pr.id::text;
      nm := coalesce(nullif((select e.data->>'name' from public.employees e where e.id = pr.emp_id), ''), nullif(pr.name, ''), pr.username, '');
    end if;
  else
    nm := coalesce(n->>'assignedName', '');
  end if;
  return jsonb_build_object('issued', issued, 'spent', spent, 'amount', abs(diff), 'dir', case when diff > 0 then 'return' else 'reimburse' end,
    'empId', emp, 'userId', uid, 'holder', nm, 'status', 'due', 'at', public.fin_today());
end $$;

-- ---------- the audit log keeps the values before and after (money records and settings) ----------
alter table public.audit_log add column if not exists old_vals jsonb, add column if not exists new_vals jsonb;

create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  od jsonb; nd jsonb; act text := lower(tg_op); ch text[]; nm text; rl text; ov jsonb; nv jsonb;
begin
  od := coalesce(o->'data', o, '{}'::jsonb) || coalesce(o - 'data', '{}'::jsonb);
  nd := coalesce(n->'data', n, '{}'::jsonb) || coalesce(n - 'data', '{}'::jsonb);
  select array_agg(k order by k) into ch from (
    select k from jsonb_object_keys(od || nd) k
    where k not in ('updated_at','created_at','_delReason') and (od->k) is distinct from (nd->k)) x;
  if tg_op = 'UPDATE' and ch is null then return null; end if;
  if tg_table_name = 'requests' and tg_op = 'UPDATE' then
    if (nd->>'status') is distinct from (od->>'status') and nd->>'status' in ('approved','rejected') then act := nd->>'status';
    elsif (nd->'workflow') is distinct from (od->'workflow') then act := 'step';
    elsif (nd->'pay') is distinct from (od->'pay') then act := 'payment';
    elsif (nd->'ded') is distinct from (od->'ded') then act := 'deduction';
    elsif (nd->'clear') is distinct from (od->'clear') or (nd->'settle') is distinct from (od->'settle') then act := 'settlement'; end if;
  end if;
  if tg_table_name = 'maint' and tg_op = 'UPDATE' then
    if (nd->>'status') is distinct from (od->>'status') then act := 'status:' || coalesce(nd->>'status','');
    elsif (nd->'settle') is distinct from (od->'settle') then act := 'settlement'; end if;
  end if;
  -- values before and after, for money records and settings only (employee files keep field names only: personal data)
  if tg_op = 'UPDATE' and tg_table_name in ('requests', 'maint', 'settings') and not (tg_table_name = 'settings' and coalesce(nd->>'key', od->>'key') = 'ops') then
    select jsonb_object_agg(k, case when length(coalesce(od->k, 'null'::jsonb)::text) > 20000 then '"(large)"'::jsonb else od->k end),
           jsonb_object_agg(k, case when length(coalesce(nd->k, 'null'::jsonb)::text) > 20000 then '"(large)"'::jsonb else nd->k end)
      into ov, nv from unnest(ch) k;
  end if;
  select coalesce(nullif(name,''), username), role into nm, rl from public.profiles where id = auth.uid();
  insert into public.audit_log(user_id, user_name, role, tbl, row_id, action, reason, fields, old_vals, new_vals)
  values (auth.uid(), coalesce(nm, case when auth.uid() is null then 'system' else '' end), rl, tg_table_name,
          coalesce(nd->>'id', od->>'id', nd->>'key', od->>'key'), act,
          case when tg_op = 'DELETE' then od->>'_delReason' end, ch, ov, nv);
  return null;
end $$;

-- the audit log can never be edited or deleted, by anyone through the API
revoke update, delete on public.audit_log from anon, authenticated;

-- functions callable by signed-in users only
do $$
declare f text;
begin
  foreach f in array array['fin_pay(text,text,text,text,jsonb,text)', 'fin_ack(text,text)', 'fin_settle(text,text,text,text,text,jsonb,text)',
    'fin_ack_settle(text,text,text)', 'fin_deduct(text,text,text)', 'fin_clear_submit(text,numeric,jsonb,text)', 'fin_clear_decide(text,boolean,text)',
    'fin_close_month(text)', 'fin_reopen_month(text)', 'fin_export(text,boolean)', 'fin_map_set(jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['fin_voucher(text,numeric,text,text,text,text,text,text)', 'fin_add_event(jsonb)', 'fin_calc_settle(text,jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
end $$;

-- read access (row rules above decide who sees what)
grant select on public.fin_events, public.fin_periods, public.fin_map to authenticated;
