-- =====================================================================
-- applied to Supabase as v20_corr_ceo_stamp and v20b_corr_ceo_sign
-- v20: the company stamp is put on a letter by the CEO only, letter by letter
--   * before: the stamp showed on every approved letter once a stamp picture was saved
--   * now: the CEO stamps an approved (or sent / archived) letter; the stamp shows only on stamped letters
--   * the CEO can take the stamp off only while the letter is approved and not yet sent
--   * stamping and removing are written in the letter's record; a new version starts unstamped
-- =====================================================================
alter table public.correspondence add column if not exists stamped_at timestamptz;
alter table public.correspondence add column if not exists stamped_by uuid;
alter table public.correspondence add column if not exists stamped_name text;

create or replace function public.corr_stamp(p_id uuid, p_on boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.correspondence;
begin
  if not public.corr_ceo() then perform public.corr_deny(); end if;
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null then perform public.corr_bad('not found'); end if;
  if coalesce(p_on, true) then
    if not exists (select 1 from public.corr_settings where key = 'stamp' and coalesce(value->>'path', '') <> '') then perform public.corr_bad('no stamp'); end if;
    if c.status not in ('approved', 'sent', 'archived') or c.superseded_by is not null then perform public.corr_bad('not approved'); end if;
    if c.stamped_at is not null then return to_jsonb(c); end if;
    update public.correspondence set stamped_at = now(), stamped_by = auth.uid(), stamped_name = coalesce(public.corr_me_name(), '') where id = p_id returning * into c;
    perform public.corr_log_add(p_id, 'stamp');
  else
    if c.stamped_at is null then return to_jsonb(c); end if;
    if c.status <> 'approved' then perform public.corr_bad('already sent'); end if;
    update public.correspondence set stamped_at = null, stamped_by = null, stamped_name = null where id = p_id returning * into c;
    perform public.corr_log_add(p_id, 'unstamp');
  end if;
  return to_jsonb(c);
end $$;
revoke all on function public.corr_stamp(uuid, boolean) from public, anon;
grant execute on function public.corr_stamp(uuid, boolean) to authenticated;

-- corr_open: the stamp picture only for a stamped letter, and what the CEO may do with the stamp
create or replace function public.corr_open(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.correspondence; my text[] := public.corr_my_depts(); issuer boolean; tg text[]; rcv text[]; res jsonb; has_stamp boolean;
begin
  select * into c from public.correspondence where id = p_id;
  if c.id is null or not public.corr_read_row(c) then perform public.corr_deny(); end if;
  if not exists (select 1 from public.corr_log where corr_id = p_id and user_id = auth.uid() and action = 'view' and at > now() - interval '10 minutes') then
    perform public.corr_log_add(p_id, 'view');
  end if;
  issuer := c.dept = any(my); tg := public.corr_targets(c);
  rcv := array(select y from unnest(tg) y where y = any(my) and c.status in ('sent', 'archived'));
  has_stamp := exists (select 1 from public.corr_settings where key = 'stamp' and coalesce(value->>'path', '') <> '');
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
    'stamp', case when c.stamped_at is not null then (select value->>'path' from public.corr_settings where key = 'stamp') end,
    'ceo_sign', case when c.stamped_at is not null and c.stamped_by is distinct from c.approved_by then (select path from public.corr_signs where user_id = c.stamped_by) end,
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
      'log', public.corr_ceo() or issuer,
      'stamp', public.corr_ceo() and c.stamped_at is null and c.status in ('approved', 'sent', 'archived') and c.superseded_by is null,
      'unstamp', public.corr_ceo() and c.stamped_at is not null and c.status = 'approved',
      'has_stamp', public.corr_ceo() and has_stamp)
  );
  return res;
end $$;

-- ---------------------------------------------------------------- the CEO's own signature (the CEO need not run a department)
create or replace function public.corr_set_sign(p_path text) returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.corr_ok() or (cardinality(public.corr_my_depts()) = 0 and not public.corr_ceo()) then perform public.corr_deny(); end if;
  if p_path is null then delete from public.corr_signs where user_id = auth.uid(); return true; end if;
  if position('user/' || auth.uid()::text || '/' in p_path) <> 1 or length(p_path) > 200 then perform public.corr_bad('path'); end if;
  insert into public.corr_signs (user_id, path) values (auth.uid(), p_path) on conflict (user_id) do update set path = excluded.path, updated_at = now();
  return true;
end $$;
drop policy if exists corr_sign_insert on storage.objects;
create policy corr_sign_insert on storage.objects for insert to authenticated with check (bucket_id = 'corr-sign' and length(name) <= 200 and (
  ((storage.foldername(name))[1] = 'user' and (storage.foldername(name))[2] = (select auth.uid())::text and (cardinality((select public.corr_my_depts())) > 0 or (select public.corr_ceo())))
  or ((storage.foldername(name))[1] = 'stamp' and (select public.corr_ceo()))));
