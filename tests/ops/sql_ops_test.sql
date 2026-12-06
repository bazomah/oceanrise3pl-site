-- tests for v23 (operations page); everything runs inside one transaction and is rolled back
begin;
create temp table out (n serial, t text, ok boolean, v text) on commit drop;
grant all on out, out_n_seq to authenticated;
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

-- data: range 2026-12-01..04, previous month November
insert into hs_reports (kind, rep_date, rider_id, k, data) values
 ('perf','2026-12-01','111','','{"completed_deliveries":20,"actual_working_hours":8,"no_shows":0,"lost_hours":0}'),
 ('perf','2026-12-02','111','','{"completed_deliveries":20,"actual_working_hours":8}'),
 ('perf','2026-12-03','111','','{"completed_deliveries":20,"actual_working_hours":8}'),
 ('perf','2026-12-01','333','','{"completed_deliveries":35,"actual_working_hours":10}'),
 ('perf','2026-12-02','333','','{"completed_deliveries":35,"actual_working_hours":10}'),
 ('perf','2026-12-04','0000','','{"completed_deliveries":10,"actual_working_hours":5,"no_shows":1,"lost_hours":2,"planned_working_hours":7}'),
 ('perf','2026-11-20','111','','{"completed_deliveries":99}'),
 ('distance','2026-12-02','111','','{"payable_km":100,"completed_deliveries":60}'),
 ('quality','2026-11-30','111','','{"segment":"A","final_delivery_quality_score":0.95,"on_time_delivery_score":0.9,"gross_orders":400,"completed_orders":390,"month":"2026-11"}'),
 ('quality','2026-12-03','111','','{"segment":"B","final_delivery_quality_score":0.9,"on_time_delivery_score":0.92,"gross_orders":100,"completed_orders":97,"month":"2026-12"}'),
 ('quality','2026-12-03','333','','{"segment":"F","final_delivery_quality_score":0.7}'),
 ('actions','2026-12-02','0000','x1','{"issue_ar":"تأخير","required_action_ar":"تنبيه"}');
insert into shifts (user_id, emp_id, vehicle_id, vehicle_label, status, started_at, ended_at, start_lat, start_lng, start_acc, end_lat, end_lng, end_acc, is_test)
select user_id, emp_id, vehicle_id, vehicle_label, 'ended', '2026-12-04 06:00+00', '2026-12-04 12:00+00', start_lat, start_lng, start_acc, end_lat, end_lng, end_acc, false
from shifts where user_id = '42adb00d-7aa0-4533-a5ae-348894878471' and start_lat is not null limit 1;

-- as the operations supervisor: rank without amounts
select set_config('role','authenticated',true), set_config('request.jwt.claims','{"sub":"05d4260b-a6f1-4f21-9b6b-38543da5f88d","role":"authenticated"}',true);
insert into out(t,ok,v) select 'sup rank by revenue (111=1, 333=2)', (select (r->>'rank')::int from jsonb_array_elements(m->'riders') r where r->>'rider'='111')=1 and (select (r->>'rank')::int from jsonb_array_elements(m->'riders') r where r->>'rider'='333')=2, null from (select hs_ops_meta('2026-12-01','2026-12-04') m) z;
insert into out(t,ok,v) select 'sup sees no amounts', not exists (select 1 from jsonb_array_elements(m->'riders') r where r ? 'rev') and m->>'money'='false', null from (select hs_ops_meta('2026-12-01','2026-12-04') m) z;
insert into out(t,ok,v) select 'month-to-date excludes November', (select (r->>'mtd')::numeric from jsonb_array_elements(m->'riders') r where r->>'rider'='111')=60, (select r::text from jsonb_array_elements(m->'riders') r where r->>'rider'='111') from (select hs_ops_meta('2026-12-01','2026-12-04') m) z;
insert into out(t,ok,v) select 'quality this month and last', (select r->'q'->>'segment'='B' and r->'qp'->>'segment'='A' and (r->'qp'->>'dq')::numeric=0.95 from jsonb_array_elements(m->'riders') r where r->>'rider'='111'), null from (select hs_ops_meta('2026-12-01','2026-12-04') m) z;
insert into out(t,ok,v) select 'app hours for rider 0000 on 04 Dec = 6', (select (r->'app_days'->>'2026-12-04')::numeric from jsonb_array_elements(m->'riders') r where r->>'rider'='0000')=6, (select r::text from jsonb_array_elements(m->'riders') r where r->>'rider'='0000') from (select hs_ops_meta('2026-12-01','2026-12-04') m) z;
insert into out(t,ok,v) select 'violation listed open', jsonb_array_length(m->'viol')=1 and not (m->'viol'->0 ? 'closed'), m->>'viol' from (select hs_ops_meta('2026-12-01','2026-12-04') m) z;
insert into out(t,ok,v) select 'sup today screen', (o->>'hs_date')='2026-12-04' and jsonb_array_length(o->'hs')=1 and (o->'hs'->0->>'app_h')::numeric=6, o::text from (select ops_today() o) z;
do $$ begin perform hs_follow_close('0000','2026-12-02','x1','done'); insert into out(t,ok) values ('sup close blocked', false);
exception when others then insert into out(t,ok,v) values ('sup close blocked', sqlerrm = 'only the operations manager closes', sqlerrm); end $$;

-- as finance: amounts
select set_config('request.jwt.claims','{"sub":"32fc6849-4cc3-487c-b316-3302a54cdffb","role":"authenticated"}',true);
insert into out(t,ok,v) select 'finance sees revenue 730 for 111', (select (r->>'rev')::numeric from jsonb_array_elements(m->'riders') r where r->>'rider'='111')=730, null from (select hs_ops_meta('2026-12-01','2026-12-04') m) z;

-- as the courier: nothing
select set_config('request.jwt.claims','{"sub":"42adb00d-7aa0-4533-a5ae-348894878471","role":"authenticated"}',true);
insert into out(t,ok,v) select 'courier gets no meta / today / cash list', hs_ops_meta('2026-12-01','2026-12-04') is null and ops_today() is null and hs_cash_over() is null, null;

-- as the operations manager: close, close again, wallet upload sends one notice
select set_config('request.jwt.claims','{"sub":"5e496cb2-67a8-4a13-9f79-a4db5c3ec377","role":"authenticated"}',true);
do $$ begin perform hs_follow_close('0000','2026-12-02','x1','  '); insert into out(t,ok) values ('note required', false);
exception when others then insert into out(t,ok,v) values ('note required', sqlerrm = 'note required', sqlerrm); end $$;
select hs_follow_close('0000','2026-12-02','x1','تم التنبيه');
insert into out(t,ok,v) select 'violation now closed with name', (m->'viol'->0->>'by') is not null and m->'viol'->0 ? 'closed', m->>'viol' from (select hs_ops_meta('2026-12-01','2026-12-04') m) z;
do $$ begin perform hs_follow_close('0000','2026-12-02','x1','again'); insert into out(t,ok) values ('second close refused', false);
exception when others then insert into out(t,ok,v) values ('second close refused', sqlerrm = 'already closed', sqlerrm); end $$;
select hs_import('wallet', '[{"r":"0000","d":"2026-12-04","data":{"current_wallet":650}},{"r":"111","d":"2026-12-04","data":{"current_wallet":900}},{"r":"333","d":"2026-12-04","data":{"current_wallet":120}}]'::jsonb);
insert into out(t,ok,v) select 'cash notice to both linked couriers of 0000, none for unlinked 111', (select count(*) from notifications where kind='cash_limit' and meta->>'key'='0000:2026-12-04')=1 and (select count(*) from notification_recipients nr join notifications n on n.id=nr.notification_id where n.kind='cash_limit' and n.meta->>'key'='0000:2026-12-04')=2 and not exists (select 1 from notifications where kind='cash_limit' and meta->>'key' like '111:%'), null;
select hs_import('wallet', '[{"r":"0000","d":"2026-12-04","data":{"current_wallet":700}}]'::jsonb);
insert into out(t,ok,v) select 're-upload same day sends nothing new', (select count(*) from notifications where kind='cash_limit' and meta->>'key'='0000:2026-12-04')=1, null;
insert into out(t,ok,v) select 'cash list for the dashboard (re-upload replaced the day: only 0000 at 700)', jsonb_array_length(c)=1 and (c->0->>'rider')='0000' and (c->0->>'wallet')::numeric=700, c::text from (select hs_cash_over() c) z;
select hs_import('wallet', '[{"r":"0000","d":"2026-12-02","data":{"current_wallet":800}}]'::jsonb);
insert into out(t,ok,v) select 'older day upload sends no notice', not exists (select 1 from notifications where meta->>'key'='0000:2026-12-02'), null;
select set_config('request.jwt.claims','{"sub":"42adb00d-7aa0-4533-a5ae-348894878471","role":"authenticated"}',true);
insert into out(t,ok,v) select 'courier reads no follow-ups', (select count(*) from hs_follow)=0, null;
insert into out(t,ok,v) select 'courier inbox has the cash notice', exists (select 1 from notification_recipients nr join notifications n on n.id=nr.notification_id where nr.user_id='42adb00d-7aa0-4533-a5ae-348894878471' and n.kind='cash_limit'), (select left(body,120) from notifications where meta->>'key'='0000:2026-12-04');
select set_config('test.out', (select string_agg(n||' '||case when ok then 'PASS' else 'FAIL' end||' '||t||coalesce(' :: '||left(v,300),''), E'\n' order by n) from out), true);
select current_setting('test.out');
rollback;
