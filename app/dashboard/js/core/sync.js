/* ================= auth · server sync · generated accounts ================= */


/* ---------- Supabase connection ---------- */
const SB_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
let sb = null;
const sbConfig = () => (typeof OR_CONFIG !== 'undefined' && OR_CONFIG && OR_CONFIG.url && OR_CONFIG.anonKey && !/YOUR/i.test(OR_CONFIG.url + OR_CONFIG.anonKey)) ? OR_CONFIG : null;
const SB_SRI = 'sha384-0w2KAL2YHP6wKOkUDzkCDGgVvfmHnj02DHeQ6XcHOgTfFsGyonKOpShMH1x6nk9o';
const loadScript = (src, sri) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; if (sri) { s.integrity = sri; s.crossOrigin = 'anonymous'; } s.onload = res; s.onerror = rej; document.head.appendChild(s); });
async function fn(name, body) {
  let tok = OR_CONFIG.anonKey;
  if (sb) { const { data } = await sb.auth.getSession(); if (data.session) tok = data.session.access_token; }
  const r = await fetch(`${OR_CONFIG.url}/functions/v1/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: OR_CONFIG.anonKey, Authorization: 'Bearer ' + tok }, body: JSON.stringify(body || {}) });
  let data = {}; try { data = await r.json(); } catch (e) {}
  return { ok: r.ok, status: r.status, data };
}

/* ---------- data <-> tables ---------- */
const COLS = { employees: { emp: false }, vehicles: { emp: false }, licenses: { emp: false }, requests: { emp: true }, maint: { emp: true } };
const sig = o => JSON.stringify(o);
const userObj = p => ({ id: p.id, name: p.name, email: p.email, role: p.role, status: p.status, empId: p.emp_id, username: p.username, mustChange: p.must_change });
const userRow = u => ({ name: u.name || '', email: u.email || '', role: u.role, status: u.status, emp_id: u.empId || '' });
const rowOf = (k, o) => ({ id: o.id, data: o, ...(COLS[k].emp ? { emp_id: o.empId || '' } : {}) });
let SNAP = {}, SNAP_AT = {};
function snapshot(atMap, changed) {
  if (!changed || !SNAP.settings) {
    SNAP = { settings: { perms: sig(DB.perms), ops: sig(DB.ops), target: sig(DB.target), rates: sig(DB.rates), limits: sig(DB.limits) }, users: new Map(DB.users.map(u => [u.id, sig(userRow(u))])) };
    for (const k in COLS) SNAP[k] = new Map(DB[k].map(o => [o.id, sig(o)]));
  } else {
    if (changed.has('settings')) SNAP.settings = { perms: sig(DB.perms), ops: sig(DB.ops), target: sig(DB.target), rates: sig(DB.rates), limits: sig(DB.limits) };
    if (changed.has('profiles')) SNAP.users = new Map(DB.users.map(u => [u.id, sig(userRow(u))]));
    for (const k in COLS) if (changed.has(k)) SNAP[k] = new Map(DB[k].map(o => [o.id, sig(o)]));
  }
  if (atMap) SNAP_AT = atMap;
}
function buildDbFromBootstrap(raw) {
  const dd = rows => (rows || []).map(r => ({ ...r.data, id: r.id }));
  const atOf = rows => new Map((rows || []).map(r => [r.id, r.updated_at || null]));
  const db = defaults();
  Object.assign(db, {
    employees: dd(raw.employees),
    vehicles: dd(raw.vehicles),
    licenses: dd(raw.licenses),
    requests: dd(raw.requests),
    maint: dd(raw.maint),
    users: (raw.profiles || []).map(userObj),
    grants: raw.grants || []
  });
  const set = Object.fromEntries((raw.settings || []).map(s => [s.key, s.value]));
  db.limits = set.limits || {};
  if (set.ops === undefined && raw.my_ops) set.ops = raw.my_ops;
  if (set.perms === undefined && raw.my_perms) set.perms = raw.my_perms;
  db.perms = fillPerms(set.perms); db.ops = set.ops ?? null; db.target = set.target ?? 300; db.rates = Object.assign({ order: 8, km: 1.15, vat: 15 }, set.rates || {});
  const num = arr => arr.reduce((m, r) => Math.max(m, parseInt(String(r.id).replace(/\D/g, ''), 10) || 0), 0);
  db.seq = { emp: num(db.employees), veh: num(db.vehicles), lic: num(db.licenses), req: num(db.requests), mnt: num(db.maint), usr: 0 };
  db._at = { employees: atOf(raw.employees), vehicles: atOf(raw.vehicles), licenses: atOf(raw.licenses), requests: atOf(raw.requests), maint: atOf(raw.maint) };
  return db;
}
async function fetchBootstrap(accessToken) {
  try {
    if (accessToken) {
      const r = await fetch(`${OR_CONFIG.url}/rest/v1/rpc/dashboard_bootstrap`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: OR_CONFIG.anonKey, Authorization: 'Bearer ' + accessToken },
        body: '{}'
      });
      if (!r.ok) return null;
      const d = await r.json().catch(() => null);
      return d && typeof d === 'object' ? d : null;
    }
    const r = await sb.rpc('dashboard_bootstrap');
    return !r.error && r.data && typeof r.data === 'object' ? r.data : null;
  } catch (e) { return null; }
}
async function fetchAll(changed) {
  const want = k => !changed || changed.has(k);
  const rd = async tbl => { const r = await sb.from(tbl).select('*').order('created_at', { ascending: true }).order('id', { ascending: true }).range(0, 9999); if (r.error) throw r.error; return r.data; };
  const rdEmp = async () => { const r = await sb.rpc('employees_directory').range(0, 9999); return !r.error && Array.isArray(r.data) ? r.data : rd('employees'); };
  const [emps, vehs, lics, reqs, mnts, sets, profs, gr] = await Promise.all([
    want('employees') ? rdEmp() : null,
    want('vehicles') ? rd('vehicles') : null,
    want('licenses') ? rd('licenses') : null,
    want('requests') ? rd('requests') : null,
    want('maint') ? rd('maint') : null,
    want('settings') ? sb.from('settings').select('*').then(r => { if (r.error) throw r.error; return r.data; }) : null,
    want('profiles') ? sb.from('profiles').select('*').then(r => { if (r.error) throw r.error; return r.data; }) : null,
    want('grants') ? sb.from('perm_grants').select('*').order('id', { ascending: true }).then(r => (r.error ? [] : r.data)) : null
  ]);
  const dd = rows => rows.map(r => ({ ...r.data, id: r.id }));
  const atOf = (k, rows) => rows ? new Map(rows.map(r => [r.id, r.updated_at || null])) : new Map(SNAP_AT[k] || []);
  const atMap = { employees: atOf('employees', emps), vehicles: atOf('vehicles', vehs), licenses: atOf('licenses', lics), requests: atOf('requests', reqs), maint: atOf('maint', mnts) };
  const db = defaults();
  Object.assign(db, {
    employees: emps ? dd(emps) : DB.employees.slice(),
    vehicles: vehs ? dd(vehs) : DB.vehicles.slice(),
    licenses: lics ? dd(lics) : DB.licenses.slice(),
    requests: reqs ? dd(reqs) : DB.requests.slice(),
    maint: mnts ? dd(mnts) : DB.maint.slice(),
    users: profs ? profs.map(userObj) : DB.users.slice(),
    grants: gr !== null ? gr : (DB.grants || []).slice()
  });
  if (sets !== null) {
    const set = Object.fromEntries(sets.map(s => [s.key, s.value]));
    db.limits = set.limits || {};
    const meObj = db.users.find(u => u.id === CUR) || null;
    if (set.ops === undefined && isField(meObj)) { const mo = await sb.rpc('my_ops'); if (!mo.error && mo.data) set.ops = mo.data; }
    if (set.perms === undefined) { const mp = await sb.rpc('my_perms'); if (!mp.error && mp.data) set.perms = mp.data; }
    db.perms = fillPerms(set.perms); db.ops = set.ops ?? null; db.target = set.target ?? 300; db.rates = Object.assign({ order: 8, km: 1.15, vat: 15 }, set.rates || {});
  } else {
    db.limits = DB.limits; db.perms = DB.perms; db.ops = DB.ops; db.target = DB.target; db.rates = DB.rates;
  }
  const num = arr => arr.reduce((m, r) => Math.max(m, parseInt(String(r.id).replace(/\D/g, ''), 10) || 0), 0);
  db.seq = { emp: num(db.employees), veh: num(db.vehicles), lic: num(db.licenses), req: num(db.requests), mnt: num(db.maint), usr: 0 };
  db._at = atMap;
  return db;
}
const norm = (db, changed) => {
  if (!changed) return sig([...Object.keys(COLS).map(k => [...db[k]].sort((a, b) => (a.id < b.id ? -1 : 1))), db.perms, db.ops, db.target, db.rates, db.limits, db.grants, [...db.users].sort((a, b) => (a.id < b.id ? -1 : 1)).map(u => ({ ...u, username: u.username, mustChange: undefined }))]);
  const parts = [];
  for (const k in COLS) if (changed.has(k)) parts.push([...db[k]].sort((a, b) => (a.id < b.id ? -1 : 1)));
  if (changed.has('settings')) parts.push(db.perms, db.ops, db.target, db.rates, db.limits);
  if (changed.has('grants')) parts.push(db.grants);
  if (changed.has('profiles')) parts.push([...db.users].sort((a, b) => (a.id < b.id ? -1 : 1)).map(u => ({ ...u, username: u.username, mustChange: undefined })));
  return sig(parts);
};
function adopt(db, changed) { const atMap = db._at; delete db._at; DB = db; SRV.dirty = false; if (typeof clearLookupCache === 'function') clearLookupCache(); snapshot(atMap, changed); }

/* new record numbers: use server-side atomic next_record_id (v45) on clash and update structured foreign references only */
const ID_FMT = { employees: ['emp', 'E-', 3], vehicles: ['veh', 'V-', 3], licenses: ['lic', 'L-', 3], requests: ['req', 'REQ-', 4], maint: ['mnt', 'M-', 3] };
const ID_ALT = { employees: { 'C-': 'empc', 'M-': 'empm' } };   /* couriers C-001 …, maintenance technicians M-001 …: each with its own counter */
function applyIdMap(k, map) {
  const mv = v => (v && map[v] ? map[v] : v);
  for (const o of DB[k] || []) if (map[o.id]) o.id = map[o.id];
  if (k === 'employees') {
    for (const v of DB.vehicles || []) for (const d of v.drivers || []) if (d && map[d.empId]) d.empId = map[d.empId];
    for (const r of DB.requests || []) if (map[r.empId]) r.empId = map[r.empId];
    for (const m of DB.maint || []) if (map[m.empId]) m.empId = map[m.empId];
    for (const u of DB.users || []) if (map[u.empId]) u.empId = map[u.empId];
  } else if (k === 'vehicles') {
    for (const e of DB.employees || []) if (map[e.vehicleId]) e.vehicleId = map[e.vehicleId];
    for (const m of DB.maint || []) if (map[m.vehicleId]) m.vehicleId = map[m.vehicleId];
    for (const r of DB.requests || []) if (map[r.vehicleId]) r.vehicleId = map[r.vehicleId];
  } else if (k === 'maint') {
    for (const r of DB.requests || []) if (map[r.maintId]) r.maintId = map[r.maintId];
  }
  if (typeof clearLookupCache === 'function') clearLookupCache();
  return mv;
}
async function reId(k, rows) {
  const f = ID_FMT[k]; if (!f) return false;
  const fmtOf = id => { const p = (String(id).match(/^[A-Za-z]+-/) || [''])[0]; const alt = (ID_ALT[k] || {})[p]; return alt ? [alt, p, f[2]] : f; };
  const map = {};
  let serverOk = true;
  for (const row of rows) {
    const g = fmtOf(row.id);
    const nid = await sb.rpc('next_record_id', { p_kind: g[0] });
    if (!nid.error && typeof nid.data === 'string' && nid.data) { map[row.id] = nid.data; }
    else { serverOk = false; break; }
  }
  if (!serverOk) {
    const r = await sb.from(k).select('id').range(0, 99999); if (r.error) return false;
    const taken = new Set(r.data.map(x => x.id));
    const num = x => parseInt(String(x.id).replace(/\D/g, ''), 10) || 0;
    [f, ...Object.entries(ID_ALT[k] || {}).map(([p, kind]) => [kind, p, f[2]])].forEach(([kind, p]) => {
      const same = r.data.filter(x => (kind === f[0] ? fmtOf(x.id)[0] === f[0] : String(x.id).startsWith(p)));
      DB.seq[kind] = Math.max(DB.seq[kind] || 0, same.reduce((m, x) => Math.max(m, num(x)), 0));
    });
    for (const row of rows) { if (taken.has(row.id)) { const g = fmtOf(row.id); let n; do { n = nextId(g[0], g[1], g[2]); } while (taken.has(n)); map[row.id] = n; } }
  }
  if (!Object.keys(map).length) return false;
  applyIdMap(k, map);
  return true;
}
function queuePush() { SRV.dirty = true; clearTimeout(SRV.t); SRV.t = setTimeout(pushNow, 250); }
async function pushNow() {
  clearTimeout(SRV.t);
  if (SRV.inflight) { SRV.t = setTimeout(pushNow, 150); return; }
  if (!SRV.dirty) return;
  SRV.dirty = false; SRV.inflight = true; let failed = null;
  try {
    for (const k in COLS) {
      const snap = SNAP[k]; let cur, sigs, ins, up;
      const diff = () => {
        cur = new Map(); sigs = new Map(); ins = []; up = [];
        for (const o of DB[k]) {
          const s = sig(o);
          cur.set(o.id, o);
          sigs.set(o.id, s);
          const prev = snap.get(o.id);
          if (prev === undefined) ins.push(rowOf(k, o));
          else if (prev !== s) up.push(rowOf(k, o));
        }
      };
      diff();
      if (ins.length) {
        let r = await sb.from(k).insert(ins).select('id,data,updated_at');
        /* someone else took the same number: renumber the new records atomically and try once more */
        if (r.error && r.error.code === '23505' && await reId(k, ins)) { diff(); SRV.dirty = true; r = await sb.from(k).insert(ins).select('id,data,updated_at'); }
        if (r.error) throw r.error;
        /* keep the server's copy (it builds approval routes) and record updated_at for optimistic locking */
        const idxById = new Map();
        for (let i = 0; i < DB[k].length; i++) idxById.set(DB[k][i].id, i);
        for (const row of r.data || []) {
          const i = idxById.get(row.id);
          if (i !== undefined) {
            const fresh = { ...row.data, id: row.id };
            DB[k][i] = fresh;
            const fs = sig(fresh);
            cur.set(row.id, fresh);
            sigs.set(row.id, fs);
            snap.set(row.id, fs);
          }
          if (SNAP_AT[k]) SNAP_AT[k].set(row.id, row.updated_at || null);
        }
        if (typeof clearLookupCache === 'function') clearLookupCache();
        up = up.filter(row => { const s = sigs.get(row.id); return s !== undefined && snap.get(row.id) !== s; });
      }
      const del = [];
      for (const id of snap.keys()) if (!cur.has(id)) del.push(id);
      for (const row of up) {
        if (k === 'employees' && !canEdit('people')) {
          const r = await sb.rpc('fleet_set_emp_vehicle', { p_emp: row.id, p_vehicle: (row.data && row.data.vehicleId) || '' });
          if (r.error) throw r.error;
          if (SNAP_AT[k]) SNAP_AT[k].delete(row.id);
          continue;
        }
        const prevAt = SNAP_AT[k] && SNAP_AT[k].get(row.id);
        const patch = { data: row.data, updated_at: new Date().toISOString(), ...(COLS[k].emp ? { emp_id: row.emp_id } : {}) };
        let q = sb.from(k).update(patch).eq('id', row.id);
        if (prevAt) q = q.eq('updated_at', prevAt);
        const r = await q.select('id,updated_at');
        if (r.error) throw r.error;
        if (!r.data || !r.data.length) {
          if (prevAt) {
            const chk = await sb.from(k).select('updated_at').eq('id', row.id).maybeSingle();
            if (!chk.error && chk.data && chk.data.updated_at !== prevAt) throw { code: '23505' };
          }
          throw { code: '42501' };
        }
        if (SNAP_AT[k]) SNAP_AT[k].set(row.id, r.data[0].updated_at || patch.updated_at);
      }
      if (del.length) {
        const r = await sb.from(k).delete().in('id', del).select('id');
        if (r.error) throw r.error;
        if ((r.data || []).length !== del.length) throw { code: '42501' };
        if (SNAP_AT[k]) del.forEach(id => SNAP_AT[k].delete(id));
      }
      SNAP[k] = sigs;
    }
    for (const key of ['perms', 'ops', 'target', 'rates', 'limits']) {
      const s = sig(DB[key]);
      if (s === SNAP.settings[key]) continue;
      if (key === 'ops' && isField(user())) { SNAP.settings[key] = s; continue; }
      const r = await sb.from('settings').upsert({ key, value: DB[key], updated_at: new Date().toISOString() }); if (r.error) throw r.error;
      SNAP.settings[key] = s;
    }
    for (const u of DB.users) {
      const s = sig(userRow(u)), prev = SNAP.users.get(u.id); if (prev === undefined || prev === s) continue;
      if (canEdit('users')) { const r = await sb.from('profiles').update(userRow(u)).eq('id', u.id).select('id'); if (r.error) throw r.error; if (!r.data || !r.data.length) throw { code: '42501' }; }
      SNAP.users.set(u.id, s);
    }
  } catch (e) { failed = e; }
  SRV.inflight = false;
  if (failed) { console.warn('save failed', failed); toast(t(failed.code === '42501' ? 'sync.denied' : failed.code === '23505' ? 'sync.conflict' : 'sync.fail'), 'bad'); await pull(true); }
}
async function flush() { clearTimeout(SRV.t); while (SRV.dirty || SRV.inflight) { if (SRV.dirty && !SRV.inflight) await pushNow(); else await new Promise(r => setTimeout(r, 60)); } }
async function pull(force) {
  if (!sb) return;
  if (!force && typeof navigator !== 'undefined' && navigator.onLine === false) return;
  try {
    const { data } = await sb.auth.getSession(); if (!data.session) { showLogin(); return; }
    if (!force && (SRV.dirty || SRV.inflight)) return;
    /* per-table stamps (v45): fetch only tables whose rows actually changed */
    let changed = null, tst = null, stamp = null;
    const tr = await sb.rpc('data_stamp_tables');
    if (!tr.error && tr.data && typeof tr.data === 'object') {
      tst = tr.data;
      if (!force && SRV.tst) {
        changed = new Set(Object.keys(tst).filter(k => tst[k] !== SRV.tst[k]));
        if (!changed.size) return;
      }
    } else {
      const st = await sb.rpc('data_stamp'); stamp = st.error ? null : st.data;
      if (!force && stamp !== null && stamp === SRV.stamp) return;
    }
    const db = await fetchAll(changed);
    if (!force && (SRV.dirty || SRV.inflight)) return;
    if (tst) SRV.tst = tst; else SRV.stamp = stamp;
    if (!force && norm(db, changed) === norm(DB, changed)) { if (HS.key) render(); return; }
    adopt(db, changed); render();
  } catch (e) {}
}
setInterval(() => { if (SRV.on && sb && SRV.me && !SRV.me.must && !SRV.booting && !MODAL && !document.hidden && !SRV.dirty && !SRV.inflight && (typeof navigator === 'undefined' || navigator.onLine !== false)) pull(false); }, 15000);
let _onlineT = null;
window.addEventListener('online', () => {
  clearTimeout(_onlineT);
  _onlineT = setTimeout(() => {
    _onlineT = null;
    if (SRV.on && sb && SRV.me && !SRV.me.must && !SRV.booting) {
      if (SRV.dirty) pushNow(); else pull(false);
    }
  }, 300);
});
