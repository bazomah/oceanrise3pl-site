-- v32: incoming email pulled into Correspondence ("البريد الوارد").
--  * every department mailbox: its new mail goes to that department
--  * info@ (general): waits for the Executive office (or the CEO) to route it to a department
--  * only mail that arrives after the link starts (no old history); the mailbox's own mail and Zoho system mail are skipped
--  * attachments are kept in the private bucket corr-inbox/<item id>/...
alter table public.zoho_boxes add column if not exists last_pull timestamptz, add column if not exists inbox_folder text;

create table if not exists public.corr_inbox (
  id bigserial primary key,
  box text not null, box_email text not null,
  dept text,                              -- null = general mail not routed yet
  zoho_id text not null,
  from_email text, from_name text, to_emails text, cc_emails text,
  subject text not null default '', summary text, body_html text,
  received_at timestamptz not null, pulled_at timestamptz not null default now(),
  atts jsonb not null default '[]'::jsonb,
  status text not null default 'new' check (status in ('new', 'done')),
  routed_by uuid, routed_name text, routed_at timestamptz,
  done_by uuid, done_name text, done_at timestamptz, done_note text,
  seen jsonb not null default '[]'::jsonb,
  unique (box, zoho_id));
create index if not exists corr_inbox_recv on public.corr_inbox (received_at desc);
alter table public.corr_inbox enable row level security;
revoke all on public.corr_inbox from anon, authenticated;
grant select, insert, update on public.corr_inbox to service_role;
grant usage on sequence public.corr_inbox_id_seq to service_role;

create or replace function public.corr_inbox_can(p_dept text) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select public.corr_ok() and (public.corr_ceo() or (p_dept is not null and p_dept = any(public.corr_my_depts()))
    or (p_dept is null and 'exec' = any(public.corr_my_depts()))) $$;
create or replace function public.corr_inbox_router() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select public.corr_ok() and (public.corr_ceo() or 'exec' = any(public.corr_my_depts())) $$;

create or replace function public.corr_inbox_list() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'box', box, 'box_email', box_email, 'dept', dept, 'from_email', from_email, 'from_name', from_name,
    'subject', subject, 'summary', left(summary, 200), 'received_at', received_at, 'files', jsonb_array_length(atts), 'status', status,
    'routed_name', routed_name, 'done_name', done_name, 'seen', seen ? auth.uid()::text) order by received_at desc), '[]'::jsonb)
  from (select * from public.corr_inbox where public.corr_inbox_can(dept) order by received_at desc limit 500) x $$;

create or replace function public.corr_inbox_open(p_id bigint) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare r public.corr_inbox;
begin
  select * into r from public.corr_inbox where id = p_id;
  if r.id is null or not public.corr_inbox_can(r.dept) then raise exception 'not allowed' using errcode = '42501'; end if;
  if not r.seen ? auth.uid()::text then update public.corr_inbox set seen = seen || to_jsonb(auth.uid()::text) where id = p_id; end if;
  return to_jsonb(r) - 'seen' || jsonb_build_object('can_route', public.corr_inbox_router(), 'can_done', r.status = 'new' and r.dept is not null and public.corr_inbox_can(r.dept));
end $$;

create or replace function public.corr_inbox_route(p_id bigint, p_dept text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare r public.corr_inbox; nm text := public.corr_me_name();
begin
  select * into r from public.corr_inbox where id = p_id for update;
  if r.id is null or not public.corr_inbox_router() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_dept not in ('exec', 'hr', 'ops', 'fleet', 'fin') then raise exception 'bad department' using errcode = '22023'; end if;
  update public.corr_inbox set dept = p_dept, routed_by = auth.uid(), routed_name = nm, routed_at = now() where id = p_id returning * into r;
  return to_jsonb(r) - 'body_html' - 'seen';
end $$;

create or replace function public.corr_inbox_done(p_id bigint, p_note text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare r public.corr_inbox;
begin
  select * into r from public.corr_inbox where id = p_id for update;
  if r.id is null or r.dept is null or not public.corr_inbox_can(r.dept) then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.corr_inbox set status = 'done', done_by = auth.uid(), done_name = public.corr_me_name(), done_at = now(), done_note = left(nullif(btrim(p_note), ''), 1000)
   where id = p_id returning * into r;
  return to_jsonb(r) - 'body_html' - 'seen';
end $$;

revoke all on function public.corr_inbox_list(), public.corr_inbox_open(bigint), public.corr_inbox_route(bigint, text), public.corr_inbox_done(bigint, text) from public, anon;
grant execute on function public.corr_inbox_list(), public.corr_inbox_open(bigint), public.corr_inbox_route(bigint, text), public.corr_inbox_done(bigint, text) to authenticated;

-- attachments: private bucket, readable by whoever can open the item (folder name = item id)
insert into storage.buckets (id, name, public) values ('corr-inbox', 'corr-inbox', false) on conflict (id) do nothing;
create or replace function public.corr_inbox_file_ok(p_folder text) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select p_folder ~ '^\d+$' and exists (select 1 from public.corr_inbox r where r.id = p_folder::bigint and public.corr_inbox_can(r.dept)) $$;
drop policy if exists corr_inbox_read on storage.objects;
create policy corr_inbox_read on storage.objects for select to authenticated
  using (bucket_id = 'corr-inbox' and public.corr_inbox_file_ok((storage.foldername(name))[1]));

-- every 5 minutes: pull new mail of the linked mailboxes
select cron.unschedule(jobid) from cron.job where jobname = 'corr-inbox';
select cron.schedule('corr-inbox', '*/5 * * * *', $c$
  select net.http_post(url := 'https://cvldaddhjgaaqkacdfpe.supabase.co/functions/v1/zoho-mail',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-zoho-token', (select decrypted_secret from vault.decrypted_secrets where name = 'zoho_admin_token')),
    body := '{"action":"pull"}'::jsonb, timeout_milliseconds := 120000)
  where exists (select 1 from public.zoho_boxes where refresh_token is not null)
$c$);
