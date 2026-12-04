-- Phase 2 security test: shifts, photos, locations under row level security.
-- Runs as real accounts (E-001, E-002, ops manager, fleet supervisor, office employee, finance manager)
-- inside one transaction that is ROLLED BACK at the end: nothing stays in the database.
begin;
do $$
declare
  c1 constant uuid := '42adb00d-7aa0-4533-a5ae-348894878471';  -- E-001
  c2 constant uuid := '56cbbe64-4806-45cd-8592-0757b1570a38';  -- E-002
  opsm constant uuid := '5e496cb2-67a8-4a13-9f79-a4db5c3ec377';
  flsv constant uuid := '73d1368a-641b-4469-b4b2-453d86f81bab';
  empl constant uuid := '96194b6a-9d32-4786-962e-70081e72729d';
  finm constant uuid := '32fc6849-4cc3-487c-b316-3302a54cdffb';
  out text := ''; j jsonb; n int; b boolean; sid uuid; ph jsonb; ph2 jsonb; ph_end jsonb; err text;
begin
  -- E-001: upload 4 start photos into his own folder (storage RLS insert)
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', c1, 'role', 'authenticated')::text, true);
  insert into storage.objects (bucket_id, name, owner, owner_id, metadata)
  select 'shift-photos', 'E-001/2026-12-01/start-t/' || s || '.jpg', c1, c1::text, '{"size": 180000}'::jsonb
  from unnest(array['front','right','back','left']) s;
  out := out || 'PASS courier uploads 4 photos to own folder' || E'\n';

  -- E-001 cannot upload into E-002's folder
  begin
    insert into storage.objects (bucket_id, name, owner, owner_id) values ('shift-photos', 'E-002/x/evil.jpg', c1, c1::text);
    out := out || 'FAIL courier uploaded into another courier folder' || E'\n';
  exception when others then out := out || 'PASS upload into another courier folder blocked' || E'\n'; end;

  -- cannot write the tables directly
  begin
    insert into public.shifts (user_id, emp_id, vehicle_id, start_lat, start_lng) values (c1, 'E-001', 'V-T01', 1, 1);
    out := out || 'FAIL direct insert into shifts allowed' || E'\n';
  exception when others then out := out || 'PASS direct insert into shifts blocked' || E'\n'; end;

  ph := (select jsonb_agg(jsonb_build_object('side', s, 'path', 'E-001/2026-12-01/start-t/' || s || '.jpg', 'at', now(), 'lat', 24.7136, 'lng', 46.6753, 'acc', 12))
         from unnest(array['front','right','back','left']) s);

  -- start without location -> refused
  begin
    perform public.courier_shift_start(ph, null, null, null);
    out := out || 'FAIL shift started without location' || E'\n';
  exception when others then out := out || 'PASS start without location refused: ' || sqlerrm || E'\n'; end;

  -- only 3 photos -> refused
  begin
    perform public.courier_shift_start(ph - 3, 24.7, 46.6, 10);
    out := out || 'FAIL shift started with 3 photos' || E'\n';
  exception when others then out := out || 'PASS start with 3 photos refused: ' || sqlerrm || E'\n'; end;

  -- photo paths that were never uploaded -> refused
  begin
    perform public.courier_shift_start((select jsonb_agg(jsonb_set(x, '{path}', to_jsonb(replace(x->>'path', 'start-t', 'nope')))) from jsonb_array_elements(ph) x), 24.7, 46.6, 10);
    out := out || 'FAIL shift started with photos that were never uploaded' || E'\n';
  exception when others then out := out || 'PASS photos not uploaded refused: ' || sqlerrm || E'\n'; end;

  -- real start
  j := public.courier_shift_start(ph, 24.7136, 46.6753, 12);
  sid := (j->>'id')::uuid;
  out := out || 'PASS shift started: vehicle ' || (j->>'vehicle_id') || ' / ' || (j->>'vehicle_label') || ' / is_test=' || (j->>'is_test') || E'\n';
  select count(*) into n from public.shift_photos where shift_id = sid and kind = 'start' and lat is not null and bytes = 180000;
  out := out || case when n = 4 then 'PASS' else 'FAIL' end || ' 4 start photos saved with metadata (' || n || ')' || E'\n';

  -- second start while active -> refused
  begin
    perform public.courier_shift_start(ph, 24.7, 46.6, 10);
    out := out || 'FAIL second shift started' || E'\n';
  exception when others then out := out || 'PASS second active shift refused: ' || sqlerrm || E'\n'; end;

  j := public.courier_shift_current();
  out := out || case when (j->>'id')::uuid = sid then 'PASS' else 'FAIL' end || ' courier sees his active shift' || E'\n';

  -- location pings: first is throttled (start just stored one), then state denied/on
  b := public.courier_location_ping(24.72, 46.68, 9);
  out := out || 'PASS ping accepted: ' || b || E'\n';
  b := public.courier_location_state('denied');
  select state into err from public.courier_locations where user_id = c1;
  out := out || case when err = 'denied' then 'PASS' else 'FAIL' end || ' location switched off is recorded (' || err || ')' || E'\n';
  begin
    update public.courier_locations set lat = 0 where user_id = c1;
    get diagnostics n = row_count;
    out := out || case when n = 0 then 'PASS' else 'FAIL' end || ' courier cannot edit location rows directly (' || n || ' rows)' || E'\n';
  exception when others then out := out || 'PASS courier cannot edit location rows directly' || E'\n'; end;

  -- E-002: sees nothing of E-001
  perform set_config('request.jwt.claims', json_build_object('sub', c2, 'role', 'authenticated')::text, true);
  select count(*) into n from public.shifts;          out := out || case when n = 0 then 'PASS' else 'FAIL' end || ' E-002 sees ' || n || ' shifts of others' || E'\n';
  select count(*) into n from public.shift_photos;    out := out || case when n = 0 then 'PASS' else 'FAIL' end || ' E-002 sees ' || n || ' photo rows of others' || E'\n';
  select count(*) into n from public.courier_locations; out := out || case when n = 0 then 'PASS' else 'FAIL' end || ' E-002 sees ' || n || ' locations of others' || E'\n';
  select count(*) into n from public.location_log;    out := out || case when n = 0 then 'PASS' else 'FAIL' end || ' E-002 sees ' || n || ' location points of others' || E'\n';
  select count(*) into n from storage.objects where bucket_id = 'shift-photos'; out := out || case when n = 0 then 'PASS' else 'FAIL' end || ' E-002 sees ' || n || ' photo files of others' || E'\n';
  j := public.courier_shift_current();
  out := out || case when j is null then 'PASS' else 'FAIL' end || ' E-002 has no active shift' || E'\n';
  -- E-002 tries to start a shift with E-001's photos
  begin
    perform public.courier_shift_start(ph, 24.7, 46.6, 10);
    out := out || 'FAIL E-002 used E-001 photos' || E'\n';
  exception when others then out := out || 'PASS E-002 cannot use E-001 photos: ' || sqlerrm || E'\n'; end;
  b := public.courier_location_ping(24.7, 46.6, 10);
  out := out || case when b = false then 'PASS' else 'FAIL' end || ' ping without a shift stores nothing' || E'\n';

  -- managers
  foreach sid in array array[opsm, flsv] loop
    perform set_config('request.jwt.claims', json_build_object('sub', sid, 'role', 'authenticated')::text, true);
    select count(*) into n from public.shifts where emp_id = 'E-001';
    out := out || case when n = 1 then 'PASS' else 'FAIL' end || ' ' || (select role from public.profiles where id = sid) || ' sees E-001 shift (' || n || '), photos ' ||
      (select count(*) from public.shift_photos) || ', files ' || (select count(*) from storage.objects where bucket_id = 'shift-photos' and name like 'E-001/%') ||
      ', location ' || (select count(*) from public.courier_locations) || ', log ' || (select count(*) from public.location_log) || E'\n';
  end loop;
  foreach sid in array array[empl, finm] loop
    perform set_config('request.jwt.claims', json_build_object('sub', sid, 'role', 'authenticated')::text, true);
    select count(*) + (select count(*) from public.shift_photos) + (select count(*) from public.courier_locations) + (select count(*) from public.location_log)
         + (select count(*) from storage.objects where bucket_id = 'shift-photos') into n from public.shifts;
    out := out || case when n = 0 then 'PASS' else 'FAIL' end || ' ' || (select role from public.profiles where id = sid) || ' without ops/fleet sees ' || n || ' rows' || E'\n';
    begin
      perform public.courier_shift_start(ph, 24.7, 46.6, 10);
      out := out || 'FAIL non-courier started a shift' || E'\n';
    exception when others then out := out || 'PASS non-courier cannot start a shift' || E'\n'; end;
  end loop;

  -- anon
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin
    select count(*) into n from public.shifts;
    out := out || case when n = 0 then 'PASS' else 'FAIL' end || ' anon sees ' || n || ' shifts' || E'\n';
  exception when others then out := out || 'PASS anon has no access to shifts' || E'\n'; end;
  begin
    perform public.courier_shift_current();
    out := out || 'FAIL anon can call shift functions' || E'\n';
  exception when others then out := out || 'PASS anon cannot call shift functions' || E'\n'; end;
  begin
    perform public.shift_retention_due(repeat('a', 64), 1);
    out := out || 'FAIL anon can call retention' || E'\n';
  exception when others then out := out || 'PASS anon cannot call retention functions' || E'\n'; end;

  -- E-001 ends the shift (end photos uploaded first)
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', c1, 'role', 'authenticated')::text, true);
  begin
    perform public.courier_shift_end(ph, 24.7, 46.6, 10);
    out := out || 'FAIL reused start photos as end photos' || E'\n';
  exception when others then out := out || 'PASS start photos cannot be reused for the end' || E'\n'; end;
  insert into storage.objects (bucket_id, name, owner, owner_id, metadata)
  select 'shift-photos', 'E-001/2026-12-01/end-t/' || s || '.jpg', c1, c1::text, '{"size": 170000}'::jsonb from unnest(array['front','right','back','left']) s;
  ph_end := (select jsonb_agg(jsonb_build_object('side', s, 'path', 'E-001/2026-12-01/end-t/' || s || '.jpg', 'at', now(), 'lat', 24.71, 'lng', 46.67, 'acc', 15))
             from unnest(array['front','right','back','left']) s);
  j := public.courier_shift_end(ph_end, 24.71, 46.67, 15);
  out := out || case when j->>'status' = 'ended' and j->>'ended_at' is not null then 'PASS' else 'FAIL' end || ' shift ended at ' || (j->>'ended_at') || E'\n';
  select count(*) into n from public.shift_photos where kind = 'end';
  out := out || case when n = 4 then 'PASS' else 'FAIL' end || ' 4 end photos saved (' || n || ')' || E'\n';
  select state into err from public.courier_locations where user_id = c1;
  out := out || case when err = 'off' then 'PASS' else 'FAIL' end || ' location off after the shift (' || err || ')' || E'\n';
  b := public.courier_location_ping(24.7, 46.6, 10);
  out := out || case when b = false then 'PASS' else 'FAIL' end || ' no points stored after the shift' || E'\n';
  j := public.courier_shift_current();
  out := out || case when j is null then 'PASS' else 'FAIL' end || ' no active shift after ending' || E'\n';

  perform set_config('role', 'postgres', true);
  perform set_config('test.out', out, true);
end $$;
select current_setting('test.out') as results;
rollback;
