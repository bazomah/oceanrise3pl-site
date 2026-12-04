-- Finance rules on the real database (v22 + v22b loaded first by run_sql_test.py); everything is rolled back.
select set_config('test.out', '', true);
create or replace function pg_temp.as_user(u text) returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true); $$;
create or replace function pg_temp.out(s text) returns void language sql as
$$ select set_config('test.out', current_setting('test.out') || s || ' ', true); $$;
create or replace function pg_temp.err(q text) returns text language plpgsql as
$$ begin execute q; return 'ok'; exception when others then return sqlerrm; end $$;
select set_config('role', 'authenticated', true);

-- A. advance for E-003
select pg_temp.as_user('9faa019c-498a-4867-8896-7f32f61e1561');
select pg_temp.out('A.insert_with_pay=' || pg_temp.err($q$insert into public.requests(id, emp_id, data) values ('REQ-T900','E-003','{"type":"advance","status":"pending","amount":500,"empId":"E-003","from":"علي احمد","details":"x","pay":{"status":"done"}}')$q$));
insert into public.requests(id, emp_id, data) values ('REQ-T901','E-003','{"type":"advance","status":"pending","amount":500,"empId":"E-003","from":"علي احمد","details":"سلفة اختبار"}');
select pg_temp.as_user('0f1fabb4-66da-45bb-a1be-ab16fc1296d8');
update public.requests set data = jsonb_set(jsonb_set(data, '{workflow,0,status}', '"done"'), '{workflow,1,status}', '"current"') where id = 'REQ-T901';
select pg_temp.as_user('32fc6849-4cc3-487c-b316-3302a54cdffb');
update public.requests set data = jsonb_set(data, '{workflow,1,status}', '"done"') || '{"status":"approved","pay":{"status":"due","at":"2026-01-01","amount":99999}}' where id = 'REQ-T901';
select pg_temp.out('A.pay_due=' || (data->'pay')::text) from public.requests where id = 'REQ-T901';
select pg_temp.out('A.direct_pay=' || pg_temp.err($q$update public.requests set data = data || '{"pay":{"status":"sent"}}' where id = 'REQ-T901'$q$));
select pg_temp.as_user('98297dbd-e17d-4ac2-a1bc-ca39568d3da8');
select pg_temp.out('A.fleet_pay=' || pg_temp.err($q$select public.fin_pay('REQ-T901','cash','','','[]','voucher')$q$));
select pg_temp.as_user('32fc6849-4cc3-487c-b316-3302a54cdffb');
select pg_temp.out('A.no_proof=' || pg_temp.err($q$select public.fin_pay('REQ-T901','cash','','','[]','proof')$q$));
select pg_temp.out('A.pay=' || pg_temp.err($q$select public.fin_pay('REQ-T901','cash','','','[]','voucher')$q$));
select pg_temp.out('A.after_pay=' || (data->'pay'->>'status') || '/' || (data->'pay'->>'amount') || '/' || (data->'pay'->'voucher'->>'no')) from public.requests where id = 'REQ-T901';
select pg_temp.out('A.pay_twice=' || pg_temp.err($q$select public.fin_pay('REQ-T901','cash','','','[]','voucher')$q$));
select pg_temp.out('A.fin_ack=' || pg_temp.err($q$select public.fin_ack('REQ-T901','')$q$));
select pg_temp.as_user('0f1fabb4-66da-45bb-a1be-ab16fc1296d8');
select pg_temp.out('A.ceo_ack=' || pg_temp.err($q$select public.fin_ack('REQ-T901','')$q$));
select pg_temp.as_user('9faa019c-498a-4867-8896-7f32f61e1561');
select pg_temp.out('A.own_ack=' || pg_temp.err($q$select public.fin_ack('REQ-T901','وصلت')$q$));
select pg_temp.out('A.after_ack=' || (data->'pay'->>'status') || '/' || (data->'pay'->'voucher'->>'status') || ' ded=' || (data->'ded'->>'status') || '/' || (data->'ded'->>'amount') || '/' || (data->'ded'->>'kind')) from public.requests where id = 'REQ-T901';
select pg_temp.as_user('32fc6849-4cc3-487c-b316-3302a54cdffb');
select pg_temp.out('A.deduct_bad_month=' || pg_temp.err($q$select public.fin_deduct('REQ-T901','2026-13','')$q$));
select pg_temp.out('A.deduct=' || pg_temp.err(format($q$select public.fin_deduct('REQ-T901',%L,'')$q$, public.fin_month())));
select pg_temp.out('A.events=' || string_agg(kind || ':' || amount || ':' || src_type || ':' || emp_id, ',' order by id)) from public.fin_events where src_id = 'REQ-T901';

-- B. general custody with clearance
select pg_temp.as_user('9faa019c-498a-4867-8896-7f32f61e1561');
insert into public.requests(id, emp_id, data) values ('REQ-T902','E-003','{"type":"custody","status":"pending","amount":1000,"empId":"E-003","from":"علي احمد","details":"عهدة اختبار"}');
select pg_temp.as_user('0f1fabb4-66da-45bb-a1be-ab16fc1296d8');
update public.requests set data = jsonb_set(jsonb_set(data, '{workflow,0,status}', '"done"'), '{workflow,1,status}', '"current"') where id = 'REQ-T902';
select pg_temp.as_user('32fc6849-4cc3-487c-b316-3302a54cdffb');
update public.requests set data = jsonb_set(data, '{workflow,1,status}', '"done"') || '{"status":"approved","pay":{"status":"due"}}' where id = 'REQ-T902';
select public.fin_pay('REQ-T902','transfer','TR-1','','[{"name":"proof.jpg","path":"x/proof.jpg"}]','both');
select pg_temp.out('B.fin_clear_before_ack=' || pg_temp.err($q$select public.fin_clear_submit('REQ-T902',800,'[{"n":1}]','')$q$));
select pg_temp.as_user('9faa019c-498a-4867-8896-7f32f61e1561');
select public.fin_ack('REQ-T902','');
select pg_temp.out('B.direct_clear=' || pg_temp.err($q$update public.requests set data = data || '{"clear":{"status":"approved","spent":0}}' where id = 'REQ-T902'$q$));
select pg_temp.out('B.no_invoices=' || pg_temp.err($q$select public.fin_clear_submit('REQ-T902',800,'[]','')$q$));
select pg_temp.out('B.submit=' || pg_temp.err($q$select public.fin_clear_submit('REQ-T902',800,'[{"name":"inv.pdf"}]','فواتير')$q$));
select pg_temp.out('B.resubmit=' || pg_temp.err($q$select public.fin_clear_submit('REQ-T902',700,'[{"name":"inv.pdf"}]','')$q$));
select pg_temp.out('B.emp_decide=' || pg_temp.err($q$select public.fin_clear_decide('REQ-T902',true,'')$q$));
select pg_temp.as_user('32fc6849-4cc3-487c-b316-3302a54cdffb');
select pg_temp.out('B.decide=' || pg_temp.err($q$select public.fin_clear_decide('REQ-T902',true,'تمام')$q$));
select pg_temp.out('B.settle=' || (data->'clear'->>'status') || ' ' || (data->'settle'->>'dir') || '/' || (data->'settle'->>'amount') || '/' || (data->'settle'->>'holder')) from public.requests where id = 'REQ-T902';
select pg_temp.out('B.bad_method=' || pg_temp.err($q$select public.fin_settle('request','REQ-T902','reimb','','','[]','voucher')$q$));
select pg_temp.out('B.settle_send=' || pg_temp.err($q$select public.fin_settle('request','REQ-T902','salary','','','[]','proof')$q$));
select pg_temp.as_user('9faa019c-498a-4867-8896-7f32f61e1561');
select pg_temp.out('B.ack_settle=' || pg_temp.err($q$select public.fin_ack_settle('request','REQ-T902','')$q$));
select pg_temp.out('B.final=' || (data->'settle'->>'status') || '/' || (data->'settle'->'voucher'->>'dir') || '/' || (data->'settle'->'voucher'->>'status')) from public.requests where id = 'REQ-T902';
select pg_temp.as_user('32fc6849-4cc3-487c-b316-3302a54cdffb');
select pg_temp.out('B.events=' || string_agg(kind || ':' || amount || ':' || src_type, ',' order by id)) from public.fin_events where src_id = 'REQ-T902';

-- C. receiver without an account: only the CEO confirms; receiver with an account by name: only that person
select pg_temp.as_user('98297dbd-e17d-4ac2-a1bc-ca39568d3da8');
insert into public.requests(id, emp_id, data) values ('REQ-T903','','{"type":"custody_maint","status":"pending","amount":300,"empId":"","holderName":"شخص خارجي","from":"مدير الأسطول","maintId":"M-T900","details":"خارجي"}');
insert into public.requests(id, emp_id, data) values ('REQ-T904','','{"type":"expense","status":"pending","amount":200,"empId":"","from":"مدير الأسطول","dept":"fleet","category":"fuel","details":"وقود"}');
select pg_temp.as_user('0f1fabb4-66da-45bb-a1be-ab16fc1296d8');
update public.requests set data = jsonb_set(jsonb_set(data, '{workflow,0,status}', '"done"'), '{workflow,1,status}', '"current"') where id in ('REQ-T903','REQ-T904');
select pg_temp.as_user('32fc6849-4cc3-487c-b316-3302a54cdffb');
update public.requests set data = jsonb_set(data, '{workflow,1,status}', '"done"') || '{"status":"approved","pay":{"status":"due"}}' where id in ('REQ-T903','REQ-T904');
select public.fin_pay('REQ-T903','cash','','','[]','voucher'); select public.fin_pay('REQ-T904','cash','','','[]','voucher');
select pg_temp.out('C.fin_ack_external=' || pg_temp.err($q$select public.fin_ack('REQ-T903','')$q$));
select pg_temp.as_user('98297dbd-e17d-4ac2-a1bc-ca39568d3da8');
select pg_temp.out('C.creator_ack_external=' || pg_temp.err($q$select public.fin_ack('REQ-T903','')$q$));
select pg_temp.as_user('0f1fabb4-66da-45bb-a1be-ab16fc1296d8');
select pg_temp.out('C.ceo_ack_external=' || pg_temp.err($q$select public.fin_ack('REQ-T903','')$q$));
select pg_temp.out('C.ceo_ack_named=' || pg_temp.err($q$select public.fin_ack('REQ-T904','')$q$));
select pg_temp.as_user('98297dbd-e17d-4ac2-a1bc-ca39568d3da8');
select pg_temp.out('C.named_ack=' || pg_temp.err($q$select public.fin_ack('REQ-T904','')$q$));

-- D. maintenance: settlement worked out by the database on close; nobody edits it afterwards
insert into public.maint(id, emp_id, data) values ('M-T901','','{"id":"M-T901","status":"open","issue":"فرامل","vehicleId":"V-T1","settle":{"status":"settled","amount":1}}');
select pg_temp.out('D.insert_settle_stripped=' || (not (data ? 'settle'))) from public.maint where id = 'M-T901';
insert into public.requests(id, emp_id, data) values ('REQ-T905','E-003','{"type":"custody_maint","status":"pending","amount":400,"empId":"E-003","holderName":"علي احمد","from":"مدير الأسطول","maintId":"M-T901","details":"فرامل"}');
select pg_temp.as_user('0f1fabb4-66da-45bb-a1be-ab16fc1296d8');
update public.requests set data = jsonb_set(jsonb_set(data, '{workflow,0,status}', '"done"'), '{workflow,1,status}', '"current"') where id = 'REQ-T905';
select pg_temp.as_user('32fc6849-4cc3-487c-b316-3302a54cdffb');
update public.requests set data = jsonb_set(data, '{workflow,1,status}', '"done"') || '{"status":"approved","pay":{"status":"due"}}' where id = 'REQ-T905';
select pg_temp.as_user('98297dbd-e17d-4ac2-a1bc-ca39568d3da8');
update public.maint set data = data || '{"status":"closed","invoice":{"no":"INV1","amount":350},"settle":{"status":"due","amount":9999,"dir":"reimburse","holder":"x"}}' where id = 'M-T901';
select pg_temp.out('D.server_settle=' || (data->'settle'->>'dir') || '/' || (data->'settle'->>'amount') || '/' || (data->'settle'->>'holder') || '/' || (data->'settle'->>'empId')) from public.maint where id = 'M-T901';
select pg_temp.out('D.fleet_edit_settle=' || pg_temp.err($q$update public.maint set data = jsonb_set(data, '{settle,amount}', '1') where id = 'M-T901'$q$));
select pg_temp.as_user('32fc6849-4cc3-487c-b316-3302a54cdffb');
select pg_temp.out('D.fin_edit_settle=' || pg_temp.err($q$update public.maint set data = jsonb_set(data, '{settle,status}', '"settled"') where id = 'M-T901'$q$));
select pg_temp.out('D.fin_settle=' || pg_temp.err($q$select public.fin_settle('maint','M-T901','cash','','','[{"name":"r.jpg"}]','proof')$q$));
select pg_temp.as_user('9faa019c-498a-4867-8896-7f32f61e1561');
select pg_temp.out('D.holder_ack=' || pg_temp.err($q$select public.fin_ack_settle('maint','M-T901','')$q$));
select pg_temp.as_user('32fc6849-4cc3-487c-b316-3302a54cdffb');
select pg_temp.out('D.event=' || string_agg(kind || ':' || amount || ':' || vehicle_id || ':' || voucher_no, ',')) from public.fin_events where src_id = 'M-T901';

-- E. closing the month
select pg_temp.as_user('98297dbd-e17d-4ac2-a1bc-ca39568d3da8');
select pg_temp.out('E.fleet_close=' || pg_temp.err(format($q$select public.fin_close_month(%L)$q$, public.fin_month())));
select pg_temp.as_user('32fc6849-4cc3-487c-b316-3302a54cdffb');
select pg_temp.out('E.mark_open=' || pg_temp.err(format($q$select public.fin_export(%L, true)$q$, public.fin_month())));
select pg_temp.out('E.close=' || pg_temp.err(format($q$select public.fin_close_month(%L)$q$, public.fin_month())));
select pg_temp.out('E.pay_closed=' || pg_temp.err($q$select public.fin_pay('REQ-T905','cash','','','[]','voucher')$q$));
select pg_temp.out('E.fin_reopen=' || pg_temp.err(format($q$select public.fin_reopen_month(%L)$q$, public.fin_month())));
select pg_temp.out('E.map=' || public.fin_map_set('[{"key":"type:advance","account":"1310","cost_center":""},{"key":"cat:fuel","account":"5110","cost_center":""},{"key":"veh:V-T1","account":"","cost_center":"CC-V1"}]'));
select pg_temp.out('E.export=' || (select string_agg((x->>'ref') || ':' || (x->>'type') || ':' || (x->>'account') || ':' || (x->>'cost_center'), ',') from jsonb_array_elements(public.fin_export(public.fin_month(), true)) x where x->>'source' like '%T90%'));
select pg_temp.out('E.exported=' || count(*) filter (where export_status = 'exported') || '/' || count(*)) from public.fin_events where src_id like '%T90%';
select pg_temp.as_user('0f1fabb4-66da-45bb-a1be-ab16fc1296d8');
select pg_temp.out('E.ceo_reopen=' || pg_temp.err(format($q$select public.fin_reopen_month(%L)$q$, public.fin_month())));
select pg_temp.as_user('32fc6849-4cc3-487c-b316-3302a54cdffb');
select pg_temp.out('E.pay_reopened=' || pg_temp.err($q$select public.fin_pay('REQ-T905','cash','','','[]','voucher')$q$));

-- F. audit keeps values; nobody edits the audit log or the events
select pg_temp.as_user('0f1fabb4-66da-45bb-a1be-ab16fc1296d8');
select pg_temp.out('F.audit=' || (select (old_vals->'pay'->>'status') || '>' || (new_vals->'pay'->>'status') from public.audit_log where row_id = 'REQ-T901' and action = 'payment' order by id desc limit 1));
select pg_temp.out('F.audit_edit=' || pg_temp.err($q$update public.audit_log set user_name = 'x' where row_id = 'REQ-T901'$q$));
select pg_temp.out('F.event_edit=' || pg_temp.err($q$update public.fin_events set amount = 1 where src_id = 'REQ-T901'$q$));
select pg_temp.out('F.event_insert=' || pg_temp.err($q$insert into public.fin_events(kind,src,src_id,src_type,amount,period,event_date) values ('pay','request','X','x',1,'2026-01','2026-01-01')$q$));
select pg_temp.out('F.vouchers=' || string_agg(no, ',' order by no)) from (
  select data->'pay'->'voucher'->>'no' no from public.requests where id like 'REQ-T90%' and data->'pay' ? 'voucher'
  union all select data->'settle'->'voucher'->>'no' from public.requests where id like 'REQ-T90%' and data->'settle' ? 'voucher'
  union all select data->'settle'->'voucher'->>'no' from public.maint where id = 'M-T901' and data->'settle' ? 'voucher') v;

-- G. an employee cannot see the events
select pg_temp.as_user('9faa019c-498a-4867-8896-7f32f61e1561');
select pg_temp.out('G.emp_sees_events=' || count(*)) from public.fin_events;

select current_setting('test.out') as out;
