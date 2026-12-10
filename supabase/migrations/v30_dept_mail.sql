-- v30: department mailboxes (Zoho Mail) + sending outgoing letters by email.
-- Each department links its own mailbox once (the manager signs in to Zoho and approves);
-- tokens stay on the server (service role only). info@ is the general box (Executive office routes its mail).
create table if not exists public.zoho_boxes (
  dept text primary key check (dept in ('general', 'exec', 'hr', 'ops', 'fin')),
  email text not null,
  client text not null default 'web' check (client in ('self', 'web')),
  account_id text, display_name text, refresh_token text,
  connected_at timestamptz, connected_by uuid, connected_name text);
alter table public.zoho_boxes enable row level security;
revoke all on public.zoho_boxes from anon, authenticated;
grant select, insert, update, delete on public.zoho_boxes to service_role;

insert into public.zoho_boxes (dept, email, client) values
  ('general', 'info@oceanrise3pl.com', 'self'), ('exec', 'chairman@oceanrise3pl.com', 'web'),
  ('hr', 'hr@oceanrise3pl.com', 'web'), ('ops', 'operation@oceanrise3pl.com', 'web'), ('fin', 'accounts@oceanrise3pl.com', 'web')
on conflict (dept) do nothing;
-- info@ was linked in v29: move its token here
update public.zoho_boxes b set account_id = a.account_id, display_name = a.display_name, refresh_token = a.refresh_token, connected_at = a.connected_at
  from public.zoho_auth a where b.dept = 'general' and a.id = 1 and a.refresh_token is not null and b.refresh_token is null;

create table if not exists public.zoho_oauth_state (
  state text primary key, dept text not null, user_id uuid not null, user_name text, created_at timestamptz not null default now());
alter table public.zoho_oauth_state enable row level security;
revoke all on public.zoho_oauth_state from anon, authenticated;
grant select, insert, update, delete on public.zoho_oauth_state to service_role;

create table if not exists public.corr_mail (
  id bigserial primary key,
  corr_id uuid not null references public.correspondence(id) on delete cascade,
  dept text not null, from_email text not null, to_emails text not null, cc_emails text,
  subject text, mode text not null check (mode in ('pdf', 'html')), files integer not null default 0,
  sent_by uuid, sent_name text, sent_at timestamptz not null default now(), zoho_id text);
create index if not exists corr_mail_corr on public.corr_mail (corr_id);
alter table public.corr_mail enable row level security;
revoke all on public.corr_mail from anon, authenticated;
grant select, insert on public.corr_mail to service_role;
grant usage on sequence public.corr_mail_id_seq to service_role;

-- keys of the two Zoho clients (server only)
create or replace function public.zoho_client_keys(p_client text) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select case when p_client = 'self' then jsonb_build_object(
      'id', (select decrypted_secret from vault.decrypted_secrets where name = 'zoho_client_id'),
      'secret', (select decrypted_secret from vault.decrypted_secrets where name = 'zoho_client_secret'))
    else jsonb_build_object(
      'id', (select decrypted_secret from vault.decrypted_secrets where name = 'zoho_web_client_id'),
      'secret', (select decrypted_secret from vault.decrypted_secrets where name = 'zoho_web_client_secret')) end $$;
revoke all on function public.zoho_client_keys(text) from public, anon, authenticated;
grant execute on function public.zoho_client_keys(text) to service_role;

-- who may link a department mailbox: the CEO (all), or a member of that department (not the general box)
create or replace function public.mail_can_link(p_dept text) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select public.corr_ok() and (public.corr_ceo() or (p_dept <> 'general' and p_dept = any(public.corr_own_depts()))) $$;

-- the mailboxes as the dashboard sees them (no tokens)
create or replace function public.mail_boxes() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select case when not public.corr_ok() then '[]'::jsonb else coalesce(jsonb_agg(jsonb_build_object(
    'dept', dept, 'email', email, 'connected', refresh_token is not null, 'connected_at', connected_at, 'connected_name', connected_name,
    'can_link', public.mail_can_link(dept)) order by array_position(array['general','exec','hr','ops','fin'], dept)), '[]'::jsonb) end
  from public.zoho_boxes $$;
revoke all on function public.mail_boxes() from public, anon;
grant execute on function public.mail_boxes() to authenticated;

-- can I email this letter? outgoing, approved/sent/archived, my department, its mailbox linked
create or replace function public.corr_mail_check(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare c public.correspondence; b public.zoho_boxes; last record;
begin
  select * into c from public.correspondence where id = p_id;
  if c.id is null or not public.corr_ok() then return jsonb_build_object('ok', false, 'why', 'denied'); end if;
  if c.kind <> 'out' then return jsonb_build_object('ok', false, 'why', 'kind'); end if;
  if c.status not in ('approved', 'sent', 'archived') then return jsonb_build_object('ok', false, 'why', 'status'); end if;
  if not (c.dept = any(public.corr_my_depts())) then return jsonb_build_object('ok', false, 'why', 'denied'); end if;
  select * into b from public.zoho_boxes where dept = c.dept;
  if b.dept is null then return jsonb_build_object('ok', false, 'why', 'nobox'); end if;
  if b.refresh_token is null then return jsonb_build_object('ok', false, 'why', 'unlinked', 'from', b.email); end if;
  select to_emails, cc_emails into last from public.corr_mail where corr_id = p_id order by sent_at desc limit 1;
  return jsonb_build_object('ok', true, 'from', b.email, 'dept', c.dept, 'status', c.status, 'lang', c.lang, 'number', c.number, 'subject', c.subject,
    'to_external', c.to_external, 'last_to', last.to_emails, 'last_cc', last.cc_emails,
    'files', (select count(*) from public.corr_attachments a where a.corr_id = p_id));
end $$;
revoke all on function public.corr_mail_check(uuid) from public, anon;
grant execute on function public.corr_mail_check(uuid) to authenticated;

-- emails sent for a letter (anyone who can read the letter)
create or replace function public.corr_mails(p_id uuid) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select case when not public.corr_can_read(p_id) then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object(
    'from', from_email, 'to', to_emails, 'cc', cc_emails, 'mode', mode, 'files', files, 'by', sent_name, 'at', sent_at) order by sent_at desc)
    from public.corr_mail where corr_id = p_id), '[]'::jsonb) end $$;
revoke all on function public.corr_mails(uuid) from public, anon;
grant execute on function public.corr_mails(uuid) to authenticated;

-- recorded by the zoho-mail function after Zoho accepted the email (server only).
-- An approved letter becomes "sent" (same effect as the Send button).
create or replace function public.corr_mail_record(p_id uuid, p_user uuid, p_from text, p_to text, p_cc text, p_subject text, p_mode text, p_files integer, p_zoho text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare c public.correspondence; nm text;
begin
  select coalesce(nullif(btrim(name), ''), username, '') into nm from public.profiles where id = p_user;
  select * into c from public.correspondence where id = p_id for update;
  insert into public.corr_mail (corr_id, dept, from_email, to_emails, cc_emails, subject, mode, files, sent_by, sent_name, zoho_id)
  values (p_id, c.dept, p_from, p_to, nullif(p_cc, ''), p_subject, p_mode, coalesce(p_files, 0), p_user, nm, p_zoho);
  insert into public.corr_log (corr_id, user_id, user_name, action, detail) values (p_id, p_user, coalesce(nm, ''), 'email', left(p_to, 500));
  if c.status = 'approved' then
    update public.correspondence set status = 'sent', sent_at = now(), sent_by = p_user, updated_at = now() where id = p_id;
    insert into public.corr_log (corr_id, user_id, user_name, action, detail) values (p_id, p_user, coalesce(nm, ''), 'send', '');
    if c.reply_to is not null then
      update public.correspondence set replied_at = coalesce(replied_at, now()), replied_by = coalesce(replied_by, p_user) where id = c.reply_to;
      insert into public.corr_log (corr_id, user_id, user_name, action, detail) values (c.reply_to, p_user, coalesce(nm, ''), 'replied', coalesce(c.number, ''));
    end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.corr_mail_record(uuid, uuid, text, text, text, text, text, integer, text) from public, anon, authenticated;
grant execute on function public.corr_mail_record(uuid, uuid, text, text, text, text, text, integer, text) to service_role;
