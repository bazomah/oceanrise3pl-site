-- =====================================================================
-- v18: internal correspondence (نظام المراسلات)
--   * two kinds: outgoing letters (صادر) to outside bodies, and internal memos (داخلي) between departments / circulars
--   * status: draft -> pending -> approved -> sent -> archived; approved letters are locked, changes make a new version
--   * numbers per department and Hijri year, given on approval: ع/1448/0012
--   * one person per department (set by the CEO) does everything for that department; delegation for a period
--   * internal memos: the receiving department confirms receipt and can refer the memo to an employee who answers
--   * reply chain (reply_to), reply deadline (due_date) and an overdue count; full log of who wrote/edited/approved/opened
--   * attachments and signature/stamp pictures in private storage buckets
-- Its own permission layer: nothing in the existing permission system changes.
-- Every write goes through the functions below; the tables are read-only for signed-in users and filtered by row level security.
-- =====================================================================

create table if not exists public.corr_depts (
  code text primary key, letter text not null unique, name_ar text not null, name_en text not null, sort int not null default 0
);
insert into public.corr_depts (code, letter, name_ar, name_en, sort) values
  ('exec', 'ت', 'الإدارة التنفيذية', 'Executive office', 1),
  ('hr', 'م', 'الموارد البشرية', 'Human resources', 2),
  ('ops', 'ع', 'العمليات', 'Operations', 3),
  ('fleet', 'أ', 'الأسطول', 'Fleet', 4),
  ('fin', 'ل', 'المالية', 'Finance', 5)
on conflict (code) do nothing;

create table if not exists public.corr_members (
  dept text not null references public.corr_depts(code),
  user_id uuid not null references public.profiles(id) on delete cascade,
  added_by uuid, added_at timestamptz not null default now(),
  primary key (dept, user_id)
);
create table if not exists public.corr_delegations (
  id bigserial primary key,
  dept text not null references public.corr_depts(code),
  from_user uuid not null, to_user uuid not null references public.profiles(id) on delete cascade,
  starts date not null, ends date not null, created_by uuid not null, created_at timestamptz not null default now(), ended_at timestamptz,
  check (ends >= starts)
);
create table if not exists public.corr_hijri (year_h int primary key, starts date not null unique);
insert into public.corr_hijri (year_h, starts) values
(1440,'2018-09-11'),(1441,'2019-08-31'),(1442,'2020-08-20'),(1443,'2021-08-09'),(1444,'2022-07-30'),(1445,'2023-07-19'),(1446,'2024-07-07'),(1447,'2025-06-26'),(1448,'2026-06-16'),(1449,'2027-06-06'),(1450,'2028-05-25'),(1451,'2029-05-14'),(1452,'2030-05-04'),(1453,'2031-04-23'),(1454,'2032-04-11'),(1455,'2033-04-01'),(1456,'2034-03-22'),(1457,'2035-03-11'),(1458,'2036-02-29'),(1459,'2037-02-17'),(1460,'2038-02-06'),(1461,'2039-01-26'),(1462,'2040-01-15'),(1463,'2041-01-04'),(1464,'2041-12-25'),(1465,'2042-12-14'),(1466,'2043-12-03'),(1467,'2044-11-21'),(1468,'2045-11-11'),(1469,'2046-10-31'),(1470,'2047-10-21'),(1471,'2048-10-09'),(1472,'2049-09-29'),(1473,'2050-09-18'),(1474,'2051-09-07'),(1475,'2052-08-26'),(1476,'2053-08-15'),(1477,'2054-08-05'),(1478,'2055-07-26'),(1479,'2056-07-14'),(1480,'2057-07-03'),(1481,'2058-06-22')
on conflict (year_h) do nothing;
create table if not exists public.corr_seq (dept text not null, year_h int not null, n int not null default 0, primary key (dept, year_h));

create table if not exists public.correspondence (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('out', 'int')),
  dept text not null references public.corr_depts(code),
  status text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'sent', 'archived')),
  priority text not null default 'normal' check (priority in ('normal', 'urgent')),
  lang text not null default 'ar' check (lang in ('ar', 'en')),
  subject text not null default '', body text not null default '',
  to_external text not null default '', to_depts text[] not null default '{}', circular boolean not null default false,
  letter_date date not null default ((now() at time zone 'Asia/Riyadh')::date),
  due_date date, replied_at timestamptz, replied_by uuid,
  reply_to uuid references public.correspondence(id) on delete set null,
  number text, year_h int, seq int,
  version int not null default 1, root_id uuid, prev_id uuid references public.correspondence(id) on delete set null, superseded_by uuid,
  writer uuid not null, writer_name text not null default '', writer_role text not null default '',
  submitted_at timestamptz, approved_by uuid, approved_name text, approved_role text, approved_at timestamptz,
  sent_at timestamptz, sent_by uuid, archived_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists corr_dept_idx on public.correspondence (dept, created_at desc);
create index if not exists corr_reply_idx on public.correspondence (reply_to);
create unique index if not exists corr_number_idx on public.correspondence (number, version) where number is not null;

create table if not exists public.corr_attachments (
  id bigserial primary key, corr_id uuid not null references public.correspondence(id) on delete cascade,
  path text not null, name text not null, size int not null default 0, mime text not null default '',
  uploaded_by uuid, uploaded_at timestamptz not null default now()
);
create index if not exists corr_att_idx on public.corr_attachments (corr_id);
create table if not exists public.corr_receipts (
  corr_id uuid not null references public.correspondence(id) on delete cascade, dept text not null,
  received_by uuid, received_name text, received_at timestamptz not null default now(), primary key (corr_id, dept)
);
create table if not exists public.corr_referrals (
  id bigserial primary key, corr_id uuid not null references public.correspondence(id) on delete cascade, dept text not null,
  to_user uuid not null, to_name text not null default '', instruction text not null check (instruction in ('info', 'action', 'reply')),
  note text not null default '', by_user uuid not null, by_name text not null default '', at timestamptz not null default now(),
  response text, responded_at timestamptz
);
create index if not exists corr_ref_to_idx on public.corr_referrals (to_user);
create index if not exists corr_ref_corr_idx on public.corr_referrals (corr_id);
create table if not exists public.corr_log (
  id bigserial primary key, corr_id uuid not null references public.correspondence(id) on delete cascade,
  at timestamptz not null default now(), user_id uuid, user_name text not null default '', action text not null, detail text not null default ''
);
create index if not exists corr_log_idx on public.corr_log (corr_id, at);
create table if not exists public.corr_signs (user_id uuid primary key, path text not null, updated_at timestamptz not null default now());
create table if not exists public.corr_settings (key text primary key, value jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());

-- ---------------------------------------------------------------- helpers
create or replace function public.corr_ok() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() is not null and public.app_role() <> 'courier', false) $$;
create or replace function public.corr_ceo() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() = 'ceo', false) $$;
create or replace function public.corr_today() returns date language sql stable as $$ select (now() at time zone 'Asia/Riyadh')::date $$;
create or replace function public.corr_hyear(d date) returns int language sql stable security definer set search_path = public as $$
  select year_h from public.corr_hijri where starts <= d order by starts desc limit 1 $$;
-- departments I act for: my own, plus departments delegated to me for today
create or replace function public.corr_my_depts() returns text[] language sql stable security definer set search_path = public as $$
  select case when not public.corr_ok() then '{}'::text[] else coalesce(array(
    select dept from public.corr_members where user_id = auth.uid()
    union
    select dept from public.corr_delegations where to_user = auth.uid() and ended_at is null and public.corr_today() between starts and ends
  ), '{}'::text[]) end $$;
create or replace function public.corr_own_depts() returns text[] language sql stable security definer set search_path = public as $$
  select case when not public.corr_ok() then '{}'::text[] else coalesce(array(select dept from public.corr_members where user_id = auth.uid()), '{}'::text[]) end $$;
create or replace function public.corr_me_name() returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(btrim(name), ''), username, '') from public.profiles where id = auth.uid() $$;
create or replace function public.corr_ref_to_me(p_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.corr_referrals where corr_id = p_id and to_user = auth.uid()) $$;
-- the departments a sent internal memo is addressed to (a circular goes to every department except the sender)
create or replace function public.corr_targets(c public.correspondence) returns text[] language sql stable security definer set search_path = public as $$
  select case when c.kind <> 'int' then '{}'::text[]
              when c.circular then array(select code from public.corr_depts where code <> c.dept order by sort)
              else array(select x from unnest(c.to_depts) x where x <> c.dept) end $$;
create or replace function public.corr_read_row(c public.correspondence) returns boolean language sql stable security definer set search_path = public as $$
  select public.corr_ok() and (
    public.corr_ceo()
    or c.dept = any(public.corr_my_depts())
    or c.writer = auth.uid()
    or (c.kind = 'int' and c.status in ('sent', 'archived') and public.corr_targets(c) && public.corr_my_depts())
    or public.corr_ref_to_me(c.id)
  ) $$;
create or replace function public.corr_can_read(p_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select public.corr_read_row(c) from public.correspondence c where c.id = p_id), false) $$;
create or replace function public.corr_can_edit(p_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select c.status in ('draft', 'pending') and (c.dept = any(public.corr_my_depts()) or (c.writer = auth.uid() and c.status = 'draft'))
                   from public.correspondence c where c.id = p_id), false) and public.corr_ok() $$;
create or replace function public.corr_can_edit_txt(p text) returns boolean language plpgsql stable security definer set search_path = public as $$
begin return public.corr_can_edit(p::uuid); exception when others then return false; end $$;
create or replace function public.corr_can_read_txt(p text) returns boolean language plpgsql stable security definer set search_path = public as $$
begin return public.corr_can_read(p::uuid); exception when others then return false; end $$;
create or replace function public.corr_log_add(p_id uuid, p_action text, p_detail text default '') returns void language sql security definer set search_path = public as $$
  insert into public.corr_log (corr_id, user_id, user_name, action, detail) values (p_id, auth.uid(), coalesce(public.corr_me_name(), ''), p_action, left(coalesce(p_detail, ''), 500)) $$;
create or replace function public.corr_deny(msg text default 'not allowed') returns void language plpgsql as $$ begin raise exception '%', msg using errcode = '42501'; end $$;
create or replace function public.corr_bad(msg text) returns void language plpgsql as $$ begin raise exception '%', msg using errcode = '22023'; end $$;

-- ---------------------------------------------------------------- row level security (read only; writes through functions)
alter table public.corr_depts enable row level security;
alter table public.corr_members enable row level security;
alter table public.corr_delegations enable row level security;
alter table public.corr_hijri enable row level security;
alter table public.corr_seq enable row level security;
alter table public.correspondence enable row level security;
alter table public.corr_attachments enable row level security;
alter table public.corr_receipts enable row level security;
alter table public.corr_referrals enable row level security;
alter table public.corr_log enable row level security;
alter table public.corr_signs enable row level security;
alter table public.corr_settings enable row level security;

drop policy if exists corr_depts_read on public.corr_depts;
create policy corr_depts_read on public.corr_depts for select to authenticated using ((select public.corr_ok()));
drop policy if exists corr_members_read on public.corr_members;
create policy corr_members_read on public.corr_members for select to authenticated using ((select public.corr_ceo()) or user_id = (select auth.uid()));
drop policy if exists corr_dele_read on public.corr_delegations;
create policy corr_dele_read on public.corr_delegations for select to authenticated using (
  (select public.corr_ceo()) or from_user = (select auth.uid()) or to_user = (select auth.uid()) or dept = any((select public.corr_own_depts())::text[]));
drop policy if exists corr_read on public.correspondence;
create policy corr_read on public.correspondence for select to authenticated using (
  (select public.corr_ok()) and (
    (select public.corr_ceo())
    or dept = any((select public.corr_my_depts())::text[])
    or writer = (select auth.uid())
    or (kind = 'int' and status in ('sent', 'archived') and (
          (circular and not (dept = any((select public.corr_my_depts())::text[])) and cardinality((select public.corr_my_depts())) > 0)
          or to_depts && (select public.corr_my_depts())))
    or public.corr_ref_to_me(id)
  ));
drop policy if exists corr_att_read on public.corr_attachments;
create policy corr_att_read on public.corr_attachments for select to authenticated using (public.corr_can_read(corr_id));
drop policy if exists corr_rcpt_read on public.corr_receipts;
create policy corr_rcpt_read on public.corr_receipts for select to authenticated using (public.corr_can_read(corr_id));
drop policy if exists corr_ref_read on public.corr_referrals;
create policy corr_ref_read on public.corr_referrals for select to authenticated using (
  to_user = (select auth.uid()) or (select public.corr_ceo()) or dept = any((select public.corr_my_depts())::text[])
  or exists (select 1 from public.correspondence c where c.id = corr_id and c.dept = any((select public.corr_my_depts())::text[])));
drop policy if exists corr_log_read on public.corr_log;
create policy corr_log_read on public.corr_log for select to authenticated using (
  (select public.corr_ceo()) or exists (select 1 from public.correspondence c where c.id = corr_id and c.dept = any((select public.corr_my_depts())::text[])));
drop policy if exists corr_signs_read on public.corr_signs;
create policy corr_signs_read on public.corr_signs for select to authenticated using ((select public.corr_ok()));
drop policy if exists corr_settings_read on public.corr_settings;
create policy corr_settings_read on public.corr_settings for select to authenticated using ((select public.corr_ok()));

revoke all on public.corr_depts, public.corr_members, public.corr_delegations, public.corr_hijri, public.corr_seq, public.correspondence,
  public.corr_attachments, public.corr_receipts, public.corr_referrals, public.corr_log, public.corr_signs, public.corr_settings from anon;
revoke insert, update, delete, truncate on public.corr_depts, public.corr_members, public.corr_delegations, public.corr_hijri, public.corr_seq, public.correspondence,
  public.corr_attachments, public.corr_receipts, public.corr_referrals, public.corr_log, public.corr_signs, public.corr_settings from authenticated;
grant select on public.corr_depts, public.corr_members, public.corr_delegations, public.correspondence,
  public.corr_attachments, public.corr_receipts, public.corr_referrals, public.corr_log, public.corr_signs, public.corr_settings to authenticated;

-- ---------------------------------------------------------------- who am I in the correspondence system, and what is waiting for me
create or replace function public.corr_me() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); my text[]; t date := public.corr_today(); res jsonb;
begin
  if not public.corr_ok() then return jsonb_build_object('ok', false); end if;
  my := public.corr_my_depts();
  select jsonb_build_object(
    'ok', true, 'uid', me, 'name', public.corr_me_name(), 'role', public.app_role(), 'ceo', public.corr_ceo(),
    'depts', to_jsonb(public.corr_own_depts()),
    'dele', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'dept', d.dept, 'starts', d.starts, 'ends', d.ends)) from public.corr_delegations d
                      where d.to_user = me and d.ended_at is null and t between d.starts and d.ends), '[]'::jsonb),
    'refs', exists (select 1 from public.corr_referrals where to_user = me),
    'counts', jsonb_build_object(
      'inbox', (select count(*) from public.correspondence c cross join lateral unnest(public.corr_targets(c)) x(dept)
                 where c.kind = 'int' and c.status in ('sent', 'archived') and x.dept = any(my)
                   and not exists (select 1 from public.corr_receipts r where r.corr_id = c.id and r.dept = x.dept)),
      'refs', (select count(*) from public.corr_referrals where to_user = me and response is null),
      'pending', (select count(*) from public.correspondence where status = 'pending' and dept = any(my)),
      'overdue', (select count(*) from public.correspondence c where c.status in ('sent', 'archived') and c.due_date < t and c.replied_at is null and c.superseded_by is null
                   and (public.corr_ceo() or c.dept = any(my) or public.corr_targets(c) && my))
    )) into res;
  return res;
end $$;

-- people who can be picked for a department, a delegation or a referral (active accounts, not couriers)
create or replace function public.corr_people() returns jsonb language sql stable security definer set search_path = public as $$
  select case when public.corr_ok() and (public.corr_ceo() or cardinality(public.corr_my_depts()) > 0) then
    coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', coalesce(nullif(btrim(name), ''), username), 'role', role) order by name)
              from public.profiles where status = 'active' and role <> 'courier'), '[]'::jsonb)
  else '[]'::jsonb end $$;

-- ---------------------------------------------------------------- drafts
create or replace function public.corr_save(p_id uuid, p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); my text[] := public.corr_my_depts(); c public.correspondence; d text; k text; tos text[]; rt uuid; dd date; ld date;
begin
  if not public.corr_ok() then perform public.corr_deny(); end if;
  k := coalesce(p->>'kind', 'out'); if k not in ('out', 'int') then perform public.corr_bad('kind'); end if;
  if coalesce(p->>'lang', 'ar') not in ('ar', 'en') then perform public.corr_bad('lang'); end if;
  if coalesce(p->>'priority', 'normal') not in ('normal', 'urgent') then perform public.corr_bad('priority'); end if;
  if length(coalesce(p->>'subject', '')) > 500 or length(coalesce(p->>'to_external', '')) > 1000 or length(coalesce(p->>'body', '')) > 300000 then perform public.corr_bad('too long'); end if;
  tos := array(select distinct x from jsonb_array_elements_text(coalesce(p->'to_depts', '[]'::jsonb)) x where x in (select code from public.corr_depts));
  rt := nullif(p->>'reply_to', '')::uuid;
  if rt is not null and not public.corr_can_read(rt) then perform public.corr_bad('reply_to'); end if;
  dd := nullif(p->>'due_date', '')::date; ld := coalesce(nullif(p->>'letter_date', '')::date, public.corr_today());
  if p_id is null then
    d := p->>'dept';
    if d is null or not (d = any(my)) then perform public.corr_deny('department'); end if;
    tos := array(select x from unnest(tos) x where x <> d);
    insert into public.correspondence (kind, dept, lang, priority, subject, body, to_external, to_depts, circular, letter_date, due_date, reply_to, writer, writer_name, writer_role)
    values (k, d, coalesce(p->>'lang', 'ar'), coalesce(p->>'priority', 'normal'), coalesce(p->>'subject', ''), coalesce(p->>'body', ''), coalesce(p->>'to_external', ''),
            tos, coalesce((p->>'circular')::boolean, false), ld, dd, rt, me, coalesce(public.corr_me_name(), ''), public.app_role())
    returning * into c;
    perform public.corr_log_add(c.id, 'create');
  else
    select * into c from public.correspondence where id = p_id for update;
    if c.id is null or not public.corr_can_edit(p_id) then perform public.corr_deny(); end if;
    if rt = c.id then perform public.corr_bad('reply_to'); end if;
    d := coalesce(p->>'dept', c.dept);
    if d <> c.dept and (c.prev_id is not null or not (d = any(my))) then perform public.corr_deny('department'); end if;
    tos := array(select x from unnest(tos) x where x <> d);
    update public.correspondence set kind = case when prev_id is null then k else kind end, dept = d, lang = coalesce(p->>'lang', 'ar'), priority = coalesce(p->>'priority', 'normal'),
      subject = coalesce(p->>'subject', ''), body = coalesce(p->>'body', ''), to_external = coalesce(p->>'to_external', ''), to_depts = tos,
      circular = coalesce((p->>'circular')::boolean, false), letter_date = ld, due_date = dd, reply_to = rt, updated_at = now()
    where id = p_id returning * into c;
    perform public.corr_log_add(c.id, 'edit');
  end if;
  return to_jsonb(c);
end $$;

create or replace function public.corr_complete(c public.correspondence) returns void language plpgsql as $$
begin
  if btrim(c.subject) = '' then perform public.corr_bad('subject'); end if;
  if c.kind = 'out' and btrim(c.to_external) = '' then perform public.corr_bad('recipient'); end if;
  if c.kind = 'int' and not c.circular and cardinality(c.to_depts) = 0 then perform public.corr_bad('recipient'); end if;
end $$;

create or replace function public.corr_submit(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.correspondence;
begin
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null or c.status <> 'draft' or not public.corr_can_edit(p_id) then perform public.corr_deny(); end if;
  perform public.corr_complete(c);
  update public.correspondence set status = 'pending', submitted_at = now(), updated_at = now() where id = p_id returning * into c;
  perform public.corr_log_add(p_id, 'submit');
  return to_jsonb(c);
end $$;

create or replace function public.corr_return(p_id uuid, p_note text) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.correspondence;
begin
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null or c.status <> 'pending' or not (c.dept = any(public.corr_my_depts())) then perform public.corr_deny(); end if;
  update public.correspondence set status = 'draft', updated_at = now() where id = p_id returning * into c;
  perform public.corr_log_add(p_id, 'return', p_note);
  return to_jsonb(c);
end $$;

-- approval gives the number (per department and Hijri year) and locks the letter; a new version keeps the number of the first one
create or replace function public.corr_approve(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.correspondence; root public.correspondence; dl text; y int; v_n int; num text;
begin
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null or c.status not in ('draft', 'pending') or not (c.dept = any(public.corr_my_depts())) or not public.corr_ok() then perform public.corr_deny(); end if;
  perform public.corr_complete(c);
  if c.root_id is not null then
    select * into root from public.correspondence where id = c.root_id;
    num := root.number; y := root.year_h; v_n := root.seq;
  end if;
  if num is null then
    select letter into dl from public.corr_depts where code = c.dept;
    y := public.corr_hyear(public.corr_today());
    insert into public.corr_seq (dept, year_h, n) values (c.dept, y, 1)
      on conflict (dept, year_h) do update set n = public.corr_seq.n + 1 returning public.corr_seq.n into v_n;
    num := dl || '/' || y || '/' || lpad(v_n::text, 4, '0');
  end if;
  update public.correspondence set status = 'approved', number = num, year_h = y, seq = v_n, approved_by = auth.uid(), approved_name = coalesce(public.corr_me_name(), ''),
    approved_role = public.app_role(), approved_at = now(), updated_at = now() where id = p_id returning * into c;
  if c.prev_id is not null then update public.correspondence set superseded_by = c.id where id = c.prev_id; perform public.corr_log_add(c.prev_id, 'superseded', c.version::text); end if;
  perform public.corr_log_add(p_id, 'approve', num);
  return to_jsonb(c);
end $$;

create or replace function public.corr_send(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.correspondence;
begin
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null or c.status <> 'approved' or not (c.dept = any(public.corr_my_depts())) or not public.corr_ok() then perform public.corr_deny(); end if;
  update public.correspondence set status = 'sent', sent_at = now(), sent_by = auth.uid(), updated_at = now() where id = p_id returning * into c;
  perform public.corr_log_add(p_id, 'send');
  if c.reply_to is not null then
    update public.correspondence set replied_at = coalesce(replied_at, now()), replied_by = coalesce(replied_by, auth.uid()) where id = c.reply_to;
    perform public.corr_log_add(c.reply_to, 'replied', coalesce(c.number, ''));
  end if;
  return to_jsonb(c);
end $$;

create or replace function public.corr_archive(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.correspondence;
begin
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null or c.status <> 'sent' or not (c.dept = any(public.corr_my_depts())) or not public.corr_ok() then perform public.corr_deny(); end if;
  update public.correspondence set status = 'archived', archived_at = now(), updated_at = now() where id = p_id returning * into c;
  perform public.corr_log_add(p_id, 'archive');
  return to_jsonb(c);
end $$;

-- an approved letter is never changed: a change is a new draft version (same number once approved); the old one stays as it was
create or replace function public.corr_new_version(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.correspondence; nw public.correspondence;
begin
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null or c.status not in ('approved', 'sent', 'archived') or c.superseded_by is not null or not (c.dept = any(public.corr_my_depts())) or not public.corr_ok() then perform public.corr_deny(); end if;
  if exists (select 1 from public.correspondence where prev_id = p_id and status in ('draft', 'pending')) then perform public.corr_bad('open version'); end if;
  insert into public.correspondence (kind, dept, lang, priority, subject, body, to_external, to_depts, circular, letter_date, due_date, reply_to, version, root_id, prev_id, writer, writer_name, writer_role)
  values (c.kind, c.dept, c.lang, c.priority, c.subject, c.body, c.to_external, c.to_depts, c.circular, public.corr_today(), c.due_date, c.reply_to, c.version + 1,
          coalesce(c.root_id, c.id), c.id, auth.uid(), coalesce(public.corr_me_name(), ''), public.app_role())
  returning * into nw;
  insert into public.corr_attachments (corr_id, path, name, size, mime, uploaded_by, uploaded_at)
    select nw.id, path, name, size, mime, uploaded_by, uploaded_at from public.corr_attachments where corr_id = p_id;
  perform public.corr_log_add(nw.id, 'create', 'v' || nw.version);
  perform public.corr_log_add(p_id, 'new_version', 'v' || nw.version);
  return to_jsonb(nw);
end $$;

create or replace function public.corr_delete(p_id uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare c public.correspondence;
begin
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null or c.status <> 'draft' or not public.corr_can_edit(p_id) then perform public.corr_deny(); end if;
  delete from public.correspondence where id = p_id;
  return true;
end $$;

-- attachments: the file goes to the corr-files bucket first (folder = letter id), then is recorded here
create or replace function public.corr_attach(p_id uuid, p_path text, p_name text, p_size int, p_mime text) returns jsonb language plpgsql security definer set search_path = public as $$
declare att public.corr_attachments;
begin
  if not public.corr_can_edit(p_id) then perform public.corr_deny(); end if;
  if p_path is null or position(p_id::text || '/' in p_path) <> 1 or length(p_path) > 300 then perform public.corr_bad('path'); end if;
  if (select count(*) from public.corr_attachments where corr_id = p_id) >= 20 then perform public.corr_bad('too many'); end if;
  insert into public.corr_attachments (corr_id, path, name, size, mime, uploaded_by) values (p_id, p_path, left(coalesce(p_name, 'file'), 200), coalesce(p_size, 0), left(coalesce(p_mime, ''), 120), auth.uid())
  returning * into att;
  perform public.corr_log_add(p_id, 'attach', att.name);
  return to_jsonb(att);
end $$;
create or replace function public.corr_detach(p_att bigint) returns text language plpgsql security definer set search_path = public as $$
declare att public.corr_attachments; shared boolean;
begin
  select * into att from public.corr_attachments where id = p_att;
  if att.id is null or not public.corr_can_edit(att.corr_id) then perform public.corr_deny(); end if;
  delete from public.corr_attachments where id = p_att;
  perform public.corr_log_add(att.corr_id, 'detach', att.name);
  -- the file is shared with an earlier version: keep it in storage (return no path)
  shared := exists (select 1 from public.corr_attachments where path = att.path);
  return case when shared then null else att.path end;
end $$;

-- ---------------------------------------------------------------- receiving departments
create or replace function public.corr_receive(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.correspondence; ds text[]; x text; v_n int := 0;
begin
  select * into c from public.correspondence where id = p_id;
  if c.id is null or c.kind <> 'int' or c.status not in ('sent', 'archived') or not public.corr_ok() then perform public.corr_deny(); end if;
  ds := array(select y from unnest(public.corr_targets(c)) y where y = any(public.corr_my_depts()));
  if cardinality(ds) = 0 then perform public.corr_deny(); end if;
  foreach x in array ds loop
    insert into public.corr_receipts (corr_id, dept, received_by, received_name) values (p_id, x, auth.uid(), coalesce(public.corr_me_name(), '')) on conflict do nothing;
    get diagnostics v_n = row_count;
    if v_n > 0 then perform public.corr_log_add(p_id, 'receive', x); end if;
  end loop;
  return jsonb_build_object('ok', true, 'depts', to_jsonb(ds));
end $$;

create or replace function public.corr_refer(p_id uuid, p_to uuid, p_instruction text, p_note text) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.correspondence; ds text[]; tn text; rf public.corr_referrals;
begin
  select * into c from public.correspondence where id = p_id;
  if c.id is null or c.kind <> 'int' or c.status not in ('sent', 'archived') or not public.corr_ok() then perform public.corr_deny(); end if;
  ds := array(select y from unnest(public.corr_targets(c)) y where y = any(public.corr_my_depts()));
  if cardinality(ds) = 0 then perform public.corr_deny(); end if;
  if p_instruction not in ('info', 'action', 'reply') or length(coalesce(p_note, '')) > 2000 then perform public.corr_bad('referral'); end if;
  select coalesce(nullif(btrim(name), ''), username) into tn from public.profiles where id = p_to and status = 'active' and role <> 'courier';
  if tn is null then perform public.corr_bad('person'); end if;
  insert into public.corr_receipts (corr_id, dept, received_by, received_name) values (p_id, ds[1], auth.uid(), coalesce(public.corr_me_name(), '')) on conflict do nothing;
  insert into public.corr_referrals (corr_id, dept, to_user, to_name, instruction, note, by_user, by_name)
  values (p_id, ds[1], p_to, tn, p_instruction, coalesce(p_note, ''), auth.uid(), coalesce(public.corr_me_name(), '')) returning * into rf;
  perform public.corr_log_add(p_id, 'refer', tn || ' · ' || p_instruction);
  return to_jsonb(rf);
end $$;

create or replace function public.corr_respond(p_ref bigint, p_text text) returns jsonb language plpgsql security definer set search_path = public as $$
declare rf public.corr_referrals;
begin
  select * into rf from public.corr_referrals where id = p_ref for update;
  if rf.id is null or rf.to_user <> auth.uid() or rf.response is not null or not public.corr_ok() then perform public.corr_deny(); end if;
  if btrim(coalesce(p_text, '')) = '' or length(p_text) > 5000 then perform public.corr_bad('response'); end if;
  update public.corr_referrals set response = btrim(p_text), responded_at = now() where id = p_ref returning * into rf;
  perform public.corr_log_add(rf.corr_id, 'respond');
  return to_jsonb(rf);
end $$;

-- close the follow-up by hand (e.g. the outside body answered by phone); a reply letter closes it on its own when sent
create or replace function public.corr_mark_replied(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.correspondence;
begin
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null or c.status not in ('sent', 'archived') or not public.corr_ok()
     or not (c.dept = any(public.corr_my_depts()) or public.corr_targets(c) && public.corr_my_depts()) then perform public.corr_deny(); end if;
  update public.correspondence set replied_at = coalesce(replied_at, now()), replied_by = coalesce(replied_by, auth.uid()) where id = p_id returning * into c;
  perform public.corr_log_add(p_id, 'replied', 'manual');
  return to_jsonb(c);
end $$;

-- ---------------------------------------------------------------- open one letter (records who opened it)
create or replace function public.corr_open(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.correspondence; my text[] := public.corr_my_depts(); issuer boolean; tg text[]; rcv text[]; res jsonb;
begin
  select * into c from public.correspondence where id = p_id;
  if c.id is null or not public.corr_read_row(c) then perform public.corr_deny(); end if;
  if not exists (select 1 from public.corr_log where corr_id = p_id and user_id = auth.uid() and action = 'view' and at > now() - interval '10 minutes') then
    perform public.corr_log_add(p_id, 'view');
  end if;
  issuer := c.dept = any(my); tg := public.corr_targets(c);
  rcv := array(select y from unnest(tg) y where y = any(my) and c.status in ('sent', 'archived'));
  res := jsonb_build_object(
    'row', to_jsonb(c),
    'targets', to_jsonb(tg),
    'atts', coalesce((select jsonb_agg(to_jsonb(a) order by a.id) from public.corr_attachments a where a.corr_id = p_id), '[]'::jsonb),
    'receipts', coalesce((select jsonb_agg(to_jsonb(r) order by r.received_at) from public.corr_receipts r where r.corr_id = p_id), '[]'::jsonb),
    'refs', coalesce((select jsonb_agg(to_jsonb(f) order by f.at) from public.corr_referrals f where f.corr_id = p_id
                       and (f.to_user = auth.uid() or public.corr_ceo() or issuer or f.dept = any(my))), '[]'::jsonb),
    'log', case when public.corr_ceo() or issuer then coalesce((select jsonb_agg(to_jsonb(l) order by l.at) from public.corr_log l where l.corr_id = p_id), '[]'::jsonb) else null end,
    'parent', (select jsonb_build_object('id', p.id, 'number', p.number, 'subject', p.subject, 'dept', p.dept, 'date', p.letter_date) from public.correspondence p where p.id = c.reply_to and public.corr_read_row(p)),
    'replies', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'number', p.number, 'subject', p.subject, 'dept', p.dept, 'status', p.status, 'date', p.letter_date) order by p.created_at)
                          from public.correspondence p where p.reply_to = p_id and public.corr_read_row(p)), '[]'::jsonb),
    'versions', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'version', p.version, 'status', p.status, 'superseded', p.superseded_by is not null) order by p.version)
                           from public.correspondence p where coalesce(p.root_id, p.id) = coalesce(c.root_id, c.id) and public.corr_read_row(p)), '[]'::jsonb),
    'sign', case when c.approved_by is not null then (select path from public.corr_signs where user_id = c.approved_by) end,
    'stamp', case when c.approved_by is not null then (select value->>'path' from public.corr_settings where key = 'stamp') end,
    'can', jsonb_build_object(
      'edit', public.corr_can_edit(p_id),
      'approve', c.status in ('draft', 'pending') and issuer,
      'send', c.status = 'approved' and issuer,
      'archive', c.status = 'sent' and issuer,
      'version', c.status in ('approved', 'sent', 'archived') and c.superseded_by is null and issuer
                 and not exists (select 1 from public.correspondence x where x.prev_id = p_id and x.status in ('draft', 'pending')),
      'receive', cardinality(array(select y from unnest(rcv) y where not exists (select 1 from public.corr_receipts r where r.corr_id = p_id and r.dept = y))) > 0,
      'refer', cardinality(rcv) > 0,
      'reply', c.status in ('sent', 'archived') and (issuer or cardinality(rcv) > 0) and cardinality(my) > 0,
      'replied', c.status in ('sent', 'archived') and c.replied_at is null and c.due_date is not null and (issuer or cardinality(rcv) > 0),
      'log', public.corr_ceo() or issuer)
  );
  return res;
end $$;

-- ---------------------------------------------------------------- settings: department person (CEO), delegation, signature and stamp
create or replace function public.corr_admin() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.corr_ceo() then perform public.corr_deny(); end if;
  return jsonb_build_object(
    'depts', coalesce((select jsonb_agg(jsonb_build_object('code', d.code, 'letter', d.letter, 'name_ar', d.name_ar, 'name_en', d.name_en,
               'members', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(nullif(btrim(p.name), ''), p.username), 'role', p.role, 'status', p.status))
                                    from public.corr_members m join public.profiles p on p.id = m.user_id where m.dept = d.code), '[]'::jsonb)) order by d.sort)
               from public.corr_depts d), '[]'::jsonb),
    'stamp', (select value->>'path' from public.corr_settings where key = 'stamp'));
end $$;

create or replace function public.corr_set_member(p_dept text, p_user uuid) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.corr_ceo() then perform public.corr_deny(); end if;
  if not exists (select 1 from public.corr_depts where code = p_dept) then perform public.corr_bad('department'); end if;
  if p_user is not null and not exists (select 1 from public.profiles where id = p_user and status = 'active' and role <> 'courier') then perform public.corr_bad('person'); end if;
  delete from public.corr_members where dept = p_dept;
  if p_user is not null then insert into public.corr_members (dept, user_id, added_by) values (p_dept, p_user, auth.uid()); end if;
  return public.corr_admin();
end $$;

create or replace function public.corr_delegate(p_dept text, p_to uuid, p_starts date, p_ends date) returns jsonb language plpgsql security definer set search_path = public as $$
declare d public.corr_delegations;
begin
  if not public.corr_ok() or not (public.corr_ceo() or p_dept = any(public.corr_own_depts())) then perform public.corr_deny(); end if;
  if p_starts is null or p_ends is null or p_ends < p_starts or p_ends > p_starts + 120 or p_ends < public.corr_today() then perform public.corr_bad('dates'); end if;
  if p_to = auth.uid() or not exists (select 1 from public.profiles where id = p_to and status = 'active' and role <> 'courier') then perform public.corr_bad('person'); end if;
  insert into public.corr_delegations (dept, from_user, to_user, starts, ends, created_by) values (p_dept, auth.uid(), p_to, p_starts, p_ends, auth.uid()) returning * into d;
  return to_jsonb(d);
end $$;
create or replace function public.corr_delegate_end(p_id bigint) returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.corr_delegations set ended_at = now()
   where id = p_id and ended_at is null and (from_user = auth.uid() or public.corr_ceo() or dept = any(public.corr_own_depts()));
  get diagnostics n = row_count;
  if n = 0 then perform public.corr_deny(); end if;
  return true;
end $$;
-- list of delegations I can see (with names), for the settings page
create or replace function public.corr_dele_list() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'dept', d.dept, 'starts', d.starts, 'ends', d.ends, 'ended', d.ended_at is not null,
           'from', coalesce(nullif(btrim(f.name), ''), f.username), 'to', coalesce(nullif(btrim(t.name), ''), t.username)) order by d.starts desc), '[]'::jsonb)
  from public.corr_delegations d left join public.profiles f on f.id = d.from_user left join public.profiles t on t.id = d.to_user
  where public.corr_ok() and (public.corr_ceo() or d.from_user = auth.uid() or d.to_user = auth.uid() or d.dept = any(public.corr_own_depts()))
    and (d.ended_at is null and d.ends >= public.corr_today()) $$;

create or replace function public.corr_set_sign(p_path text) returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.corr_ok() or cardinality(public.corr_my_depts()) = 0 then perform public.corr_deny(); end if;
  if p_path is null then delete from public.corr_signs where user_id = auth.uid(); return true; end if;
  if position('user/' || auth.uid()::text || '/' in p_path) <> 1 or length(p_path) > 200 then perform public.corr_bad('path'); end if;
  insert into public.corr_signs (user_id, path) values (auth.uid(), p_path) on conflict (user_id) do update set path = excluded.path, updated_at = now();
  return true;
end $$;
create or replace function public.corr_set_stamp(p_path text) returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.corr_ceo() then perform public.corr_deny(); end if;
  if p_path is null then delete from public.corr_settings where key = 'stamp'; return true; end if;
  if position('stamp/' in p_path) <> 1 or length(p_path) > 200 then perform public.corr_bad('path'); end if;
  insert into public.corr_settings (key, value) values ('stamp', jsonb_build_object('path', p_path)) on conflict (key) do update set value = excluded.value, updated_at = now();
  return true;
end $$;

-- ---------------------------------------------------------------- monthly report (CEO only)
create or replace function public.corr_report(p_month date) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare ta timestamptz; tb timestamptz; t date := public.corr_today();
begin
  if not public.corr_ceo() then perform public.corr_deny(); end if;
  ta := (date_trunc('month', p_month)::date)::timestamp at time zone 'Asia/Riyadh';
  tb := ((date_trunc('month', p_month) + interval '1 month')::date)::timestamp at time zone 'Asia/Riyadh';
  return jsonb_build_object('from', ta, 'to', tb, 'depts', (select jsonb_agg(jsonb_build_object(
      'dept', d.code,
      'out', (select count(*) from public.correspondence c where c.dept = d.code and c.kind = 'out' and c.version = 1 and c.sent_at >= ta and c.sent_at < tb),
      'int', (select count(*) from public.correspondence c where c.dept = d.code and c.kind = 'int' and c.version = 1 and c.sent_at >= ta and c.sent_at < tb),
      'received', (select count(*) from public.corr_receipts r where r.dept = d.code and r.received_at >= ta and r.received_at < tb),
      'replies', (select count(*) from public.correspondence r join public.correspondence o on o.id = r.reply_to where r.dept = d.code and r.sent_at >= ta and r.sent_at < tb),
      'avg_hours', (select round(avg(extract(epoch from (r.sent_at - o.sent_at)) / 3600)::numeric, 1) from public.correspondence r join public.correspondence o on o.id = r.reply_to
                    where r.dept = d.code and r.sent_at >= ta and r.sent_at < tb and o.sent_at is not null),
      'owes', (select count(*) from public.correspondence c where c.kind = 'int' and c.status in ('sent', 'archived') and c.due_date < t and c.replied_at is null and c.superseded_by is null and d.code = any(public.corr_targets(c))),
      'waiting', (select count(*) from public.correspondence c where c.dept = d.code and c.status in ('sent', 'archived') and c.due_date < t and c.replied_at is null and c.superseded_by is null)
    ) order by d.sort) from public.corr_depts d),
    'overdue', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'number', c.number, 'subject', c.subject, 'dept', c.dept, 'kind', c.kind, 'due', c.due_date,
                     'to', case when c.kind = 'out' then c.to_external else array_to_string(public.corr_targets(c), ',') end) order by c.due_date)
                  from public.correspondence c where c.status in ('sent', 'archived') and c.due_date < t and c.replied_at is null and c.superseded_by is null), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------- execute rights
do $$ declare f text; begin
  foreach f in array array['corr_ok()', 'corr_ceo()', 'corr_hyear(date)', 'corr_my_depts()', 'corr_own_depts()', 'corr_me_name()', 'corr_ref_to_me(uuid)', 'corr_targets(public.correspondence)',
    'corr_read_row(public.correspondence)', 'corr_can_read(uuid)', 'corr_can_edit(uuid)', 'corr_can_edit_txt(text)', 'corr_can_read_txt(text)', 'corr_log_add(uuid,text,text)',
    'corr_complete(public.correspondence)', 'corr_deny(text)', 'corr_bad(text)', 'corr_today()',
    'corr_me()', 'corr_people()', 'corr_save(uuid,jsonb)', 'corr_submit(uuid)', 'corr_return(uuid,text)', 'corr_approve(uuid)', 'corr_send(uuid)', 'corr_archive(uuid)',
    'corr_new_version(uuid)', 'corr_delete(uuid)', 'corr_attach(uuid,text,text,int,text)', 'corr_detach(bigint)', 'corr_receive(uuid)', 'corr_refer(uuid,uuid,text,text)',
    'corr_respond(bigint,text)', 'corr_mark_replied(uuid)', 'corr_open(uuid)', 'corr_admin()', 'corr_set_member(text,uuid)', 'corr_delegate(text,uuid,date,date)',
    'corr_delegate_end(bigint)', 'corr_dele_list()', 'corr_set_sign(text)', 'corr_set_stamp(text)', 'corr_report(date)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
-- internal helpers are not called directly from the browser
revoke execute on function public.corr_log_add(uuid, text, text), public.corr_complete(public.correspondence), public.corr_deny(text), public.corr_bad(text) from authenticated;

-- ---------------------------------------------------------------- storage: attachments and signature/stamp pictures (private)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('corr-files', 'corr-files', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']),
  ('corr-sign', 'corr-sign', false, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;
drop policy if exists corr_files_insert on storage.objects;
create policy corr_files_insert on storage.objects for insert to authenticated with check (bucket_id = 'corr-files' and public.corr_can_edit_txt((storage.foldername(name))[1]) and length(name) <= 300);
drop policy if exists corr_files_read on storage.objects;
create policy corr_files_read on storage.objects for select to authenticated using (bucket_id = 'corr-files' and public.corr_can_read_txt((storage.foldername(name))[1]));
drop policy if exists corr_files_delete on storage.objects;
create policy corr_files_delete on storage.objects for delete to authenticated using (bucket_id = 'corr-files' and public.corr_can_edit_txt((storage.foldername(name))[1]));
drop policy if exists corr_sign_insert on storage.objects;
create policy corr_sign_insert on storage.objects for insert to authenticated with check (bucket_id = 'corr-sign' and length(name) <= 200 and (
  ((storage.foldername(name))[1] = 'user' and (storage.foldername(name))[2] = (select auth.uid())::text and cardinality((select public.corr_my_depts())) > 0)
  or ((storage.foldername(name))[1] = 'stamp' and (select public.corr_ceo()))));
drop policy if exists corr_sign_read on storage.objects;
create policy corr_sign_read on storage.objects for select to authenticated using (bucket_id = 'corr-sign' and (select public.corr_ok()));

-- small helpers: fixed search path (database advisor)
alter function public.corr_today() set search_path = public;
alter function public.corr_deny(text) set search_path = public;
alter function public.corr_bad(text) set search_path = public;
alter function public.corr_complete(public.correspondence) set search_path = public;
