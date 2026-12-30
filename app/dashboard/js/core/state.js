/* oceanrise · Supabase connection
   Put this file next to oceanrise-v5.html.
   This is the public (anon) key: safe in the browser because every table is protected by row level security.
   Never put the service_role / secret key here. */
window.OR_CONFIG = {
  url: 'https://cvldaddhjgaaqkacdfpe.supabase.co',
  /* public half of the Web Push key (safe to publish); the private half is kept only in Supabase */
  vapidPublicKey: 'BM9N50e4-J7UnClGkuSBDTvQT2qTNBymTlm3KKLEAtqeQWlbCWzdSYh-nauV-xHf5atvw7b2CPyNAJBWSsU7r6w',
  anonKey: 'sb_publishable_0zb_UzC0JYKDWDP0fPgLWQ_4h4PHctW'
};
var OR_CONFIG = window.OR_CONFIG;
/* the same icon in the browser tab, set once */
{ const fav = document.createElement('link'); fav.rel = 'icon'; fav.type = 'image/png'; fav.href = LOGO_SRC; document.head.appendChild(fav); }

'use strict';
/* ================= core: utils · i18n · state ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
let _todayStr = '', _todayDay = 0, _todayStart = 0, _todayEnd = 0;
let _daysCache = Object.create(null), _daysCacheSize = 0;
function _syncToday() {
  const now = Date.now();
  if (now >= _todayStart && now < _todayEnd) return;
  const d = new Date(now);
  const y = d.getFullYear(), m = d.getMonth(), day = d.getDate();
  const str = `${y}-${pad(m + 1)}-${pad(day)}`;
  _todayStart = new Date(y, m, day).getTime();
  _todayEnd = Math.min(now + 60000, new Date(y, m, day + 1).getTime());
  if (str !== _todayStr) {
    _todayStr = str;
    _todayDay = Date.UTC(y, m, day) / 864e5;
    _daysCache = Object.create(null);
    _daysCacheSize = 0;
  }
}
function _isoDay(s) {
  if (typeof s === 'string' && s.length === 10 && s.charCodeAt(4) === 45 && s.charCodeAt(7) === 45) {
    const y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
    if (y === y && m >= 1 && m <= 12 && d >= 1 && d <= 31) return Date.UTC(y, m - 1, d) / 864e5;
  }
  return NaN;
}
const today = () => { _syncToday(); return _todayStr; };
const pdate = s => new Date(s + 'T00:00:00');
const daysUntil = s => {
  if (!s) return null;
  _syncToday();
  const cached = _daysCache[s];
  if (cached !== undefined) return cached;
  const day = _isoDay(s);
  const res = day === day ? Math.round(day - _todayDay) : Math.round((pdate(s) - pdate(_todayStr)) / 864e5);
  if (_daysCacheSize < 4096) { _daysCache[s] = res; _daysCacheSize++; }
  return res;
};
const daysBetween = (a, b) => {
  const da = _isoDay(a), db = _isoDay(b);
  return da === da && db === db ? Math.round(db - da) + 1 : Math.round((pdate(b) - pdate(a)) / 864e5) + 1;
};
const addMonths = (s, m) => {
  const base = s && s >= today() ? s : today();
  const d = pdate(base), day = d.getDate();
  d.setMonth(d.getMonth() + Number(m));
  if (d.getDate() < day) d.setDate(0);
  return iso(d);
};
const nf = n => Number(n || 0).toLocaleString('en-US');
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

/* ---------- prefs ---------- */
function pref(k, d) { try { return localStorage.getItem('or5_' + k) || d; } catch (e) { return d; } }
function setPref(k, v) { try { localStorage.setItem('or5_' + k, v); } catch (e) {} }
let LANG = pref('lang', 'en') === 'ar' ? 'ar' : 'en';
let THEME = pref('theme', 'dark') === 'light' ? 'light' : 'dark';
const locale = () => (LANG === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB');
const _dtfCache = Object.create(null);
const _fmtDateCache = Object.create(null);
const fmtDate = s => {
  if (!s) return '—';
  const loc = locale();
  let bucket = _fmtDateCache[loc];
  if (!bucket) bucket = _fmtDateCache[loc] = { m: Object.create(null), n: 0 };
  const hit = bucket.m[s];
  if (hit !== undefined) return hit;
  let fmt = _dtfCache[loc];
  if (!fmt) fmt = _dtfCache[loc] = new Intl.DateTimeFormat(loc, { day: '2-digit', month: 'short', year: 'numeric' });
  let dt;
  if (typeof s === 'string' && s.length === 10 && s.charCodeAt(4) === 45 && s.charCodeAt(7) === 45) {
    const y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
    dt = (y === y && m >= 1 && m <= 12 && d >= 1 && d <= 31) ? new Date(y, m - 1, d) : pdate(s);
  } else dt = pdate(s);
  const out = fmt.format(dt);
  if (bucket.n < 4096) { bucket.m[s] = out; bucket.n++; }
  return out;
};

/* ---------- i18n ---------- */
function t(key, vars) {
  let s = DICT[LANG][key];
  if (s === undefined) s = DICT.en[key] ?? key;
  if (vars) for (const k in vars) s = s.split('{' + k + '}').join(vars[k]);
  return s;
}

/* ---------- state ---------- */
const PAGES = ['overview', 'people', 'fleet', 'ops', 'licenses', 'approvals', 'finance', 'reports', 'attendance', 'alerts', 'portal', 'users', 'settings'];
const ROLES = ['ceo', 'hr_manager', 'hr_officer', 'gov_relations', 'ops_manager', 'ops_supervisor', 'fleet_manager', 'fleet_supervisor', 'finance_manager', 'accountant', 'cashier', 'employee', 'courier', 'technician'];
/* technician: maintenance technician (employee number M-…); works in the mobile app like the couriers */
const FIELD_ROLES = ['employee', 'courier', 'technician'];
const isField = u => FIELD_ROLES.includes((u || {}).role);
const MANAGER_ROLES = ['hr_manager', 'ops_manager', 'fleet_manager', 'finance_manager'];
const LEVELS = ['none', 'view', 'edit', 'approve', 'full'];
const RANK = { none: 0, view: 1, edit: 2, approve: 3, full: 4 };
const seedUsers = () => [
  { id: 'U-1', name: '', email: 'ceo@oceanrise3pl.com', role: 'ceo', status: 'active', empId: '' },
  { id: 'U-2', name: '', email: 'hr@oceanrise3pl.com', role: 'hr_manager', status: 'active', empId: '' },
  { id: 'U-3', name: '', email: 'ops@oceanrise3pl.com', role: 'ops_manager', status: 'active', empId: '' },
  { id: 'U-4', name: '', email: 'fleet@oceanrise3pl.com', role: 'fleet_manager', status: 'active', empId: '' },
  { id: 'U-5', name: '', email: 'courier@oceanrise3pl.com', role: 'courier', status: 'active', empId: '' },
  { id: 'U-6', name: '', email: 'finance@oceanrise3pl.com', role: 'finance_manager', status: 'active', empId: '' }
];
/* the permission matrix of the permissions document (k=full a=approve t=edit e=view) */
const seedPerms = () => ({
  ceo: { overview: 'full', people: 'full', fleet: 'full', ops: 'full', licenses: 'full', approvals: 'full', finance: 'full', attendance: 'full', reports: 'full', alerts: 'full', portal: 'edit', users: 'full', settings: 'full' },
  hr_manager: { overview: 'view', people: 'full', fleet: 'none', ops: 'none', licenses: 'view', approvals: 'approve', finance: 'none', attendance: 'full', reports: 'view', alerts: 'view', portal: 'edit', users: 'none', settings: 'none' },
  hr_officer: { overview: 'none', people: 'edit', fleet: 'none', ops: 'none', licenses: 'none', approvals: 'view', finance: 'none', attendance: 'edit', reports: 'view', alerts: 'view', portal: 'edit', users: 'none', settings: 'none' },
  gov_relations: { overview: 'none', people: 'none', fleet: 'none', ops: 'none', licenses: 'none', approvals: 'none', finance: 'none', attendance: 'none', reports: 'view', alerts: 'view', portal: 'edit', users: 'none', settings: 'none' },
  ops_manager: { overview: 'view', people: 'none', fleet: 'view', ops: 'full', licenses: 'none', approvals: 'approve', finance: 'none', attendance: 'none', reports: 'full', alerts: 'edit', portal: 'edit', users: 'none', settings: 'none' },
  ops_supervisor: { overview: 'none', people: 'none', fleet: 'none', ops: 'view', licenses: 'none', approvals: 'none', finance: 'none', attendance: 'none', reports: 'view', alerts: 'view', portal: 'edit', users: 'none', settings: 'none' },
  fleet_manager: { overview: 'none', people: 'none', fleet: 'full', ops: 'none', licenses: 'none', approvals: 'approve', finance: 'none', attendance: 'none', reports: 'full', alerts: 'view', portal: 'edit', users: 'none', settings: 'none' },
  fleet_supervisor: { overview: 'none', people: 'none', fleet: 'edit', ops: 'none', licenses: 'none', approvals: 'none', finance: 'none', attendance: 'none', reports: 'view', alerts: 'view', portal: 'edit', users: 'none', settings: 'none' },
  finance_manager: { overview: 'none', people: 'none', fleet: 'none', ops: 'none', licenses: 'none', approvals: 'approve', finance: 'full', attendance: 'none', reports: 'full', alerts: 'view', portal: 'edit', users: 'none', settings: 'none' },
  accountant: { overview: 'none', people: 'none', fleet: 'none', ops: 'none', licenses: 'none', approvals: 'view', finance: 'edit', attendance: 'none', reports: 'edit', alerts: 'view', portal: 'edit', users: 'none', settings: 'none' },
  cashier: { overview: 'none', people: 'none', fleet: 'none', ops: 'none', licenses: 'none', approvals: 'view', finance: 'edit', attendance: 'none', reports: 'view', alerts: 'none', portal: 'edit', users: 'none', settings: 'none' },
  employee: { overview: 'none', people: 'none', fleet: 'none', ops: 'none', licenses: 'none', approvals: 'edit', finance: 'none', attendance: 'none', reports: 'none', alerts: 'view', portal: 'edit', users: 'none', settings: 'none' },
  courier: { overview: 'none', people: 'none', fleet: 'none', ops: 'none', licenses: 'none', approvals: 'none', finance: 'none', attendance: 'none', reports: 'none', alerts: 'view', portal: 'edit', users: 'none', settings: 'none' },
  technician: { overview: 'none', people: 'none', fleet: 'view', ops: 'none', licenses: 'none', approvals: 'none', finance: 'none', attendance: 'none', reports: 'none', alerts: 'view', portal: 'edit', users: 'none', settings: 'none' }
});
const defaults = () => ({
  employees: [], vehicles: [], licenses: [], requests: [], maint: [], ops: null, target: 300, rates: { order: 8, km: 1.15, vat: 15 },
  limits: { finance_manager: 20000, hr_manager: 5000, ops_manager: 5000, fleet_manager: 5000 }, grants: [], users: seedUsers(), perms: seedPerms(), seq: { emp: 0, veh: 0, lic: 0, req: 0, mnt: 0, usr: 6 }
});
/* older saved data: fill in the Finance role and page, and the rates */
function fillPerms(p) { const s = seedPerms(), o = {}; ROLES.forEach(r => { o[r] = Object.assign({}, s[r], (p || {})[r]); }); return o; }
function fixDB(d) {
  d.perms = fillPerms(d.perms); d.rates = Object.assign({ order: 8, km: 1.15, vat: 15 }, d.rates || {});
  d.limits = d.limits || defaults().limits; d.grants = d.grants || [];
  if (!d.users.some(u => u.role === 'finance_manager')) { d.users.push(seedUsers()[5]); d.seq.usr = Math.max(d.seq.usr || 0, 6); }
  return d;
}
const DBKEY = 'or5_db';
function loadDB() {
  try { const r = localStorage.getItem(DBKEY); if (r) return fixDB(Object.assign(defaults(), JSON.parse(r))); } catch (e) {}
  return defaults();
}
let DB = loadDB();
const _idx = Object.create(null);
let _luArr = null, _luLen = -1, _luMap = null;
function clearLookupCache() {
  for (const k in _idx) delete _idx[k];
  _luArr = null; _luLen = -1; _luMap = null;
}
function _byId(tbl, id) {
  if (!id) return undefined;
  const arr = DB[tbl];
  if (!arr || !arr.length) return undefined;
  let ent = _idx[tbl];
  if (!ent || ent.arr !== arr || ent.len !== arr.length) {
    const map = new Map();
    for (let i = 0; i < arr.length; i++) { const o = arr[i]; if (o && o.id != null) map.set(o.id, o); }
    ent = _idx[tbl] = { arr, len: arr.length, map };
  }
  const hit = ent.map.get(id);
  if (hit !== undefined) return hit.id === id ? hit : arr.find(o => o && o.id === id);
  return undefined;
}
const SRV = { on: false, token: '', rev: 0, t: null, inflight: false, dirty: false, me: null, stamp: null };
function save() { clearLookupCache(); if (SRV.on) { queuePush(); return; } try { localStorage.setItem(DBKEY, JSON.stringify(DB)); } catch (e) { toast(t('toast.storage'), 'bad'); } }
function nextId(kind, prefix, w = 3) { DB.seq[kind] = (DB.seq[kind] || 0) + 1; return prefix + String(DB.seq[kind]).padStart(w, '0'); }

let CUR = pref('user', 'U-1');
const user = () => { const u = _byId('users', CUR); return (u && u.status === 'active') ? u : (DB.users.find(x => x.status === 'active') || DB.users[0]); };
const userName = u => u.name || t('role.' + u.role);
/* the role's level, raised by any active temporary permission */
const lvl = p => {
  const u = user();
  let m = (DB.perms[u.role] || {})[p] || 'none';
  const grants = DB.grants;
  if (grants && grants.length) {
    const td = today(), uid = u.id;
    for (let i = 0; i < grants.length; i++) {
      const g = grants[i];
      if (g.user_id === uid && g.page === p && g.starts <= td && td <= g.ends && RANK[g.level] > RANK[m]) m = g.level;
    }
  }
  return m;
};
/* a courier is an account whose role is "courier"; office staff with the "employee" role are not couriers */
const isCourier = u => (u || {}).role === 'courier';
const canView = p => (p === 'corr' ? canCorr() : p === 'attendance' ? canAtt() : lvl(p) !== 'none');
const canEdit = p => RANK[lvl(p)] >= 2;
const canApprove = p => RANK[lvl(p)] >= 3;
const canFull = p => lvl(p) === 'full';
const firstPage = () => PAGES.find(canView) || 'portal';
const myEmp = () => { const u = user(); return (u && _byId('employees', u.empId)) || null; };

/* ---------- domain helpers ---------- */
const initials = n => { const w = String(n || '?').trim().split(/\s+/); return (w[0][0] + (w[1] ? w[1][0] : '')).toUpperCase(); };
const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const avatarStyle = s => { const h = hue(s); return `background:linear-gradient(135deg,hsl(${h} 78% 58%),hsl(${(h + 48) % 360} 76% 46%))`; };
const avatar = (n, cls = '') => `<span class="avatar ${cls}" style="${avatarStyle(n)}">${esc(initials(n))}</span>`;

const DOC_KINDS = { iqama: 'iqamaExpiry', ajeer: 'ajeerExpiry', driver: 'driverExpiry' };
const VDOC_KINDS = { registration: 'registrationExpiry', inspection: 'inspectionExpiry', opcard: 'opCardExpiry' };
function leaveUsed(e) {
  if (!e || !e.id) return 0;
  const reqs = DB.requests;
  if (_luMap === null || _luArr !== reqs || _luLen !== reqs.length) {
    const m = Object.create(null);
    for (let i = 0; i < reqs.length; i++) {
      const r = reqs[i];
      if (r && r.type === 'leave' && r.status === 'approved' && r.leaveKind === 'annual' && r.empId) {
        m[r.empId] = (m[r.empId] || 0) + Number(r.days || 0);
      }
    }
    _luArr = reqs; _luLen = reqs.length; _luMap = m;
  }
  return _luMap[e.id] || 0;
}
const leaveBalance = e => Math.max(0, Number(e.annual ?? 21) - leaveUsed(e));

function collectAlerts() {
  const out = [];
  const push = (page, who, docKey, date, ref) => { const d = daysUntil(date); if (d !== null && d <= 60) out.push({ page, who, doc: docKey, date, days: d, ref }); };
  (couriersOnly() ? courierEmps() : DB.employees).forEach(e => {
    if (!isSaudi(e)) push('people', e.name, 'doc.iqama', e.iqamaExpiry, e.id);
    if (e.ajeerExpiry) push('people', e.name, 'doc.ajeer', e.ajeerExpiry, e.id);
    if (e.driverExpiry) push('people', e.name, 'doc.driver', e.driverExpiry, e.id);
  });
  DB.vehicles.forEach(v => {
    const nm = `${v.type || t('veh.vehicle')} · ${v.plate || v.id}`;
    push('fleet', nm, 'doc.registration', v.registrationExpiry, v.id);
    push('fleet', nm, 'doc.inspection', v.inspectionExpiry, v.id);
    if (v.opCardExpiry) push('fleet', nm, 'doc.opcard', v.opCardExpiry, v.id);
  });
  DB.licenses.forEach(l => push('licenses', l.name, 'doc.license', l.expiry, l.id));
  return out.sort((a, b) => a.days - b.days);
}
function stats() {
  const emps = DB.employees, vehs = DB.vehicles, lics = DB.licenses;
  const cOnly = typeof couriersOnly === 'function' && couriersOnly();
  let couriers = 0, ready = 0, tracked = 0, healthy = 0, soon = 0, expired = 0, alerts = 0;
  const track = (date, countAlert) => {
    if (!date) return;
    const n = daysUntil(date);
    tracked++;
    if (n > 30) healthy++;
    else {
      if (n < 0) expired++;
      else if (n <= 30) soon++;
      if (countAlert && n !== null && n <= 30) alerts++;
    }
  };
  for (let i = 0; i < emps.length; i++) {
    const e = emps[i];
    const isOp = e.dept === 'operations';
    if (isOp) couriers++;
    const ca = !cOnly || isOp;
    if (!isSaudi(e)) track(e.iqamaExpiry, ca);
    if (e.ajeerExpiry) track(e.ajeerExpiry, ca);
    if (e.driverExpiry) track(e.driverExpiry, ca);
  }
  for (let i = 0; i < vehs.length; i++) {
    const v = vehs[i];
    if (v.status === 'ready') ready++;
    track(v.registrationExpiry, true);
    track(v.inspectionExpiry, true);
    if (v.opCardExpiry) track(v.opCardExpiry, true);
  }
  for (let i = 0; i < lics.length; i++) track(lics[i].expiry, true);
  let pending = 0, openTasks = 0, doneTasks = 0;
  const reqs = DB.requests;
  for (let i = 0; i < reqs.length; i++) {
    const r = reqs[i];
    if (r.status === 'pending') pending++;
    else if (r.type === 'task') {
      if (r.status === 'in_progress') openTasks++;
      else if (r.status === 'done' && !r.seen) doneTasks++;
    }
  }
  let openMaint = 0, maintReq = 0;
  const mnts = DB.maint;
  for (let i = 0; i < mnts.length; i++) {
    const st = mnts[i].status;
    if (st === 'open' || st === 'purchased') openMaint++;
    else if (st === 'requested') maintReq++;
  }
  const ep = execPerf(), totalOrders = ep.orders, ach = ep.monAch;
  return {
    emps: emps.length, couriers, vehs: vehs.length, ready,
    readyPct: vehs.length ? ready / vehs.length : null,
    compPct: tracked ? healthy / tracked : null,
    tracked, healthy, soon, expired, totalOrders, ach, dayAch: ep.dayAch, perf: ep,
    pending, openTasks, doneTasks, alerts, openMaint, maintReq,
    notices: typeof noticeList === 'function' ? noticeList().length : 0
  };
}
