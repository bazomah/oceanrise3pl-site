begin;
create temp table out (n serial, t text, ok boolean, v text) on commit drop;
grant all on out, out_n_seq to authenticated;
-- =====================================================================
-- v25: the courier hears about the answers that concern him, inside the app (inbox) and outside it (Web Push)
--   * a request of his is approved or rejected            -> kind request_update
--   * a warning / deduction notice about him is approved  -> kind notice
--   * a maintenance report of his changes status          -> kind maint_update
-- Each notice is written in Arabic (title, body) and in English (meta.title_en, meta.body_en); the app and the
-- phone notification show the courier's app language. The database writes the inbox row inside the same change,
-- then asks the notify-push edge function (token kept in Vault) to send the Web Push once the change is saved.
-- =====================================================================
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind = any (array['circular', 'admin', 'general', 'task_new', 'task_update', 'schedule', 'loc_stale', 'cash_limit', 'request_update', 'notice', 'maint_update']));

do $$ begin
  if not exists (select 1 from vault.secrets where name = 'notify_push_token') then
    perform vault.create_secret(replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 'notify_push_token', 'token the database sends to the notify-push edge function');
  end if;
end $$;

/* one notice to some users: inbox now, push after the change is saved */
create or replace function public.notify_users(p_users uuid[], p_kind text, p_title text, p_body text, p_title_en text, p_body_en text, p_meta jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare nid uuid; users uuid[];
begin
  select array_agg(distinct u) into users from unnest(p_users) u where u is not null and exists (select 1 from public.profiles p where p.id = u and p.status = 'active');
  if users is null then return null; end if;
  insert into public.notifications (kind, title, body, audience, sender_name, target_count, meta)
  values (p_kind, left(p_title, 120), left(p_body, 1500), 'one', 'النظام · System', array_length(users, 1),
          coalesce(p_meta, '{}'::jsonb) || jsonb_build_object('title_en', left(p_title_en, 120), 'body_en', left(p_body_en, 1500)))
  returning id into nid;
  insert into public.notification_recipients (notification_id, user_id) select nid, u from unnest(users) u;
  perform net.http_post(
    url := 'https://cvldaddhjgaaqkacdfpe.supabase.co/functions/v1/notify-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-token', (select decrypted_secret from vault.decrypted_secrets where name = 'notify_push_token')),
    body := jsonb_build_object('nid', nid), timeout_milliseconds := 30000);
  return nid;
end $$;
revoke all on function public.notify_users(uuid[], text, text, text, text, text, jsonb) from public, anon, authenticated;

/* the edge function reads what to send (once) and writes back what happened */
create or replace function public.notify_push_claim(p_token text, p_nid uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare n public.notifications;
begin
  if p_token is null or p_token is distinct from (select decrypted_secret from vault.decrypted_secrets where name = 'notify_push_token') then
    raise exception 'not allowed' using errcode = '42501'; end if;
  update public.notifications set meta = meta || jsonb_build_object('pushed_at', now())
  where id = p_nid and kind in ('request_update', 'notice', 'maint_update') and not (meta ? 'pushed_at') returning * into n;
  if n.id is null then return null; end if;
  return jsonb_build_object('nid', n.id, 'kind', n.kind, 'title', n.title, 'body', n.body, 'title_en', n.meta->>'title_en', 'body_en', n.meta->>'body_en',
    'users', (select coalesce(jsonb_agg(user_id), '[]'::jsonb) from public.notification_recipients where notification_id = n.id));
end $$;
create or replace function public.notify_push_done(p_token text, p_nid uuid, p_ok int, p_fail int, p_devices int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_token is null or p_token is distinct from (select decrypted_secret from vault.decrypted_secrets where name = 'notify_push_token') then
    raise exception 'not allowed' using errcode = '42501'; end if;
  update public.notifications set device_count = p_devices, sent_ok = p_ok, sent_fail = p_fail where id = p_nid;
  update public.notification_recipients set push_ok = p_ok, push_fail = p_fail where notification_id = p_nid;
end $$;
revoke all on function public.notify_push_claim(text, uuid), public.notify_push_done(text, uuid, int, int, int) from public, anon, authenticated;
grant execute on function public.notify_push_claim(text, uuid), public.notify_push_done(text, uuid, int, int, int) to service_role;

/* request type names in both languages */
create or replace function public.req_type_name(t text, l text) returns text language sql immutable as $$
  select case l when 'en' then case t when 'leave' then 'leave' when 'advance' then 'advance' when 'custody' then 'custody' when 'general' then 'general'
                               when 'balance' then 'leave balance' when 'expense' then 'expense' when 'parts' then 'spare parts' else 'request' end
          else case t when 'leave' then 'إجازة' when 'advance' then 'سلفة' when 'custody' then 'عهدة' when 'general' then 'عام'
                      when 'balance' then 'رصيد إجازات' when 'expense' then 'مصروف' when 'parts' then 'قطع غيار' else 'طلب' end end $$;

/* ---------- requests: the final answer, and an approved notice ---------- */
create or replace function public.notify_request_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare o jsonb := old.data; n jsonb := new.data; users uuid[]; amt numeric; ded boolean; note text; why_ar text; why_en text;
begin
  if coalesce(o->>'status', '') <> 'pending' or coalesce(n->>'status', '') not in ('approved', 'rejected') then return new; end if;
  select array_agg(p.id) into users from public.profiles p where p.status = 'active' and coalesce(new.emp_id, '') <> '' and p.emp_id = new.emp_id;
  if users is null then return new; end if;
  note := nullif(btrim(coalesce(n->>'note', (select w->>'note' from jsonb_array_elements(coalesce(n->'workflow', '[]'::jsonb)) w where w->>'status' in ('done', 'rejected') and coalesce(w->>'note', '') <> '' order by w->>'at' desc nulls last limit 1), '')), '');
  if n->>'type' = 'notice' then
    if n->>'status' <> 'approved' then return new; end if;
    amt := coalesce((n->>'deduct')::numeric, 0); ded := amt > 0 or n->>'noticeKind' = 'deduction';
    why_ar := coalesce(nullif(n->>'details', ''), '—'); why_en := coalesce(nullif(n->>'detailsEn', ''), why_ar);
    perform public.notify_users(users, 'notice',
      case when ded then 'صدر بحقك إشعار خصم' else 'صدر بحقك إنذار' end,
      case when amt > 0 then 'إشعار خصم بمبلغ ' || amt || ' ريال من راتبك.' || E'\n' else '' end || 'السبب: ' || why_ar || E'\n' || 'رقم الإشعار ' || new.id || '. افتح التطبيق للاطلاع عليه وطباعته.',
      case when ded then 'A deduction notice was issued to you' else 'A warning notice was issued to you' end,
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
end $$;
drop trigger if exists notify_request_change on public.requests;
create trigger notify_request_change after update on public.requests for each row execute function public.notify_request_change();

/* ---------- maintenance reports sent from the app ---------- */
create or replace function public.notify_maint_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare o jsonb := old.data; n jsonb := new.data; st text := n->>'status'; uid uuid; ar text; en text; note text;
begin
  if coalesce(o->>'status', '') = coalesce(st, '') or st not in ('open', 'purchased', 'closed', 'declined') then return new; end if;
  if coalesce(n->>'byUser', '') !~ '^[0-9a-f-]{36}$' then return new; end if;
  uid := (n->>'byUser')::uuid;
  ar := case st when 'open' then 'تم قبول البلاغ وبدأ العمل عليه.' when 'purchased' then 'تم شراء القطع والإصلاح جارٍ.' when 'closed' then 'تم إصلاح المشكلة وإغلاق البلاغ.' else 'تم رفض البلاغ.' end;
  en := case st when 'open' then 'Your report was accepted and work has started.' when 'purchased' then 'The parts were bought and the repair is under way.' when 'closed' then 'The problem was fixed and the report closed.' else 'Your report was declined.' end;
  note := case when st = 'declined' then nullif(btrim(coalesce(n->>'note', '')), '') end;
  perform public.notify_users(array[uid], 'maint_update', 'تحديث بلاغ الصيانة ' || new.id,
    'بلاغك: ' || coalesce(nullif(n->>'issue', ''), '—') || E'\n' || ar || coalesce(E'\n' || 'الملاحظة: ' || note, ''),
    'Maintenance report ' || new.id || ' update',
    'Your report: ' || coalesce(nullif(n->>'issue', ''), '—') || E'\n' || en || coalesce(E'\n' || 'Note: ' || note, ''),
    jsonb_build_object('ref', new.id, 'ref_kind', 'maint'));
  return new;
end $$;
drop trigger if exists notify_maint_change on public.maint;
create trigger notify_maint_change after update on public.maint for each row execute function public.notify_maint_change();

select set_config('role','authenticated',true), set_config('request.jwt.claims','{"sub":"42adb00d-7aa0-4533-a5ae-348894878471","role":"authenticated"}',true);
insert into requests (id, emp_id, created_by, data) values ('REQ-T950','E-001','42adb00d-7aa0-4533-a5ae-348894878471',
 '{"id":"REQ-T950","type":"general","status":"pending","empId":"E-001","details":"طلب تجربة","from":"مندوب المناديب","workflow":[{"role":"ceo","status":"current"}],"createdBy":"42adb00d-7aa0-4533-a5ae-348894878471"}');
select set_config('request.jwt.claims','{"sub":"0f1fabb4-66da-45bb-a1be-ab16fc1296d8","role":"authenticated"}',true);
update requests set data = data || '{"status":"rejected","note":"ناقص مرفق","decidedAt":"2026-12-06","workflow":[{"role":"ceo","status":"rejected","note":"ناقص مرفق","by":"المدير التنفيذي","at":"2026-12-06"}]}' where id='REQ-T950';
reset role;
insert into out(t,ok,v) select 'rejection reaches the account of E-001 (inbox)', count(*)=1, max(n.title)||' | '||max(n.meta->>'title_en') from notifications n join notification_recipients r on r.notification_id=n.id where n.kind='request_update' and n.meta->>'ref'='REQ-T950';
insert into out(t,ok,v) select 'Arabic and English text with the note', bool_and(n.body like '%ناقص مرفق%' and n.meta->>'body_en' like 'Your general request REQ-T950 was rejected.%Note: ناقص مرفق%'), max(n.meta->>'body_en') from notifications n where n.meta->>'ref'='REQ-T950';
insert into out(t,ok,v) select 'push queued to notify-push', count(*)>=1, null from net.http_request_queue where url like '%notify-push%';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"0f1fabb4-66da-45bb-a1be-ab16fc1296d8","role":"authenticated"}',true);
insert into requests (id, emp_id, created_by, data) values ('REQ-T951','E-001','0f1fabb4-66da-45bb-a1be-ab16fc1296d8',
 '{"id":"REQ-T951","type":"notice","status":"pending","empId":"E-001","details":"غياب 3 أيام متتالية","detailsEn":"Absent 3 days in a row","deduct":300,"noticeKind":"deduction","workflow":[{"role":"ceo","status":"done","auto":true},{"role":"hrx","status":"current"}],"createdBy":"0f1fabb4-66da-45bb-a1be-ab16fc1296d8"}');
reset role;
insert into out(t,ok,v) select 'a notice still pending sends nothing', not exists (select 1 from notifications where meta->>'ref'='REQ-T951'), null;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"9faa019c-498a-4867-8896-7f32f61e1561","role":"authenticated"}',true);
update requests set data = jsonb_set(jsonb_set(data,'{status}','"approved"'),'{workflow,1}','{"role":"hrx","status":"done","by":"علي احمد","at":"2026-12-06"}') || '{"decidedAt":"2026-12-06","ded":{"status":"due","amount":300,"at":"2026-12-06"}}' where id='REQ-T951';
reset role;
insert into out(t,ok,v) select 'approved deduction notice reaches the courier', count(*)=1 and max(n.title)='صدر بحقك إشعار خصم' and max(n.meta->>'title_en')='A deduction notice was issued to you' and bool_and(n.meta->>'body_en' like '%300 SAR%Absent 3 days in a row%') and bool_and(n.body like '%300 ريال%غياب 3 أيام متتالية%'), max(n.meta->>'body_en') from notifications n join notification_recipients r on r.notification_id=n.id where n.kind='notice' and n.meta->>'ref'='REQ-T951';
-- maintenance report from the app
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"0f1fabb4-66da-45bb-a1be-ab16fc1296d8","role":"authenticated"}',true);
update maint set data = data || '{"status":"declined","note":"ليس عطلاً"}' where id='M-002';
reset role;
insert into out(t,ok,v) select 'maintenance update reaches the reporter only', count(*)=1 and bool_and(r.user_id='42adb00d-7aa0-4533-a5ae-348894878471') and max(n.body) like '%ليس عطلاً%', max(n.meta->>'body_en') from notifications n join notification_recipients r on r.notification_id=n.id where n.kind='maint_update';
-- the edge function's side
do $$ begin perform notify_push_claim(repeat('0',64), (select id from notifications where kind='maint_update' limit 1)); insert into out(t,ok) values ('wrong token refused', false);
exception when others then insert into out(t,ok,v) values ('wrong token refused', sqlerrm='not allowed', sqlerrm); end $$;
insert into out(t,ok,v) select 'claim returns both languages and the users, once', (c->>'title_en') is not null and jsonb_array_length(c->'users')=1 and notify_push_claim(tok, nid) is null, c::text
from (select tok, nid, notify_push_claim(tok, nid) c from (select (select decrypted_secret from vault.decrypted_secrets where name='notify_push_token') tok, (select id from notifications where kind='maint_update' limit 1) nid) a) z;
insert into out(t,ok,v) select 'courier cannot call notify_users', not has_function_privilege('authenticated','public.notify_users(uuid[],text,text,text,text,text,jsonb)','execute'), null;
select string_agg(n||' '||case when ok then 'PASS' else 'FAIL' end||' '||t||coalesce(' :: '||left(v,220),''), E'\n' order by n) from out;
rollback;
