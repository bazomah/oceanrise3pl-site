-- Correspondence rules on the real database; everything is rolled back at the end.
begin;
select set_config('test.out','',true), set_config('role','authenticated',true);
-- CEO assigns one person to HR and one to Operations
select set_config('request.jwt.claims','{"sub":"0f1fabb4-66da-45bb-a1be-ab16fc1296d8","role":"authenticated"}',true);
do $$ begin
  perform public.corr_set_member('hr','4193a1c4-f43c-42ee-b79b-928fd9638b2f');
  perform public.corr_set_member('ops','5e496cb2-67a8-4a13-9f79-a4db5c3ec377');
  perform set_config('test.out', current_setting('test.out')||'ceo_admin_ok; ', true);
end $$;
-- ops supervisor (not a member) cannot assign or write
select set_config('request.jwt.claims','{"sub":"05d4260b-a6f1-4f21-9b6b-38543da5f88d","role":"authenticated"}',true);
do $$ declare ok boolean; begin
  begin perform public.corr_set_member('ops','05d4260b-a6f1-4f21-9b6b-38543da5f88d'); ok := true; exception when others then ok := false; end;
  perform set_config('test.out', current_setting('test.out')||'sup_assign='||ok||' ', true);
  begin perform public.corr_save(null, '{"dept":"ops","kind":"out","subject":"x"}'); ok := true; exception when others then ok := false; end;
  perform set_config('test.out', current_setting('test.out')||'sup_write='||ok||'; ', true);
end $$;
-- HR writes an internal memo to Operations with a past deadline, approves and sends
select set_config('request.jwt.claims','{"sub":"4193a1c4-f43c-42ee-b79b-928fd9638b2f","role":"authenticated"}',true);
do $$ declare r jsonb; cid uuid; ok boolean; begin
  r := public.corr_save(null, jsonb_build_object('dept','hr','kind','int','subject','طلب كشف الحضور','body','<p>نرجو تزويدنا</p>','to_depts',jsonb_build_array('ops'),'due_date',(current_date-1)::text));
  cid := (r->>'id')::uuid; perform set_config('test.memo', cid::text, true);
  begin perform public.corr_send(cid); ok := true; exception when others then ok := false; end;
  perform set_config('test.out', current_setting('test.out')||'send_draft='||ok||' ', true);
  r := public.corr_approve(cid);
  perform set_config('test.out', current_setting('test.out')||'num='||(r->>'number')||' ', true);
  begin perform public.corr_save(cid, '{"subject":"changed","kind":"int","to_depts":["ops"]}'); ok := true; exception when others then ok := false; end;
  perform set_config('test.out', current_setting('test.out')||'edit_after_approve='||ok||' ', true);
  perform public.corr_send(cid);
  perform set_config('test.out', current_setting('test.out')||'sent; ', true);
end $$;
-- Operations sees it, inbox and overdue counts, receives, refers to the supervisor
select set_config('request.jwt.claims','{"sub":"5e496cb2-67a8-4a13-9f79-a4db5c3ec377","role":"authenticated"}',true);
do $$ declare me jsonb; o jsonb; n int; cid uuid := current_setting('test.memo')::uuid; begin
  me := public.corr_me(); select count(*) into n from public.correspondence c where c.id = cid;
  perform set_config('test.out', current_setting('test.out')||'ops_sees='||n||' inbox='||(me->'counts'->>'inbox')||' overdue='||(me->'counts'->>'overdue')||' ', true);
  o := public.corr_open(cid);
  perform set_config('test.out', current_setting('test.out')||'can_receive='||(o->'can'->>'receive')||' can_edit='||(o->'can'->>'edit')||' log_hidden='||(o->'log' is null or o->'log' = 'null'::jsonb)||' ', true);
  perform public.corr_receive(cid);
  perform public.corr_refer(cid, '05d4260b-a6f1-4f21-9b6b-38543da5f88d', 'reply', 'جهّز الرد');
  me := public.corr_me();
  perform set_config('test.out', current_setting('test.out')||'inbox_after='||(me->'counts'->>'inbox')||'; ', true);
end $$;
-- fleet supervisor sees nothing
select set_config('request.jwt.claims','{"sub":"73d1368a-641b-4469-b4b2-453d86f81bab","role":"authenticated"}',true);
do $$ declare n int; ok boolean; begin
  select count(*) into n from public.correspondence;
  begin perform public.corr_open(current_setting('test.memo')::uuid); ok := true; exception when others then ok := false; end;
  perform set_config('test.out', current_setting('test.out')||'fleet_sees='||n||' fleet_open='||ok||'; ', true);
end $$;
-- the referred supervisor sees it and answers
select set_config('request.jwt.claims','{"sub":"05d4260b-a6f1-4f21-9b6b-38543da5f88d","role":"authenticated"}',true);
do $$ declare n int; rid bigint; me jsonb; begin
  select count(*) into n from public.correspondence c where c.id = current_setting('test.memo')::uuid;
  me := public.corr_me();
  select f.id into rid from public.corr_referrals f where f.corr_id = current_setting('test.memo')::uuid;
  perform public.corr_respond(rid, 'تم التجهيز');
  perform set_config('test.out', current_setting('test.out')||'sup_sees='||n||' sup_refs='||(me->'counts'->>'refs')||' responded; ', true);
end $$;
-- Operations replies with a letter: it gets its own number and closes the deadline
select set_config('request.jwt.claims','{"sub":"5e496cb2-67a8-4a13-9f79-a4db5c3ec377","role":"authenticated"}',true);
do $$ declare r jsonb; cid uuid; rep timestamptz; begin
  r := public.corr_save(null, jsonb_build_object('dept','ops','kind','int','subject','رد: كشف الحضور','to_depts',jsonb_build_array('hr'),'reply_to',current_setting('test.memo')));
  cid := (r->>'id')::uuid; perform public.corr_submit(cid); r := public.corr_approve(cid); perform public.corr_send(cid);
  select c.replied_at into rep from public.correspondence c where c.id = current_setting('test.memo')::uuid;
  perform set_config('test.out', current_setting('test.out')||'reply_num='||(r->>'number')||' memo_replied='||(rep is not null)||'; ', true);
end $$;
-- HR: new version keeps the number, old one superseded; HR delegates to finance; finance approves an HR draft
select set_config('request.jwt.claims','{"sub":"4193a1c4-f43c-42ee-b79b-928fd9638b2f","role":"authenticated"}',true);
do $$ declare r jsonb; v uuid; o jsonb; begin
  r := public.corr_new_version(current_setting('test.memo')::uuid); v := (r->>'id')::uuid;
  perform public.corr_save(v, jsonb_build_object('kind','int','subject','طلب كشف الحضور (معدّل)','to_depts',jsonb_build_array('ops')));
  r := public.corr_approve(v);
  select public.corr_open(current_setting('test.memo')::uuid) into o;
  perform set_config('test.out', current_setting('test.out')||'v2_num='||(r->>'number')||' v='||(r->>'version')||' old_superseded='||((o->'row'->>'superseded_by') is not null)||' log_rows='||jsonb_array_length(o->'log')||' ', true);
  perform public.corr_delegate('hr','32fc6849-4cc3-487c-b316-3302a54cdffb', current_date, current_date + 3);
  r := public.corr_save(null, jsonb_build_object('dept','hr','kind','out','subject','خطاب للتأمين','to_external','شركة التأمين'));
  perform set_config('test.draft', r->>'id', true);
  perform set_config('test.out', current_setting('test.out')||'delegated; ', true);
end $$;
select set_config('request.jwt.claims','{"sub":"32fc6849-4cc3-487c-b316-3302a54cdffb","role":"authenticated"}',true);
do $$ declare r jsonb; me jsonb; begin
  me := public.corr_me();
  r := public.corr_approve(current_setting('test.draft')::uuid);
  perform set_config('test.out', current_setting('test.out')||'fin_dele='||(me->'dele'->0->>'dept')||' fin_approved='||(r->>'number')||'; ', true);
end $$;
-- courier: nothing; CEO: sees all and the report
select set_config('request.jwt.claims','{"sub":"42adb00d-7aa0-4533-a5ae-348894878471","role":"authenticated"}',true);
do $$ declare n int; me jsonb; begin
  select count(*) into n from public.correspondence; me := public.corr_me();
  perform set_config('test.out', current_setting('test.out')||'courier_sees='||n||' courier_ok='||(me->>'ok')||'; ', true);
end $$;
select set_config('request.jwt.claims','{"sub":"0f1fabb4-66da-45bb-a1be-ab16fc1296d8","role":"authenticated"}',true);
do $$ declare n int; rp jsonb; begin
  select count(*) into n from public.correspondence; rp := public.corr_report(current_date);
  perform set_config('test.out', current_setting('test.out')||'ceo_sees='||n||' report_hr_int='||(rp->'depts'->1->>'int')||' report_ops_replies='||(rp->'depts'->2->>'replies'), true);
end $$;
select current_setting('test.out') as result;
rollback;
