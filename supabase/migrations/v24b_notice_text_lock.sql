-- v24b (approved by the owner and applied on 2026-12-06): nobody changes the reason of a notice once it is issued,
-- and the English copy is added once, by HR. Today the employee named in a pending notice could rewrite its text through the API.
create or replace function public.guard_notice_text()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(old.data->>'type', '') <> 'notice' then return new; end if;
  if (old.data->'details') is distinct from (new.data->'details') then
    raise exception 'the reason of a notice is fixed' using errcode = '42501'; end if;
  if (old.data->'detailsEn') is distinct from (new.data->'detailsEn') then
    if coalesce(old.data->>'detailsEn', '') <> '' or not public.can_do('people', 'edit')
       or length(btrim(coalesce(new.data->>'detailsEn', ''))) = 0 or length(new.data->>'detailsEn') > 250 then
      raise exception 'the English reason is added once, by HR' using errcode = '42501'; end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_notice_text on public.requests;
create trigger guard_notice_text before update on public.requests for each row execute function public.guard_notice_text();

