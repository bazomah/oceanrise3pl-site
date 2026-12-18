-- run after v38 in ONE transaction that is rolled back (the final RESULT exception undoes everything)
do $t$
declare
  cour uuid := '42adb00d-7aa0-4533-a5ae-348894878471';   -- E-001 (courier, vehicle V-T01)
  tech uuid := '96194b6a-9d32-4786-962e-70081e72729d';   -- a test account turned into a technician for this run only
  d jsonb; q jsonb; out text := ''; ok boolean; n int; id1 text; id2 text; id3 text; v jsonb; ph jsonb;
  procedure_err text;
begin
  update public.profiles set role = 'technician', emp_id = 'M-901', must_change = false, status = 'active' where id = tech;

  -- 1) courier reports a road breakdown
  perform set_config('request.jwt.claims', json_build_object('sub', cour, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  d := public.courier_fault_report('breakdown', 'battery', 'السيارة ما تشتغل بعد التوقف', 'V-T01', '', '[]'::jsonb, 24.71, 46.67, 12);
  id1 := d->>'id';
  out := out || format('report=%s kind=%s status=%s stage=%s prio=%s rank=%s loc=%s; ', id1, d->>'kind', d->>'status', d->>'stage', d->>'priority', d->>'rank', d->'loc'->>'lat');

  -- courier may not use the technician functions
  begin perform public.tech_queue(); out := out || 'courierQueue=ALLOWED!; '; exception when others then out := out || 'courierQueue=refused; '; end;
  begin perform public.tech_enroute(id1); out := out || 'courierEnroute=ALLOWED!; '; exception when others then out := out || 'courierEnroute=refused; '; end;
  -- courier still cannot change the record directly
  begin update public.maint set data = data || '{"status":"closed"}' where id = id1; get diagnostics n = row_count; out := out || format('courierDirectUpd rows=%s; ', n);
  exception when others then out := out || 'courierDirectUpd=refused; '; end;
  -- bad input
  begin perform public.courier_fault_report('accident', 'x', 'y', 'V-T01', '', '[]', null, null, null); out := out || 'badKind=ALLOWED!; '; exception when others then out := out || 'badKind=refused; '; end;
  begin perform public.courier_fault_report('breakdown', 'x', 'y', 'V-T01', '', '[{"path":"C-001/mnt/a.jpg"}]', null, null, null); out := out || 'otherFolder=ALLOWED!; '; exception when others then out := out || 'otherFolder=refused; '; end;

  -- 2) technician
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', tech, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  q := public.tech_queue();
  out := out || format('queueFirst=%s withCourier=%s veh=%s; ', q->0->>'id', q->0->'courier'->>'name', q->0->'vehicle'->>'plate');
  begin perform public.courier_fault_report('breakdown', 'x', 'y', 'V-T01', '', '[]', null, null, null); out := out || 'techReport=ALLOWED!; '; exception when others then out := out || 'techReport=refused; '; end;
  ph := '[{"side":"front","path":"M-901/mnt/f.jpg"},{"side":"back","path":"M-901/mnt/b.jpg"},{"side":"right","path":"M-901/mnt/r.jpg"}]';
  begin perform public.tech_inspect(id1, ph || '[{"side":"left","path":"M-901/mnt/l.jpg"}]', 'battery', 'fixed', '', ''); out := out || 'inspectBeforeArrive=ALLOWED!; '; exception when others then out := out || 'inspectBeforeArrive=refused; '; end;
  begin perform public.tech_arrived(id1); out := out || 'arriveBeforeEnroute=ALLOWED!; '; exception when others then out := out || 'arriveBeforeEnroute=refused; '; end;
  d := public.tech_enroute(id1); out := out || format('enroute stage=%s tech=%s; ', d->>'stage', d->'tech'->>'empId');
  d := public.tech_arrived(id1); out := out || format('arrived stage=%s; ', d->>'stage');
  begin perform public.tech_inspect(id1, ph, 'battery', 'fixed', '', ''); out := out || 'threePhotos=ALLOWED!; '; exception when others then out := out || 'threePhotos=refused; '; end;
  begin perform public.tech_inspect(id1, ph || '[{"side":"left","path":"C-001/mnt/l.jpg"}]', 'battery', 'fixed', '', ''); out := out || 'foreignPhoto=ALLOWED!; '; exception when others then out := out || 'foreignPhoto=refused; '; end;
  begin perform public.tech_inspect(id1, ph || '[{"side":"left","path":"M-901/mnt/l.jpg"}]', 'battery', 'part', 'x', ''); out := out || 'partNoName=ALLOWED!; '; exception when others then out := out || 'partNoName=refused; '; end;
  d := public.tech_inspect(id1, ph || '[{"side":"left","path":"M-901/mnt/l.jpg"}]', 'battery', 'part', 'البطارية تالفة', 'بطارية 70 أمبير');
  out := out || format('inspect stage=%s status=%s waitPart=%s files=%s; ', d->>'stage', d->>'status', d->>'waitPart', jsonb_array_length(d->'files'));
  select data into v from public.vehicles where id = 'V-T01'; out := out || format('vehStatus=%s; ', v->>'status');
  d := public.tech_finish(id1, 'ركبت البطارية الجديدة');
  out := out || format('finish status=%s closed=%s stage=%s events=%s; ', d->>'status', d->>'closed', d->>'stage', jsonb_array_length(d->'timeline'));
  select data into v from public.vehicles where id = 'V-T01'; out := out || format('vehAfter=%s last=%s; ', v->>'status', v->>'lastMaintenance');
  begin perform public.tech_finish(id1, ''); out := out || 'finishTwice=ALLOWED!; '; exception when others then out := out || 'finishTwice=refused; '; end;

  -- 3) mechanical fault: inspected without travelling, fixed on the spot
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', cour, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  d := public.courier_fault_report('mechanical', 'brakes', 'صوت في الفرامل', 'V-T01', '', '[]', null, null, null); id2 := d->>'id';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', tech, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  q := public.tech_queue();
  -- add a road breakdown after it: it must come first in the queue
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', cour, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  d := public.courier_fault_report('breakdown', 'tire', 'بنشر', 'V-T01', '', '[]', 24.7, 46.6, 20); id3 := d->>'id';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', tech, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  q := public.tech_queue();
  out := out || format('order=%s,%s (breakdown %s first); ', q->0->>'id', q->1->>'id', id3);
  d := public.tech_inspect(id2, ph || '[{"side":"left","path":"M-901/mnt/l.jpg"}]', 'brakes', 'fixed', 'تنظيف الفحمات', '');
  out := out || format('mech status=%s stage=%s; ', d->>'status', d->>'stage');

  -- 4) general maintenance
  d := public.tech_service('V-T01', 'oil_filter', '', '[]', 120500, true);
  out := out || format('service id=%s status=%s kind=%s km=%s; ', d->>'id', d->>'status', d->>'kind', d->>'km');
  begin perform public.tech_service('V-T01', 'medium', '', '[]', null, true); out := out || 'mediumNoNotes=ALLOWED!; '; exception when others then out := out || 'mediumNoNotes=refused; '; end;
  d := public.tech_service('V-T01', 'medium', 'تسريب ماء', '[]', null, false);
  out := out || format('workshop status=%s stage=%s; ', d->>'status', d->>'stage');
  d := public.tech_finish(d->>'id', 'تم');
  out := out || format('workshopDone=%s; ', d->>'status');

  -- the technician reads vehicles and maintenance through the normal rules (fleet view)
  select count(*) into n from public.maint; out := out || format('techSeesMaint=%s; ', n);
  select count(*) into n from public.vehicles; out := out || format('techSeesVeh=%s; ', n);
  select count(*) into n from public.employees; out := out || format('techSeesEmployees=%s; ', n);
  begin update public.maint set data = data || '{"x":1}' where id = id3; get diagnostics n = row_count; out := out || format('techDirectUpd rows=%s; ', n);
  exception when others then out := out || 'techDirectUpd=refused; '; end;

  execute 'reset role';
  select count(*) into n from public.notification_recipients r join public.notifications x on x.id = r.notification_id where x.meta->>'ref' in (id1, id2, id3);
  out := out || format('notifications=%s; ', n);
  select string_agg(x.title || ' | ' || (x.meta->>'title_en'), ' ;; ' order by x.created_at) into procedure_err from public.notifications x where x.meta->>'ref' = id1;
  out := out || 'titles: ' || procedure_err;
  raise exception 'RESULT %', out;
end $t$;
