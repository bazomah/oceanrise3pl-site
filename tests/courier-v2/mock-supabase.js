/* test-only stand-in for supabase-js: records every call in window.__calls */
(() => {
  const cfg = window.__MOCK || {};
  const calls = (window.__calls = []);
  const db = {
    profiles: [cfg.profile || { id: 'u-1', name: 'مندوب تجريبي', role: 'courier', status: 'active', emp_id: 'TEST-01', username: 'test-01', must_change: false }],
    employees: [{ id: 'TEST-01', data: { id: 'TEST-01', name: 'مندوب تجريبي', nameEn: 'Test Courier', job: 'مندوب توصيل', annual: 21, vehicleId: cfg.noVehicle ? '' : 'TV-01', iqamaExpiry: '2026-12-10', driverExpiry: '2026-11-20' } }],
    vehicles: [{ id: 'TV-01', data: { id: 'TV-01', type: 'هايلكس', plate: 'TEST 123', registrationExpiry: '2027-06-01', inspectionExpiry: '2026-12-25' } }],
    requests: [
      { id: 'REQ-0001', created_at: '2026-11-01', data: { id: 'REQ-0001', type: 'leave', status: 'approved', leaveKind: 'annual', days: 3, empId: 'TEST-01', date: '2026-11-01', fromDate: '2026-11-05', to: '2026-11-07', details: 'إجازة', workflow: [{ role: 'hrm', status: 'done', at: '2026-11-02' }] } },
      { id: 'REQ-0002', created_at: '2026-11-20', data: { id: 'REQ-0002', type: 'advance', status: 'approved', amount: 500, empId: 'TEST-01', date: '2026-11-20', details: 'سلفة', pay: { status: 'sent', method: 'transfer' }, workflow: [{ role: 'ceo', status: 'done', at: '2026-11-21' }, { role: 'fim', status: 'done', at: '2026-11-22' }] } },
      ...(cfg.notice ? [{ id: 'REQ-0007', created_at: '2026-12-01', data: { id: 'REQ-0007', type: 'notice', status: 'approved', noticeKind: 'warning', deduct: 300, empId: 'TEST-01', subjectName: 'مندوب تجريبي', from: 'مدير الموارد البشرية', date: '2026-12-01', details: 'غياب متكرر', detailsEn: 'Repeated absence', ded: { status: 'due', amount: 300, at: '2026-12-02' },
        workflow: [{ role: 'hrx', status: 'done', by: 'مدير الموارد البشرية', at: '2026-12-01' }, { role: 'ceo', status: 'done', by: 'المدير التنفيذي', at: '2026-12-02' }] } }] : []),
      ...(cfg.custody ? [{ id: 'REQ-0009', created_at: '2026-12-03', data: { id: 'REQ-0009', type: 'custody', status: 'approved', amount: 400, empId: 'TEST-01', date: '2026-12-03', details: 'عهدة مشتريات', pay: { status: 'done', method: 'cash', amount: 400, voucher: { no: 'RV-00003', status: 'issued' } }, workflow: [{ role: 'ceo', status: 'done' }, { role: 'fim', status: 'done' }] } }] : []),
    ],
    maint: cfg.maint || [],
    queue: cfg.queue || [],
    accidents: cfg.accidents || [],
    notification_recipients: [
      ...(cfg.notes || []),
      { notification_id: 'n1', read_at: null, created_at: new Date().toISOString(), notifications: { id: '11111111-1111-1111-1111-111111111111', title: 'حدّث موقعك · Update your location', body: '🏆 لم يصلنا موقعك منذ 35 دقيقة وأنت في الشفت.\n🥇 المركز الأول: 500 ريال\n\n🏆 We have not received your location for 35 minutes.\n🥇 1st Place: SAR 500', kind: 'loc_stale', created_at: new Date().toISOString(), sender_name: 'العمليات' } },
      ...(cfg.notify ? [{ notification_id: 'n3', read_at: null, created_at: new Date().toISOString(), notifications: { id: '33333333-3333-3333-3333-333333333333', title: 'صدر بحقك إشعار خصم', body: 'إشعار خصم بمبلغ 300 ريال من راتبك.\nالسبب: غياب 3 أيام متتالية', kind: 'notice', created_at: new Date().toISOString(), sender_name: 'النظام · System', meta: { ref: 'REQ-0007', title_en: 'A deduction notice was issued to you', body_en: 'A deduction of 300 SAR from your salary.\nReason: Absent 3 days in a row' } } }] : []),
      { notification_id: 'n2', read_at: '2026-11-29T10:00:00Z', created_at: '2026-11-29T09:00:00Z', notifications: { id: '22222222-2222-2222-2222-222222222222', title: 'تعميم', body: 'نص التعميم', kind: 'circular', created_at: '2026-11-29T09:00:00Z', sender_name: 'الإدارة' } }
    ]
  };
  window.__db = db;
  let session = cfg.signedIn ? { access_token: 'a', refresh_token: 'r', user: { id: db.profiles[0].id } } : null;
  let inserts409 = cfg.firstInsertConflict ? 1 : 0;
  let uploadFails = cfg.uploadFails || 0;   // uploads that fail (network) before they start working again
  const shift = { current: cfg.activeShift ? { id: 's1', status: 'active', started_at: new Date(Date.now() - 2 * 3600e3).toISOString(), vehicle_id: 'TV-01', vehicle_label: 'هايلكس · TEST 123', is_test: !!cfg.testShift, ...(cfg.hoursReady ? { ack_at: cfg.acked ? new Date().toISOString() : null } : {}) } : null };
  const ok = data => ({ data, error: null });
  const notFound = () => ({ data: null, error: { code: 'PGRST202', message: 'Could not find the function' } });

  function query(table) {
    const st = { table, op: 'select', filters: [], row: null, single: false };
    const q = {
      select() { return q; }, eq(k, v) { st.filters.push([k, v]); return q; }, in() { return q; }, order() { return q; }, limit() { return q; }, range() { return q; },
      single() { st.single = true; return q; }, maybeSingle() { st.single = true; return q; },
      insert(row) { st.op = 'insert'; st.row = row; return q; },
      update(row) { st.op = 'update'; st.row = row; return q; },
      then(res, rej) { return Promise.resolve(run()).then(res, rej); }
    };
    function run() {
      calls.push({ kind: 'from', table, op: st.op, row: st.row, filters: st.filters });
      if (st.op === 'insert') {
        if (inserts409 > 0) { inserts409--; return { data: null, error: { code: '23505', message: 'duplicate' } }; }
        const r = Array.isArray(st.row) ? st.row[0] : st.row;
        const data = { ...r.data, workflow: [{ role: 'hrm', status: 'current' }] };
        db[table].unshift({ id: r.id, data, created_at: new Date().toISOString() });
        return ok([{ id: r.id, data }]);
      }
      if (st.op === 'update') {
        const id = (st.filters.find(f => f[0] === 'id') || [])[1];
        const rec = db[table].find(x => x.id === id); if (rec) rec.data = st.row.data;
        return ok(rec ? [{ id }] : []);
      }
      let rows = db[table] || [];
      if (table === 'profiles') { rows = rows.filter(r => !st.filters.length || r.id === st.filters[0][1]); return st.single ? ok(rows[0]) : ok(rows); }
      if (table === 'employees') rows = rows.filter(r => st.filters.every(([k, v]) => r[k] === v));
      if (st.single) { const id = (st.filters.find(f => f[0] === 'id') || [])[1]; return ok(rows.find(r => r.id === id) || null); }
      return ok(rows);
    }
    return q;
  }
  const client = {
    auth: {
      async getSession() { return { data: { session } }; },
      async setSession(t) { calls.push({ kind: 'setSession' }); session = { ...t, user: { id: db.profiles[0].id } }; return { data: { session }, error: null }; },
      async signOut() { calls.push({ kind: 'signOut' }); session = null; return { error: null }; },
      onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; }
    },
    from: query,
    async rpc(name, args) {
      calls.push({ kind: 'rpc', name, args });
      if (name === 'data_stamp') return ok(42);
      if (name === 'hs_summary') return ok({ riders: cfg.noPerf ? [] : [{ rider: '9', completed: 412, notified: 430, accepted: 418, declined: 12, actual_h: 186.5, lost_h: 4 }] });
      if (name === 'notif_mark_read') { db.notification_recipients.forEach(r => { if (args.p_ids.includes(r.notifications.id)) r.read_at = new Date().toISOString(); }); return ok(args.p_ids.length); }
      if (name === 'push_subscribe' || name === 'push_unsubscribe') return ok(true);
      /* finance functions (v22): the server does the change */
      if (name === 'fin_ack') { const r = db.requests.find(x => x.id === args.p_id); r.data.pay = { ...r.data.pay, status: 'done', voucher: { no: 'RV-00009', status: 'issued' } }; if (r.data.type === 'advance') r.data.ded = { status: 'due', amount: r.data.amount, kind: 'advance' }; return ok(r.data.pay); }
      if (name === 'fin_clear_submit') { const r = db.requests.find(x => x.id === args.p_id); r.data.clear = { status: 'review', spent: args.p_spent, files: args.p_files }; return ok(r.data.clear); }
      /* fleet (v38) */
      if (cfg.fleetReady && name === 'courier_fault_report') {
        if (!args.p_issue) return { data: null, error: { code: '22023', message: 'issue required' } };
        const id = 'M-' + String(100 + db.maint.length).padStart(3, '0');
        const me = db.profiles[0];
        const d = { id, kind: args.p_kind, cat: args.p_cat, issue: args.p_issue, vehicleId: args.p_vehicle, plate: 'TEST 123', priority: args.p_kind === 'breakdown' ? 'high' : 'medium', rank: args.p_kind === 'breakdown' ? 2 : 3,
          status: 'open', stage: 'new', source: 'app', opened: '2026-12-18', by: 'مندوب تجريبي', byUser: me.id, empId: me.emp_id, files: args.p_files, reportedAt: new Date().toISOString(),
          loc: args.p_lat == null ? null : { lat: args.p_lat, lng: args.p_lng, acc: args.p_acc, at: new Date().toISOString() }, timeline: [{ at: new Date().toISOString(), ev: 'reported', by: 'مندوب تجريبي' }] };
        db.maint.unshift({ id, data: d, created_at: new Date().toISOString() });
        return ok(d);
      }
      if (cfg.accReady && name === 'courier_accident_report') {
        const p = args.p, me = db.profiles[0];
        const sides = (p.photos || []).map(x => x.side);
        if (!['front', 'back', 'right', 'left'].every(s => sides.includes(s))) return { data: null, error: { code: '22023', message: 'four photos required' } };
        const id = 'A-' + String(1 + db.accidents.length).padStart(3, '0');
        const d = { id, kind: 'accident', rank: 1, status: 'open', stage: 'new', opened: '2026-12-18', reportedAt: new Date().toISOString(), by: 'مندوب تجريبي', byUser: me.id, empId: me.emp_id,
          vehicleId: p.vehicleId, plate: 'TEST 123', injury: p.injury, injuryNote: p.injuryNote, damage: { zones: p.zones, severity: p.severity, drivable: p.drivable },
          how: { type: p.how, parties: p.parties, otherPlate: p.otherPlate }, desc: p.desc, photos: p.photos, extra: p.extra,
          loc: p.lat == null ? null : { lat: p.lat, lng: p.lng, acc: p.acc }, timeline: [{ at: new Date().toISOString(), ev: 'reported' }] };
        db.accidents.unshift({ id, data: d, created_at: new Date().toISOString() });
        return ok(d);
      }
      if (cfg.accReady && name.startsWith('acc_')) {
        const me = db.profiles[0];
        if (me.role !== 'technician') return { data: null, error: { code: '42501', message: 'not allowed' } };
        const m = db.queue.find(x => x.id === args.p_id); if (!m) return { data: null, error: { code: 'P0002', message: 'not found' } };
        const ev = e => { m.timeline = [...(m.timeline || []), { at: new Date().toISOString(), ev: e, by: 'فني تجريبي' }]; };
        if (name === 'acc_enroute') { Object.assign(m, { stage: 'enroute', tech: { uid: me.id, name: 'فني تجريبي' } }); ev('enroute'); return ok({ ...m }); }
        if (name === 'acc_arrived') { m.stage = 'arrived'; ev('arrived'); return ok({ ...m }); }
        if (name === 'acc_triage') {
          if (m.stage !== 'arrived') return { data: null, error: { code: '22023', message: 'wrong step' } };
          if (!args.p_corrected || !args.p_notes) return { data: null, error: { code: '22023', message: 'required' } };
          Object.assign(m, { stage: 'fleet', tri: { corrected: args.p_corrected, drivable: args.p_drivable, tow: args.p_tow, notes: args.p_notes, photos: args.p_photos } }); ev('referred'); return ok({ ...m });
        }
      }
      if (cfg.fleetReady && name.startsWith('tech_')) {
        const me = db.profiles[0];
        if (me.role !== 'technician') return { data: null, error: { code: '42501', message: 'not allowed' } };
        const tme = { uid: me.id, name: 'فني تجريبي', empId: me.emp_id };
        const ev = (d, e, x) => { d.timeline = [...(d.timeline || []), { at: new Date().toISOString(), ev: e, by: tme.name, ...(x || {}) }]; return d; };
        const Q = db.queue;
        if (name === 'tech_queue') return ok(Q.filter(m => ['requested', 'open', 'purchased'].includes(m.status) && (m.kind !== 'accident' || ['new', 'enroute', 'arrived'].includes(m.stage))).sort((a, b) => a.rank - b.rank));
        const m = Q.find(x => x.id === args.p_id);
        if (name === 'tech_service') {
          const d = { id: 'M-9' + Q.length, kind: 'service', cat: args.p_type, issue: 'صيانة', vehicleId: args.p_vehicle, plate: 'TEST 123', rank: 4, status: args.p_done ? 'closed' : 'open', stage: args.p_done ? 'done' : 'work', opened: '2026-12-18', tech: tme, byUser: me.id, km: args.p_km, files: args.p_files, note: args.p_notes };
          ev(d, args.p_done ? 'service' : 'service_open'); Q.push(d); return ok(d);
        }
        if (!m) return { data: null, error: { code: 'P0002', message: 'not found' } };
        if (m.tech && m.tech.uid !== me.id) return { data: null, error: { code: '22023', message: 'taken' } };
        if (name === 'tech_enroute') { Object.assign(m, { stage: 'enroute', tech: tme }); ev(m, 'enroute'); return ok({ ...m }); }
        if (name === 'tech_arrived') { if (m.stage !== 'enroute') return { data: null, error: { code: '22023', message: 'wrong step' } }; m.stage = 'arrived'; ev(m, 'arrived'); return ok({ ...m }); }
        if (name === 'tech_inspect') {
          const sides = (args.p_photos || []).map(x => x.side);
          if (!['front', 'back', 'right', 'left'].every(s => sides.includes(s))) return { data: null, error: { code: '22023', message: 'four photos required' } };
          Object.assign(m, { tech: m.tech || tme, inspect: { photos: args.p_photos, fault: args.p_fault, action: args.p_action, part: args.p_part, notes: args.p_notes }, stage: args.p_action === 'fixed' ? 'done' : args.p_action, files: [...(m.files || []), ...args.p_photos] });
          if (args.p_action === 'fixed') m.status = 'closed';
          ev(m, 'inspected', { action: args.p_action }); return ok({ ...m });
        }
        if (name === 'tech_finish') { Object.assign(m, { stage: 'done', status: 'closed', finish: { notes: args.p_notes } }); ev(m, 'finished'); return ok({ ...m }); }
      }
      if (!cfg.backendReady && name.startsWith('courier_')) return notFound();
      if (name === 'courier_shift_current') return ok(shift.current);
      if (name === 'courier_hotspots') return cfg.hotErr ? { data: null, error: { message: 'x' } } : ok(cfg.hot || { band: 'lunch', test: false, spots: [] });
      if (name === 'courier_shift_start') {
        if (cfg.startError) return { data: null, error: { code: '22023', message: cfg.startError } };
        if (args.p_lat == null) return { data: null, error: { code: '22023', message: 'location required' } };
        shift.current = { id: 's1', status: 'active', started_at: new Date().toISOString(), vehicle_id: 'TV-01', vehicle_label: 'هايلكس · TEST 123', ...(cfg.hoursReady ? { ack_at: null } : {}) }; return ok(shift.current);
      }
      if (name === 'courier_shift_ack') { if (!cfg.hoursReady) return notFound(); if (shift.current) shift.current.ack_at = new Date().toISOString(); return ok(!!shift.current); }
      if (name === 'courier_shift_end') { shift.current = null; return ok({ status: 'ended' }); }
      if (name === 'courier_location_ping' || name === 'courier_location_state' || name === 'courier_app_report') return ok(true);
      if (name === 'courier_track_token') return ok(shift.current ? 'f'.repeat(48) : null);
      if (name === 'courier_vehicle_free') return ok(!cfg.vehicleBusy);
      if (name === 'courier_top3') return ok({ day: '2026-12-01', list: [{ rank: 1, name: 'فهد' }, { rank: 2, name: 'سالم' }, { rank: 3, name: 'عبدالله' }] });
      return notFound();
    },
    storage: { from(bucket) { return {
      async upload(path, file, o) {
        const rec = { kind: 'upload', bucket, path, type: o && o.contentType, size: file.size, metadata: o && o.metadata, failed: uploadFails > 0 };
        try { const bm = await createImageBitmap(file); rec.w = bm.width; rec.h = bm.height; bm.close(); } catch (e) {}
        calls.push(rec);
        if (uploadFails > 0) { uploadFails--; return { data: null, error: { message: 'Failed to fetch', statusCode: '0' } }; }
        return ok({ path });
      },
      async createSignedUrl(path) { return ok({ signedUrl: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }); }
    }; } }
  };
  window.supabase = { createClient: () => client };
})();
