-- run after v39 in ONE transaction that is rolled back (the final RESULT exception undoes everything)
do $t$
declare
  cour uuid := '42adb00d-7aa0-4533-a5ae-348894878471';  -- E-001 courier
  tech uuid := '96194b6a-9d32-4786-962e-70081e72729d';  -- test account made a technician for this run
  flt uuid := '98297dbd-e17d-4ac2-a1bc-ca39568d3da8';   -- fleet manager
  hr uuid := '4193a1c4-f43c-42ee-b79b-928fd9638b2f';    -- HR manager
  fin uuid := '32fc6849-4cc3-487c-b316-3302a54cdffb';   -- finance manager
  ops uuid := '5e496cb2-67a8-4a13-9f79-a4db5c3ec377';   -- ops manager (fleet view only)
  d jsonb; q jsonb; out text := ''; n int; a1 text; a2 text; ph jsonb; rep jsonb; s text;
  fdocs jsonb := '{"registration":[{"path":"staff/acc/r.pdf"}],"license":[{"path":"staff/acc/l.pdf"}],"report":[{"path":"staff/acc/n.pdf"}],"estimate":[{"path":"staff/acc/e.pdf"}]}';
  hdocs jsonb := '{"cr":[{"path":"staff/acc/cr.pdf"}],"vat":[{"path":"staff/acc/v.pdf"}],"iban":[{"path":"staff/acc/i.pdf"}],"address":[{"path":"staff/acc/a.pdf"}]}';
begin
  update public.profiles set role = 'technician', emp_id = 'M-901', must_change = false, status = 'active' where id = tech;
  ph := '[{"side":"front","path":"E-001/acc/f.jpg"},{"side":"back","path":"E-001/acc/b.jpg"},{"side":"right","path":"E-001/acc/r.jpg"},{"side":"left","path":"E-001/acc/l.jpg"}]';
  rep := jsonb_build_object('vehicleId', 'V-T01', 'injury', false, 'zones', '["front","right"]'::jsonb, 'severity', 'medium', 'drivable', true,
    'how', 'rear', 'parties', 2, 'otherPlate', 'ب ت ث 456', 'desc', 'صدمتني سيارة من الخلف عند الإشارة', 'photos', ph, 'lat', 24.7, 'lng', 46.6, 'acc', 10);

  -- courier
  perform set_config('request.jwt.claims', json_build_object('sub', cour, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.courier_accident_report(rep - 'photos' || '{"photos":[]}'); out := out || 'noPhotos=ALLOWED!; '; exception when others then out := out || 'noPhotos=refused; '; end;
  begin perform public.courier_accident_report(rep || '{"zones":[]}'); out := out || 'noZones=ALLOWED!; '; exception when others then out := out || 'noZones=refused; '; end;
  begin perform public.courier_accident_report(rep || '{"photos":[{"side":"front","path":"C-001/x.jpg"},{"side":"back","path":"E-001/b.jpg"},{"side":"right","path":"E-001/r.jpg"},{"side":"left","path":"E-001/l.jpg"}]}'); out := out || 'foreignPhoto=ALLOWED!; '; exception when others then out := out || 'foreignPhoto=refused; '; end;
  d := public.courier_accident_report(rep); a1 := d->>'id';
  out := out || format('report=%s stage=%s rank=%s zones=%s; ', a1, d->>'stage', d->>'rank', d->'damage'->'zones');
  select count(*) into n from public.accidents; out := out || format('courierSees=%s; ', n);
  begin perform public.acc_enroute(a1); out := out || 'courierStep=ALLOWED!; '; exception when others then out := out || 'courierStep=refused; '; end;
  begin insert into public.accidents (id, data) values ('A-999', '{}'); out := out || 'directInsert=ALLOWED!; '; exception when others then out := out || 'directInsert=refused; '; end;

  -- technician
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', tech, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  q := public.tech_queue(); out := out || format('queueFirst=%s kind=%s; ', q->0->>'id', q->0->>'kind');
  begin perform public.acc_triage(a1, 'x', true, false, 'y', '[]'); out := out || 'triageBeforeArrive=ALLOWED!; '; exception when others then out := out || 'triageBeforeArrive=refused; '; end;
  d := public.acc_enroute(a1); d := public.acc_arrived(a1); out := out || format('arrived=%s; ', d->>'stage');
  begin perform public.acc_triage(a1, '', true, false, 'y', '[]'); out := out || 'emptyCorrected=ALLOWED!; '; exception when others then out := out || 'emptyCorrected=refused; '; end;
  d := public.acc_triage(a1, 'توقفت المركبة عند الإشارة الحمراء فاصطدمت بها مركبة من الخلف.', true, false, 'ضرر في الصدام الخلفي والباب الأيمن', '[{"path":"M-901/acc/t.jpg"}]');
  out := out || format('triage stage=%s corrected=%s; ', d->>'stage', left(d->'tri'->>'corrected', 12));
  begin perform public.acc_fleet(a1, fdocs, 'najm', '1', 1000, 50); out := out || 'techFleetStep=ALLOWED!; '; exception when others then out := out || 'techFleetStep=refused; '; end;

  -- ops manager (fleet view only) cannot do the fleet step
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', ops, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.acc_fleet(a1, fdocs, 'najm', '1', 1000, 50); out := out || 'viewOnlyFleet=ALLOWED!; '; exception when others then out := out || 'viewOnlyFleet=refused; '; end;

  -- fleet manager
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', flt, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.acc_fleet(a1, fdocs - 'estimate', 'najm', '1', 1000, 50); out := out || 'missingDoc=ALLOWED!; '; exception when others then out := out || 'missingDoc=refused; '; end;
  begin perform public.acc_fleet(a1, fdocs, 'najm', '1', 1000, 40); out := out || 'badFault=ALLOWED!; '; exception when others then out := out || 'badFault=refused; '; end;
  d := public.acc_fleet(a1, fdocs, 'najm', 'NJ-123', 4500, 25);
  out := out || format('fleet stage=%s fault=%s; ', d->>'stage', d->'fleet'->>'fault');
  begin perform public.acc_hr(a1, hdocs, 'C1', 'X', true); out := out || 'fleetDoesHR=ALLOWED!; '; exception when others then out := out || 'fleetDoesHR=refused; '; end;

  -- HR
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', hr, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.accidents; out := out || format('hrSees=%s; ', n);
  d := public.acc_hr(a1, hdocs, 'CLM-77', 'شركة التأمين', true);
  out := out || format('hr stage=%s; ', d->>'stage');
  out := out || format('savedDocs=%s; ', (public.acc_company_docs()->'docs') ? 'cr');

  -- finance
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', fin, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.acc_finance(a1, 0, 'r', null, '[]'); out := out || 'zeroAmount=ALLOWED!; '; exception when others then out := out || 'zeroAmount=refused; '; end;
  d := public.acc_finance(a1, 4500, 'TRX-9', '2026-12-20', '[]');
  out := out || format('fin status=%s outcome=%s events=%s; ', d->>'status', d->>'outcome', jsonb_array_length(d->'timeline'));

  -- second accident: 100 % on the company's driver -> closes after the fleet step
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', cour, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  d := public.courier_accident_report(rep || '{"injury":true,"drivable":false,"how":"object"}'); a2 := d->>'id';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', tech, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.acc_enroute(a2); perform public.acc_arrived(a2); perform public.acc_triage(a2, 'اصطدمت بعمود', false, true, 'تحتاج سحب', '[]');
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', flt, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  d := public.acc_fleet(a2, fdocs, 'traffic', 'TR-1', null, 100);
  out := out || format('fault100 status=%s outcome=%s; ', d->>'status', d->>'outcome');

  execute 'reset role';
  select data->>'status' into s from public.vehicles where id = 'V-T01'; out := out || format('vehStatus=%s; ', s);
  select count(*) into n from public.notification_recipients r join public.notifications x on x.id = r.notification_id where x.meta->>'ref' in (a1, a2);
  out := out || format('notifications=%s; ', n);
  select string_agg(x.title, ' ;; ' order by x.created_at) into s from public.notifications x where x.meta->>'ref' = a1;
  out := out || 'titles: ' || s;
  raise exception 'RESULT %', out;
end $t$;
