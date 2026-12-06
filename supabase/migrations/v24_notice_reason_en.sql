-- v24: a notice has its reason in Arabic (details) and in English (detailsEn).
-- HR can add the English copy once to a notice issued before the field existed (decided requests are otherwise locked).
create or replace function public.notice_reason_en(p_id text, p_text text)
returns void language plpgsql security definer set search_path = public as $$
declare txt text := btrim(coalesce(p_text, ''));
begin
  if not public.can_do('people', 'edit') then raise exception 'the English reason is added once, by HR' using errcode = '42501'; end if;
  if length(txt) = 0 or length(txt) > 250 then raise exception 'bad text' using errcode = '22023'; end if;
  perform set_config('app.fin', 'on', true);
  update public.requests set data = data || jsonb_build_object('detailsEn', txt), updated_at = now()
  where id = p_id and data->>'type' = 'notice' and coalesce(data->>'detailsEn', '') = '';
  if not found then raise exception 'already added' using errcode = '22023'; end if;
  perform set_config('app.fin', 'off', true);
  insert into public.audit_log (user_id, user_name, role, tbl, row_id, action, fields)
  values (auth.uid(), (select name from public.profiles where id = auth.uid()), public.app_role(), 'requests', p_id, 'reason_en', array['detailsEn']);
end $$;
revoke all on function public.notice_reason_en(text, text) from public, anon;
grant execute on function public.notice_reason_en(text, text) to authenticated;
