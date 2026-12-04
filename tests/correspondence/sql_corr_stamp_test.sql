-- Company stamp rules on the real database (v20); everything is rolled back at the end.
-- Expected: hr_stamp_draft=false hr_stamp_approved=false hr_can_stamp=false stamp_before=null; ceo_can_stamp=true has_stamp=true
--           stamped=true stamp_shown=stamp/test.png can_unstamp=true after_unstamp=null log=stamp,unstamp,stamp; hr_unstamp=false
--           new_version_stamped=false; unstamp_after_send=already sent ceo_sign=ok; ops_sees_stamp=stamp/test.png ops_can_stamp=false ceo_sign_path=user/<ceo>/x.png
begin;
select set_config('test.out','',true);
insert into public.corr_settings (key, value) values ('stamp', '{"path":"stamp/test.png"}') on conflict (key) do update set value = excluded.value;
select set_config('role','authenticated',true);
select set_config('request.jwt.claims','{"sub":"0f1fabb4-66da-45bb-a1be-ab16fc1296d8","role":"authenticated"}',true);
do $$ begin perform public.corr_set_member('hr','4193a1c4-f43c-42ee-b79b-928fd9638b2f'); perform public.corr_set_member('ops','5e496cb2-67a8-4a13-9f79-a4db5c3ec377'); end $$;
select set_config('request.jwt.claims','{"sub":"4193a1c4-f43c-42ee-b79b-928fd9638b2f","role":"authenticated"}',true);
do $$ declare r jsonb; cid uuid; ok boolean; o jsonb; begin
  r := public.corr_save(null, jsonb_build_object('dept','hr','kind','int','subject','اختبار الختم','body','<p>نص</p>','to_depts',jsonb_build_array('ops')));
  cid := (r->>'id')::uuid; perform set_config('test.memo', cid::text, true);
  begin perform public.corr_stamp(cid, true); ok := true; exception when others then ok := false; end;
  perform set_config('test.out', current_setting('test.out')||'hr_stamp_draft='||ok||' ', true);
  perform public.corr_approve(cid);
  begin perform public.corr_stamp(cid, true); ok := true; exception when others then ok := false; end;
  o := public.corr_open(cid);
  perform set_config('test.out', current_setting('test.out')||'hr_stamp_approved='||ok||' hr_can_stamp='||(o->'can'->>'stamp')||' stamp_before='||coalesce(o->>'stamp','null')||'; ', true);
end $$;
select set_config('request.jwt.claims','{"sub":"0f1fabb4-66da-45bb-a1be-ab16fc1296d8","role":"authenticated"}',true);
do $$ declare cid uuid := current_setting('test.memo')::uuid; o jsonb; r jsonb; begin
  o := public.corr_open(cid);
  perform set_config('test.out', current_setting('test.out')||'ceo_can_stamp='||(o->'can'->>'stamp')||' has_stamp='||(o->'can'->>'has_stamp')||' ', true);
  r := public.corr_stamp(cid, true);
  o := public.corr_open(cid);
  perform set_config('test.out', current_setting('test.out')||'stamped='||((r->>'stamped_at') is not null)||' stamp_shown='||coalesce(o->>'stamp','null')||' can_unstamp='||(o->'can'->>'unstamp')||' ', true);
  perform public.corr_stamp(cid, false);
  o := public.corr_open(cid);
  perform set_config('test.out', current_setting('test.out')||'after_unstamp='||coalesce(o->>'stamp','null')||' ', true);
  perform public.corr_stamp(cid, true);
  perform set_config('test.out', current_setting('test.out')||'log='||(select string_agg(action, ',' order by at, id) from public.corr_log where corr_id = cid and action in ('stamp','unstamp'))||'; ', true);
end $$;
select set_config('request.jwt.claims','{"sub":"4193a1c4-f43c-42ee-b79b-928fd9638b2f","role":"authenticated"}',true);
do $$ declare cid uuid := current_setting('test.memo')::uuid; ok boolean; r jsonb; begin
  begin perform public.corr_stamp(cid, false); ok := true; exception when others then ok := false; end;
  perform set_config('test.out', current_setting('test.out')||'hr_unstamp='||ok||' ', true);
  perform public.corr_send(cid);
  r := public.corr_new_version(cid);
  perform set_config('test.out', current_setting('test.out')||'new_version_stamped='||((r->>'stamped_at') is not null)||'; ', true);
end $$;
select set_config('request.jwt.claims','{"sub":"0f1fabb4-66da-45bb-a1be-ab16fc1296d8","role":"authenticated"}',true);
do $$ declare cid uuid := current_setting('test.memo')::uuid; err text; begin
  begin perform public.corr_stamp(cid, false); err := 'none'; exception when others then err := sqlerrm; end;
  perform set_config('test.out', current_setting('test.out')||'unstamp_after_send='||err||' ', true);
  begin perform public.corr_set_sign('user/0f1fabb4-66da-45bb-a1be-ab16fc1296d8/x.png'); err := 'ok'; exception when others then err := sqlerrm; end;
  perform set_config('test.out', current_setting('test.out')||'ceo_sign='||err||'; ', true);
end $$;
select set_config('request.jwt.claims','{"sub":"5e496cb2-67a8-4a13-9f79-a4db5c3ec377","role":"authenticated"}',true);
do $$ declare o jsonb; begin
  o := public.corr_open(current_setting('test.memo')::uuid);
  perform set_config('test.out', current_setting('test.out')||'ops_sees_stamp='||coalesce(o->>'stamp','null')||' ops_can_stamp='||(o->'can'->>'stamp')||' ceo_sign_path='||coalesce(o->>'ceo_sign','null'), true);
end $$;
select current_setting('test.out') as result;
rollback;
