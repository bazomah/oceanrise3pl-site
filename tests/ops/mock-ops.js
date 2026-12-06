/* In-memory stand-in for the v23 operations functions (hs_summary, hs_ops_meta, ops_today, hs_cash_over, hs_follow_close),
   for the dashboard page test only. The real rules are tested on the database by sql_ops_test.sql. */
(function () {
  const S = window.__OS = { calls: [], closed: {} };
  const P = window.__PEOPLE = [
    { id: 'u-ceo', name: 'المدير التنفيذي', role: 'ceo' }, { id: 'u-om', name: 'مدير العمليات', role: 'ops_manager' },
    { id: 'u-sup', name: 'مشرف العمليات', role: 'ops_supervisor' }, { id: 'u-fin', name: 'مدير المالية', role: 'finance_manager' }
  ];
  const me = () => window.__ME, money = () => ['ceo', 'finance_manager', 'accountant', 'cashier'].includes(me().role);
  const ok = data => ({ data, error: null }), err = (code, message) => ({ data: null, error: { code, message } });
  const R = {
    data_stamp: () => ok(1),
    hs_summary: () => ok({ money: money(), last: { perf: '2026-12-04', quality: '2026-12-03', wallet: '2026-12-04', actions: '2026-12-02' },
      days: [{ d: '2026-12-04', riders: 1, completed: 10 }, { d: '2026-12-03', riders: 1, completed: 20 }],
      riders: [
        { rider: '333', days: 2, completed: 70, notified: 75, accepted: 72, declined: 3, actual_h: 20, planned_h: 20, deduction: 2, stacked: 5, no_shows: 0, lost_h: 0, segment: 'F', wallet: 120, wallet_at: '2026-12-04' },
        { rider: '111', days: 3, completed: 60, notified: 62, accepted: 61, declined: 1, actual_h: 24, planned_h: 24, deduction: 0, stacked: 1, no_shows: 0, lost_h: 0, segment: 'B', km_total: 120, wallet: 900, wallet_at: '2026-12-04', ...(money() ? { km_pay: 100 } : {}) },
        { rider: '555', days: 1, completed: 10, actual_h: 5, planned_h: 7, deduction: 1, stacked: 0, no_shows: 1, lost_h: 2, segment: 'A', wallet: 300, wallet_at: '2026-12-01' }
      ] }),
    hs_ops_meta: () => ok({ money: money(), month_from: '2026-12-01',
      riders: [
        { rider: '111', rank: 1, mtd: 60, mdays: 3, ...(money() ? { rev: 730 } : {}), q: { mon: '2026-12', segment: 'B', dq: 0.9, ontime: 0.92, gross: 100, done: 97, failed: 3 }, qp: { mon: '2026-11', segment: 'A', dq: 0.95, ontime: 0.9, gross: 400, done: 390 } },
        { rider: '333', rank: 2, mtd: 70, mdays: 2, ...(money() ? { rev: 560 } : {}), q: { mon: '2026-12', segment: 'F', dq: 0.7, ontime: 0.8, gross: 10, done: 10 }, qp: { mon: '2026-11', segment: 'F', dq: 0.7, ontime: 0.8, gross: 10, done: 10 } },
        { rider: '555', rank: 3, mtd: 10, mdays: 1, app_h: 7.5, app_days: { '2026-12-04': 7.5 } }
      ],
      viol: [{ r: '555', d: '2026-12-02', k: 'x1', i: 'تأخير في الاستلام', a: 'تنبيه المندوب', ...(S.closed['555|2026-12-02|x1'] || {}) }].sort((a, b) => !!a.closed - !!b.closed) }),
    ops_today: () => ok({ today: '2026-12-05', hs_date: '2026-12-04', now: '2026-12-05T09:00:00Z',
      couriers: [
        { uid: 'c1', emp: 'E-555', name: 'سعيد المندوب', rider: '555', shift: 'active', started: '2026-12-05T05:00:00Z', silent: 45, test: true, loc_at: '2026-12-04T20:00:00Z' },
        { uid: 'c2', emp: 'E-111', name: 'خالد المندوب', rider: '111', leave: true },
        { uid: 'c3', emp: 'E-333', name: 'ماجد المندوب', rider: '333' }
      ],
      hs: [{ rider: '555', no_shows: 1, lost_h: 2, actual_h: 5, planned_h: 7, completed: 10, app_h: 7.5 }, { rider: '111', actual_h: 8, planned_h: 8, completed: 20 }] }),
    hs_cash_over: () => ok([{ rider: '111', wallet: 900, d: '2026-12-04' }]),
    hs_follow_close: ({ p_rider, p_date, p_k, p_note }) => {
      if (me().role !== 'ops_manager') return err('42501', 'only the operations manager closes');
      const key = `${p_rider}|${p_date}|${p_k}`; if (S.closed[key]) return err('22023', 'already closed');
      S.closed[key] = { closed: '2026-12-05T09:10:00Z', by: me().name, note: p_note }; return ok(null);
    },
    hs_rider: () => ok([])
  };
  window.__mockSb = {
    rpc(fn, args) { S.calls.push([fn, JSON.parse(JSON.stringify(args || {}))]); const f = R[fn]; return Promise.resolve(f ? JSON.parse(JSON.stringify(f(args || {}))) : err('PGRST', 'missing ' + fn)); },
    from() { const o = { select() { return o; }, order() { return o; }, eq() { return o; }, limit() { return Promise.resolve(ok([])); }, then(a, b) { return Promise.resolve(ok([])).then(a, b); } }; return o; },
    storage: { from() { return { upload() { return Promise.resolve(ok({})); } }; } },
    auth: { signOut() { return Promise.resolve({}); }, getSession() { return Promise.resolve({ data: { session: { access_token: 't' } } }); } },
    functions: { invoke() { return Promise.resolve(ok({})); } }
  };
})();
