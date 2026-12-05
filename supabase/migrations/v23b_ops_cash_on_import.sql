-- v23b: applied together with publishing the operations page: send the cash notices after every wallet upload
/* hs_import unchanged, plus the cash notices after a wallet upload */
create or replace function public.hs_import(p_kind text, p_rows jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare n int; ds text[];
begin
  if not public.can_do('ops','edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_kind not in ('perf','quality','wallet','distance','actions') then raise exception 'bad kind' using errcode = '22023'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 or jsonb_array_length(p_rows) > 5000 then raise exception 'bad rows' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_array_elements(p_rows) x
             where coalesce(x->>'r','') !~ '^[0-9]{1,15}$' or coalesce(x->>'d','') !~ '^\d{4}-\d{2}-\d{2}$'
                or jsonb_typeof(x->'data') is distinct from 'object' or octet_length((x->'data')::text) > 4000
                or length(coalesce(x->>'k','')) > 200) then
    raise exception 'bad row' using errcode = '22023'; end if;
  select array_agg(distinct x->>'d' order by x->>'d') into ds from jsonb_array_elements(p_rows) x;
  if exists (select 1 from unnest(ds) d where d::date > current_date + 1 or d::date < date '2020-01-01') then raise exception 'bad date' using errcode = '22023'; end if;
  delete from public.hs_reports where kind = p_kind and rep_date = any (ds::date[]);
  insert into public.hs_reports (kind, rep_date, rider_id, k, data)
  select distinct on ((x->>'d')::date, x->>'r', coalesce(x->>'k',''))
         p_kind, (x->>'d')::date, x->>'r', coalesce(x->>'k',''), x->'data'
  from jsonb_array_elements(p_rows) with ordinality as t(x, i)
  order by (x->>'d')::date, x->>'r', coalesce(x->>'k',''), i desc;
  get diagnostics n = row_count;
  insert into public.audit_log (user_id, user_name, role, tbl, row_id, action, fields)
  values (auth.uid(), (select name from public.profiles where id = auth.uid()), public.app_role(), 'hs_reports', p_kind, 'import', ds);
  if p_kind = 'wallet' then perform public.hs_cash_notify(ds[array_length(ds, 1)]::date); end if;
  return n;
end $$;
