-- Attendance rules on the real database; everything is rolled back at the end.
-- Two temporary office employees are linked to the ops supervisor and HR manager accounts only inside this transaction.
begin;
select set_config('test.out','',true);
insert into public.employees (id, data) values
  ('T-ATT1', '{"name":"موظف اختبار 1","job":"مشرف عمليات","dept":"العمليات"}'),
  ('T-ATT2', '{"name":"موظف اختبار 2","job":"مدير الموارد البشرية","dept":"الموارد البشرية"}');
update public.profiles set emp_id = 'T-ATT1' where id = '05d4260b-a6f1-4f21-9b6b-38543da5f88d';
update public.profiles set emp_id = 'T-ATT2' where id = '4193a1c4-f43c-42ee-b79b-928fd9638b2f';
-- an approved leave, put in directly (the request workflow guards are switched off only inside this transaction)
alter table public.requests disable trigger user;
insert into public.requests (id, emp_id, data) values ('T-ATT-LV', 'T-ATT1', '{"type":"leave","status":"approved","empId":"T-ATT1","fromDate":"2026-12-03","to":"2026-12-03","days":1,"leaveKind":"annual"}');
alter table public.requests enable trigger user;
-- past punches (Riyadh time): Mon 30 Nov long day, Tue 1 Dec late and left early, Wed 2 Dec nothing
insert into public.att_punches (emp_id, user_id, kind, at, work_date) values
  ('T-ATT1','05d4260b-a6f1-4f21-9b6b-38543da5f88d','in', '2026-11-30 08:55+03','2026-11-30'),
  ('T-ATT1','05d4260b-a6f1-4f21-9b6b-38543da5f88d','out','2026-11-30 18:30+03','2026-11-30'),
  ('T-ATT1','05d4260b-a6f1-4f21-9b6b-38543da5f88d','in', '2026-12-01 09:25+03','2026-12-01'),
  ('T-ATT1','05d4260b-a6f1-4f21-9b6b-38543da5f88d','out','2026-12-01 16:30+03','2026-12-01'),
  ('T-ATT2','4193a1c4-f43c-42ee-b79b-928fd9638b2f','in', now() - interval '20 hours', public.att_today() - 1);
-- originals cannot be changed even by the database owner's ordinary statements
do $$ declare ok boolean; begin
  begin update public.att_punches set at = now() where emp_id = 'T-ATT1'; ok := true; exception when others then ok := false; end;
  perform set_config('test.out', current_setting('test.out')||'owner_update='||ok||' ', true);
  begin delete from public.att_punches where emp_id = 'T-ATT1'; ok := true; exception when others then ok := false; end;
  perform set_config('test.out', current_setting('test.out')||'owner_delete='||ok||'; ', true);
end $$;
select set_config('role','authenticated',true);

-- HR manager: assigns the basic schedule from 1 Nov, adds a holiday on Sun 29 Nov
select set_config('request.jwt.claims','{"sub":"4193a1c4-f43c-42ee-b79b-928fd9638b2f","role":"authenticated"}',true);
do $$ begin
  perform public.att_assign_set('T-ATT1', 1, null, '2026-11-01', 'بداية النظام');
  perform public.att_assign_set('T-ATT2', 1, null, '2026-11-01', 'بداية النظام');
  perform public.att_calendar_add('holiday', 'إجازة اختبار', '2026-11-29', '2026-11-29');
  perform set_config('test.out', current_setting('test.out')||'hr_setup_ok; ', true);
end $$;
select set_config('request.jwt.claims','{"sub":"05d4260b-a6f1-4f21-9b6b-38543da5f88d","role":"authenticated"}',true);
do $$ declare me jsonb; r jsonb; ok boolean; err text; n int; x public.att_days; begin
  me := public.att_me();
  perform set_config('test.out', current_setting('test.out')||'sup_linked='||(me->>'linked')||' tracked='||(me->>'tracked')||' view='||(me->>'view')||' ', true);
  select * into x from public.att_days where emp_id='T-ATT1' and d='2026-11-28';
  perform set_config('test.out', current_setting('test.out')||'sat='||x.status||' ', true);
  select * into x from public.att_days where emp_id='T-ATT1' and d='2026-11-29';
  perform set_config('test.out', current_setting('test.out')||'sun='||x.status||' ', true);
  select * into x from public.att_days where emp_id='T-ATT1' and d='2026-11-30';
  perform set_config('test.out', current_setting('test.out')||'mon='||x.status||'/late'||x.late_min||'/net'||x.worked_min||'/exp'||x.expected_min||'/ot'||x.ot_min||' ', true);
  select * into x from public.att_days where emp_id='T-ATT1' and d='2026-12-01';
  perform set_config('test.out', current_setting('test.out')||'tue='||x.status||'/late'||x.late_min||'/early'||x.early_min||'/net'||x.worked_min||' ', true);
  select * into x from public.att_days where emp_id='T-ATT1' and d='2026-12-02';
  perform set_config('test.out', current_setting('test.out')||'wed='||x.status||' ', true);
  select * into x from public.att_days where emp_id='T-ATT1' and d='2026-12-03';
  perform set_config('test.out', current_setting('test.out')||'thu='||x.status||'/'||x.leave_kind||'; ', true);
  -- clock in, then the forbidden repeats
  r := public.att_punch('in', '{"idem":"k1","client_at":"2026-12-04T00:00:00Z","device":"test"}');
  perform set_config('test.out', current_setting('test.out')||'in_ok='||(r->'punch'->>'kind')||' loc='||(r->'punch'->>'loc')||' skew_set='||((r->'punch'->>'skew_s') is not null)||' ', true);
  r := public.att_punch('in', '{"idem":"k1"}');
  perform set_config('test.out', current_setting('test.out')||'same_key_repeat='||coalesce(r->>'repeat','false')||' ', true);
  begin perform public.att_punch('in', '{"idem":"k2"}'); err := 'none'; exception when others then err := sqlerrm; end;
  perform set_config('test.out', current_setting('test.out')||'second_in='||err||' ', true);
  begin perform public.att_punch('out', '{"idem":"k3"}'); err := 'none'; exception when others then err := sqlerrm; end;
  perform set_config('test.out', current_setting('test.out')||'quick_out='||err||' ', true);
  me := public.att_me();
  perform set_config('test.out', current_setting('test.out')||'open_shown='||(me->'open' is not null and me->'open' <> 'null'::jsonb)||'; ', true);
  -- what a regular employee can see and do
  select count(*) into n from public.att_days where emp_id <> 'T-ATT1';
  perform set_config('test.out', current_setting('test.out')||'sup_sees_others='||n||' ', true);
  select count(*) into n from public.att_audit;
  perform set_config('test.out', current_setting('test.out')||'sup_audit='||n||' ', true);
  begin perform public.att_board(public.att_today()); ok := true; exception when others then ok := false; end;
  perform set_config('test.out', current_setting('test.out')||'sup_board='||ok||' ', true);
  begin perform public.att_adjust_add('T-ATT1', '2026-12-02', 'status', '{"status":"excused"}', 'عذر طبي'); ok := true; exception when others then ok := false; end;
  perform set_config('test.out', current_setting('test.out')||'sup_adjust_self='||ok||' ', true);
  begin insert into public.att_punches (emp_id, user_id, kind, work_date) values ('T-ATT1', auth.uid(), 'in', current_date); ok := true; exception when others then ok := false; end;
  perform set_config('test.out', current_setting('test.out')||'sup_direct_insert='||ok||' ', true);
  begin update public.att_days set status = 'present' where emp_id = 'T-ATT1'; get diagnostics n = row_count; ok := n > 0; exception when others then ok := false; end;
  perform set_config('test.out', current_setting('test.out')||'sup_direct_update='||ok||'; ', true);
end $$;

-- HR manager: board, a correction with a reason and its voiding, no correction of own record, chain check
select set_config('request.jwt.claims','{"sub":"4193a1c4-f43c-42ee-b79b-928fd9638b2f","role":"authenticated"}',true);
do $$ declare b jsonb; r jsonb; ok boolean; err text; aid bigint; x public.att_days; me jsonb; begin
  b := public.att_board('2026-12-02');
  perform set_config('test.out', current_setting('test.out')||'board_rows='||jsonb_array_length(b->'rows')||' ', true);
  begin perform public.att_adjust_add('T-ATT1', '2026-12-02', 'status', '{"status":"excused"}', ''); err := 'none'; exception when others then err := sqlerrm; end;
  perform set_config('test.out', current_setting('test.out')||'no_reason='||err||' ', true);
  r := public.att_adjust_add('T-ATT1', '2026-12-02', 'status', '{"status":"excused"}', 'عذر طبي مقدم');
  aid := (r->'adjust'->>'id')::bigint;
  perform set_config('test.out', current_setting('test.out')||'excused='||(r->'day'->>'status')||' before='||(r->'adjust'->'before'->>'status')||' ', true);
  r := public.att_adjust_void(aid, 'أدخل بالخطأ');
  perform set_config('test.out', current_setting('test.out')||'after_void='||(r->'day'->>'status')||' ', true);
  begin perform public.att_adjust_void(aid, 'مرة ثانية'); ok := true; exception when others then ok := false; end;
  perform set_config('test.out', current_setting('test.out')||'void_twice='||ok||' ', true);
  begin perform public.att_adjust_add('T-ATT2', '2026-12-02', 'status', '{"status":"excused"}', 'تعديل لنفسي'); err := 'none'; exception when others then err := sqlerrm; end;
  perform set_config('test.out', current_setting('test.out')||'hr_own='||err||' ', true);
  -- HR's own session from 20 hours ago is stale: a new check-in is allowed, and that day shows no check-out
  me := public.att_me();
  perform set_config('test.out', current_setting('test.out')||'stale_open_hidden='||(me->'open' = 'null'::jsonb)||' ', true);
  begin perform public.att_punch('in', '{}'); ok := true; exception when others then ok := false; end;
  select * into x from public.att_days where emp_id='T-ATT2' and d = public.att_today() - 1;
  perform set_config('test.out', current_setting('test.out')||'stale_new_in='||ok||' missing_out='||x.missing_out||' ', true);
  perform set_config('test.out', current_setting('test.out')||'chain_broken_at='||coalesce(public.att_audit_check()::text,'none')||' audit_rows='||(select count(*) from public.att_audit)||'; ', true);
end $$;

-- CEO corrects the check-out time; finance sees nothing; the courier is outside the system
select set_config('request.jwt.claims','{"sub":"0f1fabb4-66da-45bb-a1be-ab16fc1296d8","role":"authenticated"}',true);
do $$ declare r jsonb; begin
  r := public.att_adjust_add('T-ATT1', '2026-12-01', 'set_out', jsonb_build_object('at', '2026-12-01T17:00:00+03:00'), 'نسي تسجيل الانصراف');
  perform set_config('test.out', current_setting('test.out')||'ceo_fix_early='||(r->'day'->>'early_min')||' adjusted='||(r->'day'->>'adjusted')||'; ', true);
end $$;
select set_config('request.jwt.claims','{"sub":"32fc6849-4cc3-487c-b316-3302a54cdffb","role":"authenticated"}',true);
do $$ declare ok boolean; n int; begin
  begin perform public.att_board(public.att_today()); ok := true; exception when others then ok := false; end;
  select count(*) into n from public.att_days;
  perform set_config('test.out', current_setting('test.out')||'fin_board='||ok||' fin_rows='||n||'; ', true);
end $$;
select set_config('request.jwt.claims','{"sub":"42adb00d-7aa0-4533-a5ae-348894878471","role":"authenticated"}',true);
do $$ declare ok boolean; me jsonb; begin
  me := public.att_me();
  begin perform public.att_punch('in', '{}'); ok := true; exception when others then ok := false; end;
  perform set_config('test.out', current_setting('test.out')||'courier_me='||(me->>'ok')||' courier_punch='||ok, true);
end $$;
select current_setting('test.out') as result;
rollback;
