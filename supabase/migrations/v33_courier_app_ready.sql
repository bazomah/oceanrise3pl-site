-- v33: the Android app of the courier app reports whether the phone is ready to track a shift in the background
alter table public.courier_locations
  add column if not exists app text,              -- 'android' (the app) | 'web' (browser)
  add column if not exists app_ready boolean,     -- location + GPS + notifications + battery all fine
  add column if not exists app_info jsonb,        -- what is missing, phone maker, app version
  add column if not exists app_at timestamptz;

create or replace function public.courier_app_report(p_app text, p_ready boolean, p_info jsonb)
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); emp text := coalesce(public.app_emp(), ''); info jsonb;
begin
  if me is null or public.app_role() is distinct from 'courier' then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_app not in ('android', 'web') then raise exception 'bad app' using errcode = '22023'; end if;
  -- keep only the known keys (small, no free text from the phone beyond these)
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into info
    from jsonb_each(coalesce(p_info, '{}'::jsonb)) as e(k, v)
   where k in ('location', 'gps', 'notifications', 'battery', 'maker', 'android', 'version') and length(v::text) <= 40;
  insert into public.courier_locations (user_id, emp_id, app, app_ready, app_info, app_at)
  values (me, emp, p_app, p_ready, info, now())
  on conflict (user_id) do update set app = excluded.app, app_ready = excluded.app_ready, app_info = excluded.app_info, app_at = excluded.app_at;
  return true;
end $$;
revoke all on function public.courier_app_report(text, boolean, jsonb) from public, anon;
grant execute on function public.courier_app_report(text, boolean, jsonb) to authenticated;
