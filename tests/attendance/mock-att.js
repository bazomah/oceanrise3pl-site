/* In-memory stand-in for the attendance functions of the database (v19), for the dashboard page test only.
   It follows the same rules in a simplified way; the real rules are tested in sql_att_test.sql against the database. */
(function () {
  const S = window.__AS = { punches: [], adjust: [], audit: [], calls: [], args: [], failNext: 0,
    scheds: [{ id: 1, name: 'الدوام الأساسي', kind: 'normal', active: true }, { id: 2, name: 'دوام رمضان', kind: 'ramadan', active: true }],
    rules: [{ id: 1, schedule_id: 1, valid_from: '2026-01-01', grace_min: 15, early_min: 0, break_min: 60, break_paid: false, days: [0, 1, 2, 3, 4, 5, 6].map(i => (i < 5 ? { work: true, start: '09:00', end: '17:00' } : { work: false })) },
      { id: 2, schedule_id: 2, valid_from: '2026-01-01', grace_min: 15, early_min: 0, break_min: 0, break_paid: false, days: [0, 1, 2, 3, 4, 5, 6].map(i => (i < 5 ? { work: true, start: '10:00', end: '16:00' } : { work: false })) }],
    assign: [{ id: 1, emp_id: 'E-S1', schedule_id: 1, ramadan_schedule_id: null, valid_from: '2026-11-01' }, { id: 2, emp_id: 'E-H1', schedule_id: 1, ramadan_schedule_id: null, valid_from: '2026-11-01' }],
    cal: [], settings: { location: 'off', ot_min: 15, absent_after_min: 60, ramadan_schedule: 2 },
    emps: { 'E-S1': { name: 'فهد سالم', job: 'مشرف عمليات', dept: 'العمليات' }, 'E-H1': { name: 'سارة الأحمد', job: 'مدير الموارد البشرية', dept: 'الموارد البشرية' }, 'E-X1': { name: 'موظف بلا حساب', job: 'محاسب', dept: 'المالية' } },
    flags: {} };
  const P = window.__PEOPLE = [
    { id: 'u-ceo', name: 'المدير التنفيذي', role: 'ceo', emp: '' }, { id: 'u-hr', name: 'سارة الأحمد', role: 'hr_manager', emp: 'E-H1' },
    { id: 'u-sup', name: 'فهد سالم', role: 'ops_supervisor', emp: 'E-S1' }, { id: 'u-fin', name: 'مدير المالية', role: 'finance_manager', emp: '' },
    { id: 'u-cour', name: 'مندوب', role: 'courier', emp: 'E-001' }
  ];
  /* the server clock; the test moves it */
  window.__NOW = '2026-12-03T05:58:00Z';   /* Thursday 08:58 in Riyadh */
  const now = () => new Date(window.__NOW);
  const rDate = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(d);
  const today = () => rDate(now());
  const me = () => window.__ME;
  const myEmp = () => (me().role !== 'courier' && S.emps[me().emp] ? me().emp : null);
  const LV = { ceo: 'full', hr_manager: 'full', hr_officer: 'edit' }, RK = { none: 0, view: 1, edit: 2, approve: 3, full: 4 };
  const lvl = l => RK[LV[me().role] || 'none'] >= RK[l];
  const tracked = e => P.some(p => p.emp === e && p.role !== 'courier') && (S.flags[e] || {}).tracked !== false;
  const err = (code, message) => ({ data: null, error: { code, message } });
  const ok = data => ({ data, error: null });
  const at = (d, hm) => new Date(`${d}T${hm}:00+03:00`);
  const addDays = (d, k) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
  const dow = d => new Date(d + 'T12:00:00Z').getUTCDay();
  const log = (action, emp, d, data) => S.audit.push({ id: S.audit.length + 1, at: now().toISOString(), actor_name: me().name, action, emp_id: emp, d, data });
  function rule(emp, d) {
    const a = S.assign.filter(x => x.emp_id === emp && x.valid_from <= d).sort((x, y) => (x.valid_from < y.valid_from ? -1 : x.valid_from > y.valid_from ? 1 : x.id - y.id)).pop(); if (!a) return null;
    let sid = a.schedule_id;
    if (S.cal.some(c => c.kind === 'ramadan' && !c.cancelled_at && c.d_from <= d && d <= c.d_to) && (S.flags[emp] || {}).ramadan !== false) sid = a.ramadan_schedule_id || S.settings.ramadan_schedule || sid;
    const r = S.rules.filter(x => x.schedule_id === sid && x.valid_from <= d).sort((x, y) => (x.valid_from < y.valid_from ? -1 : 1)).pop(); if (!r) return null;
    const dy = r.days[dow(d)];
    return { schedule_id: sid, rule_id: r.id, name: S.scheds.find(s => s.id === sid).name, work: !!dy.work, start: dy.start, end: dy.end, grace: r.grace_min, early: r.early_min, brk: r.break_min, paid: r.break_paid };
  }
  function compute(emp, d) {
    const r = rule(emp, d), td = today();
    let s0 = null, s1 = null;
    if (r && r.work) { s0 = at(d, r.start); s1 = at(d, r.end); if (s1 <= s0) s1 = new Date(s1.getTime() + 864e5); }
    const ins = [], outs = [], aut = [];
    S.punches.filter(p => p.emp_id === emp && p.work_date === d).sort((a, b) => (a.at < b.at ? -1 : 1)).forEach(p => { if (p.kind === 'in') { ins.push(new Date(p.at)); outs.push(null); aut.push(false); } else { const k = ins.length - 1; if (k >= 0 && (!outs[k] || (aut[k] && !p.auto))) { outs[k] = new Date(p.at); aut[k] = !!p.auto; } } });
    const voided = new Set(S.adjust.filter(a => a.kind === 'void').map(a => a.value.id));
    let man = null, adj = false;
    S.adjust.filter(a => a.emp_id === emp && a.d === d && a.kind !== 'void' && !voided.has(a.id)).sort((a, b) => ({ set_in: 1, set_out: 2, status: 3 }[a.kind] - { set_in: 1, set_out: 2, status: 3 }[b.kind]) || a.id - b.id).forEach(a => {
      adj = true;
      if (a.kind === 'set_in') { if (ins.length) ins[0] = new Date(a.value.at); else { ins.push(new Date(a.value.at)); outs.push(null); } }
      else if (a.kind === 'set_out') { if (ins.length) { outs[ins.length - 1] = new Date(a.value.at); aut[ins.length - 1] = false; } }
      else man = a.value.status === 'clear' ? null : a.value.status;
    });
    let worked = 0; ins.forEach((x, i) => { if (outs[i] && outs[i] > x) worked += Math.round((outs[i] - x) / 6e4); });
    const n = ins.length, f_in = n ? ins[0] : null, l_out = n ? outs[n - 1] : null, open = n > 0 && !outs[n - 1];
    let net = worked; if (r && !r.paid && worked >= 300) net = Math.max(0, worked - r.brk);
    const expd = s0 ? Math.max(0, Math.round((s1 - s0) / 6e4) - (r.paid ? 0 : r.brk)) : 0;
    const hol = S.cal.find(c => c.kind === 'holiday' && !c.cancelled_at && c.d_from <= d && d <= c.d_to);
    let st;
    if (man) st = man; else if (hol) st = 'holiday'; else if (!r) st = n ? 'present' : 'unscheduled'; else if (!s0) st = 'rest'; else if (n) st = 'present';
    else if (d < td || now() > new Date(s1.getTime() + S.settings.absent_after_min * 6e4)) st = 'absent'; else st = 'pending';
    let late = 0, early = 0, ot = 0;
    if (st === 'present' && s0) {
      if (f_in > new Date(s0.getTime() + r.grace * 6e4)) late = Math.round((f_in - s0) / 6e4);
      if (l_out && l_out < new Date(s1.getTime() - r.early * 6e4)) early = Math.round((s1 - l_out) / 6e4);
      if (net - expd >= S.settings.ot_min) ot = net - expd;
    } else if (st === 'holiday' || st === 'rest') ot = net;
    const miss = open && (d < td || (s1 && now() > new Date(s1.getTime() + 4 * 36e5)));
    return { emp_id: emp, d, status: st, sched: r, first_in: f_in && f_in.toISOString(), last_out: l_out && l_out.toISOString(), worked_min: net, expected_min: expd, late_min: late, early_min: early, ot_min: ot,
      open: open && !miss, missing_out: miss, leave_kind: null, holiday: hol ? hol.name : null, adjusted: adj, final: d < td, auto_out: n > 0 && !!outs[n - 1] && !!aut[n - 1] };
  }
  /* the server's 5-minute job (att_autoclose): still checked in after the shift ended -> automatic out at the end time */
  S.autoclose = () => {
    let k = 0;
    [...new Set(S.punches.map(p => p.emp_id))].forEach(e => {
      const x = S.punches.filter(p => p.emp_id === e).slice(-1)[0]; if (!x || x.kind !== 'in') return;
      const r = rule(e, x.work_date); if (!r || !r.work) return;
      const s0 = at(x.work_date, r.start); let s1 = at(x.work_date, r.end); if (s1 <= s0) s1 = new Date(s1.getTime() + 864e5);
      if (now() < s1 || new Date(x.at) >= s1) return;
      S.punches.push({ id: S.punches.length + 1, emp_id: e, user_id: x.user_id, kind: 'out', at: s1.toISOString(), work_date: x.work_date, loc: 'off', device: 'auto', auto: true }); k++;
    });
    return k;
  };
  const reason = s => String(s || '').trim().length >= 3;
  const R = {
    data_stamp: () => ok('x'),
    corr_me: () => ok({ ok: false }),
    att_me: () => {
      if (me().role === 'courier') return ok({ ok: false });
      const e = myEmp(), tr = !!e && tracked(e);
      const last = e ? S.punches.filter(p => p.emp_id === e).slice(-1)[0] : null;
      const open = last && last.kind === 'in' && now() - new Date(last.at) < 16 * 36e5 ? last : null;
      const auto = last && last.kind === 'out' && last.auto && now() - new Date(last.at) < 16 * 36e5 ? last : null;
      return ok({ ok: true, emp: e ? { id: e, ...S.emps[e] } : null, linked: !!e, tracked: tr, today: today(), day: tr ? compute(e, today()) : null, open, auto, rule: e ? rule(e, today()) : null,
        view: lvl('view'), edit: lvl('edit'), full: lvl('full'), location: S.settings.location, now: now().toISOString() });
    },
    att_punch: ({ p_kind, p }) => {
      const e = myEmp(); if (!e || me().role === 'courier') return err('42501', 'not allowed');
      if (!tracked(e)) return err('22023', 'not_tracked');
      const dup = p.idem && S.punches.find(x => x.user_id === me().id && x.idem === p.idem);
      if (dup) return ok({ punch: dup, day: compute(e, dup.work_date), repeat: true });
      const last = S.punches.filter(x => x.emp_id === e).slice(-1)[0];
      const age = last ? now() - new Date(last.at) : Infinity;
      if (p_kind === 'in' && last && last.kind === 'in' && age < 16 * 36e5) return err('22023', 'open');
      if (p_kind === 'out' && (!last || (last.kind === 'out' && !last.auto))) return err('22023', 'not_open');
      if (p_kind === 'out' && age >= 16 * 36e5) return err('22023', 'stale');
      if (last && age < 6e4) return err('22023', 'too_soon');
      const loc = S.settings.location === 'off' ? 'off' : p.loc || 'unavailable';
      const x = { id: S.punches.length + 1, emp_id: e, user_id: me().id, kind: p_kind, at: now().toISOString(), work_date: p_kind === 'out' ? last.work_date : today(), client_at: p.client_at,
        skew_s: p.client_at ? Math.round((now() - new Date(p.client_at)) / 1000) : null, lat: loc === 'ok' ? p.lat : null, lng: loc === 'ok' ? p.lng : null, acc: loc === 'ok' ? Math.round(p.acc) : null, loc,
        ip: '203.0.113.7', ua: navigator.userAgent, device: p.device, idem: p.idem };
      S.punches.push(x);
      return ok({ punch: x, day: compute(e, x.work_date) });
    },
    att_month: ({ p_emp, p_month }) => {
      const e = p_emp || myEmp(); if (!(e === myEmp() || lvl('view'))) return err('42501', 'not allowed');
      const m1 = p_month.slice(0, 7) + '-01', days = [];
      for (let d = m1; d.slice(0, 7) === m1.slice(0, 7) && d <= today(); d = addDays(d, 1)) days.push(compute(e, d));
      return ok({ emp: e, month: m1, days, punches: S.punches.filter(p => p.emp_id === e && p.work_date.startsWith(m1.slice(0, 7))), adjust: S.adjust.filter(a => a.emp_id === e && a.d.startsWith(m1.slice(0, 7))) });
    },
    att_day: ({ p_emp, p_d }) => {
      const e = p_emp || myEmp(); if (!(e === myEmp() || lvl('view'))) return err('42501', 'not allowed');
      return ok({ emp: { id: e, ...S.emps[e] }, day: compute(e, p_d), own: e === myEmp(), punches: S.punches.filter(p => p.emp_id === e && p.work_date === p_d), adjust: S.adjust.filter(a => a.emp_id === e && a.d === p_d) });
    },
    att_board: ({ p_d }) => {
      if (!lvl('view')) return err('42501', 'not allowed');
      return ok({ d: p_d, rows: Object.keys(S.emps).filter(tracked).map(e => ({ emp_id: e, ...S.emps[e], day: compute(e, p_d) })) });
    },
    att_people: () => {
      if (!lvl('view')) return err('42501', 'not allowed');
      return ok(Object.keys(S.emps).map(e => ({ emp_id: e, ...S.emps[e], linked: P.some(p => p.emp === e && p.role !== 'courier'), courier: false, tracked: (S.flags[e] || {}).tracked !== false, ramadan: (S.flags[e] || {}).ramadan !== false,
        assign: S.assign.filter(a => a.emp_id === e && a.valid_from <= today()).slice(-1)[0] || null, next: S.assign.filter(a => a.emp_id === e && a.valid_from > today())[0] || null })));
    },
    att_adjust_add: ({ p_emp, p_d, p_kind, p_value, p_reason }) => {
      if (!lvl('edit')) return err('42501', 'not allowed');
      if (p_emp === myEmp() && me().role !== 'ceo') return err('42501', 'own record');
      if (!reason(p_reason)) return err('22023', 'reason');
      const before = compute(p_emp, p_d);
      const a = { id: S.adjust.length + 1, emp_id: p_emp, d: p_d, kind: p_kind, value: p_kind === 'status' ? { status: p_value.status } : { at: new Date(p_value.at).toISOString() }, before, reason: p_reason.trim(), by_name: me().name, at: now().toISOString() };
      S.adjust.push(a); log('adjust', p_emp, p_d, { reason: a.reason, kind: p_kind, value: a.value });
      return ok({ adjust: a, day: compute(p_emp, p_d) });
    },
    att_adjust_void: ({ p_id, p_reason }) => {
      if (!lvl('edit')) return err('42501', 'not allowed');
      const a = S.adjust.find(x => x.id === p_id && x.kind !== 'void'); if (!a) return err('22023', 'not found');
      if (S.adjust.some(x => x.kind === 'void' && x.value.id === p_id)) return err('22023', 'already');
      if (!reason(p_reason)) return err('22023', 'reason');
      const v = { id: S.adjust.length + 1, emp_id: a.emp_id, d: a.d, kind: 'void', value: { id: p_id }, reason: p_reason.trim(), by_name: me().name, at: now().toISOString() };
      S.adjust.push(v); log('void', a.emp_id, a.d, { reason: v.reason });
      return ok({ adjust: v, day: compute(a.emp_id, a.d) });
    },
    att_schedule_save: ({ p_id, p }) => {
      if (!lvl('full')) return err('42501', 'not allowed');
      if (!p.name || p.name.trim().length < 2) return err('22023', 'name');
      let s = p_id ? S.scheds.find(x => x.id === p_id) : null;
      if (!s) { s = { id: S.scheds.length + 1, name: p.name, kind: p.kind || 'normal', active: true }; S.scheds.push(s); } else { s.name = p.name; s.active = p.active !== false; }
      S.rules = S.rules.filter(r => !(r.schedule_id === s.id && r.valid_from === p.valid_from));
      const r = { id: S.rules.length + 10, schedule_id: s.id, valid_from: p.valid_from, grace_min: p.grace_min, early_min: p.early_min, break_min: p.break_min, break_paid: p.break_paid, days: p.days };
      S.rules.push(r); log(p_id ? 'schedule_change' : 'schedule_new', null, p.valid_from, {});
      return ok({ schedule: s, rule: r });
    },
    att_assign_set: ({ p_emp, p_schedule, p_ramadan, p_from, p_reason }) => {
      if (!lvl('full')) return err('42501', 'not allowed');
      const a = { id: S.assign.length + 1, emp_id: p_emp, schedule_id: p_schedule, ramadan_schedule_id: p_ramadan, valid_from: p_from, reason: p_reason };
      S.assign.push(a); log('assign', p_emp, p_from, {}); return ok(a);
    },
    att_emp_set: ({ p_emp, p_ramadan, p_tracked }) => { if (!lvl('full')) return err('42501', 'not allowed'); S.flags[p_emp] = { ramadan: p_ramadan, tracked: p_tracked }; log('employee_flags', p_emp, null, {}); return ok(S.flags[p_emp]); },
    att_calendar_add: ({ p_kind, p_name, p_from, p_to }) => {
      if (!lvl('full')) return err('42501', 'not allowed');
      const c = { id: S.cal.length + 1, kind: p_kind, name: p_name, d_from: p_from, d_to: p_to, cancelled_at: null, cancel_reason: null }; S.cal.push(c); log('calendar_add', null, p_from, {}); return ok(c);
    },
    att_calendar_cancel: ({ p_id, p_reason }) => {
      if (!lvl('full')) return err('42501', 'not allowed'); if (!reason(p_reason)) return err('22023', 'reason');
      const c = S.cal.find(x => x.id === p_id); c.cancelled_at = now().toISOString(); c.cancel_reason = p_reason; log('calendar_cancel', null, c.d_from, {}); return ok(c);
    },
    att_setting_set: ({ p_key, p_value }) => { if (!lvl('full')) return err('42501', 'not allowed'); S.settings[p_key] = p_value; log('setting', null, null, { key: p_key }); return ok(p_value); },
    att_audit_list: () => (lvl('view') ? ok(S.audit.slice().reverse().map(a => ({ id: a.id, at: a.at, actor_name: a.actor_name, action: a.action, emp_id: a.emp_id, emp_name: a.emp_id && S.emps[a.emp_id] ? S.emps[a.emp_id].name : null, d: a.d, reason: (a.data || {}).reason || null }))) : err('42501', 'not allowed')),
    att_audit_check: () => (lvl('view') ? ok(null) : err('42501', 'not allowed'))
  };
  const q = rows => {
    const o = { _r: rows, select() { return o; }, order() { return o; }, limit() { return Promise.resolve(ok(o._r)); }, eq(k, v) { o._r = o._r.filter(x => x[k] === v); return o; },
      then(res, rej) { return Promise.resolve(ok(o._r)).then(res, rej); } };
    return o;
  };
  const staff = () => me().role !== 'courier';
  window.__mockSb = {
    rpc(fn, args) {
      S.calls.push(fn); S.args.push([fn, JSON.parse(JSON.stringify(args || {}))]);
      if (fn === 'att_punch' && S.failNext > 0) { S.failNext--; return Promise.reject(new TypeError('Failed to fetch')); }
      const f = R[fn]; return Promise.resolve(f ? JSON.parse(JSON.stringify(f(args || {}))) : err('PGRST', 'missing ' + fn));
    },
    from(t) {
      if (t === 'att_schedules') return q(staff() ? S.scheds.map(x => ({ ...x })) : []);
      if (t === 'att_rules') return q(staff() ? JSON.parse(JSON.stringify(S.rules)).sort((a, b) => (a.valid_from < b.valid_from ? -1 : 1)) : []);
      if (t === 'att_calendar') return q(staff() ? S.cal.slice().reverse().map(x => ({ ...x })) : []);
      if (t === 'att_settings') return q(staff() ? Object.entries(S.settings).map(([key, value]) => ({ key, value })) : []);
      return q([]);
    },
    storage: { from() { return { upload() { return Promise.resolve(ok({})); }, createSignedUrl() { return Promise.resolve(ok({ signedUrl: '' })); } }; } },
    auth: { signOut() { return Promise.resolve({}); }, getSession() { return Promise.resolve({ data: { session: { access_token: 't' } } }); } }
  };
})();
