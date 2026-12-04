-- Location reminder rules (v21) on the real database; rolled back at the end.
-- Expected: wrong_token=false first=1 who=<E-001> inbox=1 minutes_in_text=true again_soon=0 after_hour=1 after_point=0
--           ended_skipped_other_due=1/<E-002> courier_can_call=false
begin;
select set_config('test.out','',true);
do $$ declare tok text := (select decrypted_secret from vault.decrypted_secrets where name='loc_watch_token'); r jsonb; s1 uuid; s2 uuid; ok boolean; begin
  insert into public.shifts (user_id, emp_id, vehicle_id, vehicle_label, status, started_at, is_test, start_lat, start_lng, start_acc) values ('42adb00d-7aa0-4533-a5ae-348894878471','E-001','T-V1','test','active', now() - interval '40 minutes', true, 24.7, 46.7, 10) returning id into s1;
  insert into public.shifts (user_id, emp_id, vehicle_id, vehicle_label, status, started_at, is_test, start_lat, start_lng, start_acc) values ('56cbbe64-4806-45cd-8592-0757b1570a38','E-002','T-V2','test','active', now() - interval '50 minutes', true, 24.7, 46.7, 10) returning id into s2;
  insert into public.location_log (user_id, emp_id, shift_id, lat, lng, acc, at) values ('56cbbe64-4806-45cd-8592-0757b1570a38','E-002', s2, 24.7, 46.7, 10, now() - interval '5 minutes');
  begin perform public.loc_stale_claim('wrong'); ok := true; exception when others then ok := false; end;
  perform set_config('test.out', 'wrong_token='||ok||' ', true);
  r := public.loc_stale_claim(tok);
  perform set_config('test.out', current_setting('test.out')||'first='||jsonb_array_length(r)||' who='||(r->0->>'user_id')||' ', true);
  perform set_config('test.out', current_setting('test.out')||'inbox='||(select count(*) from notification_recipients nr join notifications n on n.id=nr.notification_id where n.kind='loc_stale' and nr.user_id='42adb00d-7aa0-4533-a5ae-348894878471')||' minutes_in_text='||((r->0->>'body') like '%40 دقيقة%')||' ', true);
  r := public.loc_stale_claim(tok);
  perform set_config('test.out', current_setting('test.out')||'again_soon='||jsonb_array_length(r)||' ', true);
  update public.loc_alerts set sent_at = now() - interval '61 minutes' where shift_id = s1;
  r := public.loc_stale_claim(tok);
  perform set_config('test.out', current_setting('test.out')||'after_hour='||jsonb_array_length(r)||' ', true);
  insert into public.location_log (user_id, emp_id, shift_id, lat, lng, acc, at) values ('42adb00d-7aa0-4533-a5ae-348894878471','E-001', s1, 24.7, 46.7, 10, now() - interval '2 minutes');
  r := public.loc_stale_claim(tok);
  perform set_config('test.out', current_setting('test.out')||'after_point='||jsonb_array_length(r)||' ', true);
  update public.shifts set status = 'ended', ended_at = now(), end_lat = 24.7, end_lng = 46.7, end_acc = 10 where id = s1;
  update public.shifts set started_at = now() - interval '3 hours' where id = s2;
  delete from public.location_log where shift_id = s2;
  r := public.loc_stale_claim(tok);
  perform set_config('test.out', current_setting('test.out')||'ended_skipped_other_due='||jsonb_array_length(r)||'/'||coalesce(r->0->>'user_id',''), true);
end $$;
select set_config('role','authenticated',true);
select set_config('request.jwt.claims','{"sub":"42adb00d-7aa0-4533-a5ae-348894878471","role":"authenticated"}',true);
do $$ declare ok boolean; begin
  begin perform public.loc_stale_claim('x'); ok := true; exception when others then ok := false; end;
  perform set_config('test.out', current_setting('test.out')||' courier_can_call='||ok, true);
end $$;
select current_setting('test.out');
rollback;
