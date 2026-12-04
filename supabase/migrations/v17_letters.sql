-- =====================================================================
-- v17: letters (المطبوعات) — free-form official letters written by the departments
--   (to insurers, government bodies, private companies), printed on the company letterhead
--   with the commercial registration number and the name of the person who wrote it.
--   * who can write: staff (every role except courier and office employee, same rule as is_staff())
--   * who can read / edit / delete: the writer; the CEO sees and can manage all letters
--   * numbering: LTR-0001, LTR-0002 ... given by the database when first saved
--   * the writer's name and role are set by the database, never by the browser
-- New table and functions only; nothing existing changes.
-- =====================================================================
create sequence if not exists public.letters_no_seq;

create table if not exists public.letters (
  id          text primary key,
  created_by  uuid not null,
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists letters_by_idx on public.letters (created_by, created_at desc);
alter table public.letters enable row level security;
drop policy if exists letters_read on public.letters;
create policy letters_read on public.letters for select to authenticated using (
  (select public.is_staff()) and (created_by = (select auth.uid()) or (select public.app_role()) = 'ceo')
);
revoke all on public.letters from anon;
revoke insert, update, delete, truncate on public.letters from authenticated;
grant select on public.letters to authenticated;
revoke all on sequence public.letters_no_seq from anon, authenticated;

create or replace function public.letter_save(p_id text, p_to text, p_subject text, p_body text, p_lang text, p_date date)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r text := public.app_role(); nm text; l public.letters;
begin
  if me is null or not public.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  if length(coalesce(p_to, '')) > 500 or length(coalesce(p_subject, '')) > 500 or length(coalesce(p_body, '')) > 300000 then
    raise exception 'too long' using errcode = '22023';
  end if;
  if coalesce(p_lang, '') not in ('ar', 'en') then raise exception 'bad language' using errcode = '22023'; end if;
  if p_id is null or p_id = '' then
    select coalesce(nullif(btrim(name), ''), username, r) into nm from public.profiles where id = me;
    insert into public.letters (id, created_by, data)
    values ('LTR-' || lpad(nextval('public.letters_no_seq')::text, 4, '0'), me,
            jsonb_build_object('to', coalesce(p_to, ''), 'subject', coalesce(p_subject, ''), 'body', coalesce(p_body, ''), 'lang', p_lang,
                               'date', coalesce(p_date, current_date), 'author', coalesce(nm, ''), 'authorRole', r))
    returning * into l;
  else
    update public.letters set data = data || jsonb_build_object('to', coalesce(p_to, ''), 'subject', coalesce(p_subject, ''), 'body', coalesce(p_body, ''),
                                                                 'lang', p_lang, 'date', coalesce(p_date, current_date)),
                              updated_at = now()
     where id = p_id and (created_by = me or r = 'ceo')
    returning * into l;
    if l.id is null then raise exception 'not found' using errcode = '42501'; end if;
  end if;
  return to_jsonb(l);
end $$;

create or replace function public.letter_delete(p_id text) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null or not public.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.letters where id = p_id and (created_by = auth.uid() or public.app_role() = 'ceo');
  get diagnostics n = row_count;
  return n = 1;
end $$;

revoke all on function public.letter_save(text, text, text, text, text, date), public.letter_delete(text) from public, anon;
grant execute on function public.letter_save(text, text, text, text, text, date), public.letter_delete(text) to authenticated;
