-- v31: employee notices by email (Arabic then English in one message), from the department mailbox:
--   hr@:        warning/deduction notices, leave, leave balance, iqama renewal, hiring, document expiry (30 and 7 days before)
--   accounts@:  advance, custody, expense, spare parts
--   operation@: maintenance report updates, vehicle licence renewal
--   chairman@:  general requests
-- The email goes to the address in the employee's file; no address, no email (app notifications are unchanged).
-- A queue is filled by the database and sent every 2 minutes by the zoho-mail function.
create table if not exists public.emp_mail (
  id bigserial primary key,
  key text unique not null,
  emp_id text, to_email text not null, dept text not null,
  subject text not null, body_html text not null, kind text not null,
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed', 'expired')),
  tries integer not null default 0, error text,
  created_at timestamptz not null default now(), sent_at timestamptz, zoho_id text);
create index if not exists emp_mail_pending on public.emp_mail (status, created_at);
alter table public.emp_mail enable row level security;
revoke all on public.emp_mail from anon, authenticated;
grant select, insert, update on public.emp_mail to service_role;
grant usage on sequence public.emp_mail_id_seq to service_role;

create or replace function public.mail_dept_for(p_kind text, p_type text) returns text language sql immutable as $$
  select case
    when p_kind = 'maint_update' then 'ops'
    when p_type in ('advance', 'custody', 'custody_maint', 'expense', 'parts') then 'fin'
    when p_type = 'license_renew' then 'ops'
    when p_type = 'general' then 'exec'
    else 'hr' end $$;

create or replace function public.mail_esc(t text) returns text language sql immutable as $$
  select replace(replace(replace(replace(coalesce(t, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), E'\n', '<br>') $$;

-- one bilingual message: Arabic block, then English block
create or replace function public.mail_bilingual(p_title_ar text, p_body_ar text, p_title_en text, p_body_en text) returns text language sql immutable as $$
  select '<div style="font-family:Tahoma,Arial,sans-serif;color:#111;max-width:640px">'
    || '<div dir="rtl" style="text-align:right;font-size:15px;line-height:1.9"><h2 style="font-size:18px;margin:0 0 8px">' || public.mail_esc(p_title_ar) || '</h2><p style="margin:0">' || public.mail_esc(p_body_ar) || '</p></div>'
    || '<hr style="border:0;border-top:1px solid #e5e7eb;margin:18px 0">'
    || '<div dir="ltr" style="text-align:left;font-size:14px;line-height:1.7"><h2 style="font-size:17px;margin:0 0 8px">' || public.mail_esc(p_title_en) || '</h2><p style="margin:0">' || public.mail_esc(p_body_en) || '</p></div>'
    || '<p style="color:#888;font-size:12px;margin-top:22px;border-top:1px solid #f0f0f0;padding-top:10px">أوشن رايز · Ocean Rise 3PL<br>رسالة آلية من نظام الشركة · Automated message from the company system</p></div>' $$;

-- the employee's email from the file
create or replace function public.emp_email(p_emp text) returns text language sql stable security definer set search_path to 'public' as $$
  select nullif(lower(btrim(data->>'email')), '') from public.employees where id = p_emp and coalesce(data->>'email', '') ~ '^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$' $$;

-- every app notice of these kinds also goes by email to each recipient that has an employee email
create or replace function public.emp_mail_from_notice() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare n public.notifications; emp text; em text; typ text;
begin
  select * into n from public.notifications where id = new.notification_id;
  if n.id is null or n.kind not in ('notice', 'request_update', 'maint_update') then return new; end if;
  select emp_id into emp from public.profiles where id = new.user_id;
  em := public.emp_email(emp);
  if em is null then return new; end if;
  if coalesce(n.meta->>'ref_kind', '') = 'request' then select data->>'type' into typ from public.requests where id = n.meta->>'ref'; end if;
  if n.kind = 'notice' then typ := 'notice'; end if;
  insert into public.emp_mail (key, emp_id, to_email, dept, subject, body_html, kind)
  values ('n:' || n.id || ':' || new.user_id, emp, em, public.mail_dept_for(n.kind, typ),
          n.title || ' · ' || coalesce(n.meta->>'title_en', ''),
          public.mail_bilingual(n.title, n.body, coalesce(n.meta->>'title_en', n.title), coalesce(n.meta->>'body_en', n.body)), n.kind)
  on conflict (key) do nothing;
  return new;
exception when others then
  return new;   -- an email problem must never block the approval that sent the notice
end $$;
drop trigger if exists emp_mail_from_notice on public.notification_recipients;
create trigger emp_mail_from_notice after insert on public.notification_recipients for each row execute function public.emp_mail_from_notice();

-- documents that end in 30 or 7 days (Riyadh date), once each
create or replace function public.emp_mail_docs() returns integer
language plpgsql security definer set search_path to 'public' as $$
declare e record; d record; td date := (now() at time zone 'Asia/Riyadh')::date; left_ int; n int := 0; nm_ar text; nm_en text;
begin
  for e in select id, data, public.emp_email(id) em from public.employees where public.emp_email(id) is not null loop
    for d in select * from (values ('iqamaExpiry', 'الإقامة', 'Iqama (residence permit)'), ('driverExpiry', 'رخصة القيادة', 'Driving licence'), ('ajeerExpiry', 'عقد أجير', 'Ajeer contract')) v(k, ar, en) loop
      if coalesce(e.data->>d.k, '') !~ '^\d{4}-\d{2}-\d{2}$' then continue; end if;
      left_ := (e.data->>d.k)::date - td;
      if left_ not in (30, 7) then continue; end if;
      nm_ar := coalesce(nullif(e.data->>'name', ''), e.id); nm_en := coalesce(nullif(e.data->>'nameEn', ''), nm_ar);
      insert into public.emp_mail (key, emp_id, to_email, dept, subject, body_html, kind)
      values ('doc:' || e.id || ':' || d.k || ':' || (e.data->>d.k) || ':' || left_, e.id, e.em, 'hr',
        'تنبيه انتهاء ' || d.ar || ' · ' || d.en || ' expiry reminder',
        public.mail_bilingual('تنبيه: ' || d.ar || ' تنتهي بعد ' || left_ || ' يوم',
          'مرحباً ' || nm_ar || '،' || E'\n' || d.ar || ' الخاصة بك تنتهي بتاريخ ' || (e.data->>d.k) || ' (بعد ' || left_ || ' يوم).' || E'\n' || 'نرجو التواصل مع الموارد البشرية لتجديدها قبل الانتهاء.',
          'Reminder: your ' || d.en || ' expires in ' || left_ || ' days',
          'Hello ' || nm_en || ',' || E'\n' || 'Your ' || d.en || ' expires on ' || (e.data->>d.k) || ' (in ' || left_ || ' days).' || E'\n' || 'Please contact Human Resources to renew it before it expires.'),
        'doc_expiry')
      on conflict (key) do nothing;
      if found then n := n + 1; end if;
    end loop;
  end loop;
  return n;
end $$;

-- the sender (zoho-mail function) takes a batch and reports back
create or replace function public.emp_mail_claim(p_limit integer) returns setof public.emp_mail
language plpgsql security definer set search_path to 'public' as $$
begin
  update public.emp_mail set status = 'expired', error = coalesce(error, 'mailbox not linked within 7 days')
   where status = 'pending' and created_at < now() - interval '7 days';
  update public.emp_mail set status = 'pending' where status = 'sending' and sent_at is null and created_at < now() - interval '15 minutes' and tries < 3;
  return query update public.emp_mail m set status = 'sending', tries = tries + 1
    where m.id in (select x.id from public.emp_mail x join public.zoho_boxes b on b.dept = x.dept and b.refresh_token is not null
                   where x.status = 'pending' order by x.created_at limit p_limit for update of x skip locked)
    returning m.*;
end $$;
create or replace function public.emp_mail_done(p_id bigint, p_ok boolean, p_error text, p_zoho text) returns void
language sql security definer set search_path to 'public' as $$
  update public.emp_mail set status = case when p_ok then 'sent' when tries >= 3 then 'failed' else 'pending' end,
         sent_at = case when p_ok then now() end, error = case when p_ok then null else left(p_error, 500) end, zoho_id = p_zoho
   where id = p_id $$;
revoke all on function public.emp_mail_claim(integer), public.emp_mail_done(bigint, boolean, text, text), public.emp_mail_docs() from public, anon, authenticated;
grant execute on function public.emp_mail_claim(integer), public.emp_mail_done(bigint, boolean, text, text) to service_role;
revoke all on function public.emp_email(text) from public, anon, authenticated;

-- every 2 minutes: send what is waiting; every day 08:05 Riyadh: document reminders
select cron.unschedule(jobid) from cron.job where jobname in ('emp-mail', 'emp-mail-docs');
select cron.schedule('emp-mail', '*/2 * * * *', $c$
  select net.http_post(url := 'https://cvldaddhjgaaqkacdfpe.supabase.co/functions/v1/zoho-mail',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-zoho-token', (select decrypted_secret from vault.decrypted_secrets where name = 'zoho_admin_token')),
    body := '{"action":"flush"}'::jsonb, timeout_milliseconds := 60000)
  where exists (select 1 from public.emp_mail where status = 'pending')
$c$);
select cron.schedule('emp-mail-docs', '5 5 * * *', 'select public.emp_mail_docs()');
