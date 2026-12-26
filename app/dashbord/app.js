/* oceanrise · Supabase connection
   Put this file next to oceanrise-v5.html.
   This is the public (anon) key: safe in the browser because every table is protected by row level security.
   Never put the service_role / secret key here. */
window.OR_CONFIG = {
  url: 'https://cvldaddhjgaaqkacdfpe.supabase.co',
  /* public half of the Web Push key (safe to publish); the private half is kept only in Supabase */
  vapidPublicKey: 'BM9N50e4-J7UnClGkuSBDTvQT2qTNBymTlm3KKLEAtqeQWlbCWzdSYh-nauV-xHf5atvw7b2CPyNAJBWSsU7r6w',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN2bGRhZGRoamdhYXFrYWNkZnBlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU1NTAwNzMsImV4cCI6MjExMTEyNjA3M30.fVPbGFXh0dMEAbhqP_OC3VHj_oJPVP8y35ZBCFKge3w'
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
const today = () => iso(new Date());
const pdate = s => new Date(s + 'T00:00:00');
const daysUntil = s => (s ? Math.round((pdate(s) - pdate(today())) / 864e5) : null);
const daysBetween = (a, b) => Math.round((pdate(b) - pdate(a)) / 864e5) + 1;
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
const fmtDate = s => (s ? new Intl.DateTimeFormat(locale(), { day: '2-digit', month: 'short', year: 'numeric' }).format(pdate(s)) : '—');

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
const SRV = { on: false, token: '', rev: 0, t: null, inflight: false, dirty: false, me: null, stamp: null };
function save() { if (SRV.on) { queuePush(); return; } try { localStorage.setItem(DBKEY, JSON.stringify(DB)); } catch (e) { toast(t('toast.storage'), 'bad'); } }
function nextId(kind, prefix, w = 3) { DB.seq[kind] = (DB.seq[kind] || 0) + 1; return prefix + String(DB.seq[kind]).padStart(w, '0'); }

let CUR = pref('user', 'U-1');
const user = () => DB.users.find(u => u.id === CUR && u.status === 'active') || DB.users.find(u => u.status === 'active') || DB.users[0];
const userName = u => u.name || t('role.' + u.role);
/* the role's level, raised by any active temporary permission */
const lvl = p => { const td = today(); return (DB.grants || []).filter(g => g.user_id === user().id && g.page === p && g.starts <= td && td <= g.ends).reduce((m, g) => (RANK[g.level] > RANK[m] ? g.level : m), (DB.perms[user().role] || {})[p] || 'none'); };
/* a courier is an account whose role is "courier"; office staff with the "employee" role are not couriers */
const isCourier = u => (u || {}).role === 'courier';
const canView = p => (p === 'corr' ? canCorr() : p === 'attendance' ? canAtt() : lvl(p) !== 'none');
const canEdit = p => RANK[lvl(p)] >= 2;
const canApprove = p => RANK[lvl(p)] >= 3;
const canFull = p => lvl(p) === 'full';
const firstPage = () => PAGES.find(canView) || 'portal';
const myEmp = () => { const u = user(); return DB.employees.find(e => e.id === u.empId) || null; };

/* ---------- domain helpers ---------- */
const initials = n => { const w = String(n || '?').trim().split(/\s+/); return (w[0][0] + (w[1] ? w[1][0] : '')).toUpperCase(); };
const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const avatarStyle = s => { const h = hue(s); return `background:linear-gradient(135deg,hsl(${h} 78% 58%),hsl(${(h + 48) % 360} 76% 46%))`; };
const avatar = (n, cls = '') => `<span class="avatar ${cls}" style="${avatarStyle(n)}">${esc(initials(n))}</span>`;

const DOC_KINDS = { iqama: 'iqamaExpiry', ajeer: 'ajeerExpiry', driver: 'driverExpiry' };
const VDOC_KINDS = { registration: 'registrationExpiry', inspection: 'inspectionExpiry', opcard: 'opCardExpiry' };
function leaveUsed(e) {
  return DB.requests.filter(r => r.type === 'leave' && r.empId === e.id && r.status === 'approved' && r.leaveKind === 'annual').reduce((s, r) => s + Number(r.days || 0), 0);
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
  const emps = DB.employees, vehs = DB.vehicles;
  const couriers = emps.filter(e => e.dept === 'operations').length;
  const ready = vehs.filter(v => v.status === 'ready').length;
  const dates = [];
  emps.forEach(e => { if (!isSaudi(e)) dates.push(e.iqamaExpiry); if (e.ajeerExpiry) dates.push(e.ajeerExpiry); if (e.driverExpiry) dates.push(e.driverExpiry); });
  vehs.forEach(v => { dates.push(v.registrationExpiry, v.inspectionExpiry); if (v.opCardExpiry) dates.push(v.opCardExpiry); });
  DB.licenses.forEach(l => dates.push(l.expiry));
  const tracked = dates.filter(Boolean);
  const healthy = tracked.filter(d => daysUntil(d) > 30).length;
  const soon = tracked.filter(d => { const n = daysUntil(d); return n >= 0 && n <= 30; }).length;
  const expired = tracked.filter(d => daysUntil(d) < 0).length;
  const ep = execPerf(), totalOrders = ep.orders, ach = ep.monAch;
  return {
    emps: emps.length, couriers, vehs: vehs.length, ready,
    readyPct: vehs.length ? ready / vehs.length : null,
    compPct: tracked.length ? healthy / tracked.length : null,
    tracked: tracked.length, healthy, soon, expired, totalOrders, ach, dayAch: ep.dayAch, perf: ep,
    pending: DB.requests.filter(r => r.status === 'pending').length,
    openTasks: DB.requests.filter(r => r.type === 'task' && r.status === 'in_progress').length,
    doneTasks: DB.requests.filter(r => r.type === 'task' && r.status === 'done' && !r.seen).length,
    alerts: collectAlerts().filter(a => a.days <= 30).length,
    openMaint: DB.maint.filter(m => ['open', 'purchased'].includes(m.status)).length,
    maintReq: DB.maint.filter(m => m.status === 'requested').length,
    notices: typeof noticeList === 'function' ? noticeList().length : 0
  };
}


/* ================= ui: icons · components · modal · forms · toast · cmdk ================= */
Object.assign(ICONS, {
  'search': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  'anchor': '<path d="M12 22V8M5 12H2a10 10 0 0 0 20 0h-3"/><circle cx="12" cy="5" r="3"/>',
  'waves': '<path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
  'edit': '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  'trash': '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  'trophy': '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-1.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98 1.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  'send': '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  'reply': '<path d="M9 17 4 12l5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  'forward': '<path d="m15 17 5-5-5-5"/><path d="M4 18v-2a4 4 0 0 1 4-4h12"/>',
  'mail': '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'ship': '<path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 .6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.94 5.34 2.81 7.76"/><path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/><path d="M12 10v4M12 2v3"/>',
  'sparkles': '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>',
  'database': '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
  'palette': '<circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.67 1.5-1.5 0-.4-.15-.74-.39-1.04-.23-.29-.38-.63-.38-1.04 0-.83.67-1.5 1.5-1.5H16c3.31 0 6-2.69 6-6 0-4.96-4.48-9-10-9Z"/>',
  'inbox': '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  'link': '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  'check-lg': '<path pathLength="1" d="M20 6 9 17l-5-5"/>'
});
const ic = (n, c = '') => `<span class="ic ${c}" data-i="${n}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg></span>`;

const chip = (txt, tone = '') => `<span class="chip ${tone}">${esc(txt)}</span>`;
function expChip(date) {
  const d = daysUntil(date);
  if (d === null) return chip(t('exp.none'));
  if (d < 0) return chip(t('exp.expired', { n: -d }), 'bad');
  if (d <= 30) return chip(t('exp.left', { n: d }), 'warn');
  return chip(t('exp.valid', { n: d }), 'ok');
}
const expTone = d => (d === null ? 'var(--neu)' : d < 0 ? 'var(--bad)' : d <= 30 ? 'var(--warn)' : 'var(--ok)');
function btn(act, label, o = {}) {
  const data = Object.entries(o.data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ');
  return `<button type="button" class="btn ${o.cls || ''}" data-act="${act}" ${data} ${o.title ? `title="${esc(o.title)}"` : ''}>${o.icon ? ic(o.icon) : ''}${label ? `<span>${esc(label)}</span>` : ''}</button>`;
}
function phead(title, desc, actions = '') {
  return `<div class="phead"><div><h1>${title}</h1>${desc ? `<p>${esc(desc)}</p>` : ''}</div><div class="acts">${actions}</div></div>`;
}
function tabsBar(page, list) {
  const cur = UI.tab[page] || list[0][0];
  return `<div class="tabs">${list.map(([k, label, n]) => `<button class="${cur === k ? 'on' : ''}" data-act="tab" data-page="${page}" data-tab="${k}">${esc(label)}${n !== undefined ? `<span class="n">${n}</span>` : ''}</button>`).join('')}</div>`;
}
function searchBox(page, ph) {
  return `<div class="search">${ic('search')}<input class="in" id="q-${page}" data-search="${page}" placeholder="${esc(ph)}" value="${esc(UI.q[page] || '')}" autocomplete="off"></div>`;
}
/* a request matches by its number (REQ-0005 or just 5), the employee number, the name, the title or the date */
function reqMatch(r, raw) {
  const q = String(raw || '').trim().toLowerCase(); if (!q) return true;
  const e = r.empId ? emp(r.empId) : null, u = r.createdBy ? DB.users.find(z => z.id === r.createdBy) : null;
  if (/^\d+$/.test(q) && Number(String(r.id).replace(/\D/g, '')) === Number(q)) return true;
  return [r.id, r.empId, u && u.empId, r.from, e && e.name, reqTitle(r), r.date].filter(Boolean).join(' ').toLowerCase().includes(q);
}
function dateRange(page) {
  const d = UI.dr[page] || {};
  return `<div class="drange"><label><span>${esc(t('af.from'))}</span><input type="date" class="in" data-drange="${page}" data-k="from" value="${esc(d.from || '')}" max="${esc(d.to || '')}"></label><label><span>${esc(t('af.to'))}</span><input type="date" class="in" data-drange="${page}" data-k="to" value="${esc(d.to || '')}" min="${esc(d.from || '')}"></label>${d.from || d.to ? `<button class="iconbtn sm" data-act="clearRange" data-page="${page}" title="${esc(t('af.clearDates'))}" aria-label="${esc(t('af.clearDates'))}">${ic('x')}</button>` : ''}</div>`;
}
const matchQ = (page, ...fields) => { const q = (UI.q[page] || '').trim().toLowerCase(); return !q || fields.join(' ').toLowerCase().includes(q); };

function ring(p, label, color, dark = true) {
  const has = p !== null && p !== undefined;
  const pct = has ? clamp(p, 0, 1) : 0;
  return `<div class="gauge"><div class="ring"><svg viewBox="0 0 110 110"><circle class="tr" cx="55" cy="55" r="46"/>${has ? `<circle class="vl" cx="55" cy="55" r="46" style="--p:${pct};--c:${color}"/>` : `<circle class="empty" cx="55" cy="55" r="46"/>`}</svg><b>${has ? `<span data-count="${Math.round(p * 100)}">${Math.round(p * 100)}</span><small>%</small>` : '—'}</b></div><span>${esc(label)}</span></div>`;
}
function emptyState(title, text, action = '') {
  return `<div class="empty"><svg viewBox="0 0 260 150" aria-hidden="true">
    <defs><linearGradient id="eg${Math.random().toString(36).slice(2, 6)}" x1="0" x2="1"><stop offset="0" stop-color="#2ee6d6"/><stop offset="1" stop-color="#4d8dff"/></linearGradient></defs>
    <circle class="sun" cx="196" cy="38" r="20" fill="#ffc65c" opacity=".85"/>
    <g class="boat"><path d="M92 82h80l-12 24H106z" fill="#4d8dff"/><path d="M130 82V34l34 40h-34z" fill="#2ee6d6"/><path d="M126 82V46L98 82z" fill="#9b7bff" opacity=".9"/><path d="M130 34v-9" stroke="#8ba3bd" stroke-width="2.5" stroke-linecap="round"/><path d="M130 25l12 4-12 4z" fill="#ff7a6b"/></g>
    <g class="ew1"><path d="M0 112c20 0 20-9 40-9s20 9 40 9 20-9 40-9 20 9 40 9 20-9 40-9 20 9 40 9 20-9 40-9 20 9 40 9v38H0z" fill="#2ee6d6" opacity=".25"/></g>
    <g class="ew2"><path d="M0 124c20 0 20-8 40-8s20 8 40 8 20-8 40-8 20 8 40 8 20-8 40-8 20 8 40 8 20-8 40-8 20 8 40 8v26H0z" fill="#4d8dff" opacity=".35"/></g>
  </svg><h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`;
}
const card = (inner, cls = '') => `<section class="card glass spot ${cls}">${inner}</section>`;
const chead = (title, sub = '', right = '') => `<div class="chead"><div><h3>${esc(title)}</h3>${sub ? `<small>${esc(sub)}</small>` : ''}</div>${right}</div>`;

/* ---------- toast ---------- */
function toast(msg, tone = 'ok') {
  const root = $('#toasts'); if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast ' + tone;
  el.innerHTML = `${ic(tone === 'ok' ? 'circle-check' : tone === 'warn' ? 'alert' : 'alert')}<span>${esc(msg)}</span>`;
  root.appendChild(el);
  while (root.children.length > 3) root.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 420); }, 3600);
}

/* ---------- forms ---------- */
const isLetter = c => /\p{L}/u.test(c), isDigit = c => /[0-9]/.test(c);
function splitPlate(p) { const ch = [...String(p || '').replace(/\s/g, '')]; return { l: ch.filter(isLetter).slice(0, 3), n: ch.filter(isDigit).slice(0, 4) }; }
function plateHTML(p) { const s = splitPlate(p); const c = (a, k) => Array.from({ length: k }, (_, i) => `<b>${esc(a[i] || '·')}</b>`).join(''); return `<span class="plate7" dir="ltr">${c(s.l, 3)}<i></i>${c(s.n, 4)}</span>`; }
function formHTML(fields) {
  return `<div class="fg">${fields.map(f => {
    if (f.section) return `<div class="fsec" ${f.for ? `data-for="${f.for.join(',')}"` : ''}>${f.icon ? `<span class="orb ${f.tone || 't-cy'}">${ic(f.icon)}</span>` : ''}<div><b>${esc(f.section)}</b>${f.desc ? `<small>${esc(f.desc)}</small>` : ''}</div></div>`;
    const v = f.value ?? '';
    const lab = `<label for="f-${f.id}">${esc(f.label)}${f.req ? '<i>*</i>' : ''}</label>`;
    let inp;
    if (f.type === 'files') inp = `<div class="filepick" id="f-${f.id}"><button type="button" class="btn sm" data-act="fpPick" data-id="${f.id}">${ic('paperclip')}${esc(t('file.choose'))}</button><span class="hint">${esc(f.hint || t('file.hint', { n: fileMaxMB() }))}</span><input type="file" multiple hidden accept="${FILE_ACCEPT}" data-fp="${f.id}"><div class="fplist" id="fl-${f.id}"></div></div>`;
    else if (f.type === 'plate') { const sp = splitPlate(v); const cell = (k, i) => `<input class="pc ${k}" maxlength="1" autocomplete="off" autocapitalize="characters" value="${esc((sp[k][i]) || '')}" aria-label="${k === 'l' ? t('veh.plateLetters') : t('veh.plateDigits')} ${i + 1}">`; inp = `<div class="platebox" id="f-${f.id}" dir="ltr">${[0, 1, 2].map(i => cell('l', i)).join('')}<i class="pdiv"></i>${[0, 1, 2, 3].map(i => cell('n', i)).join('')}</div>`; }
    else if (f.type === 'select') inp = `<select class="in" id="f-${f.id}">${f.opts.map(([val, lb]) => `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(lb)}</option>`).join('')}</select>`;
    else if (f.type === 'textarea') inp = `<textarea class="in" id="f-${f.id}" ${f.max ? `maxlength="${f.max}" data-count="${f.max}"` : ''} placeholder="${esc(f.ph || '')}">${esc(v)}</textarea>`;
    else inp = `<input class="in" id="f-${f.id}" type="${f.type || 'text'}" value="${esc(v)}" placeholder="${esc(f.ph || '')}" ${f.max ? `maxlength="${f.max}" data-count="${f.max}"` : ''} ${f.min !== undefined ? `min="${f.min}"` : ''} autocomplete="off">`;
    const extra = f.type === 'files' ? '' : f.max ? `<div class="count" id="c-${f.id}">${String(v).length} / ${f.max}</div>` : f.hint ? `<div class="hint">${esc(f.hint)}</div>` : '';
    return `<div class="fld ${f.wide ? 'wide' : ''}" ${f.for ? `data-for="${f.for.join(',')}"` : ''}>${lab}${inp}${extra}</div>`;
  }).join('')}</div>`;
}
function readForm(fields) {
  const vals = {}; let ok = true;
  fields.forEach(f => {
    if (f.section) return;
    const el = $('#f-' + f.id); if (!el) return;
    const row = el.closest('[data-for]');
    if (row && row.hidden) { vals[f.id] = f.type === 'files' ? [] : ''; return; }
    if (f.type === 'files') {
      const items = (FILEBOX[f.id] || []).map(file => ({ file, kind: f.kind || 'attach' }));
      vals[f.id] = items; el.classList.remove('err'); if (f.req && !items.length) { el.classList.add('err'); ok = false; }
      return;
    }
    if (f.type === 'plate') {
      const l = $$('.pc.l', el).map(i => i.value.trim()), n = $$('.pc.n', el).map(i => i.value.trim());
      const full = l.every(Boolean) && n.every(Boolean);
      vals[f.id] = full ? l.join('') + ' ' + n.join('') : '';
      el.classList.remove('err'); if (f.req && !full) { el.classList.add('err'); ok = false; }
      return;
    }
    const v = el.value.trim();
    vals[f.id] = v;
    el.classList.remove('err');
    if (f.req && !v) { el.classList.add('err'); ok = false; }
  });
  return ok ? vals : null;
}

/* ---------- modal ---------- */
let MODAL = null;
function openModal(cfg) {
  MODAL = cfg; FILEBOX = {};
  const root = $('#modalRoot');
  const hasForm = cfg.fields || cfg.onSubmit;
  root.innerHTML = `<div class="mback" id="mback"><form class="modal ${cfg.size || ''}" id="mform" novalidate role="dialog" aria-modal="true">
    <div class="mhead"><div><h3>${esc(cfg.title)}</h3>${cfg.desc ? `<p>${esc(cfg.desc)}</p>` : ''}</div>${cfg.locked ? '' : `<button type="button" class="iconbtn" data-act="closeModal" aria-label="${esc(t('act.close'))}">${ic('x')}</button>`}</div>
    <div class="mbody">${cfg.pre || ''}${cfg.fields ? formHTML(cfg.fields) : ''}${cfg.body || ''}</div>
    <div class="mfoot">${cfg.extraFoot || ''}${cfg.noCancel ? '' : `<button type="button" class="btn" data-act="closeModal">${esc(cfg.cancel || t('act.cancel'))}</button>`}${hasForm && !cfg.noSubmit ? `<button type="submit" class="btn ${cfg.danger ? 'bad' : 'pri'}">${esc(cfg.submit || t('act.save'))}</button>` : ''}</div>
  </form></div>`;
  const form = $('#mform');
  gateActs(root);
  form.onsubmit = e => {
    e.preventDefault();
    let vals = {};
    if (cfg.fields) { vals = readForm(cfg.fields); if (!vals) { toast(t('err.required'), 'warn'); return; } }
    const res = cfg.onSubmit ? cfg.onSubmit(vals) : true;
    if (typeof res === 'string') { toast(res, 'warn'); return; }
    if (res !== false) closeModal();
  };
  $$('[data-count]', form).forEach(el => { if (el.tagName !== 'BUTTON') el.dispatchEvent(new Event('input')); });
  setTimeout(() => { const f = $('.in', form); if (f && cfg.fields) f.focus(); }, 80);
  cfg.onOpen?.(form);
}
function closeModal() { $('#modalRoot').innerHTML = ''; MODAL = null; FILEBOX = {}; }
/* deleting needs full access and a reason; the reason is saved first so the server can record it */
function delWithReason(text, pick, apply) {
  openModal({ title: t('act.delete'), desc: text, size: 'sm', submit: t('act.delete'), danger: true, fields: [{ id: 'reason', label: t('del.reason'), type: 'textarea', req: true, wide: true, max: 200 }],
    onSubmit: v => { const items = pick(); items.forEach(o => (o._delReason = v.reason)); (async () => { if (SRV.on) { save(); await flush(); if (items.some(o => !o._delReason)) return; } apply(); save(); toast(t('toast.deleted'), 'warn'); render(); })(); return true; } });
}
function confirmBox({ title, text, ok, danger = true, onOk }) {
  openModal({ title, size: 'sm', body: `<p style="margin:0;color:var(--ink2)">${esc(text)}</p>`, submit: ok || t('act.confirm'), danger, onSubmit: () => { onOk(); return true; } });
}

/* ---------- command palette ---------- */
let CMD = { items: [], sel: 0 };
function cmdItems() {
  const items = [];
  PAGES.filter(canView).forEach(p => items.push({ g: t('cmd.pages'), icon: PAGE_ICON[p], label: t('page.' + p), kw: DICT.en['page.' + p] + ' ' + DICT.ar['page.' + p], run: () => go(p) }));
  const A = [];
  if (canEdit('people')) A.push(['user', 'cmd.addEmp', () => A_.addEmp()]);
  if (canEdit('fleet')) A.push(['truck', 'cmd.addVeh', () => A_.addVeh()], ['wrench', 'cmd.newMaint', () => A_.newMaint()]);
  if (canEdit('licenses')) A.push(['shield', 'cmd.addLic', () => A_.addLic()]);
  if (canView('approvals') || canView('portal')) A.push(['send', 'cmd.newReq', () => A_.newReq()]);
  A.push([THEME === 'dark' ? 'sun' : 'moon', 'cmd.theme', () => A_.theme()], ['globe', 'cmd.lang', () => A_.lang()]);
  A.forEach(([i, k, run]) => items.push({ g: t('cmd.actions'), icon: i, label: t(k), kw: DICT.en[k] + ' ' + DICT.ar[k], run }));
  return items;
}
function openCmdk() {
  const root = $('#cmdRoot');
  root.innerHTML = `<div class="mback" id="cback"><div class="cmd glass"><div class="ci">${ic('search')}<input id="cin" placeholder="${esc(t('cmd.ph'))}" autocomplete="off"><kbd>ESC</kbd></div><div class="cl" id="clist"></div></div></div>`;
  CMD.all = cmdItems(); CMD.sel = 0; renderCmd('');
  const i = $('#cin'); i.focus();
  i.oninput = () => { CMD.sel = 0; renderCmd(i.value); };
  i.onkeydown = e => {
    if (e.key === 'ArrowDown') { CMD.sel = Math.min(CMD.items.length - 1, CMD.sel + 1); paintCmd(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { CMD.sel = Math.max(0, CMD.sel - 1); paintCmd(); e.preventDefault(); }
    else if (e.key === 'Enter') { runCmd(CMD.sel); e.preventDefault(); }
  };
}
function renderCmd(q) {
  q = q.trim().toLowerCase();
  CMD.items = CMD.all.filter(i => !q || (i.label + ' ' + i.kw).toLowerCase().includes(q));
  const list = $('#clist');
  if (!CMD.items.length) { list.innerHTML = `<div class="none">${esc(t('cmd.none'))}</div>`; return; }
  let g = '', html = '';
  CMD.items.forEach((it, idx) => {
    if (it.g !== g) { g = it.g; html += `<div class="grp">${esc(g)}</div>`; }
    html += `<button class="it" data-cmd="${idx}">${ic(it.icon)}<span>${esc(it.label)}</span>${idx === 0 ? '<kbd>↵</kbd>' : ''}</button>`;
  });
  list.innerHTML = html; paintCmd();
}
function paintCmd() { $$('#clist .it').forEach((b, i) => b.classList.toggle('sel', i === CMD.sel)); $('#clist .sel')?.scrollIntoView({ block: 'nearest' }); }
function runCmd(i) { const it = CMD.items[i]; if (!it) return; closeCmdk(); setTimeout(it.run, 50); }
function closeCmdk() { $('#cmdRoot').innerHTML = ''; }

/* ================= pages & actions ================= */
const UI = { page: 'overview', tab: {}, q: {}, flt: {}, dr: {} };
const A_ = {};
const PAGE_ICON = { overview: 'layout', people: 'users', fleet: 'truck', ops: 'activity', licenses: 'shield', approvals: 'circle-check', reports: 'chart', attendance: 'clock', alerts: 'bell', portal: 'user-circle', users: 'user-cog', settings: 'settings' };
const TYPE_TONE = { doc_renew: ['id', 't-cy'], supplies: ['package', 't-vi'], parts: ['package', 't-vi'], ops_request: ['clipboard', 't-bl'], custody: ['briefcase', 't-vi'], iqama_renew: ['shield', 't-cy'], license_renew: ['shield', 't-vi'], hire_courier: ['user', 't-gr'], expense: ['receipt', 't-co'], notice: ['bell', 't-co'], leave: ['calendar', 't-cy'], advance: ['receipt', 't-sa'], general: ['file', 't-bl'], task: ['clipboard', 't-vi'], balance: ['calendar-plus', 't-cy'], custody: ['briefcase', 't-vi'], parts: ['package', 't-sa'], custody_maint: ['wallet', 't-co'] };
/* approval routes of the permissions document (the server builds the same route) */
/* approval routes: wfRoute() in the request portal (the server builds the same route, v41) */
const STEP_ROLES = { hrm: ['hr_manager', 'ceo'], hrx: ['hr_manager'], hr: ['hr_manager', 'hr_officer', 'ceo'], ceo: ['ceo'], fim: ['finance_manager', 'ceo'], flm: ['fleet_manager', 'ceo'], opm: ['ops_manager', 'ceo'], ops: ['ops_manager', 'ceo'], fleet: ['fleet_manager', 'ceo'], direct: ['ops_manager', 'fleet_manager', 'ceo'] };
const overLimit = r => { const a = Number(r.amount) || 0, ro = user().role; if (a <= 0 || ro === 'ceo') return false; const l = (DB.limits || {})[ro]; return l === undefined || l === null || a > Number(l); };
const SAR = n => `${typeof n === 'string' ? n : nf(n)} ${t('sar')}`;
const maintOf = id => DB.maint.find(m => m.id === id);
const linkedReqs = m => DB.requests.filter(r => r.maintId === m.id);
const maintLabel = m => { if (!m) return ''; const v = veh(m.vehicleId) || {}; return `${m.id} · ${v.type || ''} ${v.plate || m.plate || ''}`.replace(/\s+/g, ' ').trim(); };
const staffUsers = () => DB.users.filter(u => u.status === 'active' && !isField(u));
const userOpts = () => [['', t('assign.none')], ...staffUsers().map(u => [u.id, `${userName(u)} · ${t('role.' + u.role)}`])];
const DEPTS = ['operations', 'hr', 'fleet', 'admin'];
const EXP_CATS = ['fuel', 'maintenance', 'government', 'rent', 'telecom', 'office', 'transport', 'other'];
const DOC_NO = { iqama: 'iqamaNo', ajeer: 'ajeerNo', driver: 'driverNo' };
const opts = (list, prefix) => list.map(k => [k, t(prefix + k)]);
const empOpts = () => DB.employees.map(e => [e.id, `${e.name} (${e.id})`]);
const vehOpts = () => DB.vehicles.map(v => [v.id, `${v.type || ''} · ${v.plate || v.id}`]);
const veh = id => DB.vehicles.find(v => v.id === id);
const emp = id => DB.employees.find(e => e.id === id);

/* ---------- requests ---------- */
function addRequest(o) {
  /* review steps that belong to the creator's own role are passed; the last step never is */
  const steps = wfRoute(o.type, o.empId, Number(o.amount) || 0); let skip = true;
  let workflow = o.type === 'task' ? [] : steps.map((role, i) => { if (skip && i < steps.length - 1 && STEP_ROLES[role].includes(user().role)) return { role, status: 'done', by: userName(user()), at: today(), note: '', auto: true }; const st = skip ? 'current' : 'pending'; skip = false; return { role, status: st }; });
  if (o.type === 'notice' && user().role === 'ceo') workflow = [{ role: 'ceo', status: 'done', by: userName(user()), at: today(), note: '', auto: true }, { role: 'hrx', status: 'current' }];
  const r = Object.assign({ id: nextId('req', 'REQ-', 4), date: today(), status: 'pending', workflow, createdBy: user().id }, o);
  if (o.type === 'task') r.status = 'in_progress';
  DB.requests.push(r); save(); return r;
}
const curStep = r => (r.workflow || []).find(w => w.status === 'current');
function canAct(r) {
  const c = curStep(r);
  return r.status === 'pending' && c && canApprove('approvals') && r.createdBy !== user().id && ((STEP_ROLES[c.role] || []).includes(user().role) || (r.type !== 'notice' && r.assignedTo === user().id));
}
function advanceReq(id, action, note, opt) {
  const r = DB.requests.find(x => x.id === id); if (!r) return;
  const c = curStep(r); if (!c) return;
  c.by = userName(user()); c.at = today(); c.note = note || '';
  if (action === 'approve' && opt && opt.amount !== undefined) r.amount = opt.amount;
  if (action === 'approve' && !r.workflow.some(w => w.status === 'pending') && overLimit(r)) {
    /* the last approver is above his limit: approved on his side, then the CEO decides */
    c.status = 'done'; r.workflow.push({ role: 'ceo', status: 'current' });
    toast(t('rq.toCeo', { n: SAR((DB.limits || {})[user().role] || 0) }), 'warn'); save(); render(); return;
  }
  if (action === 'approve') {
    c.status = 'done';
    const nx = r.workflow.find(w => w.status === 'pending');
    if (nx) nx.status = 'current';
    else {
      r.status = 'approved'; r.decidedAt = today();
      if (isFinReq(r)) r.pay = { status: 'due', at: today() };
      if (r.type === 'notice' && Number(r.deduct) > 0) r.ded = { status: 'due', amount: Number(r.deduct), at: today() };
      if (r.type === 'leave') { const e = emp(r.empId); if (e) e.lastLeave = r.to; }
      if (r.type === 'balance') { const e = emp(r.empId); if (e) { const n = Number(r.days || 0); e.annual = Number(e.annual ?? 21) + n; (e.balLog = e.balLog || []).push({ date: today(), days: n, reason: r.details || '', by: userName(user()), ref: r.id }); } }
    }
    toast(t('toast.approved'));
  } else { c.status = 'rejected'; r.status = 'rejected'; r.decidedAt = today(); r.note = note; toast(t('toast.rejected'), 'warn'); }
  save(); render();
}
function stepsHTML(steps) {
  return `<div class="steps">${steps.map((s, i) => `${i ? `<span class="conn ${steps[i - 1].st === 'done' ? 'done' : ''}"></span>` : ''}<div class="step ${s.st}"><span class="nd">${s.st === 'done' ? ic('check') : s.st === 'rej' ? ic('x') : s.st === 'cur' ? ic('hourglass') : ''}</span>${esc(s.label)}</div>`).join('')}</div>`;
}
const wfSteps = r => stepsHTML([...(r.workflow || []).map(w => ({ label: t('wf.' + w.role), st: w.status === 'done' ? 'done' : w.status === 'current' ? 'cur' : w.status === 'rejected' ? 'rej' : '' })), ...finSteps(r)]);
function reqTitle(r) {
  if (r.type === 'task') return r.title;
  if (r.type === 'parts' && r.partName) return `${r.partName} × ${r.qty || 1}`;
  if (r.type === 'supplies' && r.itemName) return `${t('rqsvc.sup.' + (r.supplyKind || 'supplies'))}: ${r.itemName} × ${r.qty || 1}`;
  if (r.type === 'doc_renew') return `${r.doc === 'other' && r.docName ? r.docName : t('rqsvc.doc.' + (r.doc || 'other'))} — ${r.subjectName || ''}`;
  return (r.details || t('rtype.' + r.type)).slice(0, 90);
}
function reqMeta(r) {
  const meta = [`${ic('user')}${esc(r.from)}`, `${ic('calendar')}${esc(fmtDate(r.date))}`];
  if (r.type === 'leave') meta.push(`${ic('clock')}${t('req.daysN', { n: r.days })} · ${t('lk.' + r.leaveKind)}`);
  if (r.type === 'balance') meta.push(`${ic('calendar-plus')}+${t('req.daysN', { n: r.days })}`);
  if (r.amount && r.type !== 'leave') meta.push(`${ic('receipt')}${SAR(r.amount)}`);
  if (r.vendor) meta.push(`${ic('package')}${esc(r.vendor)}`);
  if (r.maintId) meta.push(`${ic('wrench')}${esc(maintLabel(maintOf(r.maintId)) || r.maintId)}`);
  if (r.holderName) meta.push(`${ic('briefcase')}${esc(r.holderName)}`);
  if (r.subjectName) meta.push(`${ic('user')}${esc(r.subjectName)}`);
  if (r.refLabel) meta.push(`${ic('shield')}${esc(r.refLabel)}`);
  if (r.count) meta.push(`${ic('users')}${esc(t('hire.countN', { n: r.count }))}`);
  if (r.noticeKind) meta.push(`${ic('bell')}${esc(t('notice.' + noticeKindOf(r)))}${r.deduct ? ' · ' + SAR(r.deduct) : ''}`);
  if (r.priority) meta.push(`${ic('flag')}${esc(t('pr.' + r.priority))}`);
  if (r.vehicleId) { const v = veh(r.vehicleId); meta.push(`${ic('truck')}${esc(v ? `${v.type || ''} ${v.plate || v.id}`.trim() : r.vehicleId)}`); }
  if (r.ded) meta.push(dedChip(r));
  if (r.dept) meta.push(`${ic('layout')}${esc(t('dept.' + r.dept))}`);
  if ((r.files || []).length) meta.push(`${ic('paperclip')}${r.files.length}`);
  if (r.assignedName) meta.push(`${ic('user-check')}${esc(t('assign.to'))}: ${esc(r.assignedName)}`);
  return meta;
}
function reqCard(r) {
  const [i, tone] = TYPE_TONE[r.type] || TYPE_TONE.general;
  const tone2 = r.status === 'approved' || r.status === 'done' ? 'ok' : r.status === 'rejected' ? 'bad' : 'warn';
  const meta = reqMeta(r);
  const acts = [];
  if (canAct(r)) acts.push(btn('quickApprove', t('act.approve'), { cls: 'ok sm', icon: 'check', data: { id: r.id } }));
  if (r.type === 'task' && r.status === 'in_progress' && canEdit('overview')) acts.push(btn('taskDone', t('act.complete'), { cls: 'ok sm', icon: 'check', data: { id: r.id } }));
  acts.push(finBtns(r, true));
  acts.push(btn('reqDetail', t('act.details'), { cls: 'sm', icon: 'file', data: { id: r.id } }), btn('printReq', '', { cls: 'sm', icon: 'printer', title: t('print.form'), data: { id: r.id } }));
  return `<div class="rq card glass spot"><span class="orb ${tone}">${ic(i)}</span><div><div style="display:flex;gap:9px;align-items:center;margin-bottom:6px;flex-wrap:wrap">${chip(t('rtype.' + r.type), 'info nodot')}${chip(t('st.' + r.status), tone2)}${payChip(r)}<span class="mut sm">${esc(r.id)}</span></div><h4>${esc(reqTitle(r))}</h4><div class="meta">${meta.map(m => `<span style="display:inline-flex;gap:6px;align-items:center">${m}</span>`).join('')}</div>${r.workflow.length ? wfSteps(r) : ''}</div><div class="ra">${acts.join('')}</div></div>`;
}
A_.reqDetail = d => {
  const r = DB.requests.find(x => x.id === d.id); if (!r) return;
  const act = canAct(r), canAssign = r.status === 'pending' && r.type !== 'task' && r.type !== 'notice' && (canFull('approvals') || (canApprove('approvals') && !!curStep(r) && (STEP_ROLES[curStep(r).role] || []).includes(user().role)));
  const kv = [[t('req.from'), r.from], [t('req.type'), t('rtype.' + r.type)], [t('req.date'), fmtDate(r.date)], [t('req.status'), t('st.' + r.status)]];
  if (r.type === 'leave') kv.push([t('req.leave'), `${t('lk.' + r.leaveKind)} · ${fmtDate(r.fromDate)} → ${fmtDate(r.to)} (${t('req.daysN', { n: r.days })})`]);
  if (r.type === 'balance') kv.push([t('req.days'), `+${t('req.daysN', { n: r.days })}`]);
  if (r.amount && r.type !== 'leave') kv.push([t('req.amount'), SAR(r.amount)]);
  if (r.maintId) { const m = maintOf(r.maintId); kv.push([t('req.maint'), `${maintLabel(m) || r.maintId}${m ? ' — ' + m.issue : ''}`]); }
  if (r.vendor) kv.push([t('req.vendor'), r.vendor]);
  if (r.holderName) kv.push([t('req.holder'), r.holderName]);
  if (r.category) kv.push([t('exp.cat'), t('ecat.' + r.category)]);
  if (r.type === 'notice') { kv.push([t('req.subject'), `${r.subjectName || '—'} (${r.empId || '—'})`], [t('notice.kind'), t('notice.' + noticeKindOf(r))], [t('notice.deduct'), Number(r.deduct) > 0 ? SAR(r.deduct) : '—']); if (r.violation) kv.push([t('rq.violation'), r.violation]); if (r.issuedBy) kv.push([t('rq.issuedBy'), r.issuedBy]); if (r.ded) kv.push([t('ded.state'), dedChip(r), true]); }
  if (r.type === 'doc_renew') { kv.push([t('rq.doc'), r.doc === 'other' && r.docName ? r.docName : t('rqsvc.doc.' + (r.doc || 'other'))], [t('rq.docFor'), r.subjectName || '—']); if (r.months) kv.push([t('renew.extend'), t('renew.m' + r.months)]); }
  if (r.partName) kv.push([t('rq.partName'), `${r.partName} × ${r.qty || 1}`]);
  if (r.itemName) kv.push([t('rq.item'), `${t('rqsvc.sup.' + (r.supplyKind || 'supplies'))}: ${r.itemName} × ${r.qty || 1}`]);
  if (r.item) kv.push([t('rq.custodyItem'), r.item]);
  if (r.vehicleId) { const v = veh(r.vehicleId); kv.push([t('veh.vehicle'), v ? `${v.type || ''} ${v.plate || v.id}`.trim() : r.vehicleId]); }
  if (r.reason) kv.push([t('rq.need'), r.reason]);
  if (r.priority) kv.push([t('mnt.priority'), t('pr.' + r.priority)]);
  if (r.type === 'expense' && r.dept) kv.push([t('rq.beneficiary'), t('dept.' + r.dept)]);
  if (r.items) kv.push([t('req.items'), `<span style="white-space:pre-line">${esc(r.items)}</span>`, true]);
  if (r.type === 'task' && r.assignee) kv.push([t('task.assignee'), r.assignee]);
  if (r.assignedName) kv.push([t('req.assigned'), r.assignedName]);
  kv.push([t('req.details'), r.type === 'task' ? `${r.title} — ${r.details || ''}` : r.details || '—']);
  if (r.type === 'notice') kv.push([t('notice.reasonEn'), r.detailsEn ? `<span dir="ltr">${esc(r.detailsEn)}</span>` : '—', true]);
  if (r.note) kv.push([t('req.note'), r.note]);
  const hist = (r.workflow || []).filter(w => w.at).map(w => `<div class="kv"><span>${esc(t('wf.' + w.role))} · ${esc(w.by)} · ${esc(fmtDate(w.at))}</span><b>${esc(t('wfs.' + w.status))}${w.note ? ' — ' + esc(w.note) : ''}</b></div>`).join('');
  const alog = (r.assignLog || []).map(l => `<div class="kv"><span>${esc(t('req.assignLog'))} · ${esc(l.by)} · ${esc(fmtDate(l.date))}</span><b>${esc(l.to || t('assign.none'))}</b></div>`).join('');
  openModal({
    title: `${t('req.title')} ${r.id}`, size: 'lg', desc: t('rtype.' + r.type),
    body: kv.map(([k, v, raw]) => `<div class="kv"><span>${esc(k)}</span><b>${raw ? v : esc(v)}</b></div>`).join('') +
      ((r.files || []).length ? `<h4 style="margin:20px 0 2px">${esc(t('req.files'))}</h4>${filesHTML(r.files)}` : '') + payHTML(r) +
      (r.workflow.length ? `<h4 style="margin:20px 0 4px">${esc(t('req.flow'))}</h4>${wfSteps(r)}${hist}${alog}` : '') +
      (canAssign ? `<div class="fld" style="margin-top:18px"><label for="f-assign">${esc(t('assign.to'))}</label><select class="in" id="f-assign">${userOpts().map(([v, l]) => `<option value="${esc(v)}" ${v === (r.assignedTo || '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select><div class="hint">${esc(t('assign.hint'))}</div></div>` : '') +
      (act && ['parts', 'supplies'].includes(r.type) && curStep(r) && curStep(r).role === 'flm' ? `<div class="fld" style="margin-top:18px"><label for="f-cost">${esc(t('rq.setCost'))} (${esc(t('sar'))})</label><input class="in" id="f-cost" type="number" min="0" value="${Number(r.amount) || ''}"><div class="hint">${esc(t('rq.setCostHint'))}</div></div>` : '') +
      (act ? `<div class="fld" style="margin-top:18px"><label for="f-note">${esc(t('req.decision'))}</label><textarea class="in" id="f-note" placeholder="${esc(t('req.decisionPh'))}"></textarea></div>` : ''),
    noSubmit: !act, cancel: t('act.close'), submit: t('act.approve'),
    extraFoot: finBtns(r) + (r.type === 'notice' ? btn('printNotice', t('nf.printAr'), { icon: 'printer', data: { id: r.id, l: 'ar' } }) + btn('printNotice', t('nf.printEn'), { icon: 'printer', data: { id: r.id, l: 'en' } }) : btn('printReq', t('print.form'), { icon: 'printer', data: { id: r.id } })) + (canAssign ? btn('assignReq', t('assign.btn'), { icon: 'user-check', data: { id: r.id } }) : '') + (act ? btn('rejectReq', t('act.reject'), { cls: 'bad', icon: 'x', data: { id: r.id } }) : ''),
    onSubmit: act ? () => { const c = $('#f-cost'); advanceReq(r.id, 'approve', $('#f-note')?.value.trim(), c && c.value !== '' ? { amount: Number(c.value) } : undefined); return true; } : undefined
  });
};
A_.assignReq = d => {
  const r = DB.requests.find(x => x.id === d.id); if (!r) return;
  const id = $('#f-assign')?.value || ''; const u = DB.users.find(x => x.id === id);
  r.assignedTo = id; r.assignedName = u ? userName(u) : '';
  (r.assignLog = r.assignLog || []).push({ date: today(), by: userName(user()), to: r.assignedName });
  save(); closeModal(); toast(t('assign.done')); render();
};
A_.rejectReq = d => {
  const note = $('#f-note')?.value.trim();
  if (!note) { toast(t('err.reason'), 'warn'); $('#f-note')?.classList.add('err'); return; }
  closeModal(); advanceReq(d.id, 'reject', note);
};
A_.quickApprove = d => advanceReq(d.id, 'approve', '');
A_.taskDone = d => { const r = DB.requests.find(x => x.id === d.id); if (r) { r.status = 'done'; r.doneAt = today(); r.seen = false; save(); toast(t('toast.taskDone')); render(); } };
A_.seeTasks = () => { DB.requests.filter(r => r.type === 'task' && r.status === 'done').forEach(r => (r.seen = true)); save(); render(); };

/* who a task can go to: the dashboard staff (by name and role), then the employees (by name and job) */
function taskPeople() {
  const seen = new Set(), out = [['', t('task.pick')]];
  DB.users.filter(u => u.status === 'active' && u.role !== 'courier').forEach(u => { const n = userName(u); if (!seen.has(n)) { seen.add(n); const r = t('role.' + u.role); out.push([n, n === r ? n : `${n} · ${r}`]); } });
  DB.employees.filter(e => e.status !== 'terminated').forEach(e => { if (e.name && !seen.has(e.name)) { seen.add(e.name); out.push([e.name, `${e.name}${e.job ? ' · ' + e.job : ''} (${e.id})`]); } });
  return out;
}
A_.taskOrder = () => openModal({
  title: t('task.new'), desc: t('task.desc'), submit: t('task.issue'),
  fields: [{ id: 'title', label: t('task.title'), req: true, max: 60, wide: true }, { id: 'details', label: t('task.details'), type: 'textarea', max: 250, wide: true }, { id: 'assignee', label: t('task.assignee'), type: 'select', opts: taskPeople(), req: true, wide: true }],
  onSubmit: v => { if (!v.assignee) return t('task.pickErr'); addRequest({ type: 'task', title: v.title, details: v.details, assignee: v.assignee, from: userName(user()) }); toast(t('toast.taskIssued')); render(); }
});
/* ---------- request portal (v41): one form per service, grouped by department ----------
   Every service opens its own form: no list of request types, nothing carried over from another form.
   Who may raise each type and the route of each type are checked again by the database (guard_request_insert, wf_route). */
/* icons used by the portal (added only when missing) */
Object.entries({
  route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  id: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M15 8h2M15 12h2M7 16h10"/>',
  'user-plus': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
  wallet: '<path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4"/><path d="M4 6v12c0 1.1.9 2 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  'calendar-plus': '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M12 14v6M9 17h6"/>'
}).forEach(([k, v]) => { if (!ICONS[k]) ICONS[k] = v; });
const LEAVE_KINDS = ['annual', 'sick', 'emergency', 'marriage', 'newborn', 'bereavement', 'bereavement_sibling', 'hajj', 'maternity', 'exam', 'iddah', 'unpaid'];
const LEAVE_MAX = { marriage: 5, newborn: 3, bereavement: 5, bereavement_sibling: 3, hajj: 15, maternity: 84, iddah: 130 };
const RQ_DOCS = { iqama: 'emp', ajeer: 'emp', driver: 'emp', istimara: 'veh', insurance: 'veh', inspection: 'veh', opcard: 'veh', license: 'lic', other: '' };
const SUPPLY_KINDS = ['supplies', 'equipment', 'tech_need'];
const myRole = () => (user() || {}).role;
const REQ_CAN = {
  leave: () => true, advance: () => true, custody: () => true, general: () => true,
  balance: () => canFull('people'), doc_renew: () => canFull('people'),
  notice: () => canEdit('people') || ['ceo', 'ops_manager', 'fleet_manager', 'finance_manager'].includes(myRole()),
  parts: () => canEdit('fleet') || myRole() === 'technician', supplies: () => canEdit('fleet') || myRole() === 'technician',
  custody_maint: () => canEdit('fleet'), hire_courier: () => canFull('ops'),
  expense: () => ['ceo', 'ops_manager'].includes(myRole()), ops_request: () => ['ceo', 'ops_manager'].includes(myRole())
};
const canRaise = ty => !!(REQ_CAN[ty] && REQ_CAN[ty]());
/* the route the database builds for a new request: the employee's department manager, then the type's own steps */
const DEPT_STEP = { operations: 'opm', fleet: 'flm', hr: 'hrm', admin: 'ceo' };
function wfRoute(ty, empId, amount) {
  const dm = empId ? DEPT_STEP[(emp(empId) || {}).dept] : null;
  const s = { leave: [dm, 'hrm'], advance: [dm, 'fim'], custody: [dm, 'fim'], balance: ['hrm', 'ceo'], doc_renew: Number(amount) > 0 ? ['hrm', 'fim'] : ['hrm', 'ceo'],
    iqama_renew: ['hrm', 'ceo'], license_renew: ['flm'], hire_courier: ['hr', 'ceo'], expense: ['fim'], parts: ['flm', 'fim'], supplies: ['flm', 'fim'],
    custody_maint: ['flm', 'fim'], notice: ['hrx', 'ceo'], ops_request: ['ceo'] }[ty] || ['ceo'];
  return s.filter(Boolean).filter((x, i, a) => i === 0 || a[i - 1] !== x);
}
const routeText = (ty, empId, amount) => wfRoute(ty, empId, amount).map(r => t('wf.' + r)).join(' ← ');
const noticeKindOf = r => r.noticeKind === 'violation' ? 'violation' : (r.noticeKind === 'deduction' || Number(r.deduct) > 0 ? 'deduction' : 'warning');
const docName = r => t('rqdoc.' + (r.doc || 'other'));
const lic = id => (DB.licenses || []).find(l => l.id === id);
const licOpts = () => (DB.licenses || []).map(l => [l.id, l.name || l.type || l.id]);

/* the services of the portal, by department; a group shows only to people who may use at least one of its services */
function svcGroups() {
  const S = (icon, tone, label, act, data) => ({ icon, tone, label, act, data });
  const g = [
    { k: 'emp', icon: 'user', items: [S('calendar', 't-cy', 'svc.leave', 'newReq', { type: 'leave' }), S('receipt', 't-sa', 'svc.advance', 'newReq', { type: 'advance' }),
      S('briefcase', 't-vi', 'svc.custody', 'newReq', { type: 'custody' }), S('file', 't-bl', 'svc.general', 'newReq', { type: 'general' }), S('wrench', 't-co', 'svc.maint', 'portalMaint', {})] },
    { k: 'hr', icon: 'users', items: [S('calendar-plus', 't-cy', 'svc.balance', 'newReq', { type: 'balance' }), ...Object.keys(RQ_DOCS).map(d => S(RQ_DOCS[d] === 'veh' ? 'truck' : RQ_DOCS[d] === 'lic' ? 'shield' : 'id', 't-cy', 'rqsvc.doc.' + d, 'newReq', { type: 'doc_renew', doc: d }))] },
    { k: 'disc', icon: 'alert', items: ['warning', 'deduction', 'violation'].map(n => S(n === 'deduction' ? 'receipt' : n === 'violation' ? 'alert' : 'bell', 't-co', 'rqsvc.notice.' + n, 'newReq', { type: 'notice', nkind: n })) },
    { k: 'ops', icon: 'activity', items: [S('receipt', 't-co', 'rqsvc.expense', 'newReq', { type: 'expense' }), S('user-plus', 't-gr', 'rqsvc.hire', 'newReq', { type: 'hire_courier' }), S('clipboard', 't-bl', 'rqsvc.ops', 'newReq', { type: 'ops_request' })] },
    { k: 'fleet', icon: 'truck', items: [S('package', 't-vi', 'rqsvc.parts', 'newReq', { type: 'parts' }), ...SUPPLY_KINDS.map(s => S(s === 'equipment' ? 'wrench' : s === 'tech_need' ? 'user-cog' : 'package', 't-vi', 'rqsvc.sup.' + s, 'newReq', { type: 'supplies', skind: s })), S('wallet', 't-sa', 'rqsvc.custodyMaint', 'newReq', { type: 'custody_maint' })] }
  ];
  const out = g.map(x => ({ ...x, items: x.items.filter(i => i.act !== 'newReq' || canRaise(i.data.type)) })).filter(x => x.items.length);
  /* finance reviews and pays: shortcuts to its own queues, within its own approval limit */
  if (canView('finance') && ['ceo', 'finance_manager', 'accountant', 'cashier'].includes(myRole())) out.push({ k: 'fin', icon: 'wallet', fin: true });
  return out;
}
function svcHTML() {
  const groups = svcGroups();
  return groups.map(gr => {
    if (gr.fin) {
      const mine = DB.requests.filter(r => canAct(r)).length, due = finReqs().filter(r => payOf(r).status === 'due').length;
      const lim = myRole() === 'ceo' ? t('rq.noLimit') : (DB.limits || {})[myRole()] !== undefined ? SAR((DB.limits || {})[myRole()]) : '—';
      const btns = [['circle-check', 't-cy', t('rq.fin.review'), 'go', { p: 'approvals' }, mine], ['wallet', 't-sa', t('rq.fin.pay'), 'finTab', { tab: 'payments' }, due], ['receipt', 't-co', t('rq.fin.settle'), 'finTab', { tab: 'settlements' }]];
      return card(chead(t('rqg.fin'), t('rqg.fin.sub', { n: lim })) + `<div class="qa">${btns.map(([i, tone, l, a, d, n]) => `<button class="${tone}" data-act="${a}" ${Object.entries(d).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}><span class="orb">${ic(i)}</span>${esc(l)}${n ? ` <span class="badge">${n}</span>` : ''}</button>`).join('')}</div>`);
    }
    return card(chead(t('rqg.' + gr.k), t('rqg.' + gr.k + '.sub')) + `<div class="qa">${gr.items.map(i => `<button class="${i.tone}" data-act="${i.act}" ${Object.entries(i.data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}><span class="orb">${ic(i.icon)}</span>${esc(t(i.label))}</button>`).join('')}</div>`);
  }).map(h => `<div class="mt">${h}</div>`).join('');
}
A_.finTab = d => { UI.tab.finance = d.tab; go('finance'); };

/* with no service named (the command palette), a short list of the services this person may use */
A_.newReq = d => {
  const ty = d && d.type;
  if (!ty) {
    const items = svcGroups().filter(g => !g.fin).flatMap(g => g.items.map(i => ({ ...i, g: g.k })));
    openModal({ title: t('req.new'), desc: t('rq.pickDesc'), size: 'lg', noSubmit: true,
      body: svcGroups().filter(g => !g.fin).map(g => `<h4 style="margin:14px 0 8px">${esc(t('rqg.' + g.k))}</h4><div class="qa">${g.items.map(i => `<button type="button" class="${i.tone}" data-act="${i.act}" ${Object.entries(i.data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}><span class="orb">${ic(i.icon)}</span>${esc(t(i.label))}</button>`).join('')}</div>`).join('') || emptyState(t('rq.noneT'), '') });
    return items;
  }
  if (!canRaise(ty)) { toast(t('rq.notAllowed'), 'warn'); return; }
  const F = RQ_FORMS[ty]; if (!F) return;
  closeModal();
  const f = F(d || {});
  openModal({
    title: f.title, desc: f.desc || '', submit: t('act.submit'), size: 'lg',
    pre: `<div class="note info" style="margin-bottom:12px">${ic('route')}<div><b>${esc(t('rq.route'))}:</b> <span id="rqRoute">${esc(f.route ? f.route() : routeText(ty, f.empId || '', 0))}</span></div></div>`,
    fields: f.fields,
    onOpen: form => { if (f.onOpen) f.onOpen(form); },
    onSubmit: v => {
      const rec = f.build(v); if (typeof rec === 'string') return rec;
      const files = [...(v.files || []), ...(v.quote || [])];
      return withFiles(files, 'req', saved => { addRequest({ ...rec, files: saved }); closeModal(); toast(t('toast.submitted')); render(); });
    }
  });
};
const onBehalf = () => (!canEdit('people') || !DB.employees.length) ? [] : [{ id: 'emp', label: t('req.onBehalf'), type: 'select', opts: [['', t('opt.self')], ...empOpts()], wide: true }];
const who = v => { const e = v.emp ? emp(v.emp) : myEmp(); return { e, base: { from: e ? e.name : userName(user()), empId: e ? e.id : '' } }; };
const filesF = (label) => ({ id: 'files', label: label || t('file.title'), type: 'files', kind: 'attach', wide: true });
const prioF = () => ({ id: 'priority', label: t('mnt.priority'), type: 'select', opts: opts(['low', 'medium', 'high'], 'pr.'), value: 'medium' });
const RQ_FORMS = {
  leave: () => ({ title: t('svc.leave'), desc: t('rq.leaveDesc'),
    fields: [...onBehalf(),
      { id: 'kind', label: t('lk.label'), type: 'select', opts: LEAVE_KINDS.map(k => [k, t('lk.' + k) + (LEAVE_MAX[k] ? ` (${t('rq.upTo', { n: LEAVE_MAX[k] })})` : '')]), value: 'annual', wide: true },
      { id: 'from', label: t('req.from_d'), type: 'date', value: today(), req: true }, { id: 'to', label: t('req.to_d'), type: 'date', value: today(), req: true },
      { id: 'details', label: t('rq.leaveNote'), type: 'textarea', wide: true, max: 250 }, filesF(t('rq.leaveFiles'))],
    build: v => {
      const { e, base } = who(v);
      if (!v.from || !v.to || v.to < v.from) return t('err.dates');
      const days = daysBetween(v.from, v.to);
      if (LEAVE_MAX[v.kind] && days > LEAVE_MAX[v.kind]) return t('rq.leaveMax', { k: t('lk.' + v.kind), n: LEAVE_MAX[v.kind] });
      if (e && v.kind === 'annual' && days > leaveBalance(e)) return t('err.balance', { n: leaveBalance(e) });
      return { type: 'leave', ...base, details: v.details || t('lk.' + v.kind), leaveKind: v.kind, fromDate: v.from, to: v.to, days };
    }, empId: (myEmp() || {}).id }),
  advance: () => ({ title: t('svc.advance'), fields: [...onBehalf(), { id: 'amount', label: `${t('req.amount')} (${t('sar')})`, type: 'number', min: 1, req: true }, { id: 'details', label: t('rq.reason'), type: 'textarea', req: true, wide: true, max: 250 }, filesF()],
    build: v => { const { base } = who(v); if (!(Number(v.amount) > 0)) return t('err.amount'); return { type: 'advance', ...base, details: v.details, amount: Number(v.amount) }; }, empId: (myEmp() || {}).id }),
  custody: () => ({ title: t('svc.custody'), fields: [...onBehalf(), { id: 'item', label: t('rq.custodyItem'), req: true, wide: true, max: 80 }, { id: 'amount', label: `${t('rq.custodyValue')} (${t('sar')})`, type: 'number', min: 0 }, { id: 'details', label: t('rq.reason'), type: 'textarea', req: true, wide: true, max: 250 }, filesF()],
    build: v => { const { base } = who(v); return { type: 'custody', ...base, item: v.item, details: v.details, amount: Number(v.amount) || 0 }; }, empId: (myEmp() || {}).id }),
  general: () => ({ title: t('svc.general'), desc: t('rq.generalDesc'), fields: [...onBehalf(), { id: 'subj', label: t('rq.subject'), req: true, wide: true, max: 80 }, { id: 'details', label: t('req.details'), type: 'textarea', req: true, wide: true, max: 250 }, filesF()],
    build: v => { const { base } = who(v); return { type: 'general', ...base, subj: v.subj, details: `${v.subj} — ${v.details}` }; } }),
  balance: () => ({ title: t('svc.balance'), fields: [{ id: 'emp', label: t('rq.employee'), type: 'select', opts: empOpts(), req: true, wide: true }, { id: 'days', label: t('bal.days'), type: 'number', min: 1, req: true, hint: t('bal.hint') }, { id: 'details', label: t('rq.reason'), type: 'textarea', req: true, wide: true, max: 250 }],
    build: v => { const e = emp(v.emp); if (!e) return t('err.needEmp'); if (!(Number(v.days) >= 1)) return t('err.days'); return { type: 'balance', from: e.name, empId: e.id, details: v.details, days: Math.round(Number(v.days)) }; } }),
  doc_renew: d => {
    const doc = RQ_DOCS[d.doc] !== undefined ? d.doc : 'other', on = RQ_DOCS[doc];
    return { title: t('rqsvc.doc.' + doc), desc: t('rq.docDesc'),
      route: () => t('rq.docRoute'),
      fields: [
        ...(on === 'emp' ? [{ id: 'emp', label: t('rq.employee'), type: 'select', opts: empOpts(), req: true, wide: true }] : []),
        ...(on === 'veh' ? [{ id: 'veh', label: t('veh.vehicle'), type: 'select', opts: vehOpts(), req: true, wide: true }] : []),
        ...(on === 'lic' ? [{ id: 'lic', label: t('page.licenses'), type: 'select', opts: licOpts().length ? licOpts() : [['', t('opt.none')]], req: true, wide: true }] : []),
        ...(doc === 'other' ? [{ id: 'docName', label: t('rq.docName'), req: true, wide: true, max: 80 }] : []),
        { id: 'months', label: t('renew.extend'), type: 'select', opts: [['', '—'], ...['3', '6', '12', '24'].map(m => [m, t('renew.m' + m)])], value: doc === 'iqama' ? '12' : '' },
        { id: 'amount', label: `${t('rq.cost')} (${t('sar')})`, type: 'number', min: 0, hint: t('rq.costHint') },
        { id: 'details', label: t('req.details'), type: 'textarea', wide: true, max: 250 }, filesF(t('rq.docFiles'))],
      build: v => {
        const e = on === 'emp' ? emp(v.emp) : null, vh = on === 'veh' ? veh(v.veh) : null, l = on === 'lic' ? lic(v.lic) : null;
        if (on === 'emp' && !e) return t('err.needEmp');
        if (on === 'veh' && !vh) return t('rq.needVeh');
        if (on === 'lic' && !l) return t('err.required');
        const subject = e ? e.name : vh ? `${vh.type || ''} ${vh.plate || vh.id}`.trim() : l ? (l.name || l.type || l.id) : v.docName;
        return { type: 'doc_renew', from: userName(user()), empId: e ? e.id : '', doc, subjectName: subject, vehicleId: vh ? vh.id : '', licId: l ? l.id : '', docName: doc === 'other' ? v.docName : '',
          months: v.months ? Number(v.months) : null, amount: Number(v.amount) || 0, details: v.details || `${t('rqsvc.doc.' + doc)} — ${subject}` };
      } };
  },
  notice: d => {
    const k = ['warning', 'deduction', 'violation'].includes(d.nkind) ? d.nkind : 'warning';
    return { title: t('rqsvc.notice.' + k), desc: t('rq.noticeDesc'), route: () => routeText('notice'),
      fields: [{ id: 'subject', label: t('rq.employee'), type: 'select', opts: empOpts(), req: true, wide: true },
        ...(k === 'deduction' ? [{ id: 'deduct', label: `${t('notice.deduct')} (${t('sar')})`, type: 'number', min: 1, req: true }] : []),
        ...(k === 'violation' ? [{ id: 'violation', label: t('rq.violation'), req: true, wide: true, max: 80 }] : []),
        { id: 'details', label: t('rq.noticeReason'), type: 'textarea', req: true, wide: true, max: 250 },
        { id: 'detailsEn', label: t('notice.reasonEn'), type: 'textarea', req: true, wide: true, max: 250, hint: t('notice.reasonEnHint') },
        filesF(t('rq.evidence'))],
      build: v => {
        const s2 = emp(v.subject); if (!s2) return t('err.needEmp');
        if (k === 'deduction' && !(Number(v.deduct) > 0)) return t('err.amount');
        const en = String(v.detailsEn || '').trim(); if (!en) return t('notice.reasonEnReq');
        return { type: 'notice', from: userName(user()), empId: s2.id, subjectName: s2.name, noticeKind: k, deduct: k === 'deduction' ? Number(v.deduct) : 0,
          violation: k === 'violation' ? v.violation : '', details: v.details, detailsEn: en, issuedBy: userName(user()) };
      } };
  },
  expense: () => ({ title: t('rqsvc.expense'), desc: t('rq.expenseDesc'), route: () => t('rq.moneyRoute', { a: t('wf.fim') }),
    fields: [{ id: 'category', label: t('exp.cat'), type: 'select', opts: opts(EXP_CATS, 'ecat.'), req: true }, { id: 'amount', label: `${t('req.amount')} (${t('sar')})`, type: 'number', min: 1, req: true },
      { id: 'dept', label: t('rq.beneficiary'), type: 'select', opts: opts(DEPTS, 'dept.'), value: 'operations' },
      { id: 'details', label: t('rq.expenseReason'), type: 'textarea', req: true, wide: true, max: 250 }, filesF(t('rq.invoices'))],
    build: v => { if (!(Number(v.amount) > 0)) return t('err.amount'); return { type: 'expense', from: userName(user()), empId: '', dept: v.dept, category: v.category || 'other', amount: Number(v.amount), details: v.details }; } }),
  hire_courier: () => ({ title: t('rqsvc.hire'), fields: [{ id: 'count', label: t('hire.count'), type: 'number', min: 1, value: 1, req: true }, { id: 'details', label: t('rq.hireNote'), type: 'textarea', req: true, wide: true, max: 250 }, filesF()],
    build: v => ({ type: 'hire_courier', from: userName(user()), empId: '', count: Math.max(1, Math.round(Number(v.count) || 1)), details: v.details }) }),
  ops_request: () => ({ title: t('rqsvc.ops'), desc: t('rq.opsDesc'), fields: [{ id: 'subj', label: t('rq.subject'), req: true, wide: true, max: 80 }, { id: 'details', label: t('req.details'), type: 'textarea', req: true, wide: true, max: 250 }, prioF(), filesF()],
    build: v => ({ type: 'ops_request', from: userName(user()), empId: '', subj: v.subj, priority: v.priority, details: `${v.subj} — ${v.details}` }) }),
  parts: d => {
    const mOpts = DB.maint.filter(m => ['open', 'purchased', 'requested'].includes(m.status)).map(m => [m.id, `${maintLabel(m)} — ${String(m.issue).slice(0, 40)}`]);
    const m0 = d.maintId ? maintOf(d.maintId) : null;
    return { title: t('rqsvc.parts'), desc: t('rq.partsDesc'), route: () => t('rq.moneyRoute', { a: `${t('wf.flm')} ← ${t('wf.fim')}` }),
      fields: [{ id: 'veh', label: t('rq.vehicleAsset'), type: 'select', opts: vehOpts(), value: m0 ? m0.vehicleId : '', req: true, wide: true },
        { id: 'maintId', label: t('rq.maintOpt'), type: 'select', opts: [['', t('opt.none')], ...mOpts], value: d.maintId || '', wide: true },
        { id: 'partName', label: t('rq.partName'), req: true, max: 80 }, { id: 'qty', label: t('rq.qty'), type: 'number', min: 1, value: 1, req: true },
        { id: 'details', label: t('rq.partDesc'), type: 'textarea', req: true, wide: true, max: 250 }, { id: 'reason', label: t('rq.need'), type: 'textarea', req: true, wide: true, max: 250 },
        prioF(), { id: 'amount', label: `${t('rq.estCost')} (${t('sar')})`, type: 'number', min: 0, hint: t('rq.estHint') }, { id: 'vendor', label: t('mnt.vendor') },
        filesF(t('rq.photos'))],
      build: v => {
        const vh = veh(v.veh); if (!vh) return t('rq.needVeh');
        if (!(Number(v.qty) >= 1)) return t('rq.needQty');
        return { type: 'parts', from: userName(user()), empId: '', vehicleId: vh.id, maintId: v.maintId || '', partName: v.partName, items: `${v.partName} × ${Number(v.qty)}`, qty: Number(v.qty),
          details: v.details, reason: v.reason, priority: v.priority, vendor: v.vendor || '', amount: Number(v.amount) || 0 };
      } };
  },
  supplies: d => {
    const k = SUPPLY_KINDS.includes(d.skind) ? d.skind : 'supplies';
    return { title: t('rqsvc.sup.' + k), route: () => t('rq.moneyRoute', { a: `${t('wf.flm')} ← ${t('wf.fim')}` }),
      fields: [{ id: 'itemName', label: t('rq.item'), req: true, wide: true, max: 80 }, { id: 'qty', label: t('rq.qty'), type: 'number', min: 1, value: 1, req: true },
        { id: 'veh', label: t('rq.vehicleOpt'), type: 'select', opts: [['', t('opt.none')], ...vehOpts()], wide: true },
        { id: 'details', label: t('rq.need'), type: 'textarea', req: true, wide: true, max: 250 }, prioF(),
        { id: 'amount', label: `${t('rq.estCost')} (${t('sar')})`, type: 'number', min: 0, hint: t('rq.estHint') }, filesF(t('rq.photos'))],
      build: v => {
        if (!(Number(v.qty) >= 1)) return t('rq.needQty');
        return { type: 'supplies', from: userName(user()), empId: '', supplyKind: k, itemName: v.itemName, qty: Number(v.qty), vehicleId: v.veh || '', details: v.details, priority: v.priority, amount: Number(v.amount) || 0 };
      } };
  },
  custody_maint: d => {
    const mOpts = DB.maint.filter(m => ['open', 'purchased'].includes(m.status)).map(m => [m.id, `${maintLabel(m)} — ${String(m.issue).slice(0, 40)}`]);
    return { title: t('rqsvc.custodyMaint'), route: () => t('rq.moneyRoute', { a: `${t('wf.flm')} ← ${t('wf.fim')}` }),
      fields: [{ id: 'maintId', label: t('req.maint'), type: 'select', opts: mOpts.length ? mOpts : [['', t('opt.none')]], value: d.maintId || '', req: true, wide: true },
        ...(DB.employees.length ? [{ id: 'holder', label: t('req.holder'), type: 'select', opts: [['', t('cust.other')], ...empOpts()] }] : []),
        { id: 'amount', label: `${t('req.amount')} (${t('sar')})`, type: 'number', min: 1, req: true }, { id: 'details', label: t('req.details'), type: 'textarea', req: true, wide: true, max: 250 }, filesF()],
      build: v => {
        if (!v.maintId) return t('err.needMaint'); if (!(Number(v.amount) > 0)) return t('err.amount');
        const h = v.holder ? emp(v.holder) : null;
        return { type: 'custody_maint', from: userName(user()), empId: h ? h.id : '', holderName: h ? h.name : '', details: v.details, maintId: v.maintId, amount: Number(v.amount) };
      } };
  }
};
A_.leaveFor = d => {
  const e = emp(d.id); if (!e) return;
  openModal({
    title: t('leave.new'), desc: `${e.name} · ${t('leave.balance')}: ${t('req.daysN', { n: leaveBalance(e) })}`, submit: t('act.submit'),
    fields: [{ id: 'kind', label: t('lk.label'), type: 'select', opts: opts(['annual', 'sick', 'emergency'], 'lk.') }, { id: 'from', label: t('req.from_d'), type: 'date', value: today(), req: true }, { id: 'to', label: t('req.to_d'), type: 'date', value: today(), req: true }, { id: 'details', label: t('req.details'), type: 'textarea', wide: true, max: 250 }],
    onSubmit: v => {
      if (v.to < v.from) return t('err.dates');
      const days = daysBetween(v.from, v.to);
      if (v.kind === 'annual' && days > leaveBalance(e)) return t('err.balance', { n: leaveBalance(e) });
      addRequest({ type: 'leave', from: e.name, empId: e.id, details: v.details || t('lk.' + v.kind), leaveKind: v.kind, fromDate: v.from, to: v.to, days });
      toast(t('toast.submitted')); render();
    }
  });
};

/* ---------- renew helper ---------- */
/* periods offered: most documents 6 to 36 months; the residency (iqama) 3 to 12 months, and a typed date must stay inside that range */
const RENEW_MONTHS = { def: { opts: ['6', '12', '24', '36'], value: '12' }, iqama: { opts: ['3', '6', '9', '12'], value: '12', min: 3, max: 12 } };
function renewModal({ title, desc, current, onDone, kindOpts, months }) {
  const M = RENEW_MONTHS[months] || RENEW_MONTHS.def;
  openModal({
    title, desc, submit: t('act.renew'),
    fields: [
      ...(kindOpts ? [{ id: 'kind', label: t('renew.which'), type: 'select', opts: kindOpts, wide: true }] : []),
      { id: 'months', label: t('renew.extend'), type: 'select', opts: [...M.opts.map(m => [m, t('renew.m' + m)]), ['', t('renew.custom')]], value: M.value },
      { id: 'date', label: t('renew.newDate'), type: 'date', hint: M.min ? t('renew.hintRange', { a: M.min, b: M.max }) : t('renew.hint') },
      { id: 'note', label: t('renew.note'), wide: true }
    ],
    onSubmit: v => {
      let nd = v.date; const base = typeof current === 'function' ? current(v.kind) : current;
      if (!nd) { if (!v.months) return t('err.newdate'); nd = addMonths(base, v.months); }
      if (nd <= today()) return t('err.future');
      if (M.min && v.date && (nd < addMonths(base || today(), M.min) || nd > addMonths(base || today(), M.max))) return t('err.renewRange', { a: M.min, b: M.max });
      onDone(nd, v); save(); toast(t('toast.renewed')); render();
    }
  });
}

/* ================= OVERVIEW ================= */
/* operations manager: the command centre counts couriers only and shows no money figures */
const couriersOnly = () => user()?.role === 'ops_manager';
const noMoneyKpis = () => user()?.role === 'ops_manager';
function pgOverview() {
  const s = stats(), u = user();
  const h = new Date().getHours();
  const greet = h < 12 ? t('greet.morning') : h < 18 ? t('greet.afternoon') : t('greet.evening');
  const al = collectAlerts().slice(0, 6);
  const pend = DB.requests.filter(r => r.status === 'pending').slice(-5).reverse();
  const noData = !s.emps && !s.vehs && !DB.licenses.length;
  const sub = noData ? t('hero.start') : s.alerts ? t('hero.alerts', { n: s.alerts }) : t('hero.clear');
  const bubbles = Array.from({ length: 12 }, () => `<i class="bubble" style="--x:${(Math.random() * 92).toFixed(0)}%;--s:${(8 + Math.random() * 16).toFixed(0)}px;--d:${(7 + Math.random() * 7).toFixed(1)}s;--dl:${(Math.random() * 8).toFixed(1)}s"></i>`).join('');
  const wave = (c, o) => `<path d="M0 60c100 0 100-34 200-34s100 34 200 34 100-34 200-34 100 34 200 34 100-34 200-34 100 34 200 34 100-34 200-34 100 34 200 34V120H0z" fill="${c}" fill-opacity="${o}"/>`;
  const doneT = DB.requests.filter(r => r.type === 'task' && r.status === 'done' && !r.seen);
  const qa = [
    ['people', 'addEmp', 'user', 't-cy', 'qa.emp', canEdit('people')], ['fleet', 'addVeh', 'truck', 't-bl', 'qa.veh', canEdit('fleet')],
    ['fleet', 'newMaint', 'wrench', 't-sa', 'qa.maint', canEdit('fleet')], ['licenses', 'addLic', 'shield', 't-vi', 'qa.lic', canEdit('licenses')],
    ['ops', 'goOps', 'upload', 't-gr', 'qa.ops', canEdit('ops')], ['approvals', 'newReq', 'send', 't-co', 'qa.req', canView('approvals')]
  ].filter(x => x[5]);
  return `<div class="pg">
  ${s.maintReq && canEdit('fleet') ? `<div class="note warn">${ic('wrench')}<div style="flex:1"><b>${esc(t('note.maintReq', { n: s.maintReq }))}</b></div>${btn('goFleetMaint', t('act.open'), { cls: 'sm' })}</div>` : ''}
  ${doneT.length ? `<div class="note">${ic('circle-check')}<div style="flex:1"><b>${esc(t('note.tasks', { n: doneT.length }))}</b> ${esc(doneT[doneT.length - 1].title)}</div>${btn('seeTasks', t('act.dismiss'), { cls: 'sm ghost' })}</div>` : ''}
  <section class="hero">
    <div class="hero-fx">${bubbles}<svg class="w1" viewBox="0 0 800 120" preserveAspectRatio="none">${wave('#2ee6d6', .13)}</svg><svg class="w2" viewBox="0 0 800 120" preserveAspectRatio="none">${wave('#4d8dff', .22)}</svg></div>
    <div class="hero-main"><div class="eyebrow" id="clock">${esc(clockText())}</div>
      <h1>${esc(greet)},<br><span class="grad">${esc(userName(u))}</span></h1><p>${esc(sub)}</p>
      <div class="acts">${canEdit('overview') ? btn('taskOrder', t('task.new'), { cls: 'pri', icon: 'plus' }) : ''}${canView('approvals') ? btn('go', t('page.approvals'), { icon: 'circle-check', data: { p: 'approvals' } }) : ''}${canView('alerts') ? btn('go', t('page.alerts'), { icon: 'bell', data: { p: 'alerts' } }) : ''}</div></div>
    <div class="gauges four">${ring(s.readyPct, t('g.fleet'), '#2ee6d6')}${ring(s.compPct, t('g.compliance'), '#6aa8ff')}${ring(s.ach, t('g.monAch'), '#c4adff')}${ring(s.dayAch, t('g.dayAch'), '#ffb86b')}
      <small class="gnote" style="grid-column:1/-1;font-size:12px;opacity:.85;text-align:center">${esc(execNote(s.perf))}</small></div>
  </section>
  <div class="mut sm" style="margin:2px 2px 8px">${esc(t('exec.nowLine', { t: nowTxt() }))}</div>
  <div class="grid g4 stag">
    ${[(couriersOnly() ? ['t-cy', 'users', 'ops.couriers', s.couriers, t('kpi.couriersOnly')] : ['t-cy', 'users', 'kpi.emps', s.emps, t('kpi.couriers', { n: s.couriers })]), ['t-bl', 'truck', 'kpi.fleet', s.ready, t('kpi.ofVeh', { n: s.vehs })], ['t-sa', 'circle-check', 'kpi.pending', s.pending, t('kpi.tasks', { n: s.openTasks })], ['t-vi', 'activity', 'kpi.orders', s.totalOrders, s.perf.has ? periodTxt(s.perf.from, s.perf.to) : t('exec.noHs')]]
      .map(([tone, i, k, n, foot]) => `<div class="card glass spot kpi ${tone}"><div class="top"><span>${esc(t(k))}</span><span class="orb">${ic(i)}</span></div><div class="num" data-count="${n}">${nf(n)}</div><div class="foot">${esc(foot)}</div></div>`).join('')}
  </div>
  ${(() => {
    const act = DB.maint.filter(m => ['requested', 'open', 'purchased'].includes(m.status)).length;
    const partsP = DB.requests.filter(r => r.type === 'parts' && r.status === 'pending'), custP = DB.requests.filter(r => ['custody', 'custody_maint'].includes(r.type) && r.status === 'pending');
    const sum = a => a.reduce((x, r) => x + Number(r.amount || 0), 0);
    const custOut = sum(DB.requests.filter(r => ['custody', 'custody_maint'].includes(r.type) && r.status === 'approved'));
    const mineN = DB.requests.filter(canAct).length;
    const k2 = [['t-co', 'wrench', 'kpi.maintOpen', act, t('kpi.maintFoot', { n: s.maintReq })], ...(noMoneyKpis() ? [] : [['t-sa', 'package', 'kpi.parts', partsP.length, t('kpi.partsFoot', { n: SAR(sum(partsP)) })], ['t-vi', 'wallet', 'kpi.custody', custP.length, t('kpi.custFoot', { n: SAR(custOut) }) + (heldTotal() ? ' · ' + t('kpi.custLeft', { n: SAR(heldTotal()) }) : '')]]), ['t-cy', 'user-check', 'kpi.mine', mineN, t('kpi.mineFoot')]];
    return `<div class="grid g4 stag">${k2.map(([tone, i, k, n, foot]) => `<div class="card glass spot kpi ${tone}"><div class="top"><span>${esc(t(k))}</span><span class="orb">${ic(i)}</span></div><div class="num" data-count="${n}">${nf(n)}</div><div class="foot">${esc(foot)}</div></div>`).join('')}</div>`;
  })()}
  <div class="grid split mt stag">
    ${card(chead(t('radar.title'), t('radar.sub'), canView('alerts') ? btn('go', t('act.viewAll'), { cls: 'sm', icon: 'chevron-right', data: { p: 'alerts' } }) : '') +
      (al.length ? `<div class="tl">${al.map(a => `<div class="tli" data-act="go" data-p="${a.page}" style="--c:${expTone(a.days)}"><i></i><div><b>${esc(a.who)}</b><small>${esc(t(a.doc))} · ${esc(fmtDate(a.date))}</small></div>${expChip(a.date)}</div>`).join('')}</div>` : emptyState(t('radar.emptyT'), t('radar.emptyD'))))}
    ${card(chead(t('inbox.title'), t('inbox.sub'), canView('approvals') ? btn('go', t('act.open'), { cls: 'sm', icon: 'chevron-right', data: { p: 'approvals' } }) : '') +
      (pend.length ? `<div class="list">${pend.map(r => `<div class="kv" style="align-items:center"><div><b style="display:block">${esc(reqTitle(r))}</b><span class="sm">${esc(r.from)} · ${esc(t('rtype.' + r.type))}</span></div>${canAct(r) ? btn('quickApprove', '', { cls: 'ok sm', icon: 'check', data: { id: r.id }, title: t('act.approve') }) : btn('reqDetail', '', { cls: 'sm', icon: 'file', data: { id: r.id } })}</div>`).join('')}</div>` : emptyState(t('inbox.emptyT'), t('inbox.emptyD'))))}
  </div>
  ${DB.maint.length ? `<div class="mt">${card(chead(t('pipe.title'), t('pipe.sub'), canView('fleet') ? btn('goFleetMaint', t('act.open'), { cls: 'sm', icon: 'chevron-right' }) : '') + (() => { const st = ['requested', 'open', 'purchased', 'closed'], cs = ['var(--info)', 'var(--warn)', 'var(--cy)', 'var(--ok)'], n = st.map(k => DB.maint.filter(m => m.status === k).length), tot = n.reduce((a, b) => a + b, 0) || 1; return `<div class="stack">${n.map((x, i) => `<i style="--w:${x / tot * 100};--c:${cs[i]}"></i>`).join('')}</div><div class="legend">${st.map((k, i) => `<span><i style="--c:${cs[i]}"></i>${esc(t('mst.' + k))} · ${n[i]}</span>`).join('')}</div>`; })())}</div>` : ''}
  ${qa.length ? `<div class="mt">${card(chead(t('qa.title'), t('qa.sub')) + `<div class="qa">${qa.map(([p, a, i, tone, k]) => `<button class="${tone}" data-act="${a}" data-p="${p}"><span class="orb">${ic(i)}</span>${esc(t(k))}</button>`).join('')}</div>`)}</div>` : ''}
  </div>`;
}
function clockText() { return new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date()); }
A_.go = d => go(d.p);
A_.goOps = () => go('ops');
A_.goFleetMaint = () => { UI.tab.fleet = 'maint'; go('fleet'); };

/* ================= PEOPLE ================= */
/* courier or office employee: couriers' numbers (and sign-in usernames) start with C, office staff with E */
const empKind = e => (e.kind || (/^C-/i.test(e.id || '') || DB.users.some(u => u.empId === e.id && u.role === 'courier') ? 'courier' : /^M-/i.test(e.id || '') || DB.users.some(u => u.empId === e.id && u.role === 'technician') ? 'technician' : 'staff'));
const isSaudi = e => (e || {}).nationality === 'sa';
function empForm(id) {
  const e = id ? emp(id) : {};
  const f = [
    { section: t('emp.secPersonal'), desc: t('emp.secPersonalD'), icon: 'user', tone: 't-cy' },
    { id: 'name', label: t('emp.name'), req: true, value: e.name, wide: true },
    { id: 'nameEn', label: t('emp.nameEn'), value: e.nameEn, wide: true, hint: t('emp.nameEnH') },
    { id: 'nationality', label: t('emp.nat'), type: 'select', req: true, opts: [['non', t('emp.nat.non')], ['sa', t('emp.nat.sa')]], value: e.nationality || 'non' },
    ...(id ? [] : [{ id: 'kind', label: t('emp.kind'), type: 'select', req: true, opts: [['courier', t('emp.kind.courier')], ['technician', t('emp.kind.technician')], ['staff', t('emp.kind.staff')]], value: 'courier', hint: t('emp.kindH') }]),
    { id: 'phone', label: t('emp.phone'), type: 'tel', value: e.phone, ph: '05XXXXXXXX' }, { id: 'email', label: t('emp.email'), type: 'email', value: e.email },
    { section: t('emp.secWork'), desc: t('emp.secWorkD'), icon: 'clipboard', tone: 't-bl' },
    { id: 'job', label: t('emp.job'), value: e.job }, { id: 'dept', label: t('emp.dept'), type: 'select', opts: opts(DEPTS, 'dept.'), value: e.dept || 'operations' },
    { id: 'joined', label: t('emp.joined'), type: 'date', value: e.joined || today() }, { id: 'annual', label: t('emp.annual'), type: 'number', min: 0, value: e.annual ?? 21 },
    { id: 'rider', label: t('emp.rider'), value: e.rider, wide: true },
    /* residency and Ajeer are for non-Saudis only: hidden (and not required) for a Saudi employee */
    { section: t('doc.iqama'), desc: t('emp.secIqamaD'), icon: 'shield', tone: 't-gr', for: ['non'] },
    { id: 'iqamaNo', label: t('emp.iqamaNo'), req: true, value: e.iqamaNo, ph: '2XXXXXXXXX', for: ['non'] }, { id: 'iqamaExpiry', label: t('emp.iqamaExp'), type: 'date', req: true, value: e.iqamaExpiry, for: ['non'] },
    { section: t('doc.ajeer'), desc: t('emp.secAjeerD'), icon: 'file', tone: 't-vi', for: ['non'] },
    { id: 'ajeerNo', label: t('emp.ajeerNo'), value: e.ajeerNo, for: ['non'] }, { id: 'ajeerExpiry', label: t('emp.ajeerExp'), type: 'date', value: e.ajeerExpiry, for: ['non'] },
    { section: t('doc.driver'), desc: t('emp.secDriverD'), icon: 'truck', tone: 't-sa' },
    { id: 'driverNo', label: t('emp.driverNo'), value: e.driverNo }, { id: 'driverExpiry', label: t('emp.driverExp'), type: 'date', value: e.driverExpiry }
  ];
  const nm = e.name || '';
  openModal({
    title: id ? t('emp.edit') : t('emp.add'), desc: t('emp.desc'), size: 'xl', fields: f, submit: id ? t('act.save') : t('emp.add'),
    pre: `<div class="empprev"><span class="avatar" id="prevAv" style="${avatarStyle(nm || 'new')}">${esc(nm ? initials(nm) : '+')}</span><div><b id="prevName">${esc(nm || t('emp.newPrev'))}</b><small id="prevJob">${esc(e.job || t('emp.newPrevD'))}</small></div></div>`,
    onOpen: () => {
      const upd = () => { const n = $('#f-name').value.trim(), j = $('#f-job').value.trim(); $('#prevAv').textContent = n ? initials(n) : '+'; $('#prevAv').style.cssText = avatarStyle(n || 'new'); $('#prevName').textContent = n || t('emp.newPrev'); $('#prevJob').textContent = j || t('emp.newPrevD'); };
      $('#f-name').addEventListener('input', upd); $('#f-job').addEventListener('input', upd);
      bindFor($('#modalRoot'), 'nationality');
      /* the HungerStation rider ID is for couriers only */
      const kindNow = () => ($('#f-kind') ? $('#f-kind').value : empKind(e));
      const riderRow = $('#f-rider').closest('.fld');
      const kindApply = () => { riderRow.hidden = kindNow() !== 'courier'; };
      if ($('#f-kind')) $('#f-kind').addEventListener('change', () => { if ($('#f-kind').value === 'courier') $('#f-dept').value = 'operations'; if ($('#f-kind').value === 'technician') $('#f-dept').value = DEPTS.includes('fleet') ? 'fleet' : $('#f-dept').value; kindApply(); });
      kindApply();
    },
    onSubmit: v => {
      if ((v.ajeerNo && !v.ajeerExpiry) || (!v.ajeerNo && v.ajeerExpiry) || (v.driverNo && !v.driverExpiry) || (!v.driverNo && v.driverExpiry)) return t('err.pair');
      if (DB.employees.some(x => x.id !== id && x.iqamaNo && x.iqamaNo === v.iqamaNo)) return t('err.dupIqama');
      const kind = id ? empKind(e) : v.kind;
      if (kind !== 'courier') v.rider = '';
      if (id) Object.assign(e, v, { kind, annual: Number(v.annual || 21) });
      else { var ne = { ...v, id: kind === 'courier' ? nextId('empc', 'C-') : kind === 'technician' ? nextId('empm', 'M-') : nextId('emp', 'E-'), kind, annual: Number(v.annual || 21), vehicleId: '' }; DB.employees.push(ne); }
      save(); toast(t(id ? 'toast.saved' : 'toast.added')); render();
      if (!id && SRV.on) provisionEmployee(ne);
    }
  });
}
A_.addEmp = () => empForm();
A_.editEmp = d => { closeModal(); empForm(d.id); };
A_.delEmp = d => { closeModal(); delWithReason(t('emp.delConfirm'), () => DB.employees.filter(e => e.id === d.id), () => { DB.employees = DB.employees.filter(e => e.id !== d.id); DB.users.filter(u => u.empId === d.id).forEach(u => (u.status = 'disabled')); }); };
A_.empProfile = d => {
  const e = emp(d.id); if (!e) return;
  const ed = canEdit('people');
  const docs = Object.entries(DOC_KINDS).filter(([k, f]) => e[f]).map(([k, f]) => `<div class="kv"><span>${esc(t('doc.' + k))}${e[DOC_NO[k]] ? ` · <b style="color:var(--ink)">${esc(e[DOC_NO[k]])}</b>` : ''}</span><b>${esc(fmtDate(e[f]))} &nbsp; ${expChip(e[f])}</b></div>`).join('');
  const v = veh(e.vehicleId);
  openModal({
    title: e.name, desc: `${e.job || '—'} · ${t('dept.' + e.dept)} · ${e.id}`, size: 'lg', noSubmit: true, cancel: t('act.close'),
    body: `<div class="grid g3" style="margin-bottom:18px">${[[t('leave.entitled'), e.annual ?? 21], [t('leave.used'), leaveUsed(e)], [t('leave.balance'), leaveBalance(e)]].map(([k, n]) => `<div class="card glass" style="padding:16px"><span class="mut sm">${esc(k)}</span><div class="num" style="font-size:30px;font-weight:800">${n}</div></div>`).join('')}</div>
      ${docs}<div class="kv"><span>${esc(t('emp.phone'))}</span><b>${esc(e.phone || '—')}</b></div><div class="kv"><span>${esc(t('emp.email'))}</span><b>${esc(e.email || '—')}</b></div><div class="kv"><span>${esc(t('emp.joined'))}</span><b>${esc(fmtDate(e.joined))}</b></div>${e.rider ? `<div class="kv"><span>${esc(t('emp.rider'))}</span><b>${esc(e.rider)}</b></div>` : ''}${v ? `<div class="kv"><span>${esc(t('emp.vehicle'))}</span><b>${esc(v.type)} · ${esc(v.plate)}</b></div>` : ''}${hsKV(e)}${heldBy(e).length ? `<div class="kv"><span>${esc(t('cs.mine'))}</span><b>${esc(SAR(heldBy(e).reduce((s, m) => s + m.settle.amount, 0)))} ${chip(t('cs.st.due'), 'warn')}</b></div>` : ''}${e.lastLeave ? `<div class="kv"><span>${esc(t('leave.last'))}</span><b>${esc(fmtDate(e.lastLeave))}</b></div>` : ''}${(e.balLog || []).length ? `<h4 style="margin:20px 0 4px">${esc(t('bal.log'))}</h4>${e.balLog.slice().reverse().map(l => `<div class="kv"><span>${esc(fmtDate(l.date))} · ${esc(l.by || '')}${l.reason ? ' — ' + esc(l.reason) : ''}</span><b>${l.days > 0 ? '+' : ''}${l.days}</b></div>`).join('')}` : ''}${empDedHTML(e)}`,
    extraFoot: ed ? (SRV.on ? btn('resetEmpPw', t('acct.resetBtn'), { icon: 'key', data: { id: e.id } }) : '') + btn('adjBalance', t('bal.adjust'), { icon: 'calendar-plus', data: { id: e.id } }) + btn('leaveFor', t('leave.new'), { icon: 'calendar', data: { id: e.id } }) + btn('editEmp', t('act.edit'), { icon: 'edit', data: { id: e.id } }) + btn('delEmp', '', { cls: 'bad', icon: 'trash', data: { id: e.id }, title: t('act.delete') }) : ''
  });
};
A_.leaveFor_ = A_.leaveFor;
A_.adjBalance = d => {
  const e = emp(d.id); if (!e) return; closeModal();
  openModal({
    title: t('bal.adjust'), desc: `${e.name} · ${t('leave.balance')}: ${t('req.daysN', { n: leaveBalance(e) })}`, size: 'sm', submit: t('act.save'),
    fields: [{ id: 'days', label: t('bal.adjDays'), type: 'number', req: true, hint: t('bal.adjHint'), wide: true }, { id: 'reason', label: t('bal.reason'), type: 'textarea', req: true, wide: true, max: 200 }],
    onSubmit: v => { const n = Math.round(Number(v.days)); if (!n) return t('err.days'); e.annual = Math.max(0, Number(e.annual ?? 21) + n); (e.balLog = e.balLog || []).push({ date: today(), days: n, reason: v.reason, by: userName(user()) }); save(); toast(t('toast.saved')); render(); }
  });
};
A_.renewDoc = d => {
  const e = emp(d.id); const f = DOC_KINDS[d.k];
  renewModal({ title: `${t('act.renew')} · ${t('doc.' + d.k)}`, desc: e.name, current: e[f], months: d.k === 'iqama' ? 'iqama' : '', onDone: nd => { e[f] = nd; (e.history = e.history || []).push({ date: today(), doc: d.k, to: nd }); } });
};
function pgPeople() {
  const tab = UI.tab.people || 'employees';
  const emps = DB.employees;
  let body = '';
  if (tab === 'employees') {
    const list = emps.filter(e => matchQ('people', e.name, e.job, e.id, e.phone || ''));
    body = `<div class="toolbar">${searchBox('people', t('emp.search'))}</div>` + (list.length ? `<div class="grid gcards stag">${list.map(e => {
      const d = daysUntil(e.iqamaExpiry);
      return `<div class="card glass spot pcard" data-act="empProfile" data-id="${e.id}"><div class="pc-top">${avatar(e.name)}<div><b>${esc(e.name)}</b><small>${esc(e.job || '—')} · ${esc(e.id)}</small></div></div>
        <div class="pc-chips">${chip(t('dept.' + e.dept), 'info nodot')}${isSaudi(e) ? chip(t('emp.nat.sa'), 'ok nodot') : expChip(e.iqamaExpiry)}</div>
        <div class="pc-meta"><div><b>${leaveBalance(e)}</b>${esc(t('leave.balance'))}</div>${isSaudi(e) ? `<div><b>${esc(t('emp.nat.sa'))}</b>${esc(t('emp.nat'))}</div>` : `<div><b>${esc(fmtDate(e.iqamaExpiry))}</b>${esc(t('doc.iqama'))}</div>`}</div></div>`;
    }).join('')}</div>` : card(emptyState(emps.length ? t('empty.noMatch') : t('emp.emptyT'), emps.length ? '' : t('emp.emptyD'), canEdit('people') && !emps.length ? btn('addEmp', t('emp.add'), { cls: 'pri', icon: 'plus' }) : '')));
  } else if (tab === 'accidents') {
    body = accTab('people');
  } else if (tab === 'documents') {
    const rows = [];
    emps.forEach(e => Object.entries(DOC_KINDS).forEach(([k, f]) => e[f] && rows.push({ e, k, date: e[f], days: daysUntil(e[f]) })));
    rows.sort((a, b) => a.days - b.days);
    body = card(chead(t('docs.title'), t('docs.sub')) + (rows.length ? `<div class="tw"><table><thead><tr><th>${esc(t('emp.name'))}</th><th>${esc(t('docs.doc'))}</th><th>${esc(t('docs.number'))}</th><th>${esc(t('docs.expiry'))}</th><th>${esc(t('docs.status'))}</th><th></th></tr></thead><tbody>${rows.map(r => `<tr><td><div class="person">${avatar(r.e.name)}<div><b>${esc(r.e.name)}</b><small>${esc(r.e.id)}</small></div></div></td><td>${esc(t('doc.' + r.k))}</td><td class="mut">${esc(r.e[DOC_NO[r.k]] || '—')}</td><td>${esc(fmtDate(r.date))}</td><td>${expChip(r.date)}</td><td style="text-align:end">${canEdit('people') ? btn('renewDoc', t('act.renew'), { cls: 'ok sm', icon: 'refresh', data: { id: r.e.id, k: r.k } }) : ''}</td></tr>`).join('')}</tbody></table></div>` : emptyState(t('docs.emptyT'), t('docs.emptyD'))));
  } else {
    const reqs = DB.requests.filter(r => r.type === 'leave');
    body = `<div class="grid split">${card(chead(t('leave.title'), t('leave.sub')) + (emps.length ? `<div class="tw"><table><thead><tr><th>${esc(t('emp.name'))}</th><th>${esc(t('leave.entitled'))}</th><th>${esc(t('leave.used'))}</th><th>${esc(t('leave.balance'))}</th><th></th></tr></thead><tbody>${emps.map(e => { const b = leaveBalance(e), tot = Number(e.annual ?? 21) || 1; return `<tr><td><div class="person">${avatar(e.name)}<b>${esc(e.name)}</b></div></td><td>${e.annual ?? 21}</td><td>${leaveUsed(e)}</td><td><div class="dbar" style="grid-template-columns:44px 90px"><b style="color:var(--ink)">${b}</b><div class="bar"><i style="--w:${clamp(b / tot * 100, 0, 100)};--bc:${b === 0 ? 'var(--bad)' : 'var(--grad)'}"></i></div></div></td><td style="text-align:end">${canEdit('people') ? btn('leaveFor', '', { cls: 'sm', icon: 'plus', data: { id: e.id }, title: t('leave.new') }) : ''}</td></tr>`; }).join('')}</tbody></table></div>` : emptyState(t('emp.emptyT'), t('emp.emptyD'))))}
      ${card(chead(t('leave.reqs'), t('leave.reqsSub')) + (reqs.length ? `<div class="list">${reqs.slice().reverse().slice(0, 6).map(reqCard).join('')}</div>` : emptyState(t('req.emptyT'), t('req.emptyD'))))}</div>`;
  }
  const act = canEdit('people') ? btn('addEmp', t('emp.add'), { cls: 'pri', icon: 'plus' }) : '';
  return `<div class="pg">${phead(t('page.people'), t('people.desc'), act)}${tabsBar('people', [['employees', t('tab.employees'), emps.length], ['documents', t('tab.documents')], ['leave', t('tab.leave')], ['accidents', t('acc.tabHr'), accCount('hr')]])}<div>${body}</div></div>`;
}

/* ================= FLEET ================= */
function vehForm(id) {
  const v = id ? veh(id) : {};
  const f = [
    { section: t('veh.secVehicle'), desc: t('veh.secVehicleD'), icon: 'truck', tone: 't-bl' },
    { id: 'type', label: t('veh.type'), req: true, value: v.type, ph: t('veh.typePh'), wide: true },
    { id: 'plate', label: t('veh.plate'), type: 'plate', req: true, value: v.plate, hint: t('veh.plateHint'), wide: true },
    { section: t('doc.registration'), desc: t('veh.secRegD'), icon: 'file', tone: 't-gr' },
    { id: 'registrationNo', label: t('veh.regNo'), req: true, value: v.registrationNo }, { id: 'registrationExpiry', label: t('veh.regExp'), type: 'date', req: true, value: v.registrationExpiry },
    { section: t('doc.inspection'), desc: t('veh.secInspD'), icon: 'shield', tone: 't-cy' },
    { id: 'inspectionExpiry', label: t('veh.inspExp'), type: 'date', req: true, value: v.inspectionExpiry, wide: true },
    { section: t('doc.opcard'), desc: t('veh.secOpD'), icon: 'circle-check', tone: 't-vi' },
    { id: 'opCardNo', label: t('veh.opNo'), value: v.opCardNo }, { id: 'opCardExpiry', label: t('veh.opExp'), type: 'date', value: v.opCardExpiry },
    { section: t('veh.secMaint'), desc: t('veh.secMaintD'), icon: 'wrench', tone: 't-sa' },
    { id: 'lastMaintenance', label: t('veh.lastMaint'), type: 'date', value: v.lastMaintenance, wide: true }
  ];
  openModal({
    title: id ? t('veh.edit') : t('veh.add'), desc: t('veh.desc'), size: 'xl', fields: f, submit: id ? t('act.save') : t('veh.add'),
    onSubmit: x => {
      if ((x.opCardNo && !x.opCardExpiry) || (!x.opCardNo && x.opCardExpiry)) return t('err.pair');
      if (DB.vehicles.some(o => o.id !== id && o.plate === x.plate)) return t('err.dupPlate');
      if (id) Object.assign(v, x); else DB.vehicles.push({ id: nextId('veh', 'V-'), ...x, status: 'ready', drivers: [], log: [] });
      save(); toast(t(id ? 'toast.saved' : 'toast.added')); render();
    }
  });
}
A_.addVeh = () => vehForm();
A_.editVeh = d => vehForm(d.id);
A_.delVeh = d => delWithReason(t('veh.delConfirm'), () => [...DB.vehicles.filter(v => v.id === d.id), ...DB.maint.filter(m => m.vehicleId === d.id)], () => { DB.vehicles = DB.vehicles.filter(v => v.id !== d.id); DB.maint = DB.maint.filter(m => m.vehicleId !== d.id); });
A_.renewVeh = d => {
  const v = veh(d.id);
  renewModal({ title: t('act.renew'), desc: `${v.type} · ${v.plate}`, kindOpts: opts(Object.keys(VDOC_KINDS), 'doc.'), current: k => v[VDOC_KINDS[k]], onDone: (nd, f) => { v[VDOC_KINDS[f.kind]] = nd; (v.log = v.log || []).push({ date: today(), text: t('log.renewed', { d: t('doc.' + f.kind), x: fmtDate(nd) }) }); } });
};
A_.assignDriver = d => {
  const v = veh(d.id);
  openModal({
    title: t('drv.add'), desc: `${v.type} · ${v.plate}`, submit: t('act.assign'),
    fields: [{ id: 'emp', label: t('drv.emp'), type: 'select', opts: [['', t('opt.choose')], ...empOpts()], wide: true }, { id: 'name', label: t('drv.name'), hint: t('drv.nameHint'), wide: true }, { id: 'since', label: t('drv.since'), type: 'date', value: today(), req: true }],
    onSubmit: x => {
      const e = x.emp ? emp(x.emp) : null; const name = e ? e.name : x.name;
      if (!name) return t('err.driver');
      v.drivers.push({ name, empId: e ? e.id : '', since: x.since, active: true });
      if (e) e.vehicleId = v.id;
      (v.log = v.log || []).push({ date: today(), text: t('log.assigned', { n: name }) });
      save(); toast(t('toast.assigned')); render();
    }
  });
};
A_.handover = d => {
  const v = veh(d.id); const dr = v.drivers[Number(d.i)]; if (!dr) return;
  dr.active = false; dr.until = today(); const e = emp(dr.empId); if (e && e.vehicleId === v.id) e.vehicleId = '';
  (v.log = v.log || []).push({ date: today(), text: t('log.handover', { n: dr.name }) });
  save(); toast(t('toast.handover')); render();
};
A_.vehLog = d => {
  const v = veh(d.id);
  const drv = v.drivers.map(x => `<div class="kv"><span>${avatar(x.name, 'sm')} &nbsp; <b style="color:var(--ink)">${esc(x.name)}</b></span><b>${esc(fmtDate(x.since))} → ${x.active ? esc(t('drv.current')) : esc(fmtDate(x.until))}</b></div>`).join('') || `<div class="mut">${esc(t('drv.none'))}</div>`;
  const log = (v.log || []).slice().reverse().map(l => `<div class="kv"><span>${esc(fmtDate(l.date))}</span><b>${esc(l.text)}</b></div>`).join('') || `<div class="mut">${esc(t('log.none'))}</div>`;
  const mt = DB.maint.filter(m => m.vehicleId === v.id).map(m => `<div class="kv"><span>${esc(fmtDate(m.opened))}</span><b>${esc(m.issue)} — ${esc(t('mst.' + m.status))}</b></div>`).join('');
  openModal({ title: `${v.type} · ${v.plate}`, desc: t('veh.logDesc'), size: 'lg', noSubmit: true, cancel: t('act.close'), body: `<h4 style="margin-bottom:6px">${esc(t('drv.history'))}</h4>${drv}<h4 style="margin:22px 0 6px">${esc(t('log.title'))}</h4>${log}${mt ? `<h4 style="margin:22px 0 6px">${esc(t('tab.maint'))}</h4>${mt}` : ''}` });
};
function docBar(label, date, span = 365) {
  const d = daysUntil(date);
  const w = d === null ? 0 : clamp(d / span * 100, 4, 100);
  return `<div class="dbar"><span>${esc(label)}</span><div class="bar"><i style="--w:${w};--bc:${expTone(d)}"></i></div><span style="color:${expTone(d)}">${d === null ? '—' : d < 0 ? t('exp.expShort') : d + t('unit.d')}</span></div>`;
}
function newMaintModal(vid) {
  if (!DB.vehicles.length) { toast(t('err.needVeh'), 'warn'); return; }
  openModal({
    title: t('mnt.new'), desc: t('mnt.desc'), submit: t('mnt.open'),
    fields: [{ id: 'vehicleId', label: t('veh.vehicle'), type: 'select', opts: vehOpts(), value: vid, wide: true }, { id: 'issue', label: t('mnt.issue'), type: 'textarea', req: true, wide: true, max: 250 }, { id: 'priority', label: t('mnt.priority'), type: 'select', opts: opts(['low', 'medium', 'high'], 'pr.'), value: 'medium' }, { id: 'files', label: t('mnt.photos'), type: 'files', kind: 'attach', wide: true }],
    onSubmit: x => withFiles(x.files, 'mnt', saved => { DB.maint.push({ id: nextId('mnt', 'M-'), vehicleId: x.vehicleId, issue: x.issue, priority: x.priority, status: 'open', opened: today(), by: userName(user()), files: saved }); const v = veh(x.vehicleId); if (v) v.status = 'maintenance'; save(); closeModal(); toast(t('toast.maintOpened')); UI.tab.fleet = 'maint'; render(); })
  });
}
A_.portalMaint = () => {
  const e = myEmp(); const u = user();
  openModal({
    title: t('portal.maint'), desc: t('portal.maintDesc'), submit: t('portal.maintSend'),
    fields: [
      { id: 'vehicleId', label: t('veh.vehicle'), type: 'select', opts: [['', t('mnt.vehOther')], ...vehOpts()], value: e && e.vehicleId ? e.vehicleId : '', wide: true },
      { id: 'plate', label: t('mnt.plateText'), hint: t('mnt.plateHint'), wide: true },
      { id: 'issue', label: t('mnt.issue'), type: 'textarea', req: true, wide: true, max: 250, ph: t('mnt.issuePh') },
      { id: 'priority', label: t('mnt.priority'), type: 'select', opts: opts(['low', 'medium', 'high'], 'pr.'), value: 'medium', wide: true },
      { id: 'files', label: t('mnt.photos'), type: 'files', kind: 'attach', wide: true }
    ],
    onSubmit: x => {
      if (!x.vehicleId && !x.plate) return t('err.vehOrPlate');
      return withFiles(x.files, 'mnt', saved => {
        DB.maint.push({ id: nextId('mnt', 'M-'), vehicleId: x.vehicleId, plate: x.plate, issue: x.issue, priority: x.priority, status: 'requested', source: 'portal', opened: today(), by: e ? e.name : userName(u), byUser: u.id, empId: e ? e.id : '', files: saved });
        save(); closeModal(); toast(t('portal.maintSent')); render();
      });
    }
  });
};
A_.newMaint = d => { if (!canView('fleet')) go(firstPage()); newMaintModal(d?.id); };
A_.maintAccept = d => { const m = DB.maint.find(z => z.id === d.id); m.status = 'open'; m.accepted = today(); const v = veh(m.vehicleId); if (v) { v.status = 'maintenance'; (v.log = v.log || []).push({ date: today(), text: t('log.maintOpen', { i: m.issue }) }); } save(); toast(t('toast.maintAccepted')); render(); };
A_.maintDecline = d => openModal({ title: t('mnt.decline'), desc: t('mnt.declineDesc'), submit: t('mnt.decline'), danger: true, fields: [{ id: 'note', label: t('mnt.declineReason'), type: 'textarea', req: true, wide: true }], onSubmit: x => { const m = DB.maint.find(z => z.id === d.id); Object.assign(m, { status: 'declined', note: x.note, declinedAt: today() }); save(); toast(t('toast.maintDeclined'), 'warn'); render(); } });
A_.maintBuy = d => {
  const m = maintOf(d.id); const lr = linkedReqs(m).filter(r => r.type === 'parts');
  const pr = lr.filter(r => r.status === 'approved').pop(), waiting = lr.some(r => r.status === 'pending');
  openModal({
    title: t('mnt.buy'), desc: t('mnt.buyDesc'), submit: t('act.confirm'),
    pre: waiting && !pr ? `<div class="note warn" style="margin:0 0 14px">${ic('info')}<div>${esc(t('mnt.partsPending'))}</div></div>` : '',
    fields: [{ id: 'vendor', label: t('mnt.vendor'), req: true, value: m.vendor || (pr && pr.vendor) || '' }, { id: 'cost', label: `${t('mnt.cost')} (${t('sar')})`, type: 'number', min: 0, req: true, value: m.cost || (pr && pr.amount) || '' }, { id: 'files', label: t('mnt.receipt'), type: 'files', kind: 'receipt', wide: true }],
    onSubmit: x => withFiles(x.files, 'mnt', saved => { Object.assign(m, { vendor: x.vendor, cost: x.cost, status: 'purchased', purchased: today() }); if (saved.length) m.files = [...(m.files || []), ...saved]; save(); closeModal(); toast(t('toast.saved')); render(); })
  });
};
A_.maintClose = d => openModal({
  title: t('mnt.close'), desc: t('mnt.closeDesc'), submit: t('mnt.close'),
  fields: [{ id: 'note', label: t('mnt.note'), type: 'textarea', wide: true }, { id: 'invNo', label: t('mnt.invNo') }, { id: 'invAmount', label: `${t('mnt.invAmount')} (${t('sar')})`, type: 'number', min: 0 }, { id: 'files', label: t('mnt.invoice'), type: 'files', kind: 'invoice', wide: true, hint: t('mnt.invHint') }],
  onSubmit: x => withFiles(x.files, 'mnt', saved => {
    const m = DB.maint.find(z => z.id === d.id);
    Object.assign(m, { status: 'closed', closed: today(), note: x.note });
    if (x.invNo || x.invAmount || saved.length) { m.invoice = { no: x.invNo, amount: Number(x.invAmount) || 0, files: saved }; if (!m.cost && m.invoice.amount) m.cost = m.invoice.amount; }
    const v = veh(m.vehicleId); if (v) { v.lastMaintenance = today(); if (!DB.maint.some(z => z.vehicleId === v.id && ['open', 'purchased'].includes(z.status))) v.status = 'ready'; (v.log = v.log || []).push({ date: today(), text: t('log.maint', { i: m.issue }) }); }
    save(); closeModal(); toast(t('toast.maintClosed')); render();
  })
});
A_.maintParts = d => A_.newReq({ type: 'parts', maintId: d.id });
A_.maintCustody = d => A_.newReq({ type: 'custody_maint', maintId: d.id });
A_.maintAssign = d => {
  const m = maintOf(d.id);
  openModal({
    title: t('assign.btn'), desc: t('assign.maintHint'), size: 'sm', submit: t('act.save'),
    fields: [{ id: 'user', label: t('assign.to'), type: 'select', opts: userOpts(), value: m.assignedTo || '', wide: true }, { id: 'tech', label: t('assign.tech'), value: m.technician || '', wide: true }],
    onSubmit: x => { const u = DB.users.find(z => z.id === x.user); m.assignedTo = x.user; m.assignedName = u ? userName(u) : ''; m.technician = x.tech; save(); toast(t('assign.done')); render(); }
  });
};
function linkedReqHTML(m, full) {
  const lr = linkedReqs(m);
  if (!lr.length) return `<div class="mut sm" style="margin-top:8px">${esc(t('mnt.noLinked'))}</div>`;
  return lr.map(r => {
    const tone = r.status === 'approved' ? 'ok' : r.status === 'rejected' ? 'bad' : 'warn';
    return `<div class="lreq"><div class="lh">${chip(t('rtype.' + r.type), 'info nodot')}${chip(t('st.' + r.status), tone)}<span class="mut sm">${esc(r.id)}</span>${r.amount ? `<b>${esc(SAR(r.amount))}</b>` : ''}</div>${r.vendor ? `<div class="sm">${esc(t('req.vendor'))}: <b>${esc(r.vendor)}</b></div>` : ''}${r.holderName ? `<div class="sm">${esc(t('req.holder'))}: <b>${esc(r.holderName)}</b></div>` : ''}${full && r.items ? `<div class="ltxt">${esc(r.items)}</div>` : ''}${wfSteps(r)}${filesHTML(r.files)}<div>${btn('reqDetail', t('act.details'), { cls: 'sm', icon: 'file', data: { id: r.id } })}</div></div>`;
  }).join('');
}
const maintOrder = m => (m.source === 'portal' ? ['requested', 'open', 'purchased', 'closed'] : ['open', 'purchased', 'closed']);
const maintSteps = m => { const order = maintOrder(m), idx = order.indexOf(m.status); return stepsHTML(order.map((k, i) => ({ label: t('mst.' + k), st: i < idx ? 'done' : i === idx ? (m.status === 'closed' ? 'done' : 'cur') : '' }))); };
A_.maintDetail = d => {
  const m = maintOf(d.id); if (!m) return;
  const v = veh(m.vehicleId) || {}, staff = !isField(user());
  const kv = [[t('veh.vehicle'), `${v.type || ''} ${v.plate || m.plate || '—'}`.trim()], [t('mnt.priority'), t('pr.' + m.priority)], [t('req.status'), t('mst.' + m.status)], [t('mnt.by'), m.by || '—'], [t('req.date'), fmtDate(m.opened)]];
  if (m.assignedName || m.technician) kv.push([t('mnt.assigned'), [...new Set([m.assignedName, m.technician].filter(Boolean))].join(' · ')]);
  if (m.accepted) kv.push([t('mnt.acceptedOn'), fmtDate(m.accepted)]);
  if (m.vendor) kv.push([t('mnt.vendor'), m.vendor]);
  if (m.cost) kv.push([t('mnt.cost'), SAR(m.cost)]);
  if (m.purchased) kv.push([t('mnt.purchasedOn'), fmtDate(m.purchased)]);
  if (m.closed) kv.push([t('mnt.closedOn'), fmtDate(m.closed)]);
  if (m.note) kv.push([t('req.note'), m.note]);
  kv.push(...mFleetKV(m));
  const inv = m.invoice;
  openModal({
    title: `${t('mnt.details')} ${m.id}`, desc: m.issue, size: 'lg', noSubmit: true, cancel: t('act.close'),
    body: kv.map(([k, val]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(val)}</b></div>`).join('') + mLocHTML(m) +
      ((m.files || []).length ? `<h4 style="margin:18px 0 2px">${esc(t('req.files'))}</h4>${filesHTML(m.files)}` : '') +
      (m.status === 'declined' ? '' : `<h4 style="margin:20px 0 4px">${esc(t('mnt.path'))}</h4>${maintSteps(m)}`) +
      (staff ? `<h4 style="margin:22px 0 0">${esc(t('mnt.linked'))}</h4>${linkedReqHTML(m, true)}` : '') +
      (staff ? settleKV(m) : '') +
      (staff && inv ? `<h4 style="margin:22px 0 2px">${esc(t('mnt.invoice'))}</h4>${inv.no ? `<div class="kv"><span>${esc(t('mnt.invNo'))}</span><b>${esc(inv.no)}</b></div>` : ''}${inv.amount ? `<div class="kv"><span>${esc(t('mnt.invAmount'))}</span><b>${esc(SAR(inv.amount))}</b></div>` : ''}${filesHTML(inv.files)}` : ''),
    extraFoot: btn('printMaint', t('print.form'), { icon: 'printer', data: { id: m.id } }) + (m.settle ? settleBtns(m) : '') + (canEdit('fleet') && ['open', 'purchased'].includes(m.status) ? btn('maintParts', t('mnt.partsReq'), { icon: 'package', data: { id: m.id } }) + btn('maintCustody', t('mnt.custodyReq'), { icon: 'wallet', data: { id: m.id } }) : '')
  });
};
/* reports from the mobile app (v38): kind, the technician's step and his inspection */
const mStage = m => (m.status === 'closed' ? 'done' : m.stage || '');
const mKindChips = m => (m.kind ? chip(t('mk.' + m.kind), m.kind === 'breakdown' ? 'bad' : 'info nodot') + (m.status !== 'declined' && mStage(m) ? chip(t('mstg.' + mStage(m)), mStage(m) === 'done' ? 'ok' : ['tow', 'part'].includes(mStage(m)) ? 'bad' : 'warn') : '') : '');
function mFleetKV(m) {
  const kv = [];
  if (m.kind) kv.push([t('mnt.kind'), t('mk.' + m.kind)]);
  if (m.cat) kv.push([t('mnt.cat'), t((m.kind === 'service' ? 'msv.' : 'mcat.') + m.cat)]);
  if (m.stage) kv.push([t('mnt.stage'), t('mstg.' + mStage(m))]);
  if (m.km) kv.push([t('mnt.km'), Number(m.km).toLocaleString('en-US')]);
  const x = m.inspect;
  if (x) { kv.push([t('mnt.fault'), t('mft.' + x.fault)], [t('mnt.action'), t('ma.' + x.action)]); if (x.part) kv.push([t('mnt.part'), x.part]); if (x.notes) kv.push([t('mnt.techNotes'), x.notes]); }
  if (m.finish && m.finish.notes) kv.push([t('mstg.done'), m.finish.notes]);
  return kv;
}
const mLocHTML = m => (m.loc && isFinite(m.loc.lat) ? `<div class="kv"><span>${esc(t('mnt.loc'))}</span><b><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(m.loc.lat + ',' + m.loc.lng)}" target="_blank" rel="noopener">${esc(t('mnt.map'))}</a></b></div>` : '');
function maintCard(m) {
  const v = veh(m.vehicleId) || {}, ed = canEdit('fleet'), plate = v.plate || m.plate || '—';
  const tone = m.status === 'requested' ? 't-vi' : m.priority === 'high' ? 't-co' : m.priority === 'medium' ? 't-sa' : 't-gr';
  const acts = [btn('maintDetail', t('act.details'), { cls: 'sm', icon: 'file', data: { id: m.id } }), btn('printMaint', '', { cls: 'sm', icon: 'printer', title: t('print.form'), data: { id: m.id } })];
  if (ed && m.status === 'requested') acts.push(btn('maintAccept', t('mnt.accept'), { cls: 'ok sm', icon: 'check', data: { id: m.id } }), btn('maintDecline', t('mnt.decline'), { cls: 'sm bad', icon: 'x', data: { id: m.id } }));
  if (ed && ['requested', 'open', 'purchased'].includes(m.status)) acts.push(btn('maintAssign', '', { cls: 'sm', icon: 'user-check', data: { id: m.id }, title: t('assign.btn') }));
  if (ed && m.status === 'open') acts.push(btn('maintParts', t('mnt.partsReq'), { cls: 'sm', icon: 'package', data: { id: m.id } }));
  if (ed && ['open', 'purchased'].includes(m.status)) acts.push(btn('maintCustody', t('mnt.custodyReq'), { cls: 'sm', icon: 'wallet', data: { id: m.id } }));
  if (ed && m.status === 'open') acts.push(btn('maintBuy', t('mnt.buy'), { cls: 'sm', icon: 'receipt', data: { id: m.id } }));
  if (m.settle) acts.push(settleBtns(m));
  if (ed && ['open', 'purchased'].includes(m.status)) acts.push(btn('maintClose', t('mnt.close'), { cls: 'ok sm', icon: 'check', data: { id: m.id } }));
  const lr = linkedReqs(m), nf_ = (m.files || []).length;
  const assigned = [...new Set([m.assignedName, m.technician].filter(Boolean))].join(' · ');
  return `<div class="rq rqwide card glass spot"><span class="orb ${tone}">${ic('wrench')}</span><div><div style="display:flex;gap:9px;align-items:center;margin-bottom:6px;flex-wrap:wrap">${m.source === 'portal' ? chip(t('mnt.fromEmployee'), 'info nodot') : ''}${mKindChips(m)}${chip(t('pr.' + m.priority), m.priority === 'high' ? 'bad' : m.priority === 'medium' ? 'warn' : 'ok')}${m.status === 'declined' ? chip(t('mst.declined'), 'bad') : ''}${settleChip(m)}<span class="mut sm">${esc(m.id)}</span></div><h4>${esc(m.issue)}</h4><div class="meta"><span>${ic('truck')}${esc(v.type || '')} ${esc(plate)}</span>${m.source === 'portal' || m.source === 'app' ? `<span>${ic('user')}${esc(m.by)}</span>` : ''}<span>${ic('calendar')}${esc(fmtDate(m.opened))}</span>${m.cost ? `<span>${esc(SAR(m.cost))}${m.vendor ? ' · ' + esc(m.vendor) : ''}</span>` : ''}${assigned ? `<span>${ic('user-check')}${esc(assigned)}</span>` : ''}${nf_ ? `<span>${ic('paperclip')}${nf_}</span>` : ''}</div>${m.status === 'declined' ? (m.note ? `<div class="mut sm" style="margin-top:8px">${esc(t('req.note'))}: ${esc(m.note)}</div>` : '') : maintSteps(m)}${lr.length ? `<div style="margin-top:6px">${linkedReqHTML(m, false)}</div>` : ''}${m.invoice && m.invoice.files && m.invoice.files.length ? `<div style="margin-top:8px"><span class="mut sm">${esc(t('mnt.invoice'))}${m.invoice.no ? ' · ' + esc(m.invoice.no) : ''}</span>${filesHTML(m.invoice.files)}</div>` : ''}</div><div class="ra">${acts.join('')}</div></div>`;
}
/* ================= ACCIDENTS (fleet phase 2, migration v39) =================
   Reported by the courier in the app, reviewed and referred by the technician; then the fleet manager
   (papers and fault share), HR (company papers and the claim) and finance (the compensation).
   Every step goes through a database function; the table is read here and never written directly. */
const ACC = { rows: null, at: 0, busy: false, missing: false, saved: undefined };
const ACC_VIEW = { fleet: 'fleet', people: 'hr', finance: 'finance' };
function loadAccidents(force) {
  if (!SRV.on || ACC.busy || (!force && ACC.rows && Date.now() - ACC.at < 20000)) return;
  ACC.busy = true;
  sb.from('accidents').select('id,data,created_at').order('created_at', { ascending: false }).limit(300).then(r => {
    ACC.busy = false; ACC.at = Date.now();
    if (r.error) { ACC.missing = true; ACC.rows = []; } else { ACC.missing = false; ACC.rows = r.data.map(x => ({ ...x.data, id: x.id })); }
    render();
  }, () => { ACC.busy = false; });
}
const accList = () => ACC.rows || [];
const accStage = a => (a.status === 'closed' ? 'closed' : a.stage || 'new');
const accTone = a => ({ closed: 'ok', fleet: 'warn', hr: 'warn', finance: 'warn' }[accStage(a)] || 'bad');
const accCount = st => accList().filter(a => accStage(a) === st).length;
const accActionable = (a, view) => accStage(a) === view && canEdit(view === 'hr' ? 'people' : view);
function accTab(page) {
  const view = ACC_VIEW[page];
  if (SRV.on) loadAccidents(false); else if (ACC.rows === null) ACC.rows = [];
  if (ACC.rows === null) return card(`<p class="mut">${esc(t('acc.loading'))}</p>`);
  if (ACC.missing) return card(emptyState(t('acc.notReady'), '', ''));
  const list = accList().slice().sort((x, y) => (accActionable(y, view) - accActionable(x, view)) || ((accStage(x) === 'closed') - (accStage(y) === 'closed')) || String(y.reportedAt || y.opened || '').localeCompare(String(x.reportedAt || x.opened || '')));
  return `<div class="note" style="margin-bottom:14px">${ic('info')}<div>${esc(t('acc.flow'))}</div></div>` +
    (list.length ? `<div class="list stag">${list.map(a => accCard(a, view)).join('')}</div>` : card(emptyState(t('acc.emptyT'), t('acc.emptyD'), '')));
}
function accCard(a, view) {
  const v = veh(a.vehicleId) || {}, st = accStage(a), f = a.fleet || {};
  const act = accActionable(a, view) ? btn('accStep', t('acc.do.' + view), { cls: 'pri sm', icon: 'check', data: { id: a.id } }) : '';
  return `<div class="rq rqwide card glass spot"><span class="orb ${accTone(a)}">${ic('alert')}</span><div>
    <div style="display:flex;gap:9px;align-items:center;margin-bottom:6px;flex-wrap:wrap">${chip(t('acc.st.' + st), accTone(a))}${a.injury ? chip(t('acc.injury'), 'bad') : ''}${a.damage ? chip(t('acc.sev.' + a.damage.severity), a.damage.severity === 'severe' ? 'bad' : a.damage.severity === 'medium' ? 'warn' : 'ok') : ''}${f.fault !== undefined ? chip(t('acc.faultChip', { n: f.fault }), 'info nodot') : ''}<span class="mut sm">${esc(a.id)}</span></div>
    <h4 dir="auto">${esc(String((a.tri && a.tri.corrected) || a.desc || '').slice(0, 140))}</h4>
    <div class="meta"><span>${ic('truck')}${esc(v.type || '')} ${esc(a.plate || '')}</span><span>${ic('user')}${esc(a.by || '—')}</span><span>${ic('calendar')}${esc(fmtDate(a.opened))}</span>${a.tech && a.tech.name ? `<span>${ic('user-check')}${esc(a.tech.name)}</span>` : ''}${a.fin && a.fin.amount ? `<span>${esc(SAR(a.fin.amount))}</span>` : ''}</div></div>
    <div class="ra">${btn('accDetail', t('act.details'), { cls: 'sm', icon: 'file', data: { id: a.id } })}${act}</div></div>`;
}
const accKV = (k, v) => `<div class="kv"><span>${esc(k)}</span><b dir="auto">${esc(v)}</b></div>`;
const accDocs = (docs, keys) => keys.filter(k => docs && docs[k] && docs[k].length).map(k => `<div class="mut sm" style="margin-top:8px">${esc(t('acc.doc.' + k))}</div>${filesHTML(docs[k])}`).join('');
function accBody(a) {
  const d = a.damage || {}, h = a.how || {}, tri = a.tri, f = a.fleet, hr = a.hr, fin = a.fin;
  const loc = a.loc && isFinite(a.loc.lat) ? `<div class="kv"><span>${esc(t('mnt.loc'))}</span><b><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.loc.lat + ',' + a.loc.lng)}" target="_blank" rel="noopener">${esc(t('mnt.map'))}</a></b></div>` : '';
  let s = `<h4 style="margin:0 0 2px">${esc(t('acc.h.report'))}</h4>` +
    accKV(t('acc.stage'), t('acc.st.' + accStage(a))) + accKV(t('acc.by'), a.by || '—') + accKV(t('veh.vehicle'), [(veh(a.vehicleId) || {}).type, a.plate].filter(Boolean).join(' ') || '—') + accKV(t('acc.date'), fmtDate(a.opened)) +
    accKV(t('acc.injury'), a.injury ? t('acc.yes') + (a.injuryNote ? ' · ' + a.injuryNote : '') : t('acc.no')) +
    accKV(t('acc.zones'), (d.zones || []).map(z => t('acc.z.' + z)).join('، ') || '—') + accKV(t('acc.sev'), d.severity ? t('acc.sev.' + d.severity) : '—') + accKV(t('acc.drivable'), d.drivable === false ? t('acc.no') : t('acc.yes')) +
    accKV(t('acc.how'), h.type ? t('acc.how.' + h.type) : '—') + (h.otherPlate ? accKV(t('acc.otherPlate'), h.otherPlate) : '') + accKV(t('acc.desc'), a.desc || '—') + loc +
    ((a.photos || []).length || (a.extra || []).length ? `<div class="mut sm" style="margin-top:8px">${esc(t('acc.photos'))}</div>${filesHTML([...(a.photos || []), ...(a.extra || [])])}` : '');
  if (tri) s += `<h4 style="margin:20px 0 2px">${esc(t('acc.h.tech'))}</h4>` + accKV(t('acc.tech'), tri.by || (a.tech && a.tech.name) || '—') + accKV(t('acc.corrected'), tri.corrected) +
    accKV(t('acc.drivable'), tri.drivable ? t('acc.yes') : t('acc.no')) + accKV(t('acc.tow'), tri.tow ? t('acc.yes') : t('acc.no')) + accKV(t('acc.techNotes'), tri.notes || '—') + ((tri.photos || []).length ? filesHTML(tri.photos) : '');
  if (f) s += `<h4 style="margin:20px 0 2px">${esc(t('acc.h.fleet'))}</h4>` + accKV(t('acc.reportType'), t('acc.rt.' + f.reportType)) + (f.reportNo ? accKV(t('acc.reportNo'), f.reportNo) : '') +
    (f.estimate ? accKV(t('acc.estimate'), SAR(f.estimate)) : '') + accKV(t('acc.fault'), f.fault + '%') + accKV(t('acc.doneBy'), (f.by || '—') + ' · ' + fmtDate(String(f.at || '').slice(0, 10))) + accDocs(f.docs, ['registration', 'license', 'report', 'estimate']);
  if (hr) s += `<h4 style="margin:20px 0 2px">${esc(t('acc.h.hr'))}</h4>` + (hr.claimNo ? accKV(t('acc.claimNo'), hr.claimNo) : '') + (hr.insurer ? accKV(t('acc.insurer'), hr.insurer) : '') +
    accKV(t('acc.comp'), hr.compensation ? t('acc.yes') : t('acc.no')) + accKV(t('acc.doneBy'), (hr.by || '—') + ' · ' + fmtDate(String(hr.at || '').slice(0, 10))) + accDocs(hr.docs, ['cr', 'vat', 'iban', 'address']);
  if (fin) s += `<h4 style="margin:20px 0 2px">${esc(t('acc.h.fin'))}</h4>` + accKV(t('acc.amount'), SAR(fin.amount)) + (fin.ref ? accKV(t('acc.ref'), fin.ref) : '') + accKV(t('acc.recvDate'), fmtDate(fin.date)) + accKV(t('acc.doneBy'), fin.by || '—') + ((fin.files || []).length ? filesHTML(fin.files) : '');
  if (a.outcome) s += `<div class="note" style="margin-top:16px">${ic('check')}<div>${esc(t('acc.out.' + a.outcome))}</div></div>`;
  return s;
}
A_.accDetail = d => {
  const a = accList().find(x => x.id === d.id); if (!a) return;
  const view = ACC_VIEW[UI.page];
  openModal({ title: `${t('acc.one')} ${a.id}`, desc: a.plate || '', size: 'lg', noSubmit: !accActionable(a, view), cancel: t('act.close'), body: accBody(a),
    ...(accActionable(a, view) ? { submit: t('acc.do.' + view), onSubmit: () => { closeModal(); A_.accStep({ id: a.id }); return false; } } : {}) });
};
async function accRpc(name, args) {
  const r = await sb.rpc(name, args);
  if (r.error) { toast(t(r.error.code === '42501' ? 'sync.denied' : /wrong step/.test(r.error.message || '') ? 'acc.err.stale' : 'acc.err.save'), 'bad'); loadAccidents(true); return null; }
  const i = accList().findIndex(x => x.id === r.data.id); if (i >= 0) ACC.rows[i] = r.data;
  closeModal(); toast(t('acc.saved')); render(); loadAccidents(true);
  return r.data;
}
/* uploads several file fields at once; answers { key: [files] } */
function accUpload(x, keys, cb) {
  const items = keys.flatMap(k => (x[k] || []).map(it => ({ ...it, kind: k })));
  return withFiles(items, 'acc', saved => { const docs = {}; keys.forEach(k => { docs[k] = saved.filter(f => f.kind === k); }); cb(docs); });
}
A_.accStep = async d => {
  const a = accList().find(x => x.id === d.id); if (!a) return;
  const view = ACC_VIEW[UI.page]; if (!accActionable(a, view)) return;
  if (view === 'fleet') {
    openModal({ title: t('acc.do.fleet') + ' · ' + a.id, desc: t('acc.fleetD'), size: 'lg', submit: t('acc.send.fleet'),
      fields: [
        { id: 'registration', label: t('acc.doc.registration'), type: 'files', kind: 'registration', req: true, wide: true },
        { id: 'license', label: t('acc.doc.license'), type: 'files', kind: 'license', req: true, wide: true },
        { id: 'reportType', label: t('acc.reportType'), type: 'select', opts: [['najm', t('acc.rt.najm')], ['traffic', t('acc.rt.traffic')]], value: 'najm' },
        { id: 'reportNo', label: t('acc.reportNo'), max: 40 },
        { id: 'report', label: t('acc.doc.report'), type: 'files', kind: 'report', req: true, wide: true },
        { id: 'estimate', label: t('acc.doc.estimate'), type: 'files', kind: 'estimate', req: true, wide: true },
        { id: 'estAmount', label: t('acc.estimate'), type: 'number', min: 0 },
        { id: 'fault', label: t('acc.fault'), type: 'select', opts: [0, 25, 50, 75, 100].map(n => [String(n), t('acc.faultOpt', { n })]), value: '0', hint: t('acc.faultH') }
      ],
      onSubmit: x => accUpload(x, ['registration', 'license', 'report', 'estimate'], docs =>
        accRpc('acc_fleet', { p_id: a.id, p_docs: docs, p_report_type: x.reportType, p_report_no: x.reportNo, p_estimate: x.estAmount === '' ? null : Number(x.estAmount), p_fault: Number(x.fault) })) && false });
    return;
  }
  if (view === 'hr') {
    if (ACC.saved === undefined && sb) { const r = await sb.rpc('acc_company_docs'); ACC.saved = r.error ? null : (r.data && r.data.docs) || null; }
    const saved = ACC.saved, have = k => saved && saved[k] && saved[k].length;
    openModal({ title: t('acc.do.hr') + ' · ' + a.id, desc: t('acc.hrD'), size: 'lg', submit: t('acc.send.hr'),
      body: saved ? `<div class="note" style="margin-bottom:12px">${ic('info')}<div>${esc(t('acc.savedNote'))}</div></div>` : '',
      fields: [
        ...['cr', 'vat', 'iban', 'address'].map(k => ({ id: k, label: t('acc.doc.' + k) + (have(k) ? ' — ' + t('acc.savedHave') : ''), type: 'files', kind: k, req: !have(k), wide: true })),
        { id: 'claimNo', label: t('acc.claimNo'), max: 60 },
        { id: 'insurer', label: t('acc.insurer'), max: 80 },
        { id: 'comp', label: t('acc.comp'), type: 'select', opts: [['1', t('acc.compYes')], ['0', t('acc.compNo')]], value: '1' }
      ],
      onSubmit: x => accUpload(x, ['cr', 'vat', 'iban', 'address'], docs => {
        ['cr', 'vat', 'iban', 'address'].forEach(k => { if (!docs[k].length && have(k)) docs[k] = saved[k]; });
        accRpc('acc_hr', { p_id: a.id, p_docs: docs, p_claim_no: x.claimNo, p_insurer: x.insurer, p_compensation: x.comp === '1' }).then(r => { if (r) ACC.saved = docs; });
      }) && false });
    return;
  }
  openModal({ title: t('acc.do.finance') + ' · ' + a.id, desc: t('acc.finD'), submit: t('acc.send.finance'),
    fields: [
      { id: 'amount', label: t('acc.amount'), type: 'number', min: 0, req: true },
      { id: 'date', label: t('acc.recvDate'), type: 'date', value: today(), req: true },
      { id: 'ref', label: t('acc.ref'), max: 60 },
      { id: 'files', label: t('acc.receipt'), type: 'files', kind: 'receipt', wide: true }
    ],
    onSubmit: x => {
      if (!(Number(x.amount) > 0)) { toast(t('acc.err.amount'), 'bad'); return false; }
      return withFiles(x.files, 'acc', files => accRpc('acc_finance', { p_id: a.id, p_amount: Number(x.amount), p_ref: x.ref, p_date: x.date || today(), p_files: files })) && false;
    } });
};

/* ---------- drivers' papers (fleet): driver card, residence permit and Ajeer contract of everyone who drives ---------- */
const drvList = () => DB.employees.filter(e => empKind(e) === 'courier' || DB.vehicles.some(v => (v.drivers || []).some(d => d.active && d.empId === e.id)));
const drvVeh = e => DB.vehicles.find(v => (v.drivers || []).some(d => d.active && d.empId === e.id)) || veh(e.vehicleId);
const drvKinds = e => (isSaudi(e) ? ['driver'] : ['driver', 'iqama', 'ajeer']);
function drvState(e) {
  const ds = drvKinds(e).map(k => daysUntil(e[DOC_KINDS[k]]));
  if (ds.some(d => d !== null && d < 0)) return 'expired';
  if (ds.some(d => d === null)) return 'missing';
  if (ds.some(d => d <= 30)) return 'soon';
  return 'ok';
}
function driversTab() {
  const all = drvList(), f = UI.flt.drvdocs || 'all', ed = canEdit('people');
  const cnt = k => all.filter(e => k === 'all' || drvState(e) === k).length;
  const rank = { expired: 0, missing: 1, soon: 2, ok: 3 };
  const list = all.filter(e => (f === 'all' || drvState(e) === f) && matchQ('fleet', e.name, e.id, e.phone || '', e.driverNo || '', (drvVeh(e) || {}).plate || ''))
    .sort((a, b) => rank[drvState(a)] - rank[drvState(b)] || Math.min(...drvKinds(a).map(k => daysUntil(a[DOC_KINDS[k]]) ?? 9e9)) - Math.min(...drvKinds(b).map(k => daysUntil(b[DOC_KINDS[k]]) ?? 9e9)));
  const cell = (e, k) => {
    if (!drvKinds(e).includes(k)) return `<td class="mut">${esc(t('drv.na'))}</td>`;
    const no = e[DOC_NO[k]], dt = e[DOC_KINDS[k]];
    return `<td><div style="display:flex;flex-direction:column;gap:4px;align-items:flex-start">${dt ? expChip(dt) : chip(t('drv.missing'), 'bad')}<small class="mut">${esc(no || '—')}${dt ? ' · ' + esc(fmtDate(dt)) : ''}</small>${ed && dt ? btn('renewDoc', t('act.renew'), { cls: 'sm', icon: 'refresh', data: { id: e.id, k } }) : ''}</div></td>`;
  };
  const chips = ['all', 'expired', 'soon', 'missing', 'ok'].map(k => `<button class="${f === k ? 'on' : ''}" data-act="flt" data-page="drvdocs" data-v="${k}">${esc(t('drv.f.' + k))} · ${cnt(k)}</button>`).join('');
  return `<div class="toolbar">${searchBox('fleet', t('drv.search'))}<div class="fchips">${chips}</div></div>` +
    (list.length ? `<div class="tw"><table><thead><tr><th>${esc(t('drv.driver'))}</th><th>${esc(t('veh.vehicle'))}</th><th>${esc(t('doc.driver'))}</th><th>${esc(t('doc.iqama'))}</th><th>${esc(t('doc.ajeer'))}</th></tr></thead><tbody>${list.map(e => { const v = drvVeh(e); return `<tr><td><div class="person">${avatar(e.name)}<div><b>${esc(e.name)}</b><small>${esc(e.id)}${e.phone ? ' · ' + esc(e.phone) : ''}</small></div></div></td><td>${v ? `<b>${esc(v.type || '')}</b><br><small class="mut">${esc(v.plate || '')}</small>` : `<span class="mut">${esc(t('drv.noVeh'))}</span>`}</td>${cell(e, 'driver')}${cell(e, 'iqama')}${cell(e, 'ajeer')}</tr>`; }).join('')}</tbody></table></div>`
      : emptyState(t(all.length ? 'drv.noMatch' : 'drv.emptyT'), all.length ? '' : t('drv.emptyD')));
}
function pgFleet() {
  const tab = UI.tab.fleet || 'vehicles';
  let body = '';
  if (tab === 'vehicles') {
    const f = UI.flt.fleet || 'all';
    const list = DB.vehicles.filter(v => (f === 'all' || v.status === f) && matchQ('fleet', v.type, v.plate, v.id));
    body = `<div class="toolbar">${searchBox('fleet', t('veh.search'))}<div class="fchips">${['all', 'ready', 'maintenance'].map(k => `<button class="${f === k ? 'on' : ''}" data-act="flt" data-page="fleet" data-v="${k}">${esc(t(k === 'all' ? 'f.all' : 'vst.' + k))}</button>`).join('')}</div></div>` +
      (list.length ? `<div class="grid gcards stag">${list.map(v => {
        const act = v.drivers.map((x, i) => ({ ...x, i })).filter(x => x.active);
        const ed = canEdit('fleet');
        return `<div class="card glass spot"><div class="vtop"><div><h4>${esc(v.type)}</h4>${plateHTML(v.plate)}</div>${chip(t('vst.' + v.status), v.status === 'ready' ? 'ok' : 'warn')}</div>
          <div class="drv">${act.length ? act.map(x => `<span class="tag">${avatar(x.name)}${esc(x.name)}${ed ? `<button class="btn sm ghost" style="height:22px;padding:0 6px" data-act="handover" data-id="${v.id}" data-i="${x.i}" title="${esc(t('drv.handover'))}">${ic('x')}</button>` : ''}</span>`).join('') : `<span class="mut sm">${esc(t('drv.none'))}</span>`}</div>
          <div class="docbars">${docBar(t('doc.registration'), v.registrationExpiry)}${docBar(t('doc.inspection'), v.inspectionExpiry)}${v.opCardExpiry ? docBar(t('doc.opcard'), v.opCardExpiry) : ''}</div>
          <div class="vnums">${v.registrationNo ? `<span>${esc(t('doc.registration'))} <b>${esc(v.registrationNo)}</b></span>` : ''}${v.opCardNo ? `<span>${esc(t('doc.opcard'))} <b>${esc(v.opCardNo)}</b></span>` : ''}<span>${esc(t('veh.lastMaint'))} <b>${esc(fmtDate(v.lastMaintenance))}</b></span></div>
          <div class="cacts">${btn('vehLog', t('act.log'), { cls: 'sm', icon: 'clipboard', data: { id: v.id } })}${ed ? btn('assignDriver', t('drv.add'), { cls: 'sm', icon: 'plus', data: { id: v.id } }) + btn('renewVeh', t('act.renew'), { cls: 'ok sm', icon: 'refresh', data: { id: v.id } }) + btn('newMaint', '', { cls: 'sm', icon: 'wrench', data: { id: v.id }, title: t('mnt.new') }) + btn('editVeh', '', { cls: 'sm', icon: 'edit', data: { id: v.id }, title: t('act.edit') }) + btn('delVeh', '', { cls: 'sm bad', icon: 'trash', data: { id: v.id }, title: t('act.delete') }) : ''}</div></div>`;
      }).join('')}</div>` : card(emptyState(DB.vehicles.length ? t('empty.noMatch') : t('veh.emptyT'), DB.vehicles.length ? '' : t('veh.emptyD'), canEdit('fleet') && !DB.vehicles.length ? btn('addVeh', t('veh.add'), { cls: 'pri', icon: 'plus' }) : '')));
  } else if (tab === 'accidents') {
    body = accTab('fleet');
  } else if (tab === 'drivers') {
    body = card(driversTab());
  } else {
    const list = DB.maint.slice().reverse();
    body = list.length ? `<div class="list stag">${list.map(maintCard).join('')}</div>` : card(emptyState(t('mnt.emptyT'), t('mnt.emptyD'), canEdit('fleet') ? btn('newMaint', t('mnt.new'), { cls: 'pri', icon: 'plus' }) : ''));
  }
  const act = canEdit('fleet') ? btn('newMaint', t('mnt.new'), { icon: 'wrench' }) + btn('addVeh', t('veh.add'), { cls: 'pri', icon: 'plus' }) : '';
  return `<div class="pg">${phead(t('page.fleet'), t('fleet.desc'), act)}${tabsBar('fleet', [['vehicles', t('tab.vehicles'), DB.vehicles.length], ['maint', t('tab.maint'), DB.maint.filter(m => ['requested', 'open', 'purchased'].includes(m.status)).length], ['accidents', t('acc.tab'), accCount('fleet')], ['drivers', t('drv.tab'), drvList().filter(e => ['expired', 'missing', 'soon'].includes(drvState(e))).length]])}<div>${body}</div></div>`;
}
A_.flt = d => { UI.flt[d.page] = d.page === 'approvals' && UI.flt[d.page] === d.v ? 'all' : d.v; render(); };
A_.clearRange = d => { UI.dr[d.page] = {}; render(); };

/* ================= OPERATIONS ================= */
function parseCSV(text) {
  const first = text.split(/\r?\n/)[0] || '';
  const delim = [',', ';', '\t'].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  row.push(cur); rows.push(row);
  return rows.filter(r => r.some(c => String(c).trim()));
}
function matrixToOps(m) {
  const isNum = v => v !== '' && v != null && !isNaN(Number(String(v).replace(/,/g, '')));
  const nameRe = /name|courier|rider|driver|employee|agent|اسم|مندوب|سائق|موظف/i, ordRe = /order|count|deliver|total|shipment|parcel|طلب|طرد|عدد|اجمال|إجمال/i;
  let hi = m.findIndex(r => r.some(c => c !== '' && c != null && !isNum(c)));
  const head = hi >= 0 ? m[hi].map(x => String(x ?? '')) : [];
  const data = m.slice(hi + 1);
  let nc = head.findIndex(h => nameRe.test(h)), oc = head.findIndex(h => ordRe.test(h));
  if (nc < 0) nc = 0;
  if (oc < 0 || oc === nc) { const w = Math.max(...m.map(r => r.length)); oc = -1; for (let c = w - 1; c >= 0; c--) if (c !== nc && data.some(r => isNum(r[c]))) { oc = c; break; } }
  if (oc < 0) return [];
  const map = new Map();
  data.forEach(r => { const n = String(r[nc] ?? '').trim(); const o = Number(String(r[oc] ?? '').replace(/,/g, '')); if (n && !isNaN(o)) map.set(n, (map.get(n) || 0) + o); });
  return [...map].map(([name, orders]) => ({ name, orders })).sort((a, b) => b.orders - a.orders);
}
/* SheetJS 0.20.3 from the vendor's CDN, pinned by hash (0.18.5 had CVE-2023-30533 and CVE-2024-22363) */
const XLSX_SRC = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
const XLSX_SRI = 'sha384-EnyY0/GSHQGSxSgMwaIPzSESbqoOLSexfnSMN2AP+39Ckmn92stwABZynq1JyzdT';
// read values only: no formulas, no HTML, no styles, at most 20,000 rows
const XLSX_OPTS = { cellFormula: false, cellHTML: false, cellStyles: false, cellNF: false, sheetRows: 20001 };
function loadXLSX() {
  return new Promise((res, rej) => {
    if (window.XLSX && window.XLSX.version === '0.20.3') return res(window.XLSX);
    const s = document.createElement('script'); s.src = XLSX_SRC; s.integrity = XLSX_SRI; s.crossOrigin = 'anonymous'; s.referrerPolicy = 'no-referrer';
    s.onload = () => res(window.XLSX); s.onerror = rej; document.head.appendChild(s);
  });
}
/* upload checks: extension, size, name, and the first bytes of the file must match its type */
const BAD_EXT = /\.(exe|bat|cmd|com|sh|ps1|psm1|dll|msi|scr|vbs|vbe|jse?|wsf|jar|apk|app|hta|html?|xhtml|svg|php|py|pl|rb|lnk|iso|reg)$/i;
const SIG = { zip: [0x50, 0x4b, 0x03, 0x04], ole: [0xd0, 0xcf, 0x11, 0xe0], pdf: [0x25, 0x50, 0x44, 0x46], png: [0x89, 0x50, 0x4e, 0x47], jpg: [0xff, 0xd8, 0xff], gif: [0x47, 0x49, 0x46, 0x38] };
const EXT_SIG = { xlsx: 'zip', docx: 'zip', xls: 'ole', doc: 'ole', pdf: 'pdf', png: 'png', jpg: 'jpg', jpeg: 'jpg', gif: 'gif', webp: 'webp', heic: 'ftyp', heif: 'ftyp', csv: 'text', txt: 'text' };
const EXT_MIME = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xls: 'application/vnd.ms-excel', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword', pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', csv: 'text/csv', txt: 'text/plain' };
const extOf = n => (String(n).toLowerCase().match(/\.([a-z0-9]{1,5})$/) || [])[1] || '';
async function checkFile(file, allowed, maxMB) {
  const name = String(file.name || ''), ext = extOf(name);
  if (!name || name.length > 200 || /[\u0000-\u001f<>:"|?*\\/]/.test(name)) return 'file.badName';
  if (BAD_EXT.test(name) || !allowed.includes(ext)) return 'file.badType';
  if (!file.size) return 'file.empty';
  if (file.size > maxMB * 1048576) return 'file.tooBigX';
  // a browser-reported type that clearly belongs to another kind of file
  if (file.type && /^(application\/(x-msdownload|x-sh|x-bat|javascript|x-javascript)|text\/(html|javascript)|image\/svg)/i.test(file.type)) return 'file.badType';
  const head = new Uint8Array(await file.slice(0, 512).arrayBuffer());
  const starts = sig => sig.every((b, i) => head[i] === b);
  const want = EXT_SIG[ext];
  const ok = want === 'text' ? !head.includes(0) && !(head[0] === 0x4d && head[1] === 0x5a) && !/^\s*<(!doctype|html|script|svg)/i.test(new TextDecoder().decode(head))
    : want === 'webp' ? starts([0x52, 0x49, 0x46, 0x46]) && String.fromCharCode(...head.slice(8, 12)) === 'WEBP'
    : want === 'ftyp' ? String.fromCharCode(...head.slice(4, 8)) === 'ftyp'
    : starts(SIG[want]);
  return ok ? null : 'file.badContent';
}
async function handleOpsFile(file) {
  if (!file) return;
  try {
    let matrix;
    if (/\.(xlsx|xls)$/i.test(file.name)) {
      const X = await loadXLSX(); const wb = X.read(await file.arrayBuffer(), XLSX_OPTS);
      matrix = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
    } else matrix = parseCSV(await file.text());
    const rows = matrixToOps(matrix);
    if (!rows.length) { toast(t('ops.parseFail'), 'warn'); return; }
    DB.ops = { file: file.name, at: today(), rows }; save(); toast(t('ops.loaded', { n: rows.length })); render();
  } catch (e) { toast(t('ops.readFail'), 'bad'); }
}
A_.pickOps = () => $('#opsfile')?.click();
A_.opsTemplate = () => downloadCSV('oceanrise-orders-template.csv', [[t('ops.colName'), t('ops.colOrders')]]);
A_.clearOps = () => confirmBox({ title: t('ops.clear'), text: t('ops.clearConfirm'), ok: t('ops.clear'), onOk: () => { DB.ops = null; save(); render(); } });
A_.editTarget = () => openModal({ title: t('ops.target'), desc: t('ops.targetDesc'), size: 'sm', submit: t('act.save'), fields: [{ id: 'n', label: t('ops.targetLabel'), type: 'number', min: 1, req: true, value: DB.target, wide: true }], onSubmit: v => { DB.target = Math.max(1, Number(v.n)); save(); toast(t('toast.saved')); render(); } });
function pgOps() {
  const ed = canEdit('ops'); const o = DB.ops; const tg = DB.target;
  const hidden = `<input type="file" id="opsfile" hidden accept=".csv,.txt,.xlsx,.xls">`;
  const act = (ed ? btn('pickOps', o ? t('ops.replace') : t('ops.upload'), { cls: 'pri', icon: 'upload' }) : '') + (ed ? btn('editTarget', `${t('ops.target')}: ${nf(tg)}`, { icon: 'target' }) : `<span class="chip info nodot">${ic('target')} ${esc(t('ops.target'))}: ${nf(tg)}</span>`) + hidden;
  if (!o && !ed) return `<div class="pg">${phead(t('page.ops'), t('ops.descView'), act)}${card(emptyState(t('ops.noneYetT'), t('ops.noneYetD')))}</div>`;
  if (!o) return `<div class="pg">${phead(t('page.ops'), t('ops.desc'), act)}<div class="drop" id="dropzone"><span class="orb t-gr">${ic('upload')}</span><h3>${esc(t('ops.dropT'))}</h3><p>${esc(t('ops.dropD'))}</p><div class="acts" style="justify-content:center">${ed ? btn('pickOps', t('ops.choose'), { cls: 'pri', icon: 'upload' }) : ''}${btn('opsTemplate', t('ops.template'), { icon: 'download' })}</div></div></div>`;
  const rows = o.rows; const total = rows.reduce((s, r) => s + r.orders, 0); const avg = total / (tg * rows.length);
  const top3 = rows.slice(0, 3);
  const order = [top3[1], top3[0], top3[2]].filter(Boolean);
  const pods = { 0: ['t-sa', 190, 1], 1: ['t-cy', 150, 2], 2: ['t-vi', 120, 3] };
  const rankOf = r => rows.indexOf(r);
  const podium = `<div class="podium">${order.map(r => { const k = rankOf(r); const [tone, h, n] = pods[k]; return `<div class="pod">${avatar(r.name)}<b title="${esc(r.name)}">${esc(r.name)}</b><small>${nf(r.orders)}</small><div class="col ${tone}" style="--h:${h}px">${n}</div></div>`; }).join('')}</div>`;
  return `<div class="pg">${phead(t('page.ops'), t('ops.desc'), act)}
    <div class="grid g4 stag">${[['t-cy', 'users', 'ops.couriers', rows.length, o.file], ['t-bl', 'package', 'ops.total', total, fmtDate(o.at)], ['t-vi', 'target', 'ops.avg', Math.round(avg * 100) + '%', t('ops.vsTarget', { n: nf(tg) })], ['t-sa', 'trophy', 'ops.top', rows[0].name, `${nf(rows[0].orders)} ${t('ops.orders')}`]].map(([tone, i, k, v, foot]) => `<div class="card glass spot kpi ${tone}"><div class="top"><span>${esc(t(k))}</span><span class="orb">${ic(i)}</span></div><div class="num" ${typeof v === 'number' ? `data-count="${v}"` : ''} style="${typeof v === 'string' && v.length > 6 && !/%$/.test(v) ? 'font-size:26px;margin:24px 0 10px' : ''}">${typeof v === 'number' ? nf(v) : esc(v)}</div><div class="foot">${esc(foot)}</div></div>`).join('')}</div>
    <div class="mt">${card(chead(t('ops.podium'), t('ops.podiumSub')) + podium)}</div>
    <div class="mt">${card(chead(t('ops.rank'), t('ops.rankSub'), ed ? btn('clearOps', t('ops.clear'), { cls: 'sm bad', icon: 'trash' }) : '') + `<div class="tw"><table><thead><tr><th>#</th><th>${esc(t('ops.courier'))}</th><th>${esc(t('ops.orders'))}</th><th style="width:34%">${esc(t('ops.achieve'))}</th><th>${esc(t('docs.status'))}</th></tr></thead><tbody>${rows.map((r, i) => { const p = r.orders / tg; return `<tr><td class="mut">${i + 1}</td><td><div class="person">${avatar(r.name)}<b>${esc(r.name)}</b></div></td><td><b>${nf(r.orders)}</b></td><td><div class="dbar" style="grid-template-columns:1fr 52px"><div class="bar"><i style="--w:${clamp(p * 100, 3, 100)};--bc:${p >= 1 ? 'var(--ok)' : p >= .7 ? 'var(--warn)' : 'var(--bad)'}"></i></div><b style="color:var(--ink)">${Math.round(p * 100)}%</b></div></td><td>${chip(t(p >= 1 ? 'ops.hit' : p >= .7 ? 'ops.near' : 'ops.low'), p >= 1 ? 'ok' : p >= .7 ? 'warn' : 'bad')}</td></tr>`; }).join('')}</tbody></table></div>`)}</div></div>`;
}

/* ================= LICENSES ================= */
function licForm(id) {
  const l = id ? DB.licenses.find(x => x.id === id) : {};
  openModal({
    title: id ? t('lic.edit') : t('lic.add'), desc: t('lic.desc'), fields: [{ id: 'name', label: t('lic.name'), req: true, value: l.name, wide: true }, { id: 'authority', label: t('lic.authority'), value: l.authority }, { id: 'ref', label: t('lic.ref'), value: l.ref }, { id: 'expiry', label: t('docs.expiry'), type: 'date', req: true, value: l.expiry, wide: true }],
    onSubmit: v => { if (id) Object.assign(l, v); else DB.licenses.push({ id: nextId('lic', 'L-'), ...v }); save(); toast(t(id ? 'toast.saved' : 'toast.added')); render(); }
  });
}
A_.addLic = () => licForm(); A_.editLic = d => licForm(d.id);
A_.delLic = d => delWithReason(t('lic.delConfirm'), () => DB.licenses.filter(l => l.id === d.id), () => { DB.licenses = DB.licenses.filter(l => l.id !== d.id); });
A_.renewLic = d => { const l = DB.licenses.find(x => x.id === d.id); renewModal({ title: t('act.renew'), desc: l.name, current: l.expiry, onDone: nd => { l.expiry = nd; } }); };
function pgLicenses() {
  const ed = canEdit('licenses'); const list = DB.licenses.slice().sort((a, b) => daysUntil(a.expiry) - daysUntil(b.expiry));
  return `<div class="pg">${phead(t('page.licenses'), t('lic.pageDesc'), ed ? btn('addLic', t('lic.add'), { cls: 'pri', icon: 'plus' }) : '')}${list.length ? `<div class="grid gcards stag">${list.map(l => { const d = daysUntil(l.expiry); const p = d === null ? 0 : clamp(d / 365, 0.03, 1); const c = expTone(d); return `<div class="card glass spot lic"><div class="lring"><svg viewBox="0 0 110 110"><circle class="tr" cx="55" cy="55" r="46"/><circle class="vl" cx="55" cy="55" r="46" style="--p:${p};--c:${c}"/></svg><b>${d < 0 ? '!' : d}<small>${esc(d < 0 ? t('exp.expShort') : t('unit.days'))}</small></b></div><h4>${esc(l.name)}</h4><div class="sub">${esc(l.authority || '—')}${l.ref ? ' · ' + esc(l.ref) : ''}</div><div style="margin:12px 0">${expChip(l.expiry)}</div><div class="mut sm">${esc(fmtDate(l.expiry))}</div>${ed ? `<div class="cacts">${btn('renewLic', t('act.renew'), { cls: 'ok sm', icon: 'refresh', data: { id: l.id } })}${btn('editLic', '', { cls: 'sm', icon: 'edit', data: { id: l.id }, title: t('act.edit') })}${btn('delLic', '', { cls: 'sm bad', icon: 'trash', data: { id: l.id }, title: t('act.delete') })}</div>` : ''}</div>`; }).join('')}</div>` : card(emptyState(t('lic.emptyT'), t('lic.emptyD'), ed ? btn('addLic', t('lic.add'), { cls: 'pri', icon: 'plus' }) : ''))}</div>`;
}

/* ================= APPROVALS ================= */
function pgApprovals() {
  const f = UI.flt.approvals || 'all', me = user();
  const mine = r => canAct(r) || (r.assignedTo === me.id && r.status === 'pending');
  const all = DB.requests.slice().reverse();
  const hit = (r, k) => k === 'all' || (k === 'tasks' ? r.type === 'task' : k === 'mine' ? mine(r) : r.status === k);
  const cnt = k => all.filter(r => hit(r, k)).length;
  const dr = UI.dr.approvals || {};
  const list = all.filter(r => hit(r, f) && reqMatch(r, UI.q.approvals) && (!dr.from || (r.date || '') >= dr.from) && (!dr.to || (r.date || '') <= dr.to));
  return `<div class="pg">${phead(t('page.approvals'), t('appr.desc'), btn('newReq', t('req.new'), { cls: 'pri', icon: 'plus' }))}
    <div class="toolbar">${searchBox('approvals', t('appr.search'))}${dateRange('approvals')}<div class="fchips">${['mine', 'pending', 'approved', 'rejected', 'tasks'].map(k => `<button class="${f === k ? 'on' : ''}" data-act="flt" data-page="approvals" data-v="${k}">${esc(t('af.' + k))} · ${cnt(k)}</button>`).join('')}</div></div>
    ${list.length ? `<div class="list stag">${list.map(reqCard).join('')}</div>` : card(emptyState(all.length ? t('empty.noMatch') : t('req.emptyT'), all.length ? '' : t('req.emptyD'), !all.length ? btn('newReq', t('req.new'), { cls: 'pri', icon: 'plus' }) : ''))}</div>`;
}

/* ================= REPORTS ================= */
function downloadCSV(name, rows) {
  const csv = rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 600);
}
/* report cards per management role (from the management permissions sheet); roles not listed keep the general rules */
const REPORTS_BY_ROLE = {
  ops_manager: ['couriers', 'requests', 'ops', 'maintenance', 'vehicles'],
  finance_manager: ['requests', 'maintenance', 'custody', 'payments', 'vouchers', 'entitlement', 'deductions', 'finEvents', 'finReport'],
  hr_manager: ['employees', 'couriers', 'licenses', 'vehicles', 'empWork'],
  ops_supervisor: ['ops', 'requests'],
  fleet_manager: ['vehicles', 'maintenance', 'custody'],
  fleet_supervisor: ['maintenance', 'vehicles', 'custody']
};
const repList = () => REPORTS_BY_ROLE[user()?.role] || null;
const repAllowed = k => { const l = repList(); return k === 'summary' ? !l : (!l || l.includes(k)); };
const courierEmps = () => DB.employees.filter(e => e.dept === 'operations');
const EXPORTS = {
  couriers: () => [[t('emp.id'), t('emp.name'), t('emp.job'), t('emp.phone'), t('emp.rider'), t('emp.vehicle'), t('emp.driverNo'), t('emp.driverExp'), t('emp.iqamaExp'), t('emp.ajeerExp')], ...courierEmps().map(e => { const v = veh(e.vehicleId); return [e.id, e.name, e.job, e.phone, e.rider, v ? `${v.type || ''} ${v.plate || ''}`.trim() : '', e.driverNo, e.driverExpiry, e.iqamaExpiry, e.ajeerExpiry]; })],
  employees: () => [[t('emp.id'), t('emp.name'), t('emp.job'), t('emp.dept'), t('emp.phone'), t('emp.email'), t('emp.iqamaNo'), t('emp.iqamaExp'), t('emp.ajeerNo'), t('emp.ajeerExp'), t('emp.driverNo'), t('emp.driverExp'), t('leave.balance')], ...DB.employees.map(e => [e.id, e.name, e.job, t('dept.' + e.dept), e.phone, e.email, e.iqamaNo, e.iqamaExpiry, e.ajeerNo, e.ajeerExpiry, e.driverNo, e.driverExpiry, leaveBalance(e)])],
  vehicles: () => [[t('emp.id'), t('veh.type'), t('veh.plate'), t('docs.status'), t('veh.regNo'), t('veh.regExp'), t('veh.inspExp'), t('veh.opNo'), t('veh.opExp'), t('veh.lastMaint')], ...DB.vehicles.map(v => [v.id, v.type, v.plate, t('vst.' + v.status), v.registrationNo, v.registrationExpiry, v.inspectionExpiry, v.opCardNo, v.opCardExpiry, v.lastMaintenance])],
  licenses: () => [[t('lic.name'), t('lic.authority'), t('lic.ref'), t('docs.expiry')], ...DB.licenses.map(l => [l.name, l.authority, l.ref, l.expiry])],
  requests: () => [[t('req.id'), t('req.type'), t('req.from'), t('req.date'), t('req.status'), t('req.details')], ...DB.requests.map(r => [r.id, t('rtype.' + r.type), r.from, r.date, t('st.' + r.status), r.type === 'task' ? r.title : r.details])],
  ops: () => [[t('ops.courier'), t('ops.orders'), t('ops.achieve')], ...(DB.ops?.rows || []).map(r => [r.name, r.orders, Math.round(r.orders / DB.target * 100) + '%'])]
};
A_.exportCSV = d => { if (!repAllowed(d.k)) { toast(t('sync.denied'), 'bad'); return; } const rows = EXPORTS[d.k](); if (rows.length < 2) { toast(t('rep.nodata'), 'warn'); return; } downloadCSV(`oceanrise-${d.k}-${today()}.csv`, rows); };
/* ---------- employee work report: attendance and what he did in the system, for a chosen period ---------- */
const EW_TBL = ['requests', 'maint', 'accidents', 'employees', 'vehicles', 'licenses', 'settings', 'letters', 'perm_grants', 'emp_mail'];
const ewWho = () => [
  ...DB.employees.map(e => [e.id, `${e.name || e.id} · ${e.id}`]),
  ...DB.users.filter(u => !u.empId && u.status === 'active').map(u => ['U:' + u.id, `${userName(u)} · ${t('role.' + u.role)}`])
];
A_.empWork = () => {
  if (!repAllowed('empWork')) { toast(t('sync.denied'), 'bad'); return; }
  const d = new Date(), first = iso(new Date(d.getFullYear(), d.getMonth(), 1));
  openModal({ title: t('ew.title'), desc: t('ew.desc'), submit: t('ew.make'),
    fields: [
      { id: 'who', label: t('ew.who'), type: 'select', opts: ewWho(), req: true, wide: true },
      { id: 'from', label: t('ew.from'), type: 'date', value: first, req: true },
      { id: 'to', label: t('ew.to'), type: 'date', value: today(), req: true },
      { id: 'fmt', label: t('ew.fmt'), type: 'select', opts: [['pdf', t('rep.pdf')], ['csv', t('rep.export')]], value: 'pdf' }
    ],
    onSubmit: x => { if (x.from > x.to) { toast(t('ew.badRange'), 'bad'); return false; } empWorkMake(x); return false; } });
};
async function empWorkMake(x) {
  if (!SRV.on || !sb) { toast(t('audit.server'), 'warn'); return; }
  const isUser = x.who.startsWith('U:');
  const emp = isUser ? null : DB.employees.find(e => e.id === x.who);
  const acct = isUser ? DB.users.find(u => u.id === x.who.slice(2)) : DB.users.find(u => u.empId === x.who);
  const name = emp ? emp.name : userName(acct);
  const to1 = iso(new Date(pdate(x.to).getTime() + 86400000));
  const [att, aud] = await Promise.all([
    emp ? sb.from('att_days').select('*').eq('emp_id', emp.id).gte('d', x.from).lte('d', x.to).order('d', { ascending: true }).limit(400) : Promise.resolve({ data: [], error: null }),
    acct ? sb.from('audit_log').select('id,at,tbl,row_id,action,fields').eq('user_id', acct.id).gte('at', x.from + 'T00:00:00+03:00').lt('at', to1 + 'T00:00:00+03:00').order('at', { ascending: true }).limit(1500) : Promise.resolve({ data: [], error: null })
  ]);
  const days = att.error ? null : att.data || [];      // null: no right to read attendance
  const acts = aud.error ? null : aud.data || [];      // null: no right to read the audit log
  const R = { x, emp, acct, name, days, acts };
  closeModal();
  if (x.fmt === 'csv') { downloadCSV(`oceanrise-employee-work-${(emp && emp.id) || 'user'}-${x.from}-${x.to}.csv`, empWorkRows(R)); return; }
  printHTML(empWorkHTML(R));
}
function empWorkSums(days) {
  const s = { present: 0, absent: 0, leave: 0, off: 0, late: 0, lateMin: 0, early: 0, earlyMin: 0, ot: 0, worked: 0, expected: 0, auto: 0, missing: 0 };
  (days || []).forEach(d => {
    if (d.status === 'present' || d.status === 'mission') s.present++; else if (d.status === 'absent') s.absent++; else if (d.status === 'leave' || d.status === 'excused') s.leave++; else s.off++;
    if (d.late_min) { s.late++; s.lateMin += d.late_min; } if (d.early_min) { s.early++; s.earlyMin += d.early_min; }
    s.ot += d.ot_min || 0; s.worked += d.worked_min || 0; s.expected += d.expected_min || 0; if (d.auto_out) s.auto++; if (d.missing_out) s.missing++;
  });
  return s;
}
const ewAct = a => { const [k, v] = String(a || '').split(':'); return t('audit.' + k) + (v ? ' · ' + t('mst.' + v) : ''); };
const ewTbl = k => (EW_TBL.includes(k) ? t('ew.tbl.' + k) : k);
const ewNote = d => [d.late_min ? t('at.f.late', { m: attMin(d.late_min) }) : '', d.early_min ? t('at.f.early', { m: attMin(d.early_min) }) : '', d.missing_out ? t('at.f.missing') : '', d.auto_out ? t('at.f.auto') : '', d.ot_min ? t('at.f.ot', { m: attMin(d.ot_min) }) : ''].filter(Boolean).join(' · ');
function empWorkRows(R) {
  const rows = [[t('ew.title'), R.name, periodTxt(R.x.from, R.x.to)], []];
  rows.push([t('ew.h.att')]);
  if (R.days === null) rows.push([t('ew.noAttRight')]);
  else { rows.push([t('at.date'), t('at.status'), t('at.firstIn'), t('at.lastOut'), t('at.worked'), t('at.notes')]); R.days.forEach(d => rows.push([d.d, t('at.s.' + d.status), attTime(d.first_in), d.open ? '—' : attTime(d.last_out), d.worked_min ? attMin(d.worked_min) : '', ewNote(d)])); }
  rows.push([], [t('ew.h.acts')]);
  if (R.acts === null) rows.push([t('ew.noAudRight')]);
  else { rows.push([t('audit.when'), t('ew.section'), t('audit.record'), t('audit.what'), t('audit.fields')]); R.acts.forEach(a => rows.push([new Date(a.at).toLocaleString(locale(), { timeZone: 'Asia/Riyadh' }), ewTbl(a.tbl), a.row_id || '', ewAct(a.action), (a.fields || []).join('، ')])); }
  return rows;
}
function empWorkHTML(R) {
  const e = R.emp || {}, s = empWorkSums(R.days);
  const kpis = l => `<div class="kpis">${l.map(([k, v]) => `<div><b>${esc(String(v))}</b><span>${esc(k)}</span></div>`).join('')}</div>`;
  const info = `<table class="list"><tbody>${[[t('emp.name'), R.name], [t('emp.id'), e.id || '—'], [t('emp.job'), e.job || (R.acct ? t('role.' + R.acct.role) : '—')], [t('emp.dept'), e.dept ? (t('dept.' + e.dept) === 'dept.' + e.dept ? e.dept : t('dept.' + e.dept)) : '—'], [t('ew.account'), R.acct ? (R.acct.username || userName(R.acct)) : t('ew.noAccount')]].map(([k, v]) => `<tr><td style="width:32%"><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`;
  let att;
  if (!R.emp) att = `<div class="empty">${esc(t('ew.noEmp'))}</div>`;
  else if (R.days === null) att = `<div class="empty">${esc(t('ew.noAttRight'))}</div>`;
  else if (!R.days.length) att = `<div class="empty">${esc(t('ew.noAtt'))}</div>`;
  else att = kpis([[t('ew.k.present'), s.present], [t('ew.k.absent'), s.absent], [t('ew.k.leave'), s.leave], [t('ew.k.late'), s.late ? `${s.late} · ${attMin(s.lateMin)}` : 0], [t('ew.k.early'), s.early ? `${s.early} · ${attMin(s.earlyMin)}` : 0], [t('ew.k.worked'), attMin(s.worked)], [t('ew.k.expected'), attMin(s.expected)], [t('ew.k.ot'), attMin(s.ot)], [t('ew.k.auto'), s.auto], [t('ew.k.missing'), s.missing]]) +
    `<table class="list"><thead><tr><th>${esc(t('at.date'))}</th><th>${esc(t('at.status'))}</th><th>${esc(t('at.firstIn'))}</th><th>${esc(t('at.lastOut'))}</th><th>${esc(t('at.worked'))}</th><th>${esc(t('at.notes'))}</th></tr></thead><tbody>${R.days.map(d => `<tr><td>${esc(attDow(d.d))} ${esc(fmtDate(d.d))}</td><td>${esc(t('at.s.' + d.status))}</td><td>${esc(attTime(d.first_in))}</td><td>${esc(d.open ? '—' : attTime(d.last_out))}</td><td>${esc(d.worked_min ? attMin(d.worked_min) : '—')}</td><td>${esc(ewNote(d))}</td></tr>`).join('')}</tbody></table>`;
  let act;
  if (!R.acct) act = `<div class="empty">${esc(t('ew.noAccount'))}</div>`;
  else if (R.acts === null) act = `<div class="empty">${esc(t('ew.noAudRight'))}</div>`;
  else if (!R.acts.length) act = `<div class="empty">${esc(t('ew.noActs'))}</div>`;
  else {
    const by = {}; R.acts.forEach(a => { const k = ewTbl(a.tbl); by[k] = (by[k] || 0) + 1; });
    const kinds = {}; R.acts.forEach(a => { const k = String(a.action || '').split(':')[0]; kinds[k] = (kinds[k] || 0) + 1; });
    const daysActive = new Set(R.acts.map(a => new Date(a.at).toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' }))).size;
    act = kpis([[t('ew.k.acts'), R.acts.length], [t('ew.k.activeDays'), daysActive], [t('audit.insert'), kinds.insert || 0], [t('audit.update'), (kinds.update || 0) + (kinds.status || 0) + (kinds.step || 0)], [t('audit.approved'), kinds.approved || 0], [t('audit.delete'), kinds.delete || 0]]) +
      `<div class="two"><div><h3 style="margin:8px 0">${esc(t('ew.bySection'))}</h3><table class="list"><tbody>${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<tr><td>${esc(k)}</td><td>${n}</td></tr>`).join('')}</tbody></table></div><div></div></div>` +
      `<table class="list"><thead><tr><th>${esc(t('audit.when'))}</th><th>${esc(t('ew.section'))}</th><th>${esc(t('audit.record'))}</th><th>${esc(t('audit.what'))}</th></tr></thead><tbody>${R.acts.map(a => `<tr><td>${esc(new Intl.DateTimeFormat(locale(), { timeZone: 'Asia/Riyadh', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(a.at)))}</td><td>${esc(ewTbl(a.tbl))}</td><td>${esc(a.row_id || '—')}</td><td>${esc(ewAct(a.action))}</td></tr>`).join('')}</tbody></table>`;
  }
  const body = `<h2>${esc(t('ew.h.emp'))}</h2>${info}<h2>${esc(t('ew.h.att'))}</h2>${att}<h2>${esc(t('ew.h.acts'))}</h2>${act}`;
  return docHTML({ title: t('ew.title'), ref: `RPT-WORK-${(e.id || 'USER').toUpperCase()}-${R.x.to}`, sub: `${R.name} · ${periodTxt(R.x.from, R.x.to)}`, body, land: true });
}
function pgReports() {
  const s = stats();
  const tiles = [['employees', 'users', 't-cy', DB.employees.length], ['couriers', 'users', 't-gr', courierEmps().length], ['vehicles', 'truck', 't-bl', DB.vehicles.length], ['licenses', 'shield', 't-vi', DB.licenses.length], ['requests', 'circle-check', 't-sa', DB.requests.length], ['ops', 'activity', 't-gr', OPS()?.rows.length || 0], ['maintenance', 'wrench', 't-co', DB.maint.length], ['custody', 'wallet', 't-sa', DB.requests.filter(r => ['custody', 'custody_maint', 'parts', 'advance'].includes(r.type)).length], ...(canView('finance') ? [['payments', 'wallet', 't-co', finReqs().length], ['vouchers', 'receipt', 't-vi', allVouchers().length]] : []), ...(seesEntitlement() ? [['entitlement', 'target', 't-sa', OPS()?.rows.length || DB.ops?.rows.length || 0]] : [])].filter(([k]) => repList() ? repList().includes(k) : k !== 'couriers');
  const tot = s.tracked || 1;
  const rq = k => DB.requests.filter(r => r.status === k).length;
  const rt = DB.requests.length || 1;
  return `<div class="pg">${phead(t('page.reports'), t('rep.desc'))}
    <div class="grid g3 stag">${tiles.map(([k, i, tone, n]) => `<div class="card glass spot kpi rtile ${tone}"><div class="top"><span>${esc(t('rep.' + k))}</span><span class="orb">${ic(i)}</span></div><div class="num" data-count="${n}">${nf(n)}</div><div class="rbtns">${btn('exportCSV', t('rep.export'), { cls: 'sm', icon: 'download', data: { k } })}${btn('pdfReport', t('rep.pdf'), { cls: 'sm pri', icon: 'file-pdf', data: { k } })}</div></div>`).join('')}</div>
    ${repAllowed('summary') ? card(chead(t('print.summary'), t('print.summarySub'), btn('pdfReport', t('rep.pdf'), { cls: 'pri', icon: 'file-pdf', data: { k: 'summary' } }))) : ''}
    ${repAllowed('empWork') ? `<div class="mt">${card(chead(t('ew.title'), t('ew.cardSub'), btn('empWork', t('ew.open'), { cls: 'pri', icon: 'file-pdf' })))}</div>` : ''}
    <div class="grid g2 mt stag">${card(chead(t('rep.health'), t('rep.healthSub')) + (s.tracked ? `<div class="stack"><i style="--w:${s.healthy / tot * 100};--c:var(--ok)"></i><i style="--w:${s.soon / tot * 100};--c:var(--warn)"></i><i style="--w:${s.expired / tot * 100};--c:var(--bad)"></i></div><div class="legend"><span><i style="--c:var(--ok)"></i>${esc(t('rep.valid'))} · ${s.healthy}</span><span><i style="--c:var(--warn)"></i>${esc(t('rep.soon'))} · ${s.soon}</span><span><i style="--c:var(--bad)"></i>${esc(t('rep.expired'))} · ${s.expired}</span></div>` : `<div class="mut">${esc(t('rep.nodata'))}</div>`))}
    ${card(chead(t('rep.flow'), t('rep.flowSub')) + (DB.requests.length ? `<div class="stack"><i style="--w:${rq('approved') / rt * 100};--c:var(--ok)"></i><i style="--w:${rq('pending') / rt * 100};--c:var(--warn)"></i><i style="--w:${rq('rejected') / rt * 100};--c:var(--bad)"></i><i style="--w:${(rq('in_progress') + rq('done')) / rt * 100};--c:var(--info)"></i></div><div class="legend"><span><i style="--c:var(--ok)"></i>${esc(t('st.approved'))} · ${rq('approved')}</span><span><i style="--c:var(--warn)"></i>${esc(t('st.pending'))} · ${rq('pending')}</span><span><i style="--c:var(--bad)"></i>${esc(t('st.rejected'))} · ${rq('rejected')}</span><span><i style="--c:var(--info)"></i>${esc(t('rep.tasks'))} · ${rq('in_progress') + rq('done')}</span></div>` : `<div class="mut">${esc(t('rep.nodata'))}</div>`))}</div></div>`;
}

/* ================= ALERTS ================= */
/* shifts that closed automatically without the hand-over photos (v43): for whoever can edit operations or fleet */
const SHP = { rows: [], at: 0, busy: false };
const canShp = () => canEdit('ops') || canEdit('fleet');
function loadShp() {
  if (!SRV.on || !sb || SHP.busy || !canShp() || Date.now() - SHP.at < 60000) return;
  SHP.busy = true;
  sb.from('shifts').select('id,emp_id,emp_name,vehicle_id,vehicle_label,ended_at').eq('photos_state', 'due').order('ended_at', { ascending: false }).limit(100).then(r => {
    SHP.busy = false; SHP.at = Date.now();
    const rows = r.error ? [] : r.data || [], ch = JSON.stringify(rows) !== JSON.stringify(SHP.rows);
    SHP.rows = rows; if (ch && !MODAL) render();
  }, () => { SHP.busy = false; SHP.at = Date.now(); });
}
setInterval(() => { if (!document.hidden && SRV.me && !SRV.me.must) loadShp(); }, 60000);
function shpNotices(out) {
  loadShp();
  if (canShp()) SHP.rows.forEach(s => out.push({ kind: 'shphoto', id: s.id, icon: 'truck', tone: 'warn', title: t('shp.title', { n: s.emp_name || s.emp_id }), sub: s.vehicle_label || s.vehicle_id, date: iso(new Date(s.ended_at)), chip: chip(t('shp.chip'), 'warn') }));
}
function noticeList() {
  const out = [], u = user(), me = myEmp();
  const cut = iso(new Date(Date.now() - 14 * 864e5));
  if (canEdit('fleet')) DB.maint.filter(m => m.status === 'requested').forEach(m => out.push({ kind: 'fault', id: m.id, icon: 'wrench', tone: m.priority === 'high' ? 'bad' : 'warn', title: m.issue, sub: `${t('mnt.fromEmployee')} · ${m.by || ''} · ${maintLabel(m)}`, date: m.opened, chip: chip(t('pr.' + m.priority), m.priority === 'high' ? 'bad' : m.priority === 'medium' ? 'warn' : 'ok') }));
  finNotices(out, me, u);
  cashNotices(out);
  shpNotices(out);
  DB.requests.filter(r => canAct(r)).forEach(r => out.push({ kind: 'approve', id: r.id, icon: (TYPE_TONE[r.type] || TYPE_TONE.general)[0], tone: 'warn', title: reqTitle(r), sub: `${t('rtype.' + r.type)} · ${r.from}${r.assignedTo === u.id ? ' · ' + t('assign.toMe') : ''}`, date: r.date, chip: chip(t('wf.' + curStep(r).role), 'info nodot') }));
  DB.maint.filter(m => m.byUser === u.id && m.status !== 'requested').forEach(m => { const d = [m.closed, m.purchased, m.accepted, m.declinedAt].filter(Boolean).sort().pop(); if (d && d >= cut) out.push({ kind: 'update', id: m.id, icon: 'wrench', tone: m.status === 'declined' ? 'bad' : 'ok', title: m.issue, sub: `${t('mnt.title')} · ${maintLabel(m)}`, date: d, chip: chip(t('mst.' + m.status), m.status === 'declined' ? 'bad' : m.status === 'closed' ? 'ok' : 'warn') }); });
  DB.requests.filter(r => me && r.empId === me.id && ['approved', 'rejected'].includes(r.status)).forEach(r => { const d = r.decidedAt || (r.workflow || []).map(w => w.at).filter(Boolean).sort().pop(); if (d && d >= cut) out.push({ kind: 'update', id: r.id, icon: (TYPE_TONE[r.type] || TYPE_TONE.general)[0], tone: r.status === 'approved' ? 'ok' : 'bad', title: reqTitle(r), sub: t('rtype.' + r.type), date: d, chip: chip(t('st.' + r.status), r.status === 'approved' ? 'ok' : 'bad') }); });
  return out.sort((a, b) => (a.date < b.date ? 1 : -1));
}
A_.goNotice = d => {
  if (d.k === 'fault') { UI.tab.fleet = 'maint'; go('fleet'); return; }
  if (d.k === 'shphoto') { location.href = '/app/dashbord/tracking/#s=' + encodeURIComponent(d.id); return; }
  if (d.k === 'cash') { UI.tab.ops = 'today'; go(canView('ops') ? 'ops' : 'alerts'); return; }
  if (String(d.id).startsWith('M-')) { A_.maintDetail({ id: d.id }); return; }
  A_.reqDetail({ id: d.id });
};
function pgAlerts() {
  const al = collectAlerts();
  const nt = noticeList();
  const nGroups = [['fault', t('al.faults'), 'bad'], ['cash', t('al.cash'), 'bad'], ['shphoto', t('al.shphoto'), 'warn'], ['pay', t('al.pay'), 'warn'], ['ack', t('al.ack'), 'info'], ['settle', t('al.settle'), 'warn'], ['approve', t('al.actions'), 'warn'], ['update', t('al.updates'), 'info']].map(([k, title, tone]) => [k, title, tone, nt.filter(n => n.kind === k)]).filter(g => g[3].length);
  const groups = [['bad', t('al.expired'), al.filter(a => a.days < 0)], ['warn', t('al.soon'), al.filter(a => a.days >= 0 && a.days <= 30)], ['info', t('al.next'), al.filter(a => a.days > 30)]].filter(g => g[2].length);
  const maint = DB.maint.filter(m => ['requested', 'open', 'purchased'].includes(m.status) && m.priority === 'high' && canView('fleet') && !(canEdit('fleet') && m.status === 'requested'));
  const nCards = nGroups.map(([k, title, tone, items]) => card(chead(title, t('al.count', { n: items.length })) + `<div class="tl">${items.map(n => `<div class="tli" data-act="goNotice" data-k="${n.kind}" data-id="${esc(n.id)}" style="--c:var(--${n.tone === 'ok' ? 'ok' : n.tone === 'bad' ? 'bad' : n.tone === 'warn' ? 'warn' : 'info'})"><i></i><div><b>${esc(n.title)}</b><small>${esc(n.sub)} · ${esc(fmtDate(n.date))}</small></div>${n.chip}</div>`).join('')}</div>`)).join('');
  return `<div class="pg">${phead(t('page.alerts'), t('al.desc'))}
    ${groups.length || maint.length || nGroups.length ? `<div class="grid stag">${nCards}${groups.map(([tone, title, items]) => card(chead(title, t('al.count', { n: items.length })) + `<div class="tl">${items.map(a => `<div class="tli" data-act="go" data-p="${canView(a.page) ? a.page : 'alerts'}" style="--c:${expTone(a.days)}"><i></i><div><b>${esc(a.who)}</b><small>${esc(t(a.doc))} · ${esc(fmtDate(a.date))}</small></div>${expChip(a.date)}</div>`).join('')}</div>`)).join('')}${maint.length ? card(chead(t('al.maint'), t('al.count', { n: maint.length })) + `<div class="tl">${maint.map(m => `<div class="tli" data-act="go" data-p="fleet" style="--c:var(--bad)"><i></i><div><b>${esc(m.issue)}</b><small>${esc((veh(m.vehicleId) || {}).plate || '')} · ${esc(fmtDate(m.opened))}</small></div>${chip(t('pr.high'), 'bad')}</div>`).join('')}</div>`) : ''}</div>` : card(emptyState(t('al.clearT'), t('al.clearD')))}</div>`;
}

/* ================= PORTAL ================= */
function pgPortal() {
  const u = user(), e = myEmp();
  const name = e ? e.name : userName(u);
  const mine = DB.requests.filter(r => (e && r.empId === e.id) || (!e && r.from === name) || r.createdBy === u.id).slice().reverse();
  const bal = e ? leaveBalance(e) : null;
  const myM = DB.maint.filter(m => m.byUser === u.id).slice().reverse();
  /* services are grouped by department in svcHTML() */
  return `<div class="pg">${phead(t('page.portal'), t('portal.desc'))}
    ${dpCard()}
    ${svcHTML()}
    <div class="grid split stag">
      ${card(`<div class="pc-top">${avatar(name)}<div><b style="font-size:20px">${esc(name)}</b><small>${esc(e ? (e.job || '') + ' · ' + e.id : t('role.' + u.role))}</small></div></div>${e ? Object.entries(DOC_KINDS).filter(([k, f]) => e[f]).map(([k, f]) => `<div class="kv"><span>${esc(t('doc.' + k))}${e[DOC_NO[k]] ? ` · ${esc(e[DOC_NO[k]])}` : ''}</span><b>${expChip(e[f])}</b></div>`).join('') + `<div class="kv"><span>${esc(t('emp.dept'))}</span><b>${esc(t('dept.' + e.dept))}</b></div>` : `<div class="note info" style="margin:6px 0 0">${ic('info')}<div>${esc(t('portal.noProfile'))}</div></div>`}`)}
      ${card(chead(t('leave.balance'), t('portal.balSub')) + (e ? `<div style="display:grid;justify-items:center;gap:6px">${(() => { const tot = Number(e.annual ?? 21) || 1; return `<div class="lring"><svg viewBox="0 0 110 110"><circle class="tr" cx="55" cy="55" r="46"/><circle class="vl" cx="55" cy="55" r="46" style="--p:${clamp(bal / tot, 0.02, 1)};--c:${bal === 0 ? 'var(--bad)' : 'var(--cy)'}"/></svg><b>${bal}<small>${esc(t('unit.days'))}</small></b></div>`; })()}<span class="mut sm">${esc(t('leave.used'))}: ${leaveUsed(e)} / ${e.annual ?? 21}</span></div>` : emptyState(t('portal.noBalT'), t('portal.noBalD'))))}
    </div>
    ${hsCard(e) ? `<div class="mt">${hsCard(e)}</div>` : ''}
    ${heldBy(e, u).length ? `<div class="mt">${heldCard(heldBy(e, u))}</div>` : ''}
    ${myM.length ? `<div class="mt">${card(chead(t('portal.maintMine'), t('portal.maintMineSub')) + `<div class="list">${myM.map(m => { const v = veh(m.vehicleId) || {}; const order = ['requested', 'open', 'purchased', 'closed']; const idx = order.indexOf(m.status); return `<div class="kv" style="display:block"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap"><div><b style="display:block">${esc(m.issue)}</b><span class="sm mut">${esc(v.plate || m.plate || '—')} · ${esc(fmtDate(m.opened))} · ${esc(m.id)}</span></div>${chip(t('mst.' + m.status), m.status === 'declined' ? 'bad' : m.status === 'closed' ? 'ok' : 'warn')}${btn('maintDetail', t('act.details'), { cls: 'sm', icon: 'file', data: { id: m.id } })}</div>${m.status === 'declined' ? `<div class="mut sm" style="margin-top:8px">${esc(t('req.note'))}: ${esc(m.note || '—')}</div>` : stepsHTML(order.map((k, i) => ({ label: t('mst.' + k), st: i < idx ? 'done' : i === idx ? (m.status === 'closed' ? 'done' : 'cur') : '' })))}</div>`; }).join('')}</div>`)}</div>` : ''}
    <div class="mt">${card(chead(t('portal.mine'), t('portal.mineSub')) + (mine.length ? `<div class="list">${mine.map(reqCard).join('')}</div>` : emptyState(t('req.emptyT'), t('req.emptyD'))))}</div></div>`;
}

/* ================= USERS ================= */
A_.addUser = () => openModal({
  title: t('usr.add'), desc: t('usr.desc'), fields: [{ id: 'name', label: t('usr.name'), req: true, wide: true }, { id: 'email', label: t('emp.email'), type: 'email', req: !SRV.on }, ...(SRV.on ? [{ id: 'username', label: t('usr.username'), hint: t('usr.usernameHint') }] : []), { id: 'role', label: t('usr.role'), type: 'select', opts: opts(ROLES, 'role.') }, { id: 'empId', label: t('usr.link'), type: 'select', opts: [['', t('opt.none')], ...empOpts()], wide: true }],
  onSubmit: v => { if (SRV.on) { createAccount(v, v.name); return true; } DB.users.push({ id: nextId('usr', 'U-', 1), ...v, status: 'active' }); save(); toast(t('toast.added')); render(); }
});
A_.userRole = d => {};
A_.toggleUser = d => { const u = DB.users.find(x => x.id === d.id); if (u.id === user().id) { toast(t('err.self'), 'warn'); return; } u.status = u.status === 'active' ? 'disabled' : 'active'; save(); render(); };
A_.delUser = d => { if (d.id === user().id) { toast(t('err.self'), 'warn'); return; } confirmBox({ title: t('act.delete'), text: t('usr.delConfirm'), ok: t('act.delete'), onOk: () => { if (SRV.on) { deleteAccount(d.id); return; } DB.users = DB.users.filter(u => u.id !== d.id); save(); render(); } }); };
function permExtras(ed) {
  const lim = card(chead(t('lim.title'), t('lim.sub')) + `<div class="tw"><table><tbody>${MANAGER_ROLES.map(r => `<tr><td><b>${esc(t('role.' + r))}</b></td><td style="width:220px"><input class="in" type="number" min="0" data-change="limit" data-role="${r}" value="${esc(String((DB.limits || {})[r] ?? ''))}" ${ed ? '' : 'disabled'} placeholder="${esc(t('lim.none'))}"></td></tr>`).join('')}<tr><td><b>${esc(t('role.ceo'))}</b></td><td>${esc(t('lim.ceo'))}</td></tr></tbody></table></div>`);
  const td = today(), name = id => { const u = DB.users.find(x => x.id === id); return u ? userName(u) : id; };
  const gr = card(chead(t('grant.title'), t('grant.sub'), ed ? btn('addGrant', t('grant.add'), { cls: 'sm pri', icon: 'plus' }) : '') + ((DB.grants || []).length ? `<div class="tw"><table><thead><tr><th>${esc(t('usr.name'))}</th><th>${esc(t('perm.module'))}</th><th>${esc(t('grant.level'))}</th><th>${esc(t('grant.period'))}</th><th>${esc(t('grant.reason'))}</th><th></th></tr></thead><tbody>${DB.grants.map(g => `<tr><td>${esc(name(g.user_id))}</td><td>${esc(t('page.' + g.page))}</td><td>${esc(t('lv.' + g.level))}</td><td dir="ltr">${esc(g.starts)} → ${esc(g.ends)} ${chip(g.starts <= td && td <= g.ends ? t('grant.active') : g.ends < td ? t('grant.expired') : t('grant.future'), g.starts <= td && td <= g.ends ? 'ok' : 'neutral')}</td><td>${esc(g.reason || '')}</td><td style="text-align:end">${ed ? btn('delGrant', '', { cls: 'sm bad', icon: 'trash', data: { id: String(g.id) } }) : ''}</td></tr>`).join('')}</tbody></table></div>` : emptyState(t('grant.emptyT'), t('grant.emptyD'))));
  const au = card(chead(t('audit.title'), t('audit.sub'), btn('openAudit', t('audit.open'), { cls: 'sm', icon: 'clipboard' })));
  return `<div class="mt">${lim}</div><div class="mt">${gr}</div><div class="mt">${au}</div>`;
}
A_.addGrant = () => {
  const users = DB.users.filter(u => u.status === 'active' && u.id !== user().id).map(u => [u.id, `${userName(u)} · ${t('role.' + u.role)}`]);
  openModal({ title: t('grant.add'), desc: t('grant.sub'), fields: [
    { id: 'user_id', label: t('usr.name'), type: 'select', opts: users, wide: true },
    { id: 'page', label: t('perm.module'), type: 'select', opts: PAGES.map(p => [p, t('page.' + p)]) },
    { id: 'level', label: t('grant.level'), type: 'select', opts: LEVELS.filter(l => l !== 'none').map(l => [l, t('lv.' + l)]) },
    { id: 'starts', label: t('grant.from'), type: 'date', value: today(), req: true },
    { id: 'ends', label: t('grant.to'), type: 'date', value: today(), req: true },
    { id: 'reason', label: t('grant.reason'), type: 'textarea', req: true, wide: true, max: 200 }],
    onSubmit: v => {
      if (!v.user_id) return t('err.required');
      if (v.ends < v.starts) return t('err.dates');
      const g = { user_id: v.user_id, page: v.page, level: v.level, starts: v.starts, ends: v.ends, reason: v.reason };
      if (!SRV.on) { DB.grants.push({ ...g, id: Date.now() }); save(); render(); toast(t('toast.saved')); return true; }
      sb.from('perm_grants').insert(g).then(async r => { if (r.error) { toast(t('sync.denied'), 'bad'); return; } await pull(true); toast(t('toast.saved')); });
      return true;
    } });
};
A_.delGrant = d => confirmBox({ title: t('grant.remove'), text: t('grant.removeConfirm'), ok: t('act.delete'), onOk: () => {
  if (!SRV.on) { DB.grants = DB.grants.filter(g => String(g.id) !== d.id); save(); render(); return; }
  sb.from('perm_grants').delete().eq('id', Number(d.id)).select('id').then(async r => { if (r.error || !(r.data || []).length) { toast(t('sync.denied'), 'bad'); return; } await pull(true); toast(t('toast.deleted'), 'warn'); });
} });
A_.openAudit = async () => {
  if (!SRV.on) { toast(t('audit.server'), 'warn'); return; }
  const r = await sb.from('audit_log').select('*').order('id', { ascending: false }).limit(300);
  if (r.error) { toast(t('sync.denied'), 'bad'); return; }
  const rows = r.data || [], act = a => t('audit.' + String(a).split(':')[0]) + (String(a).includes(':') ? ' · ' + t('mst.' + a.split(':')[1]) : '');
  openModal({ title: t('audit.title'), desc: t('audit.sub'), size: 'lg', noSubmit: true, cancel: t('act.close'),
    body: rows.length ? `<div class="tw"><table><thead><tr><th>${esc(t('audit.when'))}</th><th>${esc(t('audit.who'))}</th><th>${esc(t('audit.what'))}</th><th>${esc(t('audit.record'))}</th><th>${esc(t('audit.fields'))}</th></tr></thead><tbody>${rows.map(x => `<tr><td dir="ltr" style="white-space:nowrap">${esc(String(x.at).slice(0, 16).replace('T', ' '))}</td><td>${esc(x.user_name || '')}${x.role ? `<small class="mut"> · ${esc(t('role.' + x.role))}</small>` : ''}</td><td>${esc(act(x.action))}${x.reason ? `<div class="mut sm">${esc(t('del.reason'))}: ${esc(x.reason)}</div>` : ''}</td><td><code dir="ltr">${esc(x.tbl)} · ${esc(x.row_id || '')}</code></td><td class="mut sm">${esc((x.fields || []).filter(f => f !== 'id').slice(0, 8).join(', '))}</td></tr>`).join('')}</tbody></table></div>` : emptyState(t('audit.emptyT'), '') });
};
function pgUsers() {
  const ed = canEdit('users');
  const sel = (cls, id, cur, o, attr) => `<select class="in" data-change="${cls}" data-id="${id}" ${attr || ''} ${ed ? '' : 'disabled'}>${o.map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  return `<div class="pg">${phead(t('page.users'), t('usr.pageDesc'), ed ? btn('addUser', t('usr.add'), { cls: 'pri', icon: 'plus' }) : '')}
    ${card(chead(t('usr.accounts'), t('usr.accountsSub')) + `<div class="tw"><table><thead><tr><th>${esc(t('usr.name'))}</th><th>${esc(t('usr.role'))}</th>${SRV.on ? `<th>${esc(t('usr.username'))}</th>` : ''}<th>${esc(t('usr.link'))}</th><th>${esc(t('docs.status'))}</th><th></th></tr></thead><tbody>${DB.users.map(u => `<tr><td><div class="person">${avatar(userName(u))}<div><b>${esc(userName(u))}</b><small>${esc(u.email)}</small></div></div></td><td>${sel('urole', u.id, u.role, opts(ROLES, 'role.'))}</td>${SRV.on ? `<td><code dir="ltr">${esc(u.username || '—')}</code></td>` : ''}<td>${sel('ulink', u.id, u.empId, [['', t('opt.none')], ...empOpts()])}</td><td>${chip(t('ust.' + u.status), u.status === 'active' ? 'ok' : 'neutral')}</td><td style="text-align:end;white-space:nowrap">${ed ? `${SRV.on ? btn('resetPw', '', { cls: 'sm', icon: 'key', data: { id: u.id }, title: t('acct.resetBtn') }) + ' ' : ''}<button class="switch ${u.status === 'active' ? 'on' : ''}" data-act="toggleUser" data-id="${u.id}" title="${esc(t('usr.toggle'))}"></button> ${btn('delUser', '', { cls: 'sm bad', icon: 'trash', data: { id: u.id } })}` : ''}</td></tr>`).join('')}</tbody></table></div>`)}
    <div class="mt">${card(chead(t('perm.title'), t('perm.sub')) + `<div class="tw"><table class="mx"><thead><tr><th>${esc(t('perm.module'))}</th>${ROLES.map(r => `<th>${esc(t('role.' + r))}</th>`).join('')}</tr></thead><tbody>${PAGES.map(p => `<tr><td><b>${esc(t('page.' + p))}</b></td>${ROLES.map(r => { const lock = r === 'ceo' && ['users', 'settings', 'portal'].includes(p); return `<td><select class="in" data-change="perm" data-role="${r}" data-page="${p}" ${ed && !lock ? '' : 'disabled'}>${LEVELS.map(l => `<option value="${l}" ${(DB.perms[r] || {})[p] === l ? 'selected' : ''}>${esc(t('lv.' + l))}</option>`).join('')}</select></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`)}</div>${permExtras(ed)}</div>`;
}

/* ================= SETTINGS ================= */
A_.theme = () => { THEME = THEME === 'dark' ? 'light' : 'dark'; setPref('theme', THEME); applyShell(); if (UI.page === 'settings') render(); };
A_.lang = () => { LANG = LANG === 'en' ? 'ar' : 'en'; setPref('lang', LANG); dpLangSave(); render(true); };
A_.setLang = d => { LANG = d.v; setPref('lang', LANG); dpLangSave(); render(true); };
A_.setTheme = d => { THEME = d.v; setPref('theme', THEME); applyShell(); render(); };
A_.exportJSON = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(DB, null, 1)], { type: 'application/json' })); a.download = `oceanrise-backup-${today()}.json`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 600); toast(t('set.exported')); };
A_.importJSON = () => $('#jsonfile')?.click();
A_.resetAll = () => confirmBox({ title: t('set.reset'), text: t('set.resetConfirm'), ok: t('set.reset'), onOk: () => { DB = defaults(); CUR = DB.users[0].id; setPref('user', CUR); save(); UI.tab = {}; UI.q = {}; UI.flt = {}; UI.dr = {}; go('overview'); toast(t('set.resetDone')); } });
function pgSettings() {
  const segBtn = (act, cur, v, label) => `<button class="btn ${cur === v ? 'pri' : ''}" data-act="${act}" data-v="${v}">${esc(label)}</button>`;
  return `<div class="pg">${phead(t('page.settings'), t('set.desc'))}
  <div class="grid g2 stag">
    ${card(chead(t('set.look'), t('set.lookSub')) + `<div class="kv" style="align-items:center"><span>${esc(t('set.language'))}</span><div class="acts">${segBtn('setLang', LANG, 'en', 'English')}${segBtn('setLang', LANG, 'ar', t('lang.arName'))}</div></div><div class="kv" style="align-items:center"><span>${esc(t('set.theme'))}</span><div class="acts">${segBtn('setTheme', THEME, 'dark', t('set.dark'))}${segBtn('setTheme', THEME, 'light', t('set.light'))}</div></div>`)}
    ${card(chead(t('set.ops'), t('set.opsSub')) + `<div class="kv" style="align-items:center"><span>${esc(t('ops.targetLabel'))}</span><div class="acts"><b class="num" style="font-size:22px">${nf(DB.target)}</b>${canEdit('ops') ? btn('editTarget', t('act.edit'), { cls: 'sm', icon: 'edit' }) : ''}</div></div>`)}
    ${card(chead(t('set.data'), t('set.dataSub')) + `<div class="acts">${btn('exportJSON', t('set.export'), { icon: 'download' })}${SRV.on ? '' : btn('importJSON', t('set.import'), { icon: 'upload' }) + '<input type="file" id="jsonfile" hidden accept=".json,application/json">'}</div>`)}
    ${SRV.on ? '' : card(chead(t('set.danger'), t('set.dangerSub')) + btn('resetAll', t('set.reset'), { cls: 'bad', icon: 'trash' }))}
  </div></div>`;
}

const VIEWS = { overview: pgOverview, people: pgPeople, fleet: pgFleet, ops: pgOps, licenses: pgLicenses, approvals: pgApprovals, reports: pgReports, alerts: pgAlerts, portal: pgPortal, users: pgUsers, settings: pgSettings };

/* ================= attachments (quotes, invoices, documents) ================= */
Object.assign(ICONS, {
  paperclip: '<path d="m21.4 11.6-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  package: '<path d="m7.5 4.3 9 5.2M21 8v8a2 2 0 0 1-1 1.7l-7 4a2 2 0 0 1-2 0l-7-4A2 2 0 0 1 3 16V8a2 2 0 0 1 1-1.7l7-4a2 2 0 0 1 2 0l7 4A2 2 0 0 1 21 8z"/><path d="M3.3 7 12 12l8.7-5M12 22V12"/>',
  wallet: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5"/><path d="M16 13h2"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  'user-check': '<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 11l2 2 4-4"/>',
  'calendar-plus': '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M12 14v4M10 16h4"/>'
});
let FILEBOX = {};
const FILE_EXT = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv'];
const FILE_ACCEPT = FILE_EXT.map(e => '.' + e).join(',');
const fileMaxMB = () => (SRV.on ? 10 : 1.5);
const fmtSize = n => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

function renderFP(id) {
  const el = $('#fl-' + id); if (!el) return;
  el.innerHTML = (FILEBOX[id] || []).map((f, i) => `<span class="fchip"><i>${ic('file')}</i><b>${esc(f.name)}</b><small>${fmtSize(f.size)}</small><button type="button" data-act="fpRemove" data-id="${id}" data-i="${i}" aria-label="${esc(t('act.delete'))}">${ic('x')}</button></span>`).join('');
}
async function addFiles(id, list) {
  const box = (FILEBOX[id] = FILEBOX[id] || []);
  for (const f of list) {
    if (box.length >= 6) { toast(t('file.max'), 'warn'); break; }
    if (f.size > fileMaxMB() * 1048576) { toast(t('file.tooBig', { n: fileMaxMB() }), 'warn'); continue; }
    const bad = await checkFile(f, FILE_EXT, fileMaxMB());
    if (bad) { toast(`${String(f.name).slice(0, 60)}: ${t(bad, { n: fileMaxMB() })}`, 'warn'); continue; }
    box.push(f);
  }
  renderFP(id);
  const c = $('#f-' + id); if (c) c.classList.remove('err');
}
A_.fpPick = d => $('#f-' + d.id + ' input[type=file]')?.click();
A_.fpRemove = d => { (FILEBOX[d.id] || []).splice(Number(d.i), 1); renderFP(d.id); };

const readDataURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
const uid12 = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '' + Math.random().toString(16).slice(2)).replace(/-/g, '').slice(0, 12);
async function storeFiles(items, scope) {
  const out = [];
  for (const { file, kind } of items) {
    const base = { id: 'F-' + uid12(), name: file.name, type: EXT_MIME[extOf(file.name)] || file.type || 'application/octet-stream', size: file.size, kind, at: today(), by: userName(user()) };
    if (SRV.on && typeof sb !== 'undefined' && sb) {
      const u = user(), folder = isField(u) ? (u.empId || 'unlinked') : 'staff';
      const path = `${folder}/${scope}/${base.id}-${file.name.replace(/[^A-Za-z0-9._-]/g, '_')}`;
      const r = await sb.storage.from('attachments').upload(path, file, { contentType: base.type, upsert: false });
      if (r.error) throw r.error;
      out.push({ ...base, path });
    } else out.push({ ...base, data: await readDataURL(file) });
  }
  return out;
}
// Runs cb(savedFiles). Returns true when there is nothing to upload (modal closes), false while uploading.
function withFiles(items, scope, cb) {
  if (!items || !items.length) { cb([]); return true; }
  toast(t('file.uploading'));
  storeFiles(items, scope).then(cb).catch(e => { console.warn(e); toast(t('file.fail'), 'bad'); });
  return false;
}
function filesHTML(files) {
  if (!files || !files.length) return '';
  return `<div class="fchips2">${files.map(f => `<span class="fchip ${esc(f.kind || '')}"><i>${ic('file')}</i><b title="${esc(f.name)}">${esc(f.name)}</b>${f.kind && f.kind !== 'attach' ? `<em>${esc(t('fk.' + f.kind))}</em>` : ''}<small>${fmtSize(f.size)}</small><button type="button" data-act="openFile" data-id="${esc(f.id)}" title="${esc(t('file.view'))}">${ic('eye')}</button><button type="button" data-act="dlFile" data-id="${esc(f.id)}" title="${esc(t('file.download'))}">${ic('download')}</button></span>`).join('')}</div>`;
}
/* every file attached anywhere inside a request or maintenance record: the request itself, the payment
   receipt, the custody clearance, the settlement, the invoice. Finance opens most of these. */
function allFiles() {
  const out = [], seen = new Set();
  const walk = (v, d) => {
    if (!v || typeof v !== 'object' || d > 6 || seen.has(v)) return; seen.add(v);
    if (Array.isArray(v)) { v.forEach(x => walk(x, d + 1)); return; }
    if (typeof v.id === 'string' && v.id.startsWith('F-') && (v.path || v.data)) { out.push(v); return; }
    for (const k in v) walk(v[k], d + 1);
  };
  walk(DB.requests, 0); walk(DB.maint, 0); walk(ACC.rows || [], 0);
  return out;
}
async function fileUrl(f, dl) {
  if (f.path) { const r = await sb.storage.from('attachments').createSignedUrl(f.path, 300, dl ? { download: f.name } : undefined); if (r.error) throw r.error; return r.data.signedUrl; }
  // local copy kept as a data: address; build the file here (the page does not let fetch read data: addresses)
  const [head, body = ''] = String(f.data || '').split(','), bin = atob(body), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([u8], { type: (head.match(/^data:([^;]+)/) || [])[1] || f.type || 'application/octet-stream' }));
}
async function openFileAct(id, dl) {
  const f = allFiles().find(x => x.id === id); if (!f) { toast(t('file.fail'), 'bad'); return; }
  // open the tab while the click is still fresh: browsers (Safari above all) block a tab opened after waiting for the link
  let w = null;
  if (!dl && f.path) { try { w = window.open('', '_blank'); if (w) { w.opener = null; w.document.title = f.name; } } catch (e) { w = null; } }
  try {
    const url = await fileUrl(f, dl);
    if (w && !w.closed) { w.location.href = url; return; }
    const a = document.createElement('a'); a.href = url;
    if (dl) a.download = f.name; else { a.target = '_blank'; a.rel = 'noopener'; }
    document.body.appendChild(a); a.click(); a.remove();
  } catch (e) { console.warn(e); if (w && !w.closed) w.close(); toast(t('file.fail'), 'bad'); }
}
A_.openFile = d => openFileAct(d.id, false);
A_.dlFile = d => openFileAct(d.id, true);

// show/hide form rows depending on a select (rows carry data-for="a,b")
function bindFor(form, selId) {
  const sel = $('#f-' + selId, form); if (!sel) return;
  const apply = () => $$('[data-for]', form).forEach(el => { el.hidden = !el.dataset.for.split(',').includes(sel.value); });
  sel.addEventListener('change', apply); apply();
}

/* ================= REMAINING CUSTODY / PARTS FUNDS ================= */
const FUND_TYPES = ['custody_maint', 'parts'];
function fundReqs(m) { return linkedReqs(m).filter(r => FUND_TYPES.includes(r.type) && r.status === 'approved'); }
function fundIssued(m) { return fundReqs(m).reduce((s, r) => s + Number(r.amount || 0), 0); }
function fundHolder(m) {
  const r = fundReqs(m).filter(z => z.empId || z.holderName).pop();
  if (r) { const e = r.empId ? emp(r.empId) : null; return { empId: r.empId || '', name: e ? e.name : (r.holderName || '') }; }
  const u = m.assignedTo ? DB.users.find(z => z.id === m.assignedTo) : null;
  if (u) { const e = u.empId ? emp(u.empId) : null; return { empId: u.empId || '', userId: u.id, name: e ? e.name : userName(u) }; }
  return { empId: '', name: m.assignedName || '' };
}
function calcSettle(m, spent) {
  const issued = fundIssued(m), diff = Math.round((issued - spent) * 100) / 100;
  if (!issued || !diff) return null;
  const h = fundHolder(m);
  return { issued, spent, amount: Math.abs(diff), dir: diff > 0 ? 'return' : 'reimburse', empId: h.empId, userId: h.userId || '', holder: h.name, status: 'due', at: today() };
}
const dueSettles = () => DB.maint.filter(m => m.settle && m.settle.status === 'due');
const openSettles = () => DB.maint.filter(m => m.settle && ['due', 'sent'].includes(m.settle.status));
const heldBy = (e, u) => openSettles().filter(m => m.settle.dir === 'return' && ((e && m.settle.empId === e.id) || (u && m.settle.userId === u.id)));
const heldTotal = () => openSettles().filter(m => m.settle.dir === 'return').reduce((s, m) => s + m.settle.amount, 0);

function settleKV(m) {
  const s = m.settle; if (!s) return '';
  const rows = [[t('cs.issued'), SAR(s.issued)], [t('cs.spent'), SAR(s.spent)], [t(s.dir === 'return' ? 'cs.left' : 'cs.over'), SAR(s.amount)], [t('cs.holder'), s.holder || '—'], [t('req.status'), t('cs.st.' + s.status)]];
  if (s.status !== 'due') rows.push([t('cs.method'), mLabel(s.method)], [t('req.date'), fmtDate(s.settledAt || s.sentAt)]);
  if (s.voucher) rows.push([t('fin.voucherNo'), s.voucher.no]);
  if (s.note) rows.push([t('req.note'), s.note]);
  return `<h4 style="margin:22px 0 2px">${esc(t('cs.title'))}</h4>` + rows.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('') + (s.files && s.files.length ? filesHTML(s.files) : '');
}
const settleChip = m => m.settle ? chip(`${t(m.settle.dir === 'return' ? 'cs.left' : 'cs.over')}: ${SAR(m.settle.amount)}`, m.settle.status === 'settled' ? 'ok' : 'warn') : '';

/* close order: record any unspent funds on the holder */
A_.maintClose = d => {
  const m0 = DB.maint.find(z => z.id === d.id), issued = fundIssued(m0), h = fundHolder(m0);
  openModal({
    title: t('mnt.close'), desc: t('mnt.closeDesc'), submit: t('mnt.close'),
    pre: issued ? `<div class="note" style="margin:0 0 14px">${ic('wallet')}<div>${esc(t('cs.closeHint', { a: SAR(issued), h: h.name || t('cs.noHolder') }))}</div></div>` : '',
    fields: [{ id: 'note', label: t('mnt.note'), type: 'textarea', wide: true }, { id: 'invNo', label: t('mnt.invNo') }, { id: 'invAmount', label: `${t('mnt.invAmount')} (${t('sar')})`, type: 'number', min: 0, value: m0.cost || '' }, { id: 'files', label: t('mnt.invoice'), type: 'files', kind: 'invoice', wide: true, hint: t('mnt.invHint') }],
    onSubmit: x => withFiles(x.files, 'mnt', saved => {
      const m = DB.maint.find(z => z.id === d.id);
      Object.assign(m, { status: 'closed', closed: today(), note: x.note });
      if (x.invNo || x.invAmount || saved.length) { m.invoice = { no: x.invNo, amount: Number(x.invAmount) || 0, files: saved }; if (!m.cost && m.invoice.amount) m.cost = m.invoice.amount; }
      const spent = Number((m.invoice && m.invoice.amount) || m.cost || 0), st = calcSettle(m, spent);
      if (st) m.settle = st; else delete m.settle;
      const v = veh(m.vehicleId); if (v) { v.lastMaintenance = today(); if (!DB.maint.some(z => z.vehicleId === v.id && ['open', 'purchased'].includes(z.status))) v.status = 'ready'; (v.log = v.log || []).push({ date: today(), text: t('log.maint', { i: m.issue }) }); }
      save(); closeModal(); toast(st && st.dir === 'return' ? t('cs.toastLeft', { n: SAR(st.amount), h: st.holder || '' }) : t('toast.maintClosed')); render();
      if (finSrv()) flush().then(() => pull(true));   /* the database works out the settlement itself */
    })
  });
};
function heldCard(list) {
  return card(chead(t('cs.mine'), t('cs.mineSub')) + `<div class="list">${list.map(m => `<div class="kv"><span>${esc(m.id)} · ${esc(m.issue)}</span><b>${esc(SAR(m.settle.amount))} ${chip(t('cs.st.due'), 'warn')}</b></div>`).join('')}<div class="kv"><span>${esc(t('print.total'))}</span><b>${esc(SAR(list.reduce((s, m) => s + m.settle.amount, 0)))}</b></div></div>`);
}

/* ================= HUNGERSTATION DATA, RATES & ENTITLEMENT ================= */
const HS_COLS = [
  ['name', /name|courier|rider|driver|employee|agent|اسم|مندوب|سائق|موظف/i],
  ['empNo', /(courier|rider|employee|driver|staff)?\s*(id|no\.?|number)\b|رقم|معرف|كود/i],
  ['cancel', /cancel|reject|إلغاء|الغاء|ملغ|مرفوض/i],
  ['late', /late|delay|تأخر|متأخر/i],
  ['accept', /accept|قبول/i],
  ['rating', /rating|rate\b|score|stars?|تقييم|التقييم|تقيم/i],
  ['prod', /productiv|utili[sz]ation|per\s*hour|إنتاجي|انتاجي|إنتاجية|انتاجية/i],
  ['shifts', /shift|شفت|شفتات|وردي|ورديات|دوام/i],
  ['hours', /hours?|ساعات|ساعة|duration/i],
  ['km', /distance|\bkm\b|kilomet|مسافة|المسافة|كيلو|كم\b/i],
  ['notes', /note|remark|comment|feedback|ملاحظ|تعليق|ملحوظ/i],
  ['orders', /order|deliver|complet|count|total|طلب|طرد|توصيل|عدد|اجمال|إجمال/i]
];
const HS_NUM = ['orders', 'km', 'shifts', 'hours', 'rating', 'accept', 'cancel', 'late', 'prod'];
const hsNum = v => { const n = Number(String(v ?? '').replace(/[,%\s]/g, '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))); return isNaN(n) || v === '' || v == null ? null : n; };
const normName = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

function matrixToOps(m) {
  const isNum = v => hsNum(v) !== null;
  let hi = m.findIndex(r => r.filter(c => c !== '' && c != null).length >= 2 && r.some(c => c !== '' && c != null && !isNum(c)));
  if (hi < 0) return [];
  const head = m[hi].map(x => String(x ?? '').trim()), data = m.slice(hi + 1);
  const col = {}, used = new Set();
  HS_COLS.forEach(([k, re]) => { const i = head.findIndex((h, j) => !used.has(j) && h && re.test(h)); if (i >= 0) { col[k] = i; used.add(i); } });
  if (col.name === undefined) { col.name = 0; used.add(0); }
  if (col.orders === undefined) {
    const w = Math.max(...m.map(r => r.length));
    for (let c = w - 1; c >= 0; c--) if (!used.has(c) && data.some(r => isNum(r[c]))) { col.orders = c; break; }
  }
  if (col.orders === undefined) return [];
  const map = new Map();
  data.forEach(r => {
    const name = String(r[col.name] ?? '').trim(); if (!name) return;
    const o = hsNum(r[col.orders]); if (o === null) return;
    const row = { name }; if (col.empNo !== undefined) row.empNo = String(r[col.empNo] ?? '').trim();
    HS_NUM.forEach(k => { if (col[k] !== undefined) { const v = hsNum(r[col[k]]); if (v !== null) row[k] = v; } });
    if (col.notes !== undefined && String(r[col.notes] ?? '').trim()) row.notes = String(r[col.notes]).trim();
    const key = normName(row.empNo || name), prev = map.get(key);
    if (!prev) { row._n = 1; map.set(key, row); return; }
    HS_NUM.forEach(k => { if (row[k] === undefined) return; if (['rating', 'accept', 'prod'].includes(k)) prev[k] = ((prev[k] ?? row[k]) * prev._n + row[k]) / (prev._n + 1); else prev[k] = (prev[k] || 0) + row[k]; });
    prev._n++; if (row.notes) prev.notes = [prev.notes, row.notes].filter(Boolean).join(' · ');
  });
  const out = [...map.values()].map(r => {
    delete r._n;
    const e = DB.employees.find(z => (r.empNo && z.id === r.empNo) || normName(z.name) === normName(r.name)); if (e) r.empId = e.id;
    return r;
  }).sort((a, b) => b.orders - a.orders);
  out.cols = Object.keys(col);
  return out;
}
async function handleOpsFile(file) {
  if (!file) return;
  try {
    let matrix;
    if (/\.(xlsx|xls)$/i.test(file.name)) {
      const X = await loadXLSX(); const wb = X.read(await file.arrayBuffer(), XLSX_OPTS);
      matrix = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
    } else matrix = parseCSV(await file.text());
    const rows = matrixToOps(matrix);
    if (!rows.length) { toast(t('ops.parseFail'), 'warn'); return; }
    DB.ops = { file: file.name, at: today(), rows, cols: rows.cols }; save(); toast(t('ops.loaded', { n: rows.length })); render();
  } catch (e) { toast(t('ops.readFail'), 'bad'); }
}
A_.opsTemplate = () => downloadCSV('oceanrise-hungerstation-template.csv', [[t('hs.name'), t('hs.empNo'), t('hs.orders'), t('hs.km'), t('hs.shifts'), t('hs.hours'), t('hs.rating'), t('hs.notes')]]);

/* ---------- money ---------- */
const SEGS = ['A', 'B', 'C', 'D', 'F'];
const RATE_DEF = { order: 8, km: 1.15, vat: 15, segA: 2.75, segB: 2.25, segC: 1.75, segD: 1.25, segF: 0 };
const rates = () => Object.assign({}, RATE_DEF, DB.rates || {});
/* quality bonus for the company, per completed order, by the courier's HungerStation segment */
const segRate = s => (SEGS.includes(s) ? Number(rates()['seg' + s]) || 0 : 0);
const r2 = n => Math.round(n * 100) / 100;
function entOf(r) {
  const k = rates(), o = r2((r.orders || 0) * k.order), d = r2((r.km || 0) * k.km), b = r2((r.orders || 0) * segRate(r.segment)), sub = r2(o + d + b), vat = r2(sub * k.vat / 100);
  return { orders: o, km: d, bonus: b, sub, vat, total: r2(sub + vat) };
}
const entTotals = () => (OPS()?.rows || []).reduce((a, r) => { const e = entOf(r); ['orders', 'km', 'bonus', 'sub', 'vat', 'total'].forEach(k => a[k] = r2(a[k] + e[k])); return a; }, { orders: 0, km: 0, bonus: 0, sub: 0, vat: 0, total: 0 });
/* the entitlement from HungerStation is for the CEO only */
const MONEY_ROLES = ['ceo', 'finance_manager', 'accountant', 'cashier'];
const seesEntitlement = () => MONEY_ROLES.includes(user().role);
const money = n => nf(r2(n)).replace(/(\.\d)$/, '$10');
const fmtRating = v => (v === undefined ? '—' : v > 5 ? `${Math.round(v * 10) / 10}%` : (Math.round(v * 100) / 100).toFixed(2));
const ratingTone = v => (v === undefined ? 'info' : v > 5 ? (v >= 90 ? 'ok' : v >= 75 ? 'warn' : 'bad') : (v >= 4.5 ? 'ok' : v >= 4 ? 'warn' : 'bad'));
const hsRowOf = e => { const o = OPS(); return e && o ? o.rows.find(r => r.empId === e.id || (!r.rider && normName(r.name) === normName(e.name))) : null; };
const hsProd = r => (r.prod !== undefined ? r.prod : r.hours ? r.orders / r.hours : r.shifts ? r.orders / r.shifts : undefined);
const hsProdLabel = r => (r.prod !== undefined || r.hours ? t('hs.perHour') : t('hs.perShift'));

A_.editRates = () => openModal({
  title: t('fin.rates'), desc: t('fin.ratesDesc'), size: 'sm', submit: t('act.save'),
  fields: [{ id: 'order', label: `${t('fin.rateOrder')} (${t('sar')})`, type: 'number', min: 0, step: '0.01', req: true, value: rates().order, wide: true }, { id: 'km', label: `${t('fin.rateKm')} (${t('sar')})`, type: 'number', min: 0, step: '0.01', req: true, value: rates().km, wide: true }, { id: 'vat', label: `${t('fin.vat')} %`, type: 'number', min: 0, step: '0.01', req: true, value: rates().vat, wide: true },
    { section: t('fin.segSec'), desc: t('fin.segSecD'), icon: 'star', tone: 't-sa' },
    ...SEGS.map(g => ({ id: 'seg' + g, label: `${t('fin.rateSeg', { s: g })} (${t('sar')})`, type: 'number', min: 0, step: '0.01', req: true, value: rates()['seg' + g] }))],
  onSubmit: v => { DB.rates = { order: Number(v.order), km: Number(v.km), vat: Number(v.vat), ...Object.fromEntries(SEGS.map(g => ['seg' + g, Number(v['seg' + g])])) }; save(); closeModal(); toast(t('toast.saved')); render(); }
});

A_.courierDetail = d => {
  const r = (OPS()?.rows || [])[Number(d.i)]; if (!r) return;
  const p = hsProd(r), e = entOf(r), kv = [[t('hs.orders'), nf(r.orders)], [t('hs.km'), r.km !== undefined ? nf(r2(r.km)) : '—'], [t('hs.shifts'), r.shifts !== undefined ? nf(r.shifts) : '—'], [t('hs.hours'), r.hours !== undefined ? nf(r2(r.hours)) : '—'], [t('hs.rating'), fmtRating(r.rating)], [t('hs.productivity') + (p !== undefined ? ` (${hsProdLabel(r)})` : ''), p !== undefined ? nf(r2(p)) : '—']];
  ['accept', 'cancel', 'late'].forEach(k => { if (r[k] !== undefined) kv.push([t('hs.' + k), nf(r2(r[k]))]); });
  if (seesEntitlement()) kv.push([t('fin.entOrders'), SAR(money(e.orders))], [t('fin.entKm'), SAR(money(e.km))], [t('fin.entSub'), SAR(money(e.sub))], [t('fin.entTotal'), SAR(money(e.total))]);
  openModal({ title: r.name, desc: t('ops.hsDetail'), size: 'lg', body: kv.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('') + (r.notes ? `<h4 style="margin:20px 0 4px">${esc(t('hs.notes'))}</h4><div class="box" style="white-space:pre-line">${esc(r.notes)}</div>` : '') });
};

function hsKpis(rows, tg) {
  const sum = k => rows.reduce((s, r) => s + (r[k] || 0), 0), has = k => rows.some(r => r[k] !== undefined);
  const rr = rows.filter(r => r.rating !== undefined), avgRating = rr.length ? rr.reduce((s, r) => s + r.rating, 0) / rr.length : undefined;
  const total = sum('orders'), ach = Math.round(total / (tg * rows.length) * 100);
  const list = [['t-cy', 'users', t('ops.couriers'), nf(rows.length), OPS().file], ['t-bl', 'package', t('ops.total'), nf(total), fmtDate(OPS().at)]];
  if (has('km')) list.push(['t-vi', 'map-pin', t('hs.km'), nf(r2(sum('km'))), t('hs.kmFoot')]);
  if (has('shifts')) list.push(['t-co', 'clock', t('hs.shifts'), nf(sum('shifts')), t('hs.shiftsFoot', { n: r2(total / (sum('shifts') || 1)) })]);
  if (avgRating !== undefined) list.push(['t-sa', 'star', t('hs.avgRating'), fmtRating(avgRating), t('hs.ratedN', { n: rr.length })]);
  list.push(['t-gr', 'target', t('ops.avg'), ach + '%', t('ops.vsTarget', { n: nf(tg) })]);
  if (seesEntitlement()) { const x = entTotals(); list.push(['t-sa', 'wallet', t('fin.entTitle'), money(x.sub), `${t('fin.inclVat')}: ${money(x.total)}`]); }
  return `<div class="grid g4 stag">${list.map(([tone, i, k, v, foot]) => `<div class="card glass spot kpi ${tone}"><div class="top"><span>${esc(k)}</span><span class="orb">${ic(i)}</span></div><div class="num">${esc(v)}</div><div class="foot">${esc(foot)}</div></div>`).join('')}</div>`;
}

function pgOps() {
  const ed = canEdit('ops'); const o = OPS(); const tg = DB.target;
  if ((o && o.hs) || hsHas() || SRV.on) return pgOpsHS();
  const hidden = `<input type="file" id="opsfile" hidden multiple accept=".csv,.txt,.xlsx,.xls">`;
  const act = (ed ? btn('pickOps', o ? t('ops.replace') : t('ops.upload'), { cls: 'pri', icon: 'upload' }) : '') + (ed ? btn('editTarget', `${t('ops.target')}: ${nf(tg)}`, { icon: 'target' }) : `<span class="chip info nodot">${ic('target')} ${esc(t('ops.target'))}: ${nf(tg)}</span>`) + (seesEntitlement() ? btn('editRates', t('fin.rates'), { icon: 'receipt' }) : '') + pushBtns() + hidden;
  if (!o && !ed) return `<div class="pg">${phead(t('page.ops'), t('ops.descView'), act)}${card(emptyState(t('ops.noneYetT'), t('ops.noneYetD')))}</div>`;
  if (!o) return `<div class="pg">${phead(t('page.ops'), t('ops.desc'), act)}<div class="drop" id="dropzone"><span class="orb t-gr">${ic('upload')}</span><h3>${esc(t('ops.dropT'))}</h3><p>${esc(t('ops.dropD'))}</p><div class="acts" style="justify-content:center">${ed ? btn('pickOps', t('ops.choose'), { cls: 'pri', icon: 'upload' }) : ''}${btn('opsTemplate', t('ops.template'), { icon: 'download' })}</div></div></div>`;
  const rows = o.rows; const top3 = rows.slice(0, 3);
  const order = [top3[1], top3[0], top3[2]].filter(Boolean);
  const pods = { 0: ['t-sa', 190, 1], 1: ['t-cy', 150, 2], 2: ['t-vi', 120, 3] };
  const podium = `<div class="podium">${order.map(r => { const k = rows.indexOf(r); const [tone, h, n] = pods[k]; return `<div class="pod">${avatar(r.name)}<b title="${esc(r.name)}">${esc(r.name)}</b><small>${nf(r.orders)}</small><div class="col ${tone}" style="--h:${h}px">${n}</div></div>`; }).join('')}</div>`;
  const has = k => rows.some(r => r[k] !== undefined), ent = seesEntitlement();
  const list = rows.map((r, i) => [r, i]).filter(([r]) => matchQ('ops', r.name, r.empNo, r.notes));
  const detected = (o.cols || []).filter(k => k !== 'name').map(k => t('hs.' + k)).join(' · ');
  const th = k => `<th>${esc(k)}</th>`;
  return `<div class="pg">${phead(t('page.ops'), t('ops.desc'), act)}
    ${hsKpis(rows, tg)}
    <div class="mt">${card(chead(t('ops.podium'), t('ops.podiumSub')) + podium)}</div>
    <div class="mt">${card(chead(t('ops.rank'), t('ops.rankSub'), ed ? btn('clearOps', t('ops.clear'), { cls: 'sm bad', icon: 'trash' }) : '') + `<div class="toolbar" style="margin:0 0 12px">${searchBox('ops', t('ops.search'))}</div>${detected ? `<div class="mut sm" style="margin:0 0 10px">${esc(t('hs.detected'))}: ${esc(detected)}</div>` : ''}<div class="tw"><table><thead><tr><th>#</th>${th(t('ops.courier'))}${th(t('ops.orders'))}${has('km') ? th(t('hs.km')) : ''}${has('shifts') ? th(t('hs.shifts')) : ''}${has('rating') ? th(t('hs.rating')) : ''}${has('prod') || has('hours') || has('shifts') ? th(t('hs.productivity')) : ''}${ent ? th(t('fin.entSub')) : ''}<th style="min-width:150px">${esc(t('ops.achieve'))}</th>${has('notes') ? th(t('hs.notes')) : ''}</tr></thead><tbody>${list.map(([r, i]) => { const p = r.orders / tg, pr = hsProd(r); return `<tr class="clk" data-act="courierDetail" data-i="${i}" style="cursor:pointer"><td class="mut">${i + 1}</td><td><div class="person">${avatar(r.name)}<b>${esc(r.name)}</b></div></td><td><b>${nf(r.orders)}</b></td>${has('km') ? `<td>${r.km !== undefined ? nf(r2(r.km)) : '—'}</td>` : ''}${has('shifts') ? `<td>${r.shifts !== undefined ? nf(r.shifts) : '—'}</td>` : ''}${has('rating') ? `<td>${r.rating !== undefined ? chip(fmtRating(r.rating), ratingTone(r.rating)) : '—'}</td>` : ''}${has('prod') || has('hours') || has('shifts') ? `<td>${pr !== undefined ? nf(r2(pr)) : '—'}</td>` : ''}${ent ? `<td>${esc(money(entOf(r).sub))}</td>` : ''}<td><div class="dbar" style="grid-template-columns:1fr 52px"><div class="bar"><i style="--w:${clamp(p * 100, 3, 100)};--bc:${p >= 1 ? 'var(--ok)' : p >= .7 ? 'var(--warn)' : 'var(--bad)'}"></i></div><b style="color:var(--ink)">${Math.round(p * 100)}%</b></div></td>${has('notes') ? `<td class="sm" style="max-width:220px">${esc((r.notes || '—').slice(0, 70))}</td>` : ''}</tr>`; }).join('')}</tbody></table></div>`)}</div></div>`;
}

/* courier performance on the employee profile and in the portal */
function hsCard(e) {
  const r = hsRowOf(e); if (!r) return '';
  if (r.rider) {
    const kv = [[t('hsr.completed'), n2(r.completed)], [t('hsr.notified'), n2(r.notified)], [t('hsr.declined'), n2(r.declined)], [t('hs.accept'), r.accept !== undefined ? r.accept + '%' : '—'], [t('hsr.workH'), n2(r.actual_h)], [t('hsr.lostH'), n2(r.lost_h)], [t('hsr.breakH'), n2(r.break_h)], [t('hsr.kmTotal'), n2(r.km_total)], [t('hsr.wallet'), r.wallet !== undefined ? money(r.wallet) : '—'], [t('hsr.seg'), r.segment || '—'], [t('ops.achieve'), Math.round(r.orders / DB.target * 100) + '%']];
    return card(chead(t('hs.mine'), `${t('hs.brand')} · ${OPS().file}`, btn('hsRider', t('hsr.dailyBtn'), { cls: 'sm', icon: 'calendar', data: { r: r.rider } })) + `<div class="list">${kv.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}${r.notes ? `<div class="kv"><span>${esc(t('hs.notes'))}</span><b style="white-space:pre-line">${esc(r.notes)}</b></div>` : ''}</div>`);
  }
  const p = hsProd(r), kv = [[t('hs.orders'), nf(r.orders)]];
  if (r.km !== undefined) kv.push([t('hs.km'), nf(r2(r.km))]);
  if (r.shifts !== undefined) kv.push([t('hs.shifts'), nf(r.shifts)]);
  if (r.rating !== undefined) kv.push([t('hs.rating'), fmtRating(r.rating)]);
  if (p !== undefined) kv.push([t('hs.productivity'), nf(r2(p))]);
  return card(chead(t('hs.mine'), `${t('hs.mineSub')} · ${fmtDate(OPS().at)}`) + `<div class="list">${kv.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}${r.notes ? `<div class="kv"><span>${esc(t('hs.notes'))}</span><b style="white-space:pre-line">${esc(r.notes)}</b></div>` : ''}</div>`);
}

/* exports */
EXPORTS.ops = () => OPS()?.hs ? [[t('ops.courier'), t('hsr.riderNo'), t('hs.empNo'), t('hsr.notified'), t('hsr.completed'), t('hsr.declined'), t('hs.accept'), t('hsr.plannedH'), t('hsr.workH'), t('hsr.lostH'), t('hsr.breakH'), t('hsr.kmTotal'), ...(seesEntitlement() ? [t('hsr.kmPay')] : []), t('hsr.wallet'), t('hsr.seg'), t('ops.achieve'), t('hs.notes'), ...(seesEntitlement() ? [t('fin.entOrders'), t('fin.entKm'), t('fin.entBonus'), t('fin.entSub')] : [])], ...OPS().rows.map(r => { const e = entOf(r); return [r.name, r.rider, r.empNo, r.notified, r.completed, r.declined, r.accept, r2(r.planned_h || 0), r2(r.actual_h || 0), r2(r.lost_h || 0), r2(r.break_h || 0), r2(r.km_total || 0), ...(seesEntitlement() ? [r2(r.km_pay || 0)] : []), r.wallet, r.segment, `${r.dayPct !== undefined ? Math.round(r.dayPct * 100) + '%' : '—'} / ${r.monPct !== undefined ? Math.round(r.monPct * 100) + '%' : '—'}`, r.notes, ...(seesEntitlement() ? [e.orders, e.km, e.bonus, e.sub] : [])]; })] : [[t('ops.courier'), t('hs.empNo'), t('ops.orders'), t('hs.km'), t('hs.shifts'), t('hs.hours'), t('hs.rating'), t('ops.achieve'), t('hs.notes'), ...(seesEntitlement() ? [t('fin.entOrders'), t('fin.entKm'), t('fin.entSub')] : [])], ...(OPS()?.rows || []).map(r => { const e = entOf(r); return [r.name, r.empNo, r.orders, r.km, r.shifts, r.hours, r.rating, Math.round(r.orders / DB.target * 100) + '%', r.notes, ...(seesEntitlement() ? [e.orders, e.km, e.sub] : [])]; })];
EXPORTS.entitlement = () => seesEntitlement() ? [[t('ops.courier'), t('ops.orders'), t('hs.km'), t('hsr.seg'), t('fin.entOrders'), t('fin.entKm'), t('fin.entBonus'), t('fin.entSub'), t('fin.vat'), t('fin.entTotal')], ...(OPS()?.rows || []).map(r => { const e = entOf(r); return [r.name, r.orders, r2(r.km || 0), r.segment || '', e.orders, e.km, e.bonus, e.sub, e.vat, e.total]; })] : [[]];

function hsKV(e) {
  const r = hsRowOf(e); if (!r) return '';
  const kv = [[t('hs.orders'), nf(r.orders)]]; if (r.rating !== undefined) kv.push([t('hs.rating'), fmtRating(r.rating)]); if (r.km !== undefined) kv.push([t('hs.km'), nf(r2(r.km))]); if (r.shifts !== undefined) kv.push([t('hs.shifts'), nf(r.shifts)]);
  return kv.map(([k, v]) => `<div class="kv"><span>${esc(t('hs.brand') + ' · ' + k)}</span><b>${esc(v)}</b></div>`).join('');
}

/* ================= HungerStation daily reports, kept as history =================
   Each upload adds its days to the record; uploading a day again replaces only that day.
   The operations page adds everything up over the chosen date range. */
const HS = { key: '', data: null, meta: null, busy: false, rev: 0, view: null, vkey: '' };
const HS_LOCAL = 'oceanrise.hs';
const hsLocal = () => { try { return JSON.parse(localStorage.getItem(HS_LOCAL) || '[]'); } catch (e) { return []; } };
const HS_ALIAS = { riderid: 'rider_id', rider_number: 'rider_id', rider_no: 'rider_id', rider_code: 'rider_id' };
const hsKeyOf = h => { const k = String(h ?? '').replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''); return HS_ALIAS[k] || k; };
const HS_MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const yday = () => iso(new Date(Date.now() - 864e5));
function hsDate(v) {
  const mk = (y, mo, d) => (y > 2000 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${y}-${pad(mo)}-${pad(d)}` : null);
  if (typeof v === 'number' && v > 40000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5); return mk(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }
  const s = String(v ?? '').trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return mk(+m[1], +m[2], +m[3]);
  if ((m = s.match(/^([A-Za-z]{3})[A-Za-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/))) return mk(+m[3], HS_MON[m[1].toLowerCase()], +m[2]);
  if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[A-Za-z]*\.?,?\s+(\d{4})$/))) return mk(+m[3], HS_MON[m[2].toLowerCase()], +m[1]);
  if ((m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/))) return mk(+m[3], +m[2], +m[1]);
  return null;
}
/* which of the five portal reports a file is, from its column names */
const hsKindOf = keys => (keys.includes('current_wallet') ? 'wallet' : keys.includes('payable_km') ? 'distance'
  : keys.includes('required_action') || keys.includes('required_action_ar') ? 'actions'
  : keys.includes('final_delivery_quality_score') || keys.includes('segment') ? 'quality'
  : keys.includes('notified_deliveries') || keys.includes('lost_hours') ? 'perf' : null);
function hsParse(m) {
  const hi = m.findIndex(r => (r || []).some(c => hsKeyOf(c) === 'rider_id')); if (hi < 0) return null;
  const keys = m[hi].map(hsKeyOf), kind = hsKindOf(keys); if (!kind) return null;
  const ri = keys.indexOf('rider_id'), di = keys.findIndex(k => ['created_date', 'activity_date', 'date', 'report_date'].includes(k));
  const rows = [];
  m.slice(hi + 1).forEach(r => {
    if (!r) return;
    const rid = String(r[ri] ?? '').trim().replace(/\.0+$/, ''); if (!/^\d{1,15}$/.test(rid)) return;
    const data = {};
    keys.forEach((k, j) => {
      if (!k || j === ri || j === di) return; let v = r[j]; if (v === '' || v == null) return;
      if (typeof v === 'string') { v = v.trim(); if (!v) return; if (/^-?\d+(\.\d+)?(e-?\d+)?$/i.test(v)) v = Number(v); }
      if (typeof v === 'number') { if (!isFinite(v)) return; v = Math.round(v * 1e4) / 1e4; } else v = String(v).slice(0, 300);
      data[k] = v;
    });
    const k = kind === 'actions' ? String(data.issue || data.issue_ar || '').slice(0, 200) : kind === 'wallet' ? '' : String(data.contract_name || '').slice(0, 200);
    rows.push({ d: di >= 0 ? hsDate(r[di]) : null, r: rid, k, data });
  });
  return rows.length ? { kind, rows } : null;
}
async function readMatrix(file) {
  if (/\.(xlsx|xls)$/i.test(file.name)) { const X = await loadXLSX(); const wb = X.read(await file.arrayBuffer(), XLSX_OPTS); return X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' }); }
  return parseCSV(await file.text());
}
/* a date written in the file name, e.g. Riders_Performance_2026-11-15.csv, 15-11-2026, Nov 15 2026 */
function hsNameDate(name) {
  const n = String(name || '').replace(/\.[a-z0-9]+$/i, ''); let m;
  if ((m = n.match(/(20\d\d)[-_.](\d{1,2})[-_.](\d{1,2})/))) return hsDate(`${m[1]}-${m[2]}-${m[3]}`);
  if ((m = n.match(/(\d{1,2})[-_.](\d{1,2})[-_.](20\d\d)/))) return hsDate(`${m[1]}/${m[2]}/${m[3]}`);
  if ((m = n.match(/([A-Za-z]{3})[A-Za-z]*[\s_-]+(\d{1,2})[\s_,-]+(20\d\d)/))) return hsDate(`${m[1]} ${m[2]}, ${m[3]}`);
  if ((m = n.match(/(\d{1,2})[\s_-]+([A-Za-z]{3})[A-Za-z]*[\s_-]+(20\d\d)/))) return hsDate(`${m[1]} ${m[2]} ${m[3]}`);
  return null;
}
const HS_ORDER = ['perf', 'quality', 'wallet', 'distance', 'actions'];
async function handleOpsFiles(picked) {
  if (!canEdit('ops')) { toast(t('sync.denied'), 'bad'); return; }
  const files = [...(picked || [])]; if (!files.length) return;
  const got = [], other = [], refused = [];
  for (const f of files) {
    const bad = await checkFile(f, ['csv', 'txt', 'xlsx', 'xls'], 10);
    if (bad) { refused.push(`${String(f.name).slice(0, 60)}: ${t(bad, { n: 10 })}`); continue; }
    try { const p = hsParse(await readMatrix(f)); if (p) got.push({ name: f.name, fdate: hsNameDate(f.name), ...p }); else other.push(f); } catch (e) { other.push(f); }
  }
  if (refused.length) toast(t('file.refused', { f: refused.join(' · ') }), 'bad');
  if (!got.length) { if (other.length === 1 && files.length === 1) return handleOpsFile(other[0]); if (!refused.length) toast(t('hsr.none'), 'warn'); return; }
  got.sort((a, b) => HS_ORDER.indexOf(a.kind) - HS_ORDER.indexOf(b.kind) || String(a.fdate || '').localeCompare(String(b.fdate || '')) || a.name.localeCompare(b.name));
  const dated = got.flatMap(g => g.rows.map(r => r.d).filter(Boolean)).sort();
  const def = dated.length ? dated[dated.length - 1] : yday();
  const undated = got.map((g, i) => [g, i]).filter(([g]) => g.rows.some(r => !r.d));
  const have = new Set(got.map(g => g.kind));
  const check = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">${HS_ORDER.map(k => chip(`${have.has(k) ? '✓' : '—'} ${t('hsr.k.' + k)}`, have.has(k) ? 'ok' : 'warn')).join('')}</div>`;
  const info = got.map(g => {
    const ds = [...new Set(g.rows.map(r => r.d).filter(Boolean))].sort();
    const when = ds.length ? ' · ' + (ds.length > 1 ? `${fmtDate(ds[0])} – ${fmtDate(ds[ds.length - 1])}` : fmtDate(ds[0])) : '';
    return `<div class="kv"><span>${chip(t('hsr.k.' + g.kind), 'info')} <small class="mut">${esc(g.name)}</small></span><b>${esc(t('hsr.rowsN', { n: nf(g.rows.length) }) + when)}</b></div>`;
  }).join('') + (other.length ? `<div class="mut sm" style="margin-top:8px">${esc(t('hsr.skipped', { f: other.map(f => f.name).join(' · ') }))}</div>` : '');
  openModal({
    title: t('hsr.importT'), desc: t('hsr.importD'), size: 'md', submit: t('hsr.importGo'),
    pre: `${check}<div class="list" style="margin-bottom:14px">${info}</div>`,
    fields: undated.map(([g, i]) => ({ id: 'd' + i, label: `${t('hsr.repDateOf')} ${t('hsr.k.' + g.kind)} · ${g.name}`, type: 'date', req: true, value: g.fdate || def, wide: true, hint: g.fdate ? t('hsr.fromName') : t('hsr.repDateHint') })),
    onSubmit: v => {
      for (const [, i] of undated) { const d = v['d' + i]; if (!d) return t('err.required'); if (d > today()) return t('hsr.future'); got[i].date = d; }
      hsImport(got, def); return true;
    }
  });
}
async function hsImport(got, date) {
  const by = {};
  got.forEach(g => g.rows.forEach(r => (by[g.kind] = by[g.kind] || []).push({ d: r.d || g.date || date, r: r.r, k: r.k, data: r.data })));
  let n = 0, bad = 0;
  for (const [kind, rows] of Object.entries(by)) {
    if (SRV.on) {
      const x = await sb.rpc('hs_import', { p_kind: kind, p_rows: rows });
      if (x.error) { bad++; console.warn('hs_import', x.error); } else n += x.data || 0;
    } else {
      const ds = new Set(rows.map(r => r.d)), keep = hsLocal().filter(x => !(x.kind === kind && ds.has(x.d))), seen = new Map();
      rows.forEach(r => seen.set([r.d, r.r, r.k].join('|'), { kind, ...r }));
      try { localStorage.setItem(HS_LOCAL, JSON.stringify(keep.concat([...seen.values()]))); n += seen.size; } catch (e) { bad++; }
    }
  }
  if (bad) toast(t('hsr.fail'), 'bad');
  if (n) toast(t('hsr.done', { n: nf(n) }));
  const ds = Object.values(by).flat().map(r => r.d).sort(), last = ds[ds.length - 1], r = hsRange();
  if (last && (last < r.from || last > r.to)) UI.dr.ops = { from: last.slice(0, 8) + '01', to: last };
  HS.rev++; HS.key = ''; render();
}

/* ---------- date range ---------- */
function hsPresetRange(p) {
  const y = yday(), d = pdate(y);
  if (p === 'yday') return { from: y, to: y };
  if (p === '7') return { from: iso(new Date(d.getTime() - 6 * 864e5)), to: y };
  if (p === 'prev') { const a = new Date(d.getFullYear(), d.getMonth() - 1, 1), b = new Date(d.getFullYear(), d.getMonth(), 0); return { from: iso(a), to: iso(b) }; }
  return { from: y.slice(0, 8) + '01', to: today() };
}
function hsRange() { const d = UI.dr.ops || {}, m = hsPresetRange('month'); const from = d.from || m.from, to = d.to || m.to; return from <= to ? { from, to } : { from: to, to: from }; }
const hsPreset = () => { const r = hsRange(); return ['yday', '7', 'month', 'prev'].find(p => { const x = hsPresetRange(p); return x.from === r.from && x.to === r.to; }) || ''; };
A_.hsRange = d => { UI.dr.ops = hsPresetRange(d.p); render(); };

/* ---------- executive figures: always the current month to date, whatever range the operations page shows ---------- */
const EXEC = { key: '', sum: null, meta: null, busy: false };
/* executive figures run on Riyadh time, not the device clock. HungerStation reports come a day late,
   so the period is the month of yesterday up to yesterday: on the 1st it is the whole previous month. */
const riyadhDay = (back = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() - back * 864e5));
const execRange = () => { const yd = riyadhDay(1); return { from: yd.slice(0, 8) + '01', to: yd }; };
function execEnsure() {
  const r = execRange(), key = [SRV.on ? SRV.stamp : HS.rev, CUR, r.from, r.to, DB.target].join('|');
  if (key === EXEC.key || EXEC.busy) return;
  EXEC.key = key;
  if (!SRV.on) { const all = hsLocal(); EXEC.sum = hsSummaryLocal(all, r.from, r.to); EXEC.meta = hsMetaLocal(all, r.from, r.to, EXEC.sum); return; }
  if (!sb) return;
  EXEC.busy = true;
  const safe = q => q.then(x => (x.error ? null : x.data), () => null);
  Promise.all([safe(sb.rpc('hs_summary', { d1: r.from, d2: r.to })), safe(sb.rpc('hs_ops_meta', { d1: r.from, d2: r.to }))])
    .then(([a, m]) => { EXEC.busy = false; EXEC.sum = a; EXEC.meta = m; setTimeout(render, 0); }, () => { EXEC.busy = false; });
}
/* the same rules as the operations page: month = orders since the 1st ÷ target, day = orders per worked day ÷ (target ÷ 25), averaged over the couriers who worked */
function execPerf() {
  execEnsure();
  const r = execRange(), tg = DB.target, riders = ((EXEC.sum || {}).riders || []);
  const M = new Map((((EXEC.meta || {}).riders) || []).map(m => [m.rider, m]));
  const avg = l => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
  const worked = riders.filter(x => x.days);
  const orders = riders.reduce((a, x) => a + (x.completed ?? x.km_orders ?? 0), 0);
  const mon = avg(riders.map(x => (M.get(x.rider) || {}).mtd ?? x.completed ?? 0).filter(v => v > 0).map(v => (tg ? v / tg : 0)));
  const day = avg(worked.map(x => (x.completed || 0) / x.days).map(v => (tg ? v / (tg / DAY_DIV) : 0)));
  const last = ((EXEC.sum || {}).last || {}).perf || '';
  return { from: r.from, to: r.to, orders, riders: worked.length, monAch: tg ? mon : null, dayAch: tg ? day : null, last, loading: EXEC.busy && !EXEC.sum, has: riders.length > 0 };
}
/* the line under the home-page gauges: which days the performance covers and the newest HungerStation report in it */
const execNote = p => (p.loading ? t('hsr.loading') : !p.has ? t('exec.noHsMonth', { p: periodTxt(p.from, p.to) }) : t('exec.perfLine', { p: periodTxt(p.from, p.to), d: p.last ? fmtDate(p.last) : '—', n: p.riders }));
const periodTxt = (from, to) => t('exec.period', { a: fmtDate(from), b: fmtDate(to) });
const nowTxt = () => t('exec.asOf', { t: new Intl.DateTimeFormat(locale(), { timeZone: 'Asia/Riyadh', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date()) });

/* ---------- the numbers the operations notes asked for ---------- */
const DAY_DIV = 25;          /* the daily target is the monthly target over 25 working days (450 ÷ 25 = 18) */
const CASH_LIMIT = 500;      /* cash a courier may hold before he is told to hand it in (same limit in the database) */
const HDIFF_WARN = 1;        /* hours between the app shift and HungerStation that make a row stand out */
/* the offline copy of hs_ops_meta (no app hours there: shifts live on the server only) */
function hsMetaLocal(all, d1, d2, sum) {
  const ms = d2.slice(0, 8) + '01', R = new Map(), get = id => { let r = R.get(id); if (!r) R.set(id, (r = { rider: id })); return r; };
  const num = (o, k) => (typeof o[k] === 'number' ? o[k] : undefined), QM = new Map();
  all.forEach(x => {
    const g = x.data || {};
    if (x.kind === 'perf' && x.d >= ms && x.d <= d2) { const r = get(x.r); r.mtd = (r.mtd || 0) + (num(g, 'completed_deliveries') || 0); (r._d = r._d || new Set()).add(x.d); }
    if (x.kind === 'quality' && x.d <= d2) { const mon = g.month || x.d.slice(0, 7), key = x.r + '|' + mon, o = QM.get(key); if (!o || x.d > o.at) QM.set(key, { r: x.r, mon, at: x.d, segment: g.segment, dq: num(g, 'final_delivery_quality_score'), ontime: num(g, 'on_time_delivery_score'), gross: num(g, 'gross_orders'), done: num(g, 'completed_orders'), failed: num(g, 'failed_orders_by_rider') }); }
  });
  const byR = new Map(); [...QM.values()].forEach(q => { const l = byR.get(q.r) || []; l.push(q); byR.set(q.r, l); });
  byR.forEach((l, id) => { l.sort((a, b) => (a.at < b.at ? 1 : -1)); const clean = q => Object.fromEntries(Object.entries(q).filter(([k, v]) => v !== undefined && k !== 'r')); const r = get(id); r.q = clean(l[0]); if (l[1]) r.qp = clean(l[1]); });
  const revs = ((sum || {}).riders || []).map(x => [x.rider, entOf({ orders: x.completed ?? x.km_orders ?? 0, km: x.km_pay, segment: x.segment }).sub]).sort((a, b) => b[1] - a[1]);
  revs.forEach(([id, v], i) => { const r = get(id); r.rank = i && v === revs[i - 1][1] ? get(revs[i - 1][0]).rank : i + 1; if (seesEntitlement()) r.rev = v; });
  const riders = [...R.values()].map(r => { if (r._d) r.mdays = r._d.size; delete r._d; return r; });
  const fol = hsFollowLocal();
  const viol = all.filter(x => x.kind === 'actions' && x.d >= d1 && x.d <= d2).map(x => { const g = x.data || {}, f = fol[`${x.r}|${x.d}|${x.k || ''}`]; return Object.assign({ r: x.r, d: x.d, k: x.k || '', i: g.issue_ar || g.issue, a: g.required_action_ar || g.required_action }, f || {}); })
    .sort((a, b) => (!!a.closed - !!b.closed) || (a.d < b.d ? 1 : a.d > b.d ? -1 : a.r < b.r ? -1 : 1));
  return { riders, viol, month_from: ms, money: seesEntitlement() };
}
const HS_FOLLOW = 'oceanrise_hs_follow';
const hsFollowLocal = () => { try { return JSON.parse(localStorage.getItem(HS_FOLLOW) || '{}') || {}; } catch (e) { return {}; } };

/* ---------- loading the totals ---------- */
function hsEnsure() {
  const r = hsRange(), key = [r.from, r.to, SRV.on ? SRV.stamp : HS.rev, CUR].join('|');
  if (key === HS.key || HS.busy) return;
  HS.key = key;
  if (!SRV.on) { HS.data = hsSummaryLocal(hsLocal(), r.from, r.to); HS.meta = hsMetaLocal(hsLocal(), r.from, r.to, HS.data); return; }
  if (!sb) return;
  HS.busy = true;
  const done = (data, meta) => { HS.busy = false; HS.data = data; HS.meta = meta; setTimeout(render, 0); };
  /* the totals, plus the numbers the operations page adds to them (monthly target, revenue rank, quality trend, app hours, violations) */
  const safe = q => q.then(x => (x.error ? null : x.data), () => null);
  Promise.all([safe(sb.rpc('hs_summary', { d1: r.from, d2: r.to })), safe(sb.rpc('hs_ops_meta', { d1: r.from, d2: r.to }))]).then(([a, m]) => done(a, m), () => done(null, null));
}
/* the same totals as the server's hs_summary, for the offline copy */
function hsSummaryLocal(all, d1, d2) {
  const R = new Map(), D = new Map(), last = {};
  all.forEach(x => { if (!last[x.kind] || x.d > last[x.kind]) last[x.kind] = x.d; });
  const num = (o, k) => (typeof o[k] === 'number' ? o[k] : undefined);
  const add = (o, k, v) => { if (v !== undefined) o[k] = (o[k] || 0) + v; };
  const P = { shifts: 'shifts', notified: 'notified_deliveries', completed: 'completed_deliveries', accepted: 'accepted_deliveries', declined: 'declined_deliveries', cancelled: 'cancelled_deliveries', not_accepted: 'not_accepted_deliveries', stacked: 'stacked_deliveries', deduction: 'deduction_deliveries', no_shows: 'no_shows', planned_h: 'planned_working_hours', actual_h: 'actual_working_hours', break_h: 'break_hours', lost_h: 'lost_hours' };
  all.filter(x => x.d >= d1 && x.d <= d2).sort((a, c) => (a.d < c.d ? -1 : a.d > c.d ? 1 : 0)).forEach(x => {
    const r = R.get(x.r) || { rider: x.r, _days: new Set() }; R.set(x.r, r); const g = x.data || {};
    const day = D.get(x.d) || { d: x.d, _r: new Set(), n_actions: 0 }; D.set(x.d, day);
    if (x.kind === 'perf') {
      r._days.add(x.d); day._r.add(x.r);
      for (const [k, src] of Object.entries(P)) add(r, k, num(g, src));
      [['contract_name', 'contract'], ['vehicle_name', 'vehicle'], ['city_name', 'city'], ['tga_status', 'tga']].forEach(([s, k]) => { if (g[s] !== undefined) r[k] = String(g[s]); });
      ['notified', 'completed', 'declined', 'actual_h', 'lost_h', 'break_h'].forEach(k => add(day, k, num(g, P[k])));
    } else if (x.kind === 'distance') { add(r, 'km_total', num(g, 'total_km')); add(r, 'km_pay', num(g, 'payable_km')); add(r, 'km_orders', num(g, 'completed_deliveries')); add(day, 'km_pay', num(g, 'payable_km')); }
    else if (x.kind === 'wallet') { r.wallet = num(g, 'current_wallet'); r.wallet_at = x.d; }
    else if (x.kind === 'quality') Object.assign(r, { segment: g.segment, dq: num(g, 'final_delivery_quality_score'), dq_ontime: num(g, 'on_time_delivery_score'), q_gross: num(g, 'gross_orders'), q_completed: num(g, 'completed_orders'), q_failed: num(g, 'failed_orders_by_rider'), q_month: g.month, q_at: x.d });
    else if (x.kind === 'actions') { r.n_actions = (r.n_actions || 0) + 1; (r.actions = r.actions || []).unshift({ d: x.d, i: g.issue_ar || g.issue, ie: g.issue, a: g.required_action_ar || g.required_action }); day.n_actions++; }
  });
  const strip = o => Object.fromEntries(Object.entries(o).filter(([k, v]) => v !== undefined && v !== null && k[0] !== '_'));
  const riders = [...R.values()].map(r => { if (r._days.size) r.days = r._days.size; return strip(r); })
    .sort((a, c) => (c.completed ?? c.km_orders ?? 0) - (a.completed ?? a.km_orders ?? 0) || (a.rider < c.rider ? -1 : 1));
  const days = [...D.values()].map(d => { d.riders = d._r.size; return strip(d); }).sort((a, c) => (a.d < c.d ? 1 : -1));
  return { riders, days, last };
}
/* the operations view: the HungerStation history for the chosen range when there is one, otherwise the old single upload */
function OPS() {
  hsEnsure();
  const h = HS.data; if (!h || !h.riders || !h.riders.length) return DB.ops;
  const vk = DB.employees.map(e => `${e.id}:${e.rider || ''}:${e.name}`).join('|');
  if (HS.view && HS.view.src === h && HS.view.meta === HS.meta && HS.vkey === vk + DB.target) return HS.view;
  const byRider = new Map(DB.employees.filter(e => String(e.rider || '').trim()).map(e => [String(e.rider).trim(), e]));
  const M = new Map(((HS.meta || {}).riders || []).map(m => [m.rider, m])), tg = DB.target, dayTg = tg / DAY_DIV;
  const rows = h.riders.map(x => {
    const e = byRider.get(x.rider), m = M.get(x.rider) || {}, orders = x.completed ?? x.km_orders ?? 0;
    const row = { ...x, name: e ? e.name : '#' + x.rider, empId: e ? e.id : undefined, empNo: e ? e.id : '', orders, km: x.km_pay, shifts: x.shifts, hours: x.actual_h,
      accept: x.notified ? r2(x.accepted / x.notified * 100) : undefined, rating: x.dq !== undefined ? r2(x.dq * 100) : undefined,
      notes: x.actions ? [...new Set(x.actions.map(a => a.i))].join(' · ') : undefined,
      /* error 1: the day against 450 ÷ 25 = 18 orders, the month (from the 1st up to the end of the range) against 450 */
      dayAvg: x.days ? orders / x.days : undefined, mtd: m.mtd, rank: m.rank, rev: m.rev, app_h: m.app_h, app_days: m.app_days, q: m.q, qp: m.qp,
      /* UTR: completed orders per HungerStation actual hour */
      utr: x.actual_h ? (x.completed || 0) / x.actual_h : undefined };
    row.dayPct = row.dayAvg !== undefined && dayTg ? row.dayAvg / dayTg : undefined;
    row.monPct = row.mtd !== undefined && tg ? row.mtd / tg : undefined;
    row.hdiff = row.app_h !== undefined && x.actual_h !== undefined ? r2(row.app_h - x.actual_h) : undefined;
    return row;
  });
  /* error 3: ranked by the revenue each courier brought from HungerStation (the server ranks it; the amounts stay with the money roles) */
  rows.sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9) || b.orders - a.orders || (a.rider < b.rider ? -1 : 1));
  const ut = rows.filter(x => x.utr !== undefined);
  const utrAvg = ut.length ? ut.reduce((s2, x) => s2 + x.utr, 0) / ut.length : undefined;
  rows.forEach(x => { x.utrLow = utrAvg !== undefined && x.utr !== undefined && x.utr < utrAvg; });
  const r = hsRange();
  HS.view = { src: h, meta: HS.meta, hs: true, file: `${fmtDate(r.from)} – ${fmtDate(r.to)}`, at: r.to, from: r.from, to: r.to, rows, cols: [], utrAvg, monthFrom: (HS.meta || {}).month_from || r.to.slice(0, 8) + '01' }; HS.vkey = vk + DB.target;
  return HS.view;
}
const hsHas = () => !!(HS.data && HS.data.last && Object.keys(HS.data.last).length);
const n2 = v => (v === undefined || v === null ? '—' : nf(r2(v)));
const segTone = s => ({ A: 'ok', B: 'ok', C: 'warn', D: 'bad', F: 'bad' }[s] || 'info');

/* ---------- the operations page ---------- */
const pct = v => (v === undefined ? '—' : Math.round(v * 100) + '%');
const pctTone = v => (v === undefined ? 'var(--neu)' : v >= 1 ? 'var(--ok)' : v >= .7 ? 'var(--warn)' : 'var(--bad)');
const pbar = v => (v === undefined ? '<span class="mut">—</span>' : `<div class="dbar" style="grid-template-columns:1fr 46px"><div class="bar"><i style="--w:${clamp(v * 100, 3, 100)};--bc:${pctTone(v)}"></i></div><b style="color:var(--ink)">${Math.round(v * 100)}%</b></div>`);
const kpiTiles = tiles => `<div class="grid g4 stag mt">${tiles.map(([tone, i, k, v, foot]) => `<div class="card glass spot kpi ${tone}"><div class="top"><span>${esc(k)}</span><span class="orb">${ic(i)}</span></div><div class="num">${esc(v)}</div><div class="foot">${esc(foot)}</div></div>`).join('')}</div>`;
const riderName = id => { const e = DB.employees.find(x => String(x.rider || '').trim() === id); return e ? e.name : '#' + id; };
const hm = s => { try { return new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Riyadh' }).format(new Date(s)); } catch (e) { return '—'; } };
/* the wallet total counts only the newest wallet day, so balances of different days are never added together (error 6) */
function walletNow(rows) {
  const w = rows.filter(x => x.wallet !== undefined && x.wallet_at), at = w.reduce((a, x) => (x.wallet_at > a ? x.wallet_at : a), '');
  const cur = w.filter(x => x.wallet_at === at);
  return { at, sum: cur.reduce((a, x) => a + x.wallet, 0), n: cur.length, old: w.length - cur.length, over: cur.filter(x => x.wallet > CASH_LIMIT).length };
}
function pgOpsHS() {
  const ed = canEdit('ops'), tg = DB.target, o = OPS(), h = HS.data || { riders: [], days: [], last: {} }, r = hsRange(), ent = seesEntitlement();
  const rows = o && o.hs ? o.rows : [];
  const hidden = `<input type="file" id="opsfile" hidden multiple accept=".csv,.txt,.xlsx,.xls">`;
  const act = (ed ? btn('pickOps', t('hsr.upload'), { cls: 'pri', icon: 'upload' }) : '') + (ed ? btn('editTarget', `${t('ops.target')}: ${nf(tg)}`, { icon: 'target' }) : `<span class="chip info nodot">${ic('target')} ${esc(t('ops.target'))}: ${nf(tg)}</span>`) + pushBtns()
    + (user().role === 'ceo' ? btn('editRates', t('fin.rates'), { icon: 'receipt' }) : '') + btn('hsClearDay', t('hsr.clearDay'), { icon: 'trash' }) + hidden;
  const fresh = iso(new Date(Date.now() - 2 * 864e5));
  const last = ['perf', 'distance', 'quality', 'wallet', 'actions'].filter(k => h.last && h.last[k]).map(k => chip(`${t('hsr.k.' + k)}: ${fmtDate(h.last[k])}`, h.last[k] >= fresh ? 'ok' : 'warn')).join(' ');
  const pre = [['yday', t('hsr.pYday')], ['7', t('hsr.p7')], ['month', t('hsr.pMonth')], ['prev', t('hsr.pPrev')]], cur = hsPreset();
  const period = card(chead(t('hsr.period'), `${fmtDate(r.from)} – ${fmtDate(r.to)}`) + `<div class="toolbar" style="margin:0;flex-wrap:wrap;gap:10px"><div class="acts" style="flex-wrap:wrap">${pre.map(([k, l]) => btn('hsRange', l, { cls: 'sm' + (cur === k ? ' pri' : ''), data: { p: k } })).join('')}</div>${dateRange('ops')}</div>${last ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px"><span class="mut sm" style="align-self:center">${esc(t('hsr.lastUp'))}</span>${last}</div>` : ''}`);
  const meta = HS.meta || {}, viol = meta.viol || [], openViol = viol.filter(v => !v.closed).length;
  const risk = hsAtRisk();
  const tabs = tabsBar('ops', [['today', t('opt.tab.today')], ['perf', t('opt.tab.perf')], ['quality', t('opt.tab.quality'), risk.length || undefined], ['viol', t('opt.tab.viol'), openViol || undefined]]);
  const tab = UI.tab.ops || 'today';
  const head = `<div class="pg">${phead(t('page.ops'), t('hsr.desc'), act)}${tabs}`;
  if (tab === 'today') return `${head}${opsTodayHTML()}</div>`;
  if (tab === 'quality') return `${head}${period}<div class="mt">${hsQualityHTML(risk)}</div></div>`;
  if (tab === 'viol') return `${head}${period}<div class="mt">${hsViolHTML(viol)}</div></div>`;
  if (!rows.length) return `${head}${period}<div class="mt">${card(emptyState(t('hsr.emptyT'), t(HS.busy ? 'hsr.loading' : 'hsr.emptyD')))}</div></div>`;
  const S = k => rows.reduce((s2, x) => s2 + (x[k] || 0), 0), avg = l => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : undefined);
  const notified = S('notified'), accepted = S('accepted');
  /* error 2: the averages count only the couriers who actually worked in the period */
  const worked = rows.filter(x => x.days), dayAvg = avg(worked.filter(x => x.dayPct !== undefined).map(x => x.dayPct)), monAvg = avg(rows.filter(x => x.mtd).map(x => x.monPct));
  const w = walletNow(rows), low = rows.filter(x => x.utrLow).length;
  const tiles = [
    ['t-cy', 'users', t('hsr.active'), nf(worked.length), t('hsr.ofRiders', { n: nf(rows.length) })],
    ['t-bl', 'package', t('hsr.completed'), nf(S('completed')), t('hsr.ofNotified', { n: nf(notified) })],
    ['t-co', 'x', t('hsr.declined'), nf(S('declined')), t('hsr.acceptRate', { n: notified ? Math.round(accepted / notified * 100) : 0 })],
    ['t-gr', 'target', t('opt.dayAch'), pct(dayAvg), t('opt.dayAchFoot', { d: r2(tg / DAY_DIV), m: nf(tg), n: DAY_DIV })],
    ['t-sa', 'calendar', t('opt.monAch'), pct(monAvg), t('opt.monAchFoot', { from: fmtDate(o.monthFrom), to: fmtDate(r.to), m: nf(tg) })],
    ['t-vi', 'activity', t('opt.utr'), o.utrAvg !== undefined ? nf(r2(o.utrAvg)) : '—', t('opt.utrFoot', { n: low })],
    ['t-co', 'alert', t('opt.dedTile'), nf(S('deduction')), t('opt.dedFoot', { s: nf(S('stacked')), n: nf(S('no_shows')) })],
    ['t-gr', 'clock', t('hsr.workH'), n2(S('actual_h')), t('hsr.ofPlanned', { n: n2(S('planned_h')) })],
    ['t-sa', 'alert', t('hsr.lostH'), n2(S('lost_h')), t('hsr.breakFoot', { n: n2(S('break_h')) })],
    ent ? ['t-vi', 'map-pin', t('hsr.kmPay'), n2(S('km_pay')), t('hsr.ofKm', { n: n2(S('km_total')) })] : ['t-vi', 'map-pin', t('hsr.kmTotal'), n2(S('km_total')), t('hsr.kmFoot')],
    ['t-bl', 'wallet', t('hsr.wallet'), money(w.sum), w.at ? t('opt.walletFoot', { d: fmtDate(w.at), n: w.n, o: w.over, l: CASH_LIMIT }) + (w.old ? ' · ' + t('opt.walletOld', { n: w.old }) : '') : t('hsr.walletFoot')]
  ];
  if (ent) { const x = entTotals(); tiles.push(['t-sa', 'receipt', t('fin.entTitle'), money(x.sub), `${t('fin.inclVat')}: ${money(x.total)}`], ['t-co', 'star', t('fin.entBonus'), money(x.bonus), t('fin.bonusFoot')]); }
  const th = k => `<th>${esc(k)}</th>`;
  const dayRows = (h.days || []).map(d => `<tr><td><b>${esc(fmtDate(d.d))}</b></td><td>${nf(d.riders || 0)}</td><td>${n2(d.notified)}</td><td><b>${n2(d.completed)}</b></td><td>${n2(d.declined)}</td><td>${n2(d.actual_h)}</td><td>${n2(d.lost_h)}</td><td>${n2(d.break_h)}</td><td>${n2(ent ? d.km_pay : d.km_total)}</td><td>${d.n_actions ? chip(nf(d.n_actions), 'warn') : '—'}</td></tr>`).join('');
  const daily = card(chead(t('hsr.daily'), t('hsr.dailySub')) + `<div class="tw"><table><thead><tr>${[t('req.date'), t('ops.couriers'), t('hsr.notified'), t('hsr.completed'), t('hsr.declined'), t('hsr.workH'), t('hsr.lostH'), t('hsr.breakH'), ent ? t('hsr.kmPay') : t('hsr.kmTotal'), t('hs.notes')].map(th).join('')}</tr></thead><tbody>${dayRows}</tbody></table></div>`);
  const top3 = rows.slice(0, 3), order = [top3[1], top3[0], top3[2]].filter(Boolean), pods = { 0: ['t-sa', 190, 1], 1: ['t-cy', 150, 2], 2: ['t-vi', 120, 3] };
  const podium = `<div class="podium">${order.map(x => { const [tone, ht, n] = pods[rows.indexOf(x)]; return `<div class="pod">${avatar(x.name)}<b title="${esc(x.name)}">${esc(x.name)}</b><small>${ent && x.rev !== undefined ? esc(money(x.rev)) : nf(x.orders) + ' ' + esc(t('ops.orders'))}</small><div class="col ${tone}" style="--h:${ht}px">${n}</div></div>`; }).join('')}</div>`;
  const list = rows.map((x, i) => [x, i]).filter(([x]) => matchQ('ops', x.name, x.rider, x.empNo, x.notes, x.segment));
  const cols = [t('ops.courier'), t('hsr.completed'), t('opt.dayAvg'), t('opt.utr'), t('hsr.declined'), t('opt.ded'), t('opt.stacked'), t('hsr.noShows'), t('hsr.workH'), t('opt.appH'), t('opt.hdiff'), t('hsr.lostH'), ent ? t('hsr.kmPay') : t('hsr.kmTotal'), t('hsr.wallet'), t('hsr.seg'), t('hs.notes'), ...(ent ? [t('fin.entBonus'), t('fin.entSub')] : [])];
  const diffCell = x => (x.hdiff !== undefined ? `<b dir="ltr" style="color:${Math.abs(x.hdiff) >= HDIFF_WARN ? 'var(--bad)' : 'var(--ok)'}">${x.hdiff > 0 ? '+' : ''}${nf(x.hdiff)}</b>` : x.actual_h && x.empId ? chip(t('opt.noApp'), 'warn') : '—');
  const body = list.map(([x, i]) => `<tr class="clk" data-act="hsRider" data-r="${esc(x.rider)}" style="cursor:pointer"><td class="mut">${x.rank ?? i + 1}</td><td><div class="person">${avatar(x.name)}<div><b>${esc(x.name)}</b><small class="mut" style="display:block">#${esc(x.rider)}${x.empId ? '' : ' · ' + esc(t('hsr.unlinked'))}</small></div></div></td><td><b>${n2(x.completed)}</b></td><td>${x.dayAvg !== undefined ? nf(r2(x.dayAvg)) : '—'}</td><td>${x.utr !== undefined ? (x.utrLow ? chip(nf(r2(x.utr)), 'bad') : `<b>${nf(r2(x.utr))}</b>`) : '—'}</td><td>${n2(x.declined)}</td><td>${x.deduction ? chip(nf(x.deduction), 'bad') : n2(x.deduction)}</td><td>${n2(x.stacked)}</td><td>${x.no_shows ? chip(nf(x.no_shows), 'bad') : n2(x.no_shows)}</td><td>${n2(x.actual_h)}</td><td>${n2(x.app_h)}</td><td>${diffCell(x)}</td><td>${n2(x.lost_h)}</td><td>${n2(ent ? x.km_pay : x.km_total)}</td><td>${x.wallet !== undefined ? `${x.wallet > CASH_LIMIT ? chip(money(x.wallet), 'bad') : esc(money(x.wallet))}<small class="mut" style="display:block">${esc(fmtDate(x.wallet_at))}</small>` : '—'}</td><td>${x.segment ? chip(x.segment, segTone(x.segment)) : '—'}</td><td>${x.n_actions ? chip(nf(x.n_actions), 'warn') : '—'}</td>${ent ? `<td>${esc(money(entOf(x).bonus))}</td><td>${esc(money(entOf(x).sub))}</td>` : ''}<td>${pbar(x.dayPct)}</td><td>${pbar(x.monPct)}</td></tr>`).join('');
  return `${head}${period}${kpiTiles(tiles)}
    <div class="mt">${daily}</div>
    <div class="mt">${card(chead(t('ops.podium'), t('opt.podiumSub')) + podium)}</div>
    <div class="mt">${card(chead(t('ops.rank'), t('opt.rankSub', { n: o.utrAvg !== undefined ? nf(r2(o.utrAvg)) : '—' })) + `<div class="toolbar" style="margin:0 0 12px">${searchBox('ops', t('ops.search'))}</div><div class="tw"><table><thead><tr><th>${esc(t('opt.rankCol'))}</th>${cols.map(th).join('')}<th style="min-width:130px">${esc(t('opt.dayAch'))}</th><th style="min-width:130px">${esc(t('opt.monAch'))}</th></tr></thead><tbody>${body}</tbody></table></div>`)}</div></div>`;
}

/* ---------- quality: this month against last month, and who dropped (weakness 7) ---------- */
const qRatio = q => (q && q.gross ? q.done / q.gross : undefined);
function hsAtRisk() {
  const out = [];
  ((HS.meta || {}).riders || []).forEach(m => {
    if (!m.q || !m.qp) return;
    const drops = [];
    if (m.q.dq !== undefined && m.qp.dq !== undefined && m.q.dq < m.qp.dq) drops.push('dq');
    const a = qRatio(m.q), b = qRatio(m.qp); if (a !== undefined && b !== undefined && a < b) drops.push('done');
    if (m.q.ontime !== undefined && m.qp.ontime !== undefined && m.q.ontime < m.qp.ontime) drops.push('ontime');
    if (drops.length) out.push({ rider: m.rider, name: riderName(m.rider), q: m.q, qp: m.qp, drops });
  });
  return out.sort((a, b) => b.drops.length - a.drops.length || (a.name < b.name ? -1 : 1));
}
function hsQualityHTML(risk) {
  const ms = ((HS.meta || {}).riders || []).filter(m => m.q);
  if (!ms.length) return card(emptyState(t('opt.qNoneT'), t(HS.busy ? 'hsr.loading' : 'opt.qNoneD')));
  const cnt = (k, g) => ms.filter(m => m[k] && m[k].segment === g).length;
  const pv = v => (v === undefined ? '—' : r2(v * 100) + '%');
  const segs = `<div class="tw"><table><thead><tr><th>${esc(t('hsr.seg'))}</th>${SEGS.map(g => `<th>${chip(g, segTone(g))}</th>`).join('')}</tr></thead><tbody>
    <tr><td>${esc(t('opt.lastMonth'))}</td>${SEGS.map(g => `<td>${nf(cnt('qp', g))}</td>`).join('')}</tr>
    <tr><td><b>${esc(t('opt.thisMonth'))}</b></td>${SEGS.map(g => { const a = cnt('q', g), b = cnt('qp', g), up = ['A', 'B'].includes(g) ? a > b : a < b, dn = ['A', 'B'].includes(g) ? a < b : a > b; return `<td><b>${nf(a)}</b> ${a !== b ? `<small style="color:${up ? 'var(--ok)' : dn ? 'var(--bad)' : 'inherit'}">(${a > b ? '+' : ''}${a - b})</small>` : ''}</td>`; }).join('')}</tr></tbody></table></div>`;
  const cell = (r, k, f) => { const a = f(r.q), b = f(r.qp), drop = r.drops.includes(k); return `<td><span class="mut">${pv(b)}</span> → <b style="color:${drop ? 'var(--bad)' : 'inherit'}">${pv(a)}</b></td>`; };
  const tbl = risk.length ? `<div class="tw"><table><thead><tr>${[t('ops.courier'), t('hsr.seg'), t('opt.qScore'), t('opt.qDone'), t('opt.qOntime'), t('hsr.failed')].map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${risk.map(r => `<tr class="clk" data-act="hsRider" data-r="${esc(r.rider)}" style="cursor:pointer"><td><div class="person">${avatar(r.name)}<div><b>${esc(r.name)}</b><small class="mut" style="display:block">#${esc(r.rider)} · ${esc(r.qp.mon || '')} → ${esc(r.q.mon || '')}</small></div></div></td><td>${r.qp.segment ? chip(r.qp.segment, segTone(r.qp.segment)) : '—'} → ${r.q.segment ? chip(r.q.segment, segTone(r.q.segment)) : '—'}</td>${cell(r, 'dq', q => q.dq)}${cell(r, 'done', qRatio)}${cell(r, 'ontime', q => q.ontime)}<td>${nf(r.q.failed ?? 0)}</td></tr>`).join('')}</tbody></table></div>` : `<div class="mut">${esc(t('opt.riskNone'))}</div>`;
  return card(chead(t('opt.segTrend'), t('opt.segTrendSub')) + segs) + `<div class="mt">${card(chead(t('opt.risk'), t('opt.riskSub', { n: risk.length })) + tbl)}</div>`;
}

/* ---------- violations: each one stays open until the operations manager closes it with a note (weakness 5) ---------- */
function hsViolHTML(viol) {
  if (!viol.length) return card(emptyState(t('opt.vNoneT'), t(HS.busy ? 'hsr.loading' : 'opt.vNoneD')));
  const mgr = user().role === 'ops_manager', open = viol.filter(v => !v.closed);
  const row = v => `<tr><td><b>${esc(fmtDate(v.d))}</b></td><td><div class="person">${avatar(riderName(v.r))}<div><b>${esc(riderName(v.r))}</b><small class="mut" style="display:block">#${esc(v.r)}</small></div></div></td><td>${esc(v.i || '—')}</td><td class="sm">${esc(v.a || '—')}</td><td>${v.closed ? `${chip(t('opt.vClosed'), 'ok')}<small class="mut" style="display:block">${esc(v.by || '')} · ${esc(stampFmt(v.closed))}</small><small style="display:block">${esc(v.note || '')}</small>` : chip(t('opt.vOpen'), 'warn')}</td><td style="text-align:end">${!v.closed && mgr ? btn('hsFollowClose', t('opt.vClose'), { cls: 'sm pri', icon: 'check', data: { r: v.r, d: v.d, k: v.k || '' } }) : ''}</td></tr>`;
  return card(chead(t('opt.viol'), t(mgr ? 'opt.violSubMgr' : 'opt.violSub', { n: open.length, all: viol.length })) + `<div class="tw"><table><thead><tr>${[t('req.date'), t('ops.courier'), t('opt.vIssue'), t('opt.vAction'), t('docs.status'), ''].map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${viol.map(row).join('')}</tbody></table></div>`);
}
A_.hsFollowClose = d => openModal({
  title: t('opt.vClose'), desc: `${riderName(d.r)} · ${fmtDate(d.d)}`, size: 'sm', submit: t('opt.vClose'),
  fields: [{ id: 'note', label: t('opt.vNote'), type: 'textarea', req: true, wide: true, max: 500 }],
  onSubmit: v => {
    if (!String(v.note || '').trim()) return t('err.required');
    (async () => {
      if (SRV.on) { const x = await sb.rpc('hs_follow_close', { p_rider: d.r, p_date: d.d, p_k: d.k || '', p_note: v.note }); if (x.error) { toast(t(/already closed/.test(x.error.message || '') ? 'fin.err.stale' : 'sync.denied'), 'bad'); HS.key = ''; render(); return; } }
      else { const f = hsFollowLocal(); f[`${d.r}|${d.d}|${d.k || ''}`] = { closed: new Date().toISOString(), by: userName(user()), note: String(v.note).trim() }; localStorage.setItem(HS_FOLLOW, JSON.stringify(f)); }
      toast(t('opt.vClosedOk')); HS.key = ''; render();
    })();
    return true;
  }
});

/* ---------- today: the app now, and HungerStation's latest day (weakness 1) ---------- */
const OPT = { key: '', data: null, busy: false };
function optEnsure(force) {
  const key = [SRV.on ? SRV.stamp : 'local', CUR, Math.floor(Date.now() / 60000)].join('|');
  if (!force && (key === OPT.key || OPT.busy)) return;
  OPT.key = key;
  if (!SRV.on || !sb) { OPT.data = null; return; }
  OPT.busy = true;
  sb.rpc('ops_today').then(x => { OPT.busy = false; OPT.data = x.error ? null : x.data; setTimeout(render, 0); }, () => { OPT.busy = false; });
}
A_.optRefresh = () => { optEnsure(true); CASH.key = ''; };
/* starting or ending a shift does not change the data stamp, so the open "today" screen asks again every minute */
setInterval(() => { if (SRV.on && UI.page === 'ops' && (UI.tab.ops || 'today') === 'today' && !document.hidden) optEnsure(); }, 60000);
function opsTodayHTML() {
  optEnsure(); cashEnsure();
  const d = OPT.data;
  if (!SRV.on) return `<div class="mt">${card(emptyState(t('opt.offT'), t('opt.offD')))}</div>`;
  if (!d) return `<div class="mt">${card(emptyState(t('opt.title'), t('hsr.loading')))}</div>`;
  const cs = d.couriers || [], inShift = cs.filter(c => c.shift === 'active'), leave = cs.filter(c => c.leave && c.shift !== 'active');
  const none = cs.filter(c => !c.shift && !c.leave), silent = inShift.filter(c => c.silent >= 30), ended = cs.filter(c => c.shift === 'ended');
  const yd = iso(new Date(pdate(d.today).getTime() - 864e5));
  const st = c => (c.shift === 'active' ? chip(t('opt.inShift', { t: hm(c.started) }), 'ok') : c.shift === 'ended' ? chip(t('opt.ended', { a: hm(c.started), b: hm(c.ended) }), 'info') : c.leave ? chip(t('opt.onLeave'), 'info') : chip(t('opt.notStarted'), 'bad'));
  const nowRows = cs.slice().sort((a, b) => ((a.shift ? 2 : a.leave ? 1 : 0) - (b.shift ? 2 : b.leave ? 1 : 0)) || (a.name < b.name ? -1 : 1)).map(c => `<tr><td><div class="person">${avatar(c.name || '')}<div><b>${esc(c.name || '—')}</b>${c.test ? ' ' + chip(t('opt.test'), 'info') : ''}<small class="mut" style="display:block">${esc(c.emp || '')}${c.rider ? ' · #' + esc(c.rider) : ''}</small></div></div></td><td>${st(c)}</td><td>${c.shift === 'active' ? (c.silent >= 30 ? chip(t('opt.silent', { n: c.silent }), 'bad') : `<span class="mut">${esc(c.loc_at && c.loc_at >= c.started ? hm(c.loc_at) : '—')}</span>`) : '—'}</td></tr>`).join('');
  const byR = new Map((d.hs || []).map(x => [x.rider, x])), late = (d.hs || []).filter(x => x.no_shows || x.lost_h || x.app_h === undefined || Math.abs((x.app_h || 0) - (x.actual_h || 0)) >= HDIFF_WARN);
  const hsRows = late.map(x => { const df = x.app_h !== undefined ? r2(x.app_h - (x.actual_h || 0)) : undefined; return `<tr class="clk" data-act="hsRider" data-r="${esc(x.rider)}" style="cursor:pointer"><td><b>${esc(riderName(x.rider))}</b><small class="mut" style="display:block">#${esc(x.rider)}</small></td><td>${x.no_shows ? chip(nf(x.no_shows), 'bad') : '0'}</td><td>${x.lost_h ? chip(n2(x.lost_h), 'warn') : '0'}</td><td>${n2(x.planned_h)}</td><td>${n2(x.actual_h)}</td><td>${n2(x.app_h)}</td><td>${df !== undefined ? `<b dir="ltr" style="color:${Math.abs(df) >= HDIFF_WARN ? 'var(--bad)' : 'var(--ok)'}">${df > 0 ? '+' : ''}${nf(df)}</b>` : chip(t('opt.noApp'), 'warn')}</td><td>${n2(x.completed)}</td></tr>`; }).join('');
  const hsCardHTML = card(chead(d.hs_date ? t('opt.hsDay', { d: fmtDate(d.hs_date) }) : t('opt.hsNone'), t('opt.hsDaySub', { n: late.length, all: (d.hs || []).length, h: HDIFF_WARN }), d.hs_date && d.hs_date !== yd ? chip(t('opt.notYday'), 'warn') : '')
    + (late.length ? `<div class="tw"><table><thead><tr>${[t('ops.courier'), t('hsr.noShows'), t('hsr.lostH'), t('hsr.plannedH'), t('opt.hsH'), t('opt.appH'), t('opt.hdiff'), t('hsr.completed')].map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${hsRows}</tbody></table></div>` : `<div class="mut">${esc(t(d.hs_date ? 'opt.hsClean' : 'opt.hsNoneD'))}</div>`));
  const cash = (CASH.data || []);
  const cashCard = card(chead(t('opt.cash', { l: CASH_LIMIT }), t('opt.cashSub', { n: cash.length })) + (cash.length ? `<div class="tw"><table><thead><tr>${[t('ops.courier'), t('hsr.wallet'), t('req.date')].map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${cash.map(c => `<tr><td><b>${esc(riderName(c.rider))}</b><small class="mut" style="display:block">#${esc(c.rider)}</small></td><td>${chip(money(c.wallet), 'bad')}</td><td>${esc(fmtDate(c.d))}</td></tr>`).join('')}</tbody></table></div>` : `<div class="mut">${esc(t('opt.cashNone'))}</div>`));
  const tiles = [['t-cy', 'users', t('opt.couriers'), nf(cs.length), t('opt.asOf', { t: hm(d.now) })], ['t-gr', 'truck', t('opt.nowIn'), nf(inShift.length), t('opt.endedN', { n: ended.length })], ['t-co', 'alert', t('opt.notStarted'), nf(none.length), t('opt.notStartedFoot')], ['t-bl', 'calendar', t('opt.onLeave'), nf(leave.length), t('opt.leaveFoot')], ['t-sa', 'map-pin', t('opt.silentT'), nf(silent.length), t('opt.silentFoot')]];
  return `<div class="toolbar" style="margin:14px 0 0;justify-content:space-between"><span class="mut sm">${esc(t('opt.todayIs', { d: fmtDate(d.today) }))}</span>${btn('optRefresh', t('opt.refresh'), { cls: 'sm', icon: 'refresh' })}</div>${kpiTiles(tiles)}
    <div class="mt">${card(chead(t('opt.nowT'), t('opt.nowSub')) + (cs.length ? `<div class="tw"><table><thead><tr>${[t('ops.courier'), t('docs.status'), t('opt.lastLoc')].map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${nowRows}</tbody></table></div>` : `<div class="mut">${esc(t('opt.noCouriers'))}</div>`))}</div>
    <div class="mt">${hsCardHTML}</div><div class="mt">${cashCard}</div>`;
}

/* ---------- cash above the limit, for the operations manager and finance (weakness 6) ---------- */
const CASH = { key: '', data: null, busy: false };
const CASH_ROLES = ['ops_manager', 'finance_manager', 'accountant', 'cashier'];
function cashEnsure() {
  const key = [SRV.on ? SRV.stamp : HS.rev, CUR].join('|');
  if (key === CASH.key || CASH.busy) return;
  CASH.key = key;
  if (!SRV.on) {
    const last = new Map(); hsLocal().filter(x => x.kind === 'wallet').forEach(x => { const o = last.get(x.r); if (!o || x.d > o.d) last.set(x.r, { rider: x.r, d: x.d, wallet: (x.data || {}).current_wallet }); });
    CASH.data = [...last.values()].filter(x => typeof x.wallet === 'number' && x.wallet > CASH_LIMIT).sort((a, b) => b.wallet - a.wallet); return;
  }
  if (!sb) return;
  CASH.busy = true;
  sb.rpc('hs_cash_over').then(x => { CASH.busy = false; const before = JSON.stringify(CASH.data); CASH.data = x.error ? null : x.data; if (JSON.stringify(CASH.data) !== before) setTimeout(render, 0); }, () => { CASH.busy = false; });
}
function cashNotices(out) {
  if (!CASH_ROLES.includes(user().role)) return;
  cashEnsure();
  (CASH.data || []).forEach(c => out.push({ kind: 'cash', id: 'cash-' + c.rider, icon: 'wallet', tone: 'bad', title: t('opt.cashNotice', { n: riderName(c.rider) }), sub: `${money(c.wallet)} ${t('sar')} · ${t('opt.cashLimit', { l: CASH_LIMIT })}`, date: c.d, chip: chip(money(c.wallet), 'bad') }));
}


/* one courier: totals for the range and every day */
A_.hsRider = async d => {
  const rid = String(d.r || ''), o = OPS(), x = (o && o.hs ? o.rows : []).find(z => z.rider === rid); if (!x) return;
  const r = hsRange(); let raw = [];
  if (SRV.on) {
    const q = await sb.rpc('hs_rider', { p_rider: rid, d1: r.from, d2: r.to });
    raw = q.error ? [] : (q.data || []).map(z => ({ kind: z.kind, d: z.d, k: z.k, data: z.data }));
  } else raw = hsLocal().filter(z => z.r === rid && z.d >= r.from && z.d <= r.to);
  const byDay = new Map();
  raw.forEach(z => {
    const day = byDay.get(z.d) || {}; byDay.set(z.d, day);
    if (z.kind === 'perf' || z.kind === 'distance') for (const [k, v] of Object.entries(z.data || {})) if (typeof v === 'number') day[z.kind + '.' + k] = (day[z.kind + '.' + k] || 0) + v;
    if (z.kind === 'actions') (day.actions = day.actions || []).push((z.data || {}).issue_ar || (z.data || {}).issue);
    if (z.kind === 'wallet') day.wallet = (z.data || {}).current_wallet;
  });
  const g = (day, k) => n2(day[k]);
  const kv = [[t('hsr.notified'), n2(x.notified)], [t('hsr.completed'), n2(x.completed)], [t('hsr.accepted'), n2(x.accepted)], [t('hsr.declined'), n2(x.declined)], [t('hsr.cancelled'), n2(x.cancelled)], [t('hsr.notAccepted'), n2(x.not_accepted)],
    [t('hs.accept'), x.accept !== undefined ? x.accept + '%' : '—'], [t('hs.shifts'), n2(x.shifts)], [t('hsr.days'), n2(x.days)], [t('hsr.plannedH'), n2(x.planned_h)], [t('hsr.workH'), n2(x.actual_h)], [t('hsr.lostH'), n2(x.lost_h)], [t('hsr.breakH'), n2(x.break_h)], [t('hsr.noShows'), n2(x.no_shows)], [t('opt.ded'), n2(x.deduction)], [t('opt.stacked'), n2(x.stacked)],
    [t('opt.utr'), x.utr !== undefined ? `${nf(r2(x.utr))}${o.utrAvg !== undefined ? ' · ' + t('opt.teamAvg', { n: nf(r2(o.utrAvg)) }) : ''}` : '—'], [t('opt.appH'), n2(x.app_h)], [t('opt.hdiff'), x.hdiff !== undefined ? (x.hdiff > 0 ? '+' : '') + nf(x.hdiff) : '—'],
    [t('opt.dayAch'), x.dayAvg !== undefined ? `${pct(x.dayPct)} · ${nf(r2(x.dayAvg))} / ${nf(r2(DB.target / DAY_DIV))}` : '—'], [t('opt.monAch'), x.mtd !== undefined ? `${pct(x.monPct)} · ${nf(x.mtd)} / ${nf(DB.target)}` : '—'],
    [t('hsr.kmTotal'), n2(x.km_total)], ...(seesEntitlement() ? [[t('hsr.kmPay'), n2(x.km_pay)]] : []), [t('hsr.wallet'), x.wallet !== undefined ? `${money(x.wallet)}${x.wallet_at ? ' · ' + fmtDate(x.wallet_at) : ''}` : '—'],
    [t('hsr.seg'), x.segment ? `${x.segment}${x.dq !== undefined ? ' · ' + r2(x.dq * 100) + '%' : ''}` : '—'], [t('hsr.qMonth'), x.q_gross !== undefined ? `${nf(x.q_completed ?? 0)} / ${nf(x.q_gross)} · ${t('hsr.failed')} ${nf(x.q_failed ?? 0)}` : '—'],
    [t('hsr.contract'), [x.contract, x.vehicle, x.city].filter(Boolean).join(' · ') || '—']];
  if (seesEntitlement()) { const e = entOf(x); kv.push([t('fin.entBonus'), `${SAR(money(e.bonus))} · ${x.segment || '—'} × ${segRate(x.segment)}`], [t('fin.entSub'), SAR(money(e.sub))], [t('fin.entTotal'), SAR(money(e.total))]); }
  Object.keys(x.app_days || {}).forEach(dd => { if (!byDay.has(dd)) byDay.set(dd, {}); });
  const days = [...byDay.keys()].sort().reverse();
  const table = days.length ? `<div class="tw"><table><thead><tr>${[t('req.date'), t('hsr.notified'), t('hsr.completed'), t('hsr.declined'), t('hsr.workH'), t('opt.appH'), t('hsr.lostH'), t('hsr.breakH'), seesEntitlement() ? t('hsr.kmPay') : t('hsr.kmTotal'), t('hsr.wallet'), t('hs.notes')].map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${days.map(dd => { const day = byDay.get(dd); return `<tr><td><b>${esc(fmtDate(dd))}</b></td><td>${g(day, 'perf.notified_deliveries')}</td><td><b>${g(day, 'perf.completed_deliveries')}</b></td><td>${g(day, 'perf.declined_deliveries')}</td><td>${g(day, 'perf.actual_working_hours')}</td><td>${n2((x.app_days || {})[dd])}</td><td>${g(day, 'perf.lost_hours')}</td><td>${g(day, 'perf.break_hours')}</td><td>${g(day, seesEntitlement() ? 'distance.payable_km' : 'distance.total_km')}</td><td>${day.wallet !== undefined ? esc(money(day.wallet)) : '—'}</td><td class="sm" style="max-width:240px">${esc((day.actions || []).join(' · ') || '—')}</td></tr>`; }).join('')}</tbody></table></div>` : `<div class="mut">${esc(t('hsr.noDays'))}</div>`;
  const acts = (x.actions || []).length ? `<h4 style="margin:20px 0 6px">${esc(t('hsr.actions'))}</h4><div class="list">${x.actions.map(a => `<div class="kv"><span>${esc(fmtDate(a.d))} · ${esc(a.i || a.ie || '')}</span><b style="font-weight:500">${esc(a.a || '')}</b></div>`).join('')}</div>` : '';
  openModal({
    title: x.name, desc: `${t('hsr.riderNo')} ${rid} · ${fmtDate(r.from)} – ${fmtDate(r.to)}`, size: 'xl',
    body: `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:0 22px">${kv.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div><h4 style="margin:20px 0 6px">${esc(t('hsr.daily'))}</h4>${table}${acts}`,
    extraFoot: !x.empId && canEdit('people') && !isField(user()) ? btn('hsLink', t('hsr.link'), { icon: 'link', data: { r: rid } }) : ''
  });
};
/* link a HungerStation rider number to an employee file */
A_.hsLink = d => {
  const rid = String(d.r || ''); if (!/^\d{1,15}$/.test(rid)) return;
  const free = DB.employees.filter(e => !String(e.rider || '').trim()).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  if (!free.length) { toast(t('hsr.noFree'), 'warn'); return; }
  openModal({ title: t('hsr.link'), desc: `${t('hsr.riderNo')} ${rid}`, size: 'sm', submit: t('act.save'),
    fields: [{ id: 'emp', label: t('emp.name'), type: 'select', req: true, wide: true, opts: [['', '—'], ...free.map(e => [e.id, `${e.name} · ${e.id}`])] }],
    onSubmit: v => { const e = emp(v.emp); if (!e) return t('err.required'); e.rider = rid; save(); toast(t('toast.saved')); render(); return true; } });
};
/* remove one day that was uploaded by mistake (all five reports of that day) */
A_.hsClearDay = () => openModal({
  title: t('hsr.clearDay'), desc: t('hsr.clearDayD'), size: 'sm', submit: t('act.delete'), danger: true,
  fields: [{ id: 'date', label: t('req.date'), type: 'date', req: true, value: (HS.data && HS.data.last && HS.data.last.perf) || yday(), wide: true }],
  onSubmit: v => {
    (async () => {
      if (SRV.on) { const x = await sb.rpc('hs_clear_day', { p_date: v.date }); if (x.error) { toast(t('sync.denied'), 'bad'); return; } }
      else localStorage.setItem(HS_LOCAL, JSON.stringify(hsLocal().filter(z => z.d !== v.date)));
      toast(t('toast.deleted'), 'warn'); HS.rev++; HS.key = ''; render();
    })();
    return true;
  }
});

/* ================= FINANCE: payments, settlements, e-receipt vouchers ================= */
PAGE_ICON.finance = 'wallet';
TYPE_TONE.finance = ['wallet', 't-sa'];

const FIN_TYPES = ['custody', 'advance', 'parts', 'custody_maint', 'expense', 'supplies', 'doc_renew'];
const isFinReq = r => FIN_TYPES.includes(r.type) && Number(r.amount) > 0;
const payOf = r => (isFinReq(r) && r.status === 'approved' ? (r.pay || { status: 'due' }) : null);
const nowStamp = () => new Date().toISOString();
const stampFmt = s => { try { return new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(s)); } catch (e) { return s || ''; } };

/* ----- vouchers ----- */
function allVouchers() {
  return [
    ...DB.requests.filter(r => r.pay && r.pay.voucher).map(r => ({ v: r.pay.voucher, ref: r.id, src: 'req' })),
    ...DB.maint.filter(m => m.settle && m.settle.voucher).map(m => ({ v: m.settle.voucher, ref: m.id, src: 'maint' })),
    ...DB.requests.filter(r => r.settle && r.settle.voucher).map(r => ({ v: r.settle.voucher, ref: r.id, src: 'req' }))
  ].sort((a, b) => (a.v.no < b.v.no ? 1 : -1));
}
function nextVoucherNo() { const mx = allVouchers().reduce((a, x) => Math.max(a, parseInt(String(x.v.no).replace(/\D/g, ''), 10) || 0), 0); return 'RV-' + String(mx + 1).padStart(5, '0'); }
const mkVoucher = o => Object.assign({ no: nextVoucherNo(), issuedAt: today(), issuedBy: userName(user()), status: 'draft' }, o);
const COMPANY = 'oceanrise';

/* ----- who is the claimant ----- */
function claimantOfReq(r) { const e = r.empId ? emp(r.empId) : null; return { empId: r.empId || '', name: e ? e.name : (r.holderName || r.from || '') }; }
function userIsClaimant(c) {
  const u = user(); if (!u) return false;
  if (c.empId && u.empId && c.empId === u.empId) return true;
  if (c.userId && c.userId === u.id) return true;
  return !!c.name && !c.empId && userName(u) === c.name;
}
/* the receiver confirms; when the receiver has no account in the system, only the CEO confirms for them (same rule in the database) */
const claimantResolvable = c => !!(c.userId || (c.empId ? DB.users.some(u => u.empId === c.empId && u.status === 'active') : DB.users.some(u => u.status === 'active' && userName(u) === c.name)));
const canAck = c => userIsClaimant(c) || (!claimantResolvable(c) && user().role === 'ceo');
const reqClaimant = r => claimantOfReq(r);
const setClaimant = m => ({ empId: m.settle.empId, userId: m.settle.userId, name: m.settle.holder });

/* ----- shared payment dialog ----- */
const PAY_METHODS = ['transfer', 'cash', 'cheque'];
function payDialog({ title, desc, methods, needDoc, onDone }) {
  openModal({
    title, desc, submit: t('fin.confirmPay'), size: 'lg',
    fields: [
      { id: 'method', label: t('fin.method'), type: 'select', opts: methods.map(k => [k, mLabel(k)]) },
      { id: 'ref', label: t('fin.refNo') },
      { id: 'doc', label: t('fin.docType'), type: 'select', opts: [['proof', t('fin.docProof')], ['voucher', t('fin.docVoucher')], ['both', t('fin.docBoth')]], wide: true },
      { id: 'files', label: t('fin.proof'), type: 'files', kind: 'receipt', wide: true, hint: t('fin.proofHint') },
      { id: 'note', label: t('req.note'), type: 'textarea', wide: true, max: 200 }
    ],
    onSubmit: x => {
      const need = needDoc(x.method), wantsProof = x.doc !== 'voucher';
      if (need && wantsProof && !(x.files && x.files.length)) { toast(t('fin.proofRequired'), 'warn'); return false; }
      withFiles(x.files, 'mnt', saved => { onDone({ method: x.method, ref: x.ref, note: x.note, files: saved, doc: x.doc }); closeModal(); render(); });
      return false;
    }
  });
}

/* ----- server: every money step goes through a database function (it checks the rules, numbers the voucher and records the event) ----- */
const FIN_ERR = { 'proof required': 'fin.proofRequired', 'period closed': 'fin.err.closed', 'only the receiver confirms': 'fin.err.receiver', 'only the holder clears': 'fin.err.receiver', 'invoices required': 'clr.needInv', 'close the month first': 'fin.err.closeFirst', 'already paid': 'fin.err.stale', 'nothing to confirm': 'fin.err.stale', 'nothing to settle': 'fin.err.stale', 'nothing to deduct': 'fin.err.stale', 'already submitted': 'fin.err.stale', 'nothing to decide': 'fin.err.stale', 'you cannot approve your own clearance': 'fin.err.own', 'only the CEO reopens a month': 'fin.err.reopen' };
const finErr = e => { const m = String((e && e.message) || ''); const k = Object.keys(FIN_ERR).find(x => m.includes(x)); return k ? t(FIN_ERR[k]) : t(e && e.code === '42501' ? 'sync.denied' : 'sync.fail'); };
const finSrv = () => !!(SRV.on && sb);
async function finRpc(fn, args) {
  try { await flush(); const r = await sb.rpc(fn, args); if (r.error) { toast(finErr(r.error), 'bad'); await pull(true); return null; } await pull(true); FINX.stamp = 0; return { data: r.data }; }
  catch (e) { toast(t('sync.fail'), 'bad'); return null; }
}
/* run on the server when signed in; the local copy (test mode) follows the same rules in the browser */
const finRun = (fn, args, local, ok) => { if (finSrv()) finRpc(fn, args).then(x => { if (x) { if (ok) ok(x.data); render(); } }); else { local(); save(); if (ok) ok(); render(); } };

/* ----- requests: finance pays, claimant confirms ----- */
A_.finPay = d => {
  const r = DB.requests.find(z => z.id === d.id); if (!r || !payOf(r) || payOf(r).status !== 'due') return;
  const c = claimantOfReq(r);
  payDialog({
    title: t('fin.payTitle'), desc: `${r.id} · ${c.name} · ${SAR(r.amount)}`, methods: PAY_METHODS, needDoc: () => true,
    onDone: x => finRun('fin_pay', { p_id: r.id, p_method: x.method, p_ref: x.ref || '', p_note: x.note || '', p_files: x.files || [], p_doc: x.doc }, () => {
      r.pay = { status: 'sent', method: x.method, ref: x.ref, note: x.note, files: x.files, doc: x.doc, by: userName(user()), at: today(), sentAt: nowStamp(), amount: Number(r.amount) };
      if (x.doc !== 'proof') r.pay.voucher = mkVoucher({ dir: 'pay', amount: Number(r.amount), from: COMPANY, to: c.name, purpose: reqTitle(r), ref: r.id, method: x.method, reference: x.ref });
    }, () => toast(t('fin.sentToClaimant')))
  });
};
A_.ackPay = d => {
  const r = DB.requests.find(z => z.id === d.id); if (!r || !r.pay || r.pay.status !== 'sent') return;
  const c = claimantOfReq(r); if (!canAck(c)) { toast(t('fin.err.receiver'), 'bad'); return; }
  openModal({
    title: t('fin.ackTitle'), desc: t('fin.ackDesc', { a: SAR(r.pay.amount || r.amount), m: mLabel(r.pay.method) }), submit: t('fin.ackConfirm'), size: 'sm',
    fields: [{ id: 'note', label: t('req.note'), type: 'textarea', wide: true, max: 200 }],
    onSubmit: x => {
      closeModal();
      finRun('fin_ack', { p_id: r.id, p_note: x.note || '' }, () => {
        const p = r.pay; p.status = 'done'; p.ackBy = userName(user()); p.ackAt = nowStamp(); if (x.note) p.ackNote = x.note;
        if (!p.voucher) p.voucher = mkVoucher({ dir: 'pay', amount: Number(r.amount), from: COMPANY, to: c.name, purpose: reqTitle(r), ref: r.id, method: p.method, reference: p.ref });
        Object.assign(p.voucher, { status: 'issued', ackBy: p.ackBy, ackAt: p.ackAt });
        if (r.type === 'advance' && !r.ded) r.ded = { status: 'due', amount: Number(r.amount), at: today(), kind: 'advance' };
      }, () => { const v = (DB.requests.find(z => z.id === r.id) || r).pay; toast(t('fin.voucherIssued', { n: v && v.voucher ? v.voucher.no : '' })); });
    }
  });
};

/* ----- settlements: maintenance orders and general custody ----- */
function settleRec(d) {
  if (d.src === 'request') { const r = DB.requests.find(z => z.id === d.id); return r && r.settle ? { src: 'request', rec: r, s: r.settle, title: `${r.id} · ${reqTitle(r)}` } : null; }
  const m = maintOf(d.id); return m && m.settle ? { src: 'maint', rec: m, s: m.settle, title: `${m.id} · ${m.issue}` } : null;
}
A_.finSettle = d => {
  const x0 = settleRec(d); if (!x0 || x0.s.status !== 'due') return; const s = x0.s;
  const ms = s.dir === 'return' ? ['cash', 'transfer', 'salary', 'carry'] : ['reimb', 'transfer'];
  payDialog({
    title: t('cs.settleTitle'), desc: `${x0.rec.id} · ${s.holder || ''} · ${t(s.dir === 'return' ? 'cs.left' : 'cs.over')}: ${SAR(s.amount)}`, methods: ms, needDoc: k => !['salary', 'carry'].includes(k),
    onDone: x => finRun('fin_settle', { p_src: x0.src, p_id: x0.rec.id, p_method: x.method, p_ref: x.ref || '', p_note: x.note || '', p_files: x.files || [], p_doc: x.doc }, () => {
      Object.assign(s, { status: 'sent', method: x.method, ref: x.ref, note: x.note, files: x.files, sentAt: nowStamp(), settledAt: today(), settledBy: userName(user()) });
      const collect = s.dir === 'return';
      if (x.doc !== 'proof' || ['salary', 'carry'].includes(x.method)) s.voucher = mkVoucher({ dir: collect ? 'collect' : 'pay', amount: s.amount, from: collect ? s.holder : COMPANY, to: collect ? COMPANY : s.holder, purpose: x0.title, ref: x0.rec.id, method: x.method, reference: x.ref });
    }, () => toast(t('fin.sentToClaimant')))
  });
};
A_.ackSettle = d => {
  const x0 = settleRec(d); if (!x0 || x0.s.status !== 'sent') return; const s = x0.s;
  if (!canAck(setClaimant({ settle: s }))) { toast(t('fin.err.receiver'), 'bad'); return; }
  openModal({
    title: t('fin.ackTitle'), desc: t('fin.ackDesc', { a: SAR(s.amount), m: mLabel(s.method) }), submit: t('fin.ackConfirm'), size: 'sm',
    fields: [{ id: 'note', label: t('req.note'), type: 'textarea', wide: true, max: 200 }],
    onSubmit: x => {
      closeModal();
      finRun('fin_ack_settle', { p_src: x0.src, p_id: x0.rec.id, p_note: x.note || '' }, () => {
        const collect = s.dir === 'return';
        s.status = 'settled'; s.ackBy = userName(user()); s.ackAt = nowStamp(); if (x.note) s.ackNote = x.note;
        if (!s.voucher) s.voucher = mkVoucher({ dir: collect ? 'collect' : 'pay', amount: s.amount, from: collect ? s.holder : COMPANY, to: collect ? COMPANY : s.holder, purpose: x0.title, ref: x0.rec.id, method: s.method, reference: s.ref });
        Object.assign(s.voucher, { status: 'issued', ackBy: s.ackBy, ackAt: s.ackAt });
      }, () => { const y = settleRec(d); toast(t('fin.voucherIssued', { n: y && y.s.voucher ? y.s.voucher.no : '' })); });
    }
  });
};

/* ----- general custody: the holder submits a clearance with the invoices, finance approves; the difference is settled like a maintenance custody ----- */
const clearable = r => r.type === 'custody' && r.status === 'approved' && r.pay && r.pay.status === 'done' && !r.settle && !(r.clear && ['review', 'approved'].includes(r.clear.status));
A_.clearSubmit = d => {
  const r = DB.requests.find(z => z.id === d.id); if (!r || !clearable(r)) return;
  const amt = Number(r.pay.amount || r.amount);
  openModal({
    title: t('clr.submitT'), desc: `${r.id} · ${t('cs.issued')}: ${SAR(amt)}`, submit: t('clr.submit'), size: 'lg',
    fields: [
      { id: 'spent', label: `${t('cs.spent')} (${t('sar')})`, type: 'number', min: 0, req: true },
      { id: 'files', label: t('clr.invoices'), type: 'files', kind: 'invoice', wide: true, hint: t('clr.invHint') },
      { id: 'note', label: t('req.note'), type: 'textarea', wide: true, max: 300 }
    ],
    onSubmit: v => {
      const spent = Math.round(Number(v.spent) * 100) / 100;
      if (!(spent >= 0) || v.spent === '' || v.spent === undefined) return t('err.amount');
      if (spent > 0 && !(v.files && v.files.length)) return t('clr.needInv');
      withFiles(v.files, 'req', saved => {
        closeModal();
        finRun('fin_clear_submit', { p_id: r.id, p_spent: spent, p_files: saved, p_note: v.note || '' }, () => {
          r.clear = { status: 'review', spent, files: saved, note: v.note || '', at: today(), by: userName(user()), byId: user().id };
        }, () => toast(t('clr.sent')));
      });
      return false;
    }
  });
};
A_.clearDecide = d => {
  const r = DB.requests.find(z => z.id === d.id); if (!r || !r.clear || r.clear.status !== 'review' || !canEdit('finance')) return;
  if (r.clear.byId === user().id) { toast(t('fin.err.own'), 'bad'); return; }
  const amt = Number((r.pay && r.pay.amount) || r.amount), spent = Number(r.clear.spent), diff = Math.round((amt - spent) * 100) / 100;
  const pre = `<div class="note" style="margin:0 0 14px">${ic('wallet')}<div>${esc(t('clr.preview', { a: SAR(amt), s: SAR(spent) }))} ${esc(diff > 0 ? t('clr.toReturn', { n: SAR(diff) }) : diff < 0 ? t('clr.toPay', { n: SAR(-diff) }) : t('clr.even'))}</div></div>${filesHTML(r.clear.files || [])}`;
  openModal({
    title: t('clr.decideT'), desc: `${r.id} · ${claimantOfReq(r).name}`, submit: t('clr.approve'), pre,
    fields: [{ id: 'ok', label: t('clr.decision'), type: 'select', opts: [['1', t('clr.approve')], ['0', t('clr.reject')]] }, { id: 'note', label: t('req.note'), type: 'textarea', wide: true, max: 200 }],
    onSubmit: v => {
      const ok = v.ok !== '0'; closeModal();
      finRun('fin_clear_decide', { p_id: r.id, p_ok: ok, p_note: v.note || '' }, () => {
        Object.assign(r.clear, { status: ok ? 'approved' : 'rejected', decidedBy: userName(user()), decidedAt: nowStamp(), decisionNote: v.note || '' });
        if (ok && diff) r.settle = { issued: amt, spent, amount: Math.abs(diff), dir: diff > 0 ? 'return' : 'reimburse', empId: r.empId || '', userId: '', holder: claimantOfReq(r).name, status: 'due', at: today() };
      }, () => toast(t(ok ? 'clr.approved' : 'clr.rejected')));
    }
  });
};
function clearHTML(r) {
  if (r.type !== 'custody' || !r.pay || r.pay.status !== 'done') return '';
  const c = r.clear, kv = [];
  if (!c) kv.push([t('req.status'), t('clr.st.none')]);
  else {
    kv.push([t('req.status'), t('clr.st.' + c.status)], [t('cs.spent'), SAR(c.spent)], [t('clr.by'), `${c.by} · ${fmtDate(c.at)}`]);
    if (c.note) kv.push([t('req.note'), c.note]);
    if (c.decidedBy) kv.push([t('clr.decidedBy'), `${c.decidedBy} · ${stampFmt(c.decidedAt)}`]);
    if (c.decisionNote) kv.push([t('clr.decisionNote'), c.decisionNote]);
  }
  return `<h4 style="margin:20px 0 2px">${esc(t('clr.title'))}</h4>${kv.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}${c && c.files && c.files.length ? filesHTML(c.files) : ''}${r.settle ? settleKV(r) : ''}`;
}

/* ----- chips, steps, notices ----- */
function payChip(r) {
  const p = payOf(r); if (!p) return '';
  return chip(t('fin.ps.' + p.status), p.status === 'done' ? 'ok' : p.status === 'sent' ? 'info' : 'warn');
}
function finSteps(r) {
  if (!isFinReq(r)) return [];
  const p = r.status === 'approved' ? (r.pay || { status: 'due' }) : null;
  const rej = r.status === 'rejected';
  return [
    { label: t('wf.fin'), st: !p || rej ? '' : p.status === 'due' ? 'cur' : 'done' },
    { label: t('wf.claim'), st: !p || rej ? '' : p.status === 'done' ? 'done' : p.status === 'sent' ? 'cur' : '' }
  ];
}
function finBtns(r, sm) {
  const p = payOf(r); if (!p) return '';
  const c = sm ? ' sm' : '';
  let h = '';
  if (p.status === 'due' && canEdit('finance')) h += btn('finPay', t('fin.pay'), { cls: 'pri' + c, icon: 'wallet', data: { id: r.id } });
  if (p.status === 'sent' && canAck(claimantOfReq(r))) h += btn('ackPay', t('fin.confirmReceipt'), { cls: 'ok' + c, icon: 'check', data: { id: r.id } });
  if (p.voucher) h += btn('printVoucher', sm ? '' : t('fin.printVoucher'), { cls: c.trim(), icon: 'printer', title: t('fin.printVoucher'), data: { no: p.voucher.no } });
  if (clearable(r) && canAck(claimantOfReq(r))) h += btn('clearSubmit', t('clr.submit'), { cls: 'pri' + c, icon: 'receipt', data: { id: r.id } });
  if (r.clear && r.clear.status === 'review' && canEdit('finance')) h += btn('clearDecide', t('clr.review'), { cls: 'pri' + c, icon: 'check', data: { id: r.id } });
  if (r.settle) h += settleBtns(r, sm, 'request');
  return h;
}
function payHTML(r) {
  const p = payOf(r); if (!p) return '';
  const kv = [[t('req.status'), t('fin.ps.' + p.status)]];
  if (p.status !== 'due') kv.push([t('cs.method'), mLabel(p.method)], [t('fin.refNo'), p.ref || '—'], [t('fin.paidBy'), `${p.by} · ${fmtDate(p.at)}`]);
  if (p.note) kv.push([t('req.note'), p.note]);
  if (p.ackBy) kv.push([t('fin.ackBy'), `${p.ackBy} · ${stampFmt(p.ackAt)}`]);
  if (p.voucher) kv.push([t('fin.voucherNo'), `${p.voucher.no} · ${t('fin.vs.' + p.voucher.status)}`]);
  return `<h4 style="margin:20px 0 2px">${esc(t('fin.payment'))}</h4>${kv.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}${p.files && p.files.length ? filesHTML(p.files) : ''}${clearHTML(r)}`;
}
function finNotices(out, me, u) {
  if (canEdit('finance')) {
    dedReqs().filter(r => r.ded.status === 'due').forEach(r => out.push({ kind: 'pay', id: r.id, icon: 'wallet', tone: 'warn', title: `${r.subjectName || r.empId} · ${SAR(r.ded.amount)}`, sub: `${t('ded.due')} · ${t('rtype.notice')} · ${r.id}`, date: r.ded.at, chip: chip(t('ded.due'), 'warn nodot') }));
    DB.requests.filter(r => payOf(r) && payOf(r).status === 'due').forEach(r => out.push({ kind: 'pay', id: r.id, icon: 'wallet', tone: 'warn', title: `${claimantOfReq(r).name} · ${SAR(r.amount)}`, sub: `${t('fin.ps.due')} · ${t('rtype.' + r.type)} · ${r.id}`, date: r.decidedAt || r.date, chip: chip(t('fin.ps.due'), 'warn nodot') }));
    dueSettles().forEach(m => out.push({ kind: 'pay', id: m.id, icon: 'wallet', tone: 'warn', title: `${m.settle.holder || '—'} · ${SAR(m.settle.amount)}`, sub: `${t(m.settle.dir === 'return' ? 'cs.left' : 'cs.over')} · ${m.id} · ${m.issue}`, date: m.settle.at, chip: chip(t('cs.st.due'), 'warn nodot') }));
    DB.requests.filter(r => r.settle && r.settle.status === 'due').forEach(r => out.push({ kind: 'pay', id: r.id, icon: 'wallet', tone: 'warn', title: `${r.settle.holder || '—'} · ${SAR(r.settle.amount)}`, sub: `${t(r.settle.dir === 'return' ? 'cs.left' : 'cs.over')} · ${r.id}`, date: r.settle.at, chip: chip(t('cs.st.due'), 'warn nodot') }));
    DB.requests.filter(r => r.clear && r.clear.status === 'review').forEach(r => out.push({ kind: 'pay', id: r.id, icon: 'receipt', tone: 'warn', title: `${claimantOfReq(r).name} · ${SAR(r.clear.spent)}`, sub: `${t('clr.st.review')} · ${r.id}`, date: r.clear.at, chip: chip(t('clr.st.review'), 'warn nodot') }));
  }
  DB.requests.filter(r => r.settle && r.settle.status === 'sent' && canAck(setClaimant(r))).forEach(r => out.push({ kind: 'ack', id: r.id, icon: 'check', tone: 'info', title: `${t('fin.confirmReceipt')} · ${SAR(r.settle.amount)}`, sub: `${t('clr.title')} · ${r.id}`, date: r.settle.settledAt, chip: chip(t('fin.ps.sent'), 'info nodot') }));
  DB.requests.filter(r => clearable(r) && userIsClaimant(claimantOfReq(r))).forEach(r => out.push({ kind: 'settle', id: r.id, icon: 'receipt', tone: 'warn', title: `${t('clr.submit')} · ${SAR(r.pay.amount || r.amount)}`, sub: `${t('rtype.custody')} · ${r.id}`, date: r.pay.at, chip: chip(t('clr.st.none'), 'warn nodot') }));
  DB.requests.filter(r => payOf(r) && payOf(r).status === 'sent' && canAck(claimantOfReq(r))).forEach(r => out.push({ kind: 'ack', id: r.id, icon: 'check', tone: 'info', title: `${t('fin.confirmReceipt')} · ${SAR(r.amount)}`, sub: `${t('rtype.' + r.type)} · ${r.id}`, date: r.pay.at, chip: chip(t('fin.ps.sent'), 'info nodot') }));
  DB.maint.filter(m => m.settle && m.settle.status === 'sent' && canAck(setClaimant(m))).forEach(m => out.push({ kind: 'ack', id: m.id, icon: 'check', tone: 'info', title: `${t('fin.confirmReceipt')} · ${SAR(m.settle.amount)}`, sub: `${m.id} · ${m.issue}`, date: m.settle.settledAt, chip: chip(t('fin.ps.sent'), 'info nodot') }));
  heldBy(me, u).filter(m => m.settle.status === 'due' && !canEdit('finance')).forEach(m => out.push({ kind: 'settle', id: m.id, icon: 'wallet', tone: 'warn', title: `${t('cs.mine')}: ${SAR(m.settle.amount)}`, sub: `${m.id} · ${m.issue}`, date: m.settle.at, chip: chip(t('cs.st.due'), 'warn nodot') }));
}

/* ----- voucher document ----- */
function voucherHTML(v) {
  const issued = v.status === 'issued', pay = v.dir === 'pay';
  const kv = [[t('fin.voucherNo'), v.no], [t('req.date'), fmtDate(v.issuedAt)], [t('fin.vtype'), t(pay ? 'fin.vt.pay' : 'fin.vt.collect')], [t('fin.from'), v.from], [t('fin.to'), v.to], [t('fin.purpose'), v.purpose], [t('fin.refDoc'), v.ref], [t('cs.method'), mLabel((v.method || 'transfer'))], [t('fin.refNo'), dash(v.reference)]];
  const body = `<div class="box" style="text-align:center;padding:16px"><div style="font-size:12px;opacity:.7">${esc(t('req.amount'))}</div><div style="font-size:30px;font-weight:800;margin-top:4px">${esc(SAR(money(v.amount)))}</div><div style="margin-top:8px">${pill(t('fin.vs.' + v.status), issued ? 'ok' : 'warn')}</div></div>
    <h2>${esc(t('fin.voucherInfo'))}</h2>${kvRows(kv)}
    <h2>${esc(t('fin.esign'))}</h2>
    <table class="list"><thead><tr><th>${esc(t('fin.issuedBy'))}</th><th>${esc(t('fin.receiver'))}</th></tr></thead><tbody><tr>
      <td><b>${esc(v.issuedBy || '—')}</b><br><small>${esc(t('fin.issuedAt'))}: ${esc(fmtDate(v.issuedAt))}</small></td>
      <td>${issued ? `<b>${esc(v.ackBy)}</b><br><small>${esc(t('fin.ackAt'))}: ${esc(stampFmt(v.ackAt))}</small>` : `<span class="mut">${esc(t('fin.awaitingAck'))}</span>`}</td></tr></tbody></table>
    <p style="font-size:11px;opacity:.7;margin-top:14px">${esc(t(issued ? 'fin.esignNote' : 'fin.draftNote'))}</p>`;
  return docHTML({ title: t('fin.voucher'), ref: v.no, sub: t(pay ? 'fin.vt.pay' : 'fin.vt.collect'), body });
}
A_.printVoucher = d => { const x = allVouchers().find(z => z.v.no === d.no); if (x) printHTML(withLang(textLang(x.v.purpose, x.v.from, x.v.to, x.v.note, x.v.notes), () => voucherHTML(x.v))); };

/* ----- finance page ----- */
const finReqs = () => DB.requests.filter(r => isFinReq(r) && r.status === 'approved');
const claimedSettles = () => DB.maint.filter(m => m.status === 'closed' || m.settle);
EXPORTS.payments = () => [[t('req.id'), t('req.type'), t('req.holder'), t('req.maint'), t('req.amount'), t('req.date'), t('req.status'), t('fin.voucherNo')], ...finReqs().map(r => [r.id, t('rtype.' + r.type), claimantOfReq(r).name, r.maintId, r.amount, r.decidedAt || r.date, t('fin.ps.' + payOf(r).status), payOf(r).voucher && payOf(r).voucher.no])];
EXPORTS.vouchers = () => [[t('fin.voucherNo'), t('req.date'), t('req.type'), t('fin.from'), t('fin.to'), t('req.amount'), t('fin.refDoc'), t('req.status')], ...allVouchers().map(({ v, ref }) => [v.no, v.issuedAt, t('fin.vt.' + v.dir), v.from, v.to, v.amount, ref, t('fin.vs.' + v.status)])];

function finKpis() {
  const reqs = finReqs(), sum = a => a.reduce((s, x) => s + Number(x.amount || 0), 0);
  const due = reqs.filter(r => payOf(r).status === 'due'), sent = reqs.filter(r => payOf(r).status === 'sent'), done = reqs.filter(r => payOf(r).status === 'done');
  // settlements from maintenance and from custody clearances on requests
  const setl = [...DB.maint, ...DB.requests].filter(m => m.settle);
  const sSum = (dir, st) => setl.filter(m => m.settle.dir === dir && st.includes(m.settle.status)).reduce((s, m) => s + Number(m.settle.amount || 0), 0);
  const sentN = sent.length + setl.filter(m => m.settle.status === 'sent').length;
  const list = [
    ['t-co', 'wallet', t('fin.k.due'), SAR(money(sum(due))), t('fin.k.dueFoot', { n: due.length })],
    ['t-bl', 'hourglass', t('fin.k.ack'), String(sentN), t('fin.k.ackFoot')],
    ['t-gr', 'check', t('fin.k.paid'), SAR(money(sum(done))), t('fin.k.paidFoot', { n: done.length })],
    ['t-vi', 'receipt', t('fin.k.vouchers'), String(allVouchers().filter(x => x.v.status === 'issued').length), t('fin.k.vouchersFoot')],
    ['t-sa', 'briefcase', t('fin.k.return'), SAR(money(sSum('return', ['due', 'sent']))), t('fin.k.returnFoot')],
    ['t-cy', 'user', t('fin.k.owed'), SAR(money(sSum('reimburse', ['due']))), t('fin.k.owedFoot')]
  ];
  return `<div class="grid g3 stag">${list.map(([tone, i, k, v, foot]) => `<div class="card glass spot kpi ${tone}"><div class="top"><span>${esc(k)}</span><span class="orb">${ic(i)}</span></div><div class="num" style="font-size:28px">${esc(v)}</div><div class="foot">${esc(foot)}</div></div>`).join('')}</div>`;
}
function finPaymentsTab() {
  const f = UI.flt.finpay || 'all', all = finReqs().slice().reverse();
  const list = all.filter(r => (f === 'all' || payOf(r).status === f) && matchQ('finance', r.id, claimantOfReq(r).name, reqTitle(r)));
  const cnt = k => all.filter(r => k === 'all' || payOf(r).status === k).length;
  const rows = list.map(r => { const p = payOf(r), c = claimantOfReq(r); return `<tr><td><b>${esc(r.id)}</b><br><span class="mut sm">${esc(t('rtype.' + r.type))}</span></td><td>${esc(c.name || '—')}${r.maintId ? `<br><span class="mut sm">${esc(r.maintId)}</span>` : ''}</td><td><b>${esc(SAR(money(r.amount)))}</b></td><td>${esc(fmtDate(r.decidedAt || r.date))}</td><td>${payChip(r)}</td><td><div class="acts">${finBtns(r, true)}${btn('reqDetail', '', { cls: 'sm', icon: 'file', data: { id: r.id }, title: t('act.details') })}</div></td></tr>`; }).join('');
  return `<div class="toolbar">${searchBox('finance', t('fin.search'))}<div class="fchips">${['all', 'due', 'sent', 'done'].map(k => `<button class="${f === k ? 'on' : ''}" data-act="flt" data-page="finpay" data-v="${k}">${esc(k === 'all' ? t('af.all') : t('fin.ps.' + k))} · ${cnt(k)}</button>`).join('')}</div></div>
    ${list.length ? `<div class="tw"><table><thead><tr><th>${esc(t('req.id'))}</th><th>${esc(t('req.holder'))}</th><th>${esc(t('req.amount'))}</th><th>${esc(t('req.date'))}</th><th>${esc(t('docs.status'))}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : emptyState(t('fin.emptyPayT'), t('fin.emptyPayD'))}`;
}
function settleBtns(m, sm, src) {
  const s = m.settle; if (!s) return '';
  let h = ''; src = src || 'maint';
  if (s.status === 'due' && canEdit('finance')) h += btn('finSettle', t('fin.process'), { cls: 'pri sm', icon: 'wallet', data: { id: m.id, src } });
  if (s.status === 'sent' && canAck(setClaimant(m))) h += btn('ackSettle', t('fin.confirmReceipt'), { cls: 'ok sm', icon: 'check', data: { id: m.id, src } });
  if (s.voucher) h += btn('printVoucher', '', { cls: 'sm', icon: 'printer', title: t('fin.printVoucher'), data: { no: s.voucher.no } });
  return h;
}
const custClears = () => DB.requests.filter(r => r.type === 'custody' && (r.clear || r.settle));
function custClearRows() {
  return custClears().slice().reverse().filter(r => matchQ('finance', r.id, reqTitle(r), claimantOfReq(r).name)).map(r => {
    const s = r.settle, c = r.clear || {}, st = s ? chip(t(s.status === 'sent' ? 'fin.ps.sent' : 'cs.st.' + s.status), s.status === 'settled' ? 'ok' : s.status === 'sent' ? 'info' : 'warn') : chip(t('clr.st.' + (c.status || 'none')), c.status === 'approved' ? 'ok' : c.status === 'rejected' ? 'bad' : 'warn');
    return `<tr><td><b>${esc(r.id)}</b><br><span class="mut sm">${esc(t('rtype.custody'))}</span></td><td>${esc(claimantOfReq(r).name || '—')}</td><td>${c.spent !== undefined ? esc(SAR(money(c.spent))) : '—'}<br><span class="mut sm">${esc(t('cs.spent'))}</span></td><td>${esc(SAR(money((r.pay && r.pay.amount) || r.amount)))}</td><td>${s ? `<b>${esc(SAR(money(s.amount)))}</b><br><span class="mut sm">${esc(t(s.dir === 'return' ? 'cs.left' : 'cs.over'))}</span>` : '—'}</td><td>${st}</td><td><div class="acts">${finBtns(r, true)}${btn('reqDetail', '', { cls: 'sm', icon: 'file', data: { id: r.id }, title: t('act.details') })}</div></td></tr>`;
  }).join('');
}
function finSettlementsTab() {
  const list = claimedSettles().slice().reverse().filter(m => matchQ('finance', m.id, m.issue, m.settle && m.settle.holder));
  const rows = list.map(m => { const s = m.settle, v = veh(m.vehicleId) || {}, inv = m.invoice || {}; return `<tr><td><b>${esc(m.id)}</b><br><span class="mut sm">${esc(`${v.type || ''} ${v.plate || ''}`.trim() || m.issue)}</span></td><td>${esc(s ? s.holder || '—' : '—')}</td><td>${esc(SAR(money(inv.amount || m.cost || 0)))}${inv.no ? `<br><span class="mut sm">${esc(inv.no)}</span>` : ''}</td><td>${s ? esc(SAR(money(s.issued))) : '—'}</td><td>${s ? `<b>${esc(SAR(money(s.amount)))}</b><br><span class="mut sm">${esc(t(s.dir === 'return' ? 'cs.left' : 'cs.over'))}</span>` : chip(t('fin.noBalance'), 'info')}</td><td>${s ? chip(t(s.status === 'sent' ? 'fin.ps.sent' : 'cs.st.' + s.status), s.status === 'settled' ? 'ok' : s.status === 'sent' ? 'info' : 'warn') : ''}</td><td><div class="acts">${settleBtns(m, true)}${btn('maintDetail', '', { cls: 'sm', icon: 'file', data: { id: m.id }, title: t('act.details') })}</div></td></tr>`; }).join('');
  return `<div class="toolbar">${searchBox('finance', t('fin.search'))}</div>${list.length || custClears().length ? `<div class="tw"><table><thead><tr><th>${esc(t('mnt.details'))}</th><th>${esc(t('cs.holder'))}</th><th>${esc(t('mnt.invAmount'))}</th><th>${esc(t('cs.issued'))}</th><th>${esc(t('fin.balance'))}</th><th>${esc(t('docs.status'))}</th><th></th></tr></thead><tbody>${rows}${custClearRows()}</tbody></table></div>` : emptyState(t('fin.emptySetT'), t('fin.emptySetD'))}`;
}
function finVouchersTab() {
  const list = allVouchers().filter(x => matchQ('finance', x.v.no, x.v.from, x.v.to, x.ref));
  const rows = list.map(({ v, ref }) => `<tr><td><b>${esc(v.no)}</b></td><td>${esc(fmtDate(v.issuedAt))}</td><td>${esc(t('fin.vt.' + v.dir))}</td><td>${esc(v.from)} → ${esc(v.to)}</td><td><b>${esc(SAR(money(v.amount)))}</b></td><td>${esc(ref)}</td><td>${chip(t('fin.vs.' + v.status), v.status === 'issued' ? 'ok' : 'warn')}</td><td>${btn('printVoucher', '', { cls: 'sm', icon: 'printer', title: t('fin.printVoucher'), data: { no: v.no } })}</td></tr>`).join('');
  return `<div class="toolbar">${searchBox('finance', t('fin.search'))}<div class="acts">${btn('pdfReport', t('rep.pdf'), { cls: 'sm', icon: 'file-pdf', data: { k: 'vouchers' } })}</div></div>${list.length ? `<div class="tw"><table><thead><tr><th>${esc(t('fin.voucherNo'))}</th><th>${esc(t('req.date'))}</th><th>${esc(t('req.type'))}</th><th>${esc(t('fin.party'))}</th><th>${esc(t('req.amount'))}</th><th>${esc(t('fin.refDoc'))}</th><th>${esc(t('docs.status'))}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : emptyState(t('fin.emptyVouT'), t('fin.emptyVouD'))}`;
}
function finEntitlementTab() {
  const o = OPS(), k = rates(), cur = hsPreset();
  const range = `<div class="toolbar" style="margin:0 0 14px;flex-wrap:wrap;gap:10px"><div class="acts" style="flex-wrap:wrap">${[['yday', t('hsr.pYday')], ['7', t('hsr.p7')], ['month', t('hsr.pMonth')], ['prev', t('hsr.pPrev')]].map(([p, l]) => btn('hsRange', l, { cls: 'sm' + (cur === p ? ' pri' : ''), data: { p } })).join('')}</div>${dateRange('ops')}</div>`;
  if (!o || !o.rows.length) return range + emptyState(t('fin.emptyEntT'), t('fin.emptyEntD'));
  const x = entTotals(), orders = o.rows.reduce((s, r) => s + r.orders, 0), km = o.rows.reduce((s, r) => s + (r.km || 0), 0);
  const kv = [[t('fin.rateOrder'), `${SAR(k.order)}`], [t('fin.rateKm'), `${SAR(k.km)}`], [t('hs.orders'), nf(orders)], [t('hs.km'), nf(r2(km))], [t('fin.entOrders'), SAR(money(x.orders))], [t('fin.entKm'), SAR(money(x.km))], [t('fin.entBonus'), SAR(money(x.bonus))], [t('fin.segRates'), SEGS.map(g => `${g} ${k['seg' + g]}`).join(' · ')], [t('fin.exclVat'), SAR(money(x.sub))], [`${t('fin.vat')} ${k.vat}%`, SAR(money(x.vat))], [t('fin.inclVat'), SAR(money(x.total))]];
  const rows = o.rows.map(r => { const e = entOf(r); return `<tr><td><b>${esc(r.name)}</b></td><td>${nf(r.orders)}</td><td>${r.km !== undefined ? nf(r2(r.km)) : '—'}</td><td>${r.segment ? chip(r.segment, segTone(r.segment)) : '—'}</td><td>${esc(money(e.orders))}</td><td>${esc(money(e.km))}</td><td>${esc(money(e.bonus))}</td><td><b>${esc(money(e.sub))}</b></td></tr>`; }).join('');
  return `${range}<div class="mut sm" style="margin-bottom:10px">${esc(o.file)} · ${esc(fmtDate(o.at))}</div><div class="split" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:18px"><div>${kv.map(([a, b]) => `<div class="kv"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}<div class="acts" style="margin-top:14px">${user().role === 'ceo' ? btn('editRates', t('fin.rates'), { cls: 'sm', icon: 'edit' }) : ''}${btn('exportCSV', t('rep.export'), { cls: 'sm', icon: 'download', data: { k: 'entitlement' } })}${btn('pdfReport', t('rep.pdf'), { cls: 'sm pri', icon: 'file-pdf', data: { k: 'entitlement' } })}</div></div><div class="tw"><table><thead><tr><th>${esc(t('ops.courier'))}</th><th>${esc(t('hs.orders'))}</th><th>${esc(t('hs.km'))}</th><th>${esc(t('hsr.seg'))}</th><th>${esc(t('fin.entOrders'))}</th><th>${esc(t('fin.entKm'))}</th><th>${esc(t('fin.entBonus'))}</th><th>${esc(t('fin.entSub'))}</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><td><b>${esc(t('print.total'))}</b></td><td><b>${nf(orders)}</b></td><td><b>${nf(r2(km))}</b></td><td></td><td><b>${esc(money(x.orders))}</b></td><td><b>${esc(money(x.km))}</b></td><td><b>${esc(money(x.bonus))}</b></td><td><b>${esc(money(x.sub))}</b></td></tr></tfoot></table></div></div>`;
}
function pgFinance() {
  const ent = seesEntitlement();
  const tab = UI.tab.finance && (UI.tab.finance !== 'entitlement' || ent) ? UI.tab.finance : 'payments';
  const nDue = finReqs().filter(r => payOf(r).status === 'due').length, nSet = DB.maint.filter(m => m.settle && m.settle.status === 'due').length + DB.requests.filter(r => (r.settle && r.settle.status === 'due') || (r.clear && r.clear.status === 'review')).length;
  const nDed = dedReqs().filter(r => r.ded.status === 'due').length;
  const tabs = [['payments', t('fin.tab.payments'), nDue], ['deductions', t('fin.tab.deductions'), nDed], ['settlements', t('fin.tab.settlements'), nSet], ['vouchers', t('fin.tab.vouchers')], ['report', t('fin.tab.report')], ['export', t('fin.tab.export')], ['accidents', t('acc.tabFin'), accCount('finance')], ...(ent ? [['entitlement', t('fin.tab.entitlement')]] : [])];
  const body = tab === 'accidents' ? accTab('finance') : tab === 'deductions' ? finDeductionsTab() : tab === 'settlements' ? finSettlementsTab() : tab === 'vouchers' ? finVouchersTab() : tab === 'report' ? finReportTab() : tab === 'export' ? finExportTab() : tab === 'entitlement' && ent ? finEntitlementTab() : finPaymentsTab();
  return `<div class="pg">${phead(t('page.finance'), t('fin.desc'), btn('pdfReport', t('rep.pdf'), { icon: 'file-pdf', data: { k: 'payments' } }))}${finKpis()}<div class="mt">${tabsBar('finance', tabs)}${card(body)}</div></div>`;
}

/* ================= FINANCE: events, months, export to the accounting program, expense report =================
   Signed in, the events come from the database (fin_events, written only by the finance functions).
   In local test mode the same events are rebuilt from the records in the browser. */
const FINX = { month: '', rows: null, periods: null, map: null, stamp: 0, busy: false, year: null, yrows: null };
const finMonthNow = () => monthKey(new Date(), 0);
const finMonths = () => Array.from({ length: 12 }, (_, i) => monthKey(new Date(), -i));
function localEvents() {
  const out = [], mo = d => String(d || today()).slice(0, 7), vehOfM = id => { const m = maintOf(id); return m ? m.vehicleId || '' : ''; };
  const add = e => out.push(Object.assign({ ref: 'L-' + String(out.length + 1).padStart(5, '0'), account: '', cost_center: '', status: 'pending', emp_id: '', vehicle_id: '', maint_id: '', category: '', dept: '', method: '', voucher: '' }, e));
  DB.requests.forEach(r => {
    const c = claimantOfReq(r);
    if (r.pay && r.pay.status === 'done') add({ kind: 'pay', type: r.type, source: r.id, date: String(r.pay.ackAt || r.pay.at || '').slice(0, 10), period: mo(r.pay.ackAt || r.pay.at), amount: Number(r.pay.amount || r.amount), emp_id: r.empId || '', party: c.name, vehicle_id: r.maintId ? vehOfM(r.maintId) : '', maint_id: r.maintId || '', category: r.category || '', dept: r.dept || '', method: r.pay.method, voucher: r.pay.voucher ? r.pay.voucher.no : '', description: reqTitle(r) });
    if (r.ded && r.ded.status === 'done' && Number(r.ded.amount) > 0) add({ kind: 'deduction', type: r.type, source: r.id, date: r.ded.doneAt, period: r.ded.month, amount: Number(r.ded.amount), emp_id: r.empId || '', party: dedWho(r), description: reqTitle(r) });
    if (r.clear && r.clear.status === 'approved' && Number(r.clear.spent) > 0) add({ kind: 'clear', type: 'custody', source: r.id, date: String(r.clear.decidedAt || '').slice(0, 10), period: mo(r.clear.decidedAt), amount: Number(r.clear.spent), emp_id: r.empId || '', party: c.name, description: reqTitle(r) });
    if (r.settle && r.settle.status === 'settled') add({ kind: r.settle.dir === 'return' ? 'collect' : 'pay', type: 'custody_clear', source: r.id, date: String(r.settle.ackAt || '').slice(0, 10), period: mo(r.settle.ackAt), amount: Number(r.settle.amount), emp_id: r.settle.empId || '', party: r.settle.holder, method: r.settle.method, voucher: r.settle.voucher ? r.settle.voucher.no : '', description: `${r.id} · ${reqTitle(r)}` });
  });
  DB.maint.filter(m => m.settle && m.settle.status === 'settled').forEach(m => add({ kind: m.settle.dir === 'return' ? 'collect' : 'pay', type: 'maint_settle', source: m.id, date: String(m.settle.ackAt || '').slice(0, 10), period: mo(m.settle.ackAt), amount: Number(m.settle.amount), emp_id: m.settle.empId || '', party: m.settle.holder, vehicle_id: m.vehicleId || '', maint_id: m.id, method: m.settle.method, voucher: m.settle.voucher ? m.settle.voucher.no : '', description: `${m.id} · ${m.issue}` }));
  return out;
}
const sbStamp = () => SRV.stamp || 0;
async function finLoad(force) {
  if (!finSrv() || FINX.busy) return;
  const want = FINX.month || finMonthNow();
  if (!force && FINX.rows && FINX.stamp === sbStamp() && FINX.loaded === want) return;
  FINX.busy = true;
  try {
    const [ex, pr, mp] = await Promise.all([sb.rpc('fin_export', { p_month: want, p_mark: false }), sb.from('fin_periods').select('*'), sb.from('fin_map').select('*')]);
    FINX.rows = ex.error ? [] : ex.data || []; FINX.periods = pr.error ? [] : pr.data || []; FINX.map = mp.error ? [] : mp.data || [];
    FINX.loaded = want; FINX.stamp = sbStamp();
  } catch (e) { FINX.rows = FINX.rows || []; }
  FINX.busy = false; if (UI.page === 'finance') render();
}
async function finLoadYear(y, force) {
  if (!finSrv() || FINX.ybusy) return;
  if (!force && FINX.yrows && FINX.year === y && FINX.ystamp === sbStamp()) return;
  FINX.ybusy = true;
  try { const r = await sb.from('fin_events').select('*').gte('period', y + '-01').lte('period', y + '-12').order('id', { ascending: true }).range(0, 9999); FINX.yrows = r.error ? [] : (r.data || []).map(e => ({ ...e, type: e.src_type, source: e.src_id, date: e.event_date, voucher: e.voucher_no, status: e.export_status })); FINX.year = y; FINX.ystamp = sbStamp(); }
  catch (e) { FINX.yrows = []; }
  FINX.ybusy = false; if (UI.page === 'finance') render();
}
const finMonthRows = m => finSrv() ? (FINX.loaded === m ? FINX.rows : null) : localEvents().filter(e => e.period === m);
const finClosed = m => finSrv() ? (FINX.periods || []).some(p => p.month === m && p.status === 'closed') : (DB.finClosed || []).includes(m);
const evKind = e => t('fev.' + e.kind);
const evType = e => DICT.en['rtype.' + e.type] !== undefined ? t('rtype.' + e.type) : t('fev.t.' + e.type);

/* ----- export to the accounting program ----- */
EXPORTS.finEvents = () => { const m = FINX.month || finMonthNow(), rows = finMonthRows(m) || []; return [[t('fx.ref'), t('req.date'), t('fx.period'), t('fx.kind'), t('req.type'), t('fx.source'), t('fx.account'), t('fx.cc'), t('req.amount'), t('print.empNo'), t('fx.party'), t('fx.vehicle'), t('exp.cat'), t('cs.method'), t('fin.voucherNo'), t('req.details'), t('docs.status')], ...rows.map(e => [e.ref, e.date, e.period, evKind(e), evType(e), e.source, e.account, e.cost_center, Number(e.amount), e.emp_id, e.party, e.vehicle_id, e.category ? t('ecat.' + e.category) : '', e.method ? mLabel(e.method) : '', e.voucher, e.description, t('fx.st.' + e.status)])]; };
function finExportTab() {
  const m = FINX.month || finMonthNow(); if (finSrv()) finLoad(false);
  const rows = finMonthRows(m), closed = finClosed(m), role = user().role;
  const per = (FINX.periods || []).find(p => p.month === m);
  const sel = `<select class="in" style="width:auto;min-width:130px" data-fsel="month" aria-label="${esc(t('fx.period'))}">${finMonths().map(x => `<option value="${x}" ${x === m ? 'selected' : ''}>${x}${finClosed(x) ? ' · ' + esc(t('fx.closed')) : ''}</option>`).join('')}</select>`;
  const acts = [
    !closed && ['finance_manager', 'ceo'].includes(role) ? btn('finCloseMonth', t('fx.close'), { cls: 'sm', icon: 'shield', data: { m } }) : '',
    closed && role === 'ceo' ? btn('finReopenMonth', t('fx.reopen'), { cls: 'sm', icon: 'edit', data: { m } }) : '',
    btn('exportCSV', t('fx.csv'), { cls: 'sm', icon: 'download', data: { k: 'finEvents' } }),
    closed && canEdit('finance') && (rows || []).some(e => e.status === 'pending') ? btn('finMarkExported', t('fx.mark'), { cls: 'sm pri', icon: 'check', data: { m } }) : '',
    canEdit('finance') ? btn('finMapEdit', t('fx.map'), { cls: 'sm', icon: 'settings' }) : ''
  ].join('');
  const state = `<div class="note" style="margin:0 0 12px">${ic(closed ? 'shield' : 'calendar')}<div>${esc(closed ? (per && per.closed_name ? t('fx.isClosed', { m, b: per.closed_name }) : t('fx.isClosedN', { m })) : t('fx.isOpen', { m }))} ${esc(t('fx.howto'))}</div></div>`;
  if (rows === null) return `<div class="toolbar">${sel}<div class="acts">${acts}</div></div>${state}<div class="mut">${esc(t('fx.loading'))}</div>`;
  const sum = k => rows.filter(e => e.kind === k).reduce((a, e) => a + Number(e.amount), 0);
  const tot = `<div class="mut sm" style="margin:0 0 10px">${esc(t('fx.totals', { p: SAR(money(sum('pay'))), c: SAR(money(sum('collect'))), d: SAR(money(sum('deduction'))), x: SAR(money(sum('clear'))), n: rows.length }))}</div>`;
  const miss = rows.filter(e => !e.account).length;
  const warn = miss ? `<div class="note warn" style="margin:0 0 10px">${ic('alert')}<div>${esc(t('fx.noAccount', { n: miss }))}</div></div>` : '';
  const body = rows.length ? `<div class="tw"><table><thead><tr><th>${esc(t('fx.ref'))}</th><th>${esc(t('req.date'))}</th><th>${esc(t('fx.kind'))}</th><th>${esc(t('fx.party'))}</th><th>${esc(t('req.amount'))}</th><th>${esc(t('fx.account'))}</th><th>${esc(t('fx.cc'))}</th><th>${esc(t('fin.voucherNo'))}</th><th>${esc(t('docs.status'))}</th></tr></thead><tbody>${rows.map(e => `<tr><td><b>${esc(e.ref)}</b><br><span class="mut sm">${esc(e.source)}</span></td><td>${esc(fmtDate(e.date))}</td><td>${esc(evKind(e))}<br><span class="mut sm">${esc(evType(e))}${e.category ? ' · ' + esc(t('ecat.' + e.category)) : ''}</span></td><td>${esc(e.party || '—')}${e.emp_id ? `<br><span class="mut sm">${esc(e.emp_id)}</span>` : ''}</td><td><b>${esc(SAR(money(e.amount)))}</b></td><td>${e.account ? esc(e.account) : chip(t('fx.none'), 'warn')}</td><td>${esc(e.cost_center || '—')}</td><td>${esc(e.voucher || '—')}</td><td>${chip(t('fx.st.' + e.status), e.status === 'exported' ? 'ok' : 'info')}</td></tr>`).join('')}</tbody></table></div>` : emptyState(t('fx.emptyT'), t('fx.emptyD'));
  return `<div class="toolbar">${sel}<div class="acts">${acts}</div></div>${state}${warn}${tot}${body}`;
}
A_.finCloseMonth = d => confirmBox({ title: t('fx.close'), text: t('fx.closeQ', { m: d.m }), ok: t('fx.close'), danger: false, onOk: () => finRun('fin_close_month', { p_month: d.m }, () => { DB.finClosed = [...new Set([...(DB.finClosed || []), d.m])]; }, () => { FINX.rows = null; toast(t('fx.closedOk', { m: d.m })); }) });
A_.finReopenMonth = d => confirmBox({ title: t('fx.reopen'), text: t('fx.reopenQ', { m: d.m }), ok: t('fx.reopen'), onOk: () => finRun('fin_reopen_month', { p_month: d.m }, () => { DB.finClosed = (DB.finClosed || []).filter(x => x !== d.m); }, () => { FINX.rows = null; toast(t('fx.reopened', { m: d.m })); }) });
A_.finMarkExported = d => confirmBox({ title: t('fx.mark'), text: t('fx.markQ', { m: d.m }), ok: t('fx.mark'), danger: false, onOk: () => {
  if (!finSrv()) { toast(t('fx.srvOnly'), 'warn'); return; }
  A_.exportCSV({ k: 'finEvents' });
  finRpc('fin_export', { p_month: d.m, p_mark: true }).then(x => { FINX.rows = null; if (x) toast(t('fx.marked')); render(); });
} });
A_.finMapEdit = () => {
  if (!finSrv()) { toast(t('fx.srvOnly'), 'warn'); return; }
  const cur = k => (FINX.map || []).find(x => x.key === k) || {};
  const types = ['expense', 'parts', 'custody', 'custody_maint', 'advance', 'notice', 'custody_clear', 'maint_settle'];
  const rows = [
    ...types.map(k => ['type:' + k, evType({ type: k }), 'a']),
    ...EXP_CATS.map(k => ['cat:' + k, `${t('exp.cat')}: ${t('ecat.' + k)}`, 'a']),
    ...DEPTS.map(k => ['dept:' + k, `${t('exp.dept')}: ${t('dept.' + k)}`, 'c']),
    ...DB.vehicles.filter(v => /^[A-Za-z0-9_-]+$/.test(v.id)).map(v => ['veh:' + v.id, `${t('fx.vehicle')}: ${v.plate || v.id}`, 'c'])
  ];
  const fields = rows.map(([k, label, kind]) => ({ id: 'm_' + k.replace(/[^A-Za-z0-9]/g, '_'), label: `${label} — ${t(kind === 'a' ? 'fx.account' : 'fx.cc')}`, value: kind === 'a' ? cur(k).account || '' : cur(k).cost_center || '', max: 40 }));
  openModal({
    title: t('fx.map'), desc: t('fx.mapDesc'), submit: t('act.save'), size: 'lg', fields,
    onSubmit: v => {
      const out = rows.map(([k, , kind]) => { const val = String(v['m_' + k.replace(/[^A-Za-z0-9]/g, '_')] || '').trim(), c = cur(k); return { key: k, account: kind === 'a' ? val : c.account || '', cost_center: kind === 'c' ? val : c.cost_center || '' }; });
      closeModal(); finRpc('fin_map_set', { p_rows: out }).then(x => { FINX.rows = null; if (x) toast(t('fx.mapSaved')); render(); });
      return false;
    }
  });
};

/* ----- expense report: money out and back by type, category, vehicle and person ----- */
function finReportTab() {
  const y = FINX.year || String(new Date().getFullYear()), m = FINX.rmonth || '';
  let all;
  if (finSrv()) { finLoadYear(y, false); all = FINX.year === y ? FINX.yrows : null; } else all = localEvents().filter(e => String(e.period).startsWith(y));
  const years = [0, 1, 2].map(i => String(new Date().getFullYear() - i));
  const bar = `<div class="toolbar"><div class="acts" style="flex-wrap:wrap"><select class="in" style="width:auto;min-width:130px" data-fsel="year" aria-label="${esc(t('frp.year'))}">${years.map(x => `<option ${x === y ? 'selected' : ''}>${x}</option>`).join('')}</select><select class="in" style="width:auto;min-width:130px" data-fsel="rmonth" aria-label="${esc(t('fx.period'))}"><option value="">${esc(t('frp.allYear'))}</option>${Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`).map(x => `<option value="${x}" ${x === m ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="acts">${btn('exportCSV', t('rep.export'), { cls: 'sm', icon: 'download', data: { k: 'finReport' } })}${btn('pdfReport', t('rep.pdf'), { cls: 'sm', icon: 'file-pdf', data: { k: 'finReport' } })}</div></div>`;
  if (all === null) return bar + `<div class="mut">${esc(t('fx.loading'))}</div>`;
  const ev = all.filter(e => !m || e.period === m);
  if (!ev.length) return bar + emptyState(t('frp.emptyT'), t('frp.emptyD'));
  const R = finReportData(ev);
  const tbl = (head, rows) => `<div class="tw" style="margin-bottom:16px"><table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
  const tiles = [['t-co', 'wallet', t('frp.out'), R.out], ['t-gr', 'download', t('frp.back'), R.back], ['t-sa', 'receipt', t('frp.net'), R.out - R.back], ['t-cy', 'user', t('frp.ded'), R.ded]];
  return bar + `<div class="grid g4" style="margin-bottom:16px">${tiles.map(([tone, i, k, v]) => `<div class="card kpi ${tone}"><div class="top"><span>${esc(k)}</span><span class="orb">${ic(i)}</span></div><div class="num" style="font-size:24px">${esc(SAR(money(v)))}</div></div>`).join('')}</div>
    <h4 style="margin:6px 0">${esc(t('frp.byType'))}</h4>${tbl([t('req.type'), t('frp.out'), t('frp.back'), t('frp.net'), t('frp.count')], R.byType.map(x => `<tr><td>${esc(x.label)}</td><td>${esc(money(x.out))}</td><td>${esc(money(x.back))}</td><td><b>${esc(money(x.out - x.back))}</b></td><td>${x.n}</td></tr>`).join(''))}
    ${R.byCat.length ? `<h4 style="margin:6px 0">${esc(t('frp.byCat'))}</h4>${tbl([t('exp.cat'), t('frp.net'), t('frp.count')], R.byCat.map(x => `<tr><td>${esc(x.label)}</td><td><b>${esc(money(x.out - x.back))}</b></td><td>${x.n}</td></tr>`).join(''))}` : ''}
    ${R.byVeh.length ? `<h4 style="margin:6px 0">${esc(t('frp.byVeh'))}</h4>${tbl([t('fx.vehicle'), t('frp.net'), t('frp.count')], R.byVeh.map(x => `<tr><td>${esc(x.label)}</td><td><b>${esc(money(x.out - x.back))}</b></td><td>${x.n}</td></tr>`).join(''))}` : ''}
    <h4 style="margin:6px 0">${esc(t('frp.byEmp'))}</h4>${tbl([t('fx.party'), t('frp.out'), t('frp.back'), t('frp.ded'), t('frp.net')], R.byEmp.map(x => `<tr><td>${esc(x.label)}${x.id ? `<br><span class="mut sm">${esc(x.id)}</span>` : ''}</td><td>${esc(money(x.out))}</td><td>${esc(money(x.back))}</td><td>${esc(money(x.ded))}</td><td><b>${esc(money(x.out - x.back - x.ded))}</b></td></tr>`).join(''))}
    <p class="mut sm">${esc(t('frp.note'))}</p>`;
}
/* money out = payments; money back = returned custody; deductions are shown apart (advances and penalties taken from salaries); custody clearances only explain how custody was spent */
function finReportData(ev) {
  const grp = (key, label) => { const m = new Map(); ev.forEach(e => { const k = key(e); if (k === null) return; const x = m.get(k) || { key: k, id: '', label: label(e), out: 0, back: 0, ded: 0, n: 0 }; const a = Number(e.amount) || 0; if (e.kind === 'pay') x.out += a; else if (e.kind === 'collect') x.back += a; else if (e.kind === 'deduction') x.ded += a; if (e.kind !== 'clear') x.n++; m.set(k, x); }); return [...m.values()].filter(x => x.n).sort((a, b) => (b.out - b.back) - (a.out - a.back)); };
  const out = ev.filter(e => e.kind === 'pay').reduce((a, e) => a + Number(e.amount), 0), back = ev.filter(e => e.kind === 'collect').reduce((a, e) => a + Number(e.amount), 0), ded = ev.filter(e => e.kind === 'deduction').reduce((a, e) => a + Number(e.amount), 0);
  const byType = grp(e => e.type === 'custody_clear' ? 'custody' : e.type, e => evType({ type: e.type === 'custody_clear' ? 'custody' : e.type }));
  const byCat = grp(e => e.category || null, e => t('ecat.' + e.category));
  const byVeh = grp(e => e.vehicle_id || null, e => { const v = veh(e.vehicle_id); return v ? `${v.type || ''} ${v.plate || ''}`.trim() || v.id : e.vehicle_id; });
  const byEmp = grp(e => e.emp_id || e.party || null, e => e.party || e.emp_id).map(x => Object.assign(x, { id: (ev.find(e => (e.emp_id || e.party) === x.key) || {}).emp_id || '' }));
  return { out, back, ded, byType, byCat, byVeh, byEmp };
}
document.addEventListener('change', e => {
  const el = e.target; if (!el.dataset || !el.dataset.fsel) return;
  const k = el.dataset.fsel;
  if (k === 'month') { FINX.month = el.value; FINX.rows = null; } else if (k === 'year') { FINX.year = el.value; FINX.rmonth = ''; FINX.yrows = null; } else FINX.rmonth = el.value;
  render();
});
EXPORTS.finReport = () => {
  const y = FINX.year || String(new Date().getFullYear()), m = FINX.rmonth || '';
  const all = finSrv() ? FINX.yrows || [] : localEvents().filter(e => String(e.period).startsWith(y)), R = finReportData(all.filter(e => !m || e.period === m));
  return [[t('frp.section'), t('frp.item'), t('frp.out'), t('frp.back'), t('frp.ded'), t('frp.net')],
    ...R.byType.map(x => [t('frp.byType'), x.label, x.out, x.back, x.ded, x.out - x.back]),
    ...R.byCat.map(x => [t('frp.byCat'), x.label, x.out, x.back, x.ded, x.out - x.back]),
    ...R.byVeh.map(x => [t('frp.byVeh'), x.label, x.out, x.back, x.ded, x.out - x.back]),
    ...R.byEmp.map(x => [t('frp.byEmp'), x.label + (x.id ? ' · ' + x.id : ''), x.out, x.back, x.ded, x.out - x.back - x.ded])];
};
VIEWS.finance = pgFinance;
/* ---------- finance v22: words ---------- */


/* ================= warning / deduction notices (route HR manager -> CEO; finance applies the deduction) =================
   The database writes r.ded = { status: 'due', amount, at } on the last approval; finance marks it 'done' with the payroll month.
   Operations can see notices and deductions but never approve, reject or delegate them. */
const dedReqs = () => DB.requests.filter(r => ['notice', 'advance'].includes(r.type) && r.status === 'approved' && r.ded && Number(r.ded.amount) > 0);
const dedKind = r => r.type === 'advance' ? t('rtype.advance') : t('notice.' + noticeKindOf(r));
const dedWho = r => r.subjectName || claimantOfReq(r).name;
const dedChip = r => !r.ded ? '' : r.ded.status === 'done' ? chip(t('ded.done') + (r.ded.month ? ' · ' + r.ded.month : ''), 'ok') : chip(t('ded.due'), 'warn');
const monthKey = (d, k) => { const x = new Date(d.getFullYear(), d.getMonth() + k, 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };
EXPORTS.deductions = () => [[t('req.id'), t('req.subject'), t('print.empNo'), t('notice.kind'), t('notice.deduct'), t('req.date'), t('ded.state'), t('ded.month')], ...dedReqs().map(r => [r.id, dedWho(r), r.empId, dedKind(r), r.ded.amount, r.ded.at, t(r.ded.status === 'done' ? 'ded.done' : 'ded.due'), r.ded.month || ''])];
function finDeductionsTab() {
  const f = UI.flt.finded || 'all', all = dedReqs().slice().reverse();
  const list = all.filter(r => (f === 'all' || r.ded.status === f) && matchQ('finance', r.id, dedWho(r), r.empId, r.details));
  const cnt = k => all.filter(r => k === 'all' || r.ded.status === k).length;
  const sum = a => a.reduce((s, r) => s + Number(r.ded.amount || 0), 0);
  const rows = list.map(r => `<tr><td><b>${esc(r.id)}</b><br><span class="mut sm">${esc(dedKind(r))}</span></td><td>${esc(dedWho(r) || '—')}<br><span class="mut sm">${esc(r.empId || '')}</span></td><td><b>${esc(SAR(money(r.ded.amount)))}</b></td><td>${esc(fmtDate(r.ded.at))}</td><td>${dedChip(r)}${r.ded.by ? `<br><span class="mut sm">${esc(r.ded.by)}</span>` : ''}</td><td><div class="acts">${r.ded.status === 'due' && canEdit('finance') ? btn('finDeduct', t('ded.mark'), { cls: 'pri sm', icon: 'check', data: { id: r.id } }) : ''}${btn('reqDetail', '', { cls: 'sm', icon: 'file', data: { id: r.id }, title: t('act.details') })}</div></td></tr>`).join('');
  return `<div class="toolbar">${searchBox('finance', t('fin.search'))}<div class="fchips">${['all', 'due', 'done'].map(k => `<button class="${f === k ? 'on' : ''}" data-act="flt" data-page="finded" data-v="${k}">${esc(k === 'all' ? t('af.all') : t('ded.' + k))} · ${cnt(k)}</button>`).join('')}</div><div class="acts">${btn('exportCSV', t('rep.export'), { cls: 'sm', icon: 'download', data: { k: 'deductions' } })}${btn('pdfReport', t('rep.pdf'), { cls: 'sm', icon: 'file-pdf', data: { k: 'deductions' } })}</div></div>
    <div class="mut sm" style="margin:0 0 10px">${esc(t('ded.totals', { due: SAR(money(sum(all.filter(r => r.ded.status === 'due')))), done: SAR(money(sum(all.filter(r => r.ded.status === 'done')))) }))}</div>
    ${list.length ? `<div class="tw"><table><thead><tr><th>${esc(t('req.id'))}</th><th>${esc(t('req.subject'))}</th><th>${esc(t('notice.deduct'))}</th><th>${esc(t('ded.approvedOn'))}</th><th>${esc(t('ded.state'))}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : emptyState(t('ded.emptyT'), t('ded.emptyD'))}`;
}
A_.finDeduct = d => {
  const r = DB.requests.find(x => x.id === d.id); if (!r || !r.ded || r.ded.status !== 'due' || !canEdit('finance')) return;
  const now = new Date();
  openModal({
    title: t('ded.markT'), desc: `${dedWho(r) || r.empId} · ${SAR(money(r.ded.amount))} · ${r.id}`, submit: t('ded.mark'),
    fields: [{ id: 'month', label: t('ded.month'), type: 'select', value: monthKey(now, 0), opts: [-1, 0, 1, 2].map(k => [monthKey(now, k), monthKey(now, k)]) }, { id: 'note', label: t('req.note'), type: 'textarea', max: 200, wide: true }],
    onSubmit: v => { closeModal(); finRun('fin_deduct', { p_id: r.id, p_month: v.month, p_note: v.note || '' }, () => { r.ded = Object.assign({}, r.ded, { status: 'done', month: v.month, by: userName(user()), doneAt: today(), note: v.note || '' }); }, () => toast(t('ded.marked'))); }
  });
};
function empDedHTML(e) {
  const list = DB.requests.filter(r => r.empId === e.id && ((r.type === 'notice' && (Number(r.deduct) > 0 || r.ded)) || (r.type === 'advance' && r.ded))).slice().reverse();
  if (!list.length) return '';
  const st = r => r.ded ? dedChip(r) : r.status === 'rejected' ? chip(t('st.rejected'), 'bad') : chip(t('ded.waiting'), 'info');
  const total = list.filter(r => r.ded && r.ded.status === 'done').reduce((s, r) => s + Number(r.ded.amount || 0), 0);
  return `<h4 style="margin:20px 0 4px">${esc(t('ded.title'))}</h4>${list.map(r => `<div class="kv"><span>${esc(fmtDate(r.date))} · ${esc(r.id)} · ${esc(dedKind(r))}${r.details ? ' — ' + esc(String(r.details).slice(0, 60)) : ''}</span><b>${esc(SAR(money(r.deduct || (r.ded && r.ded.amount) || 0)))} ${st(r)}</b></div>`).join('')}${total ? `<div class="kv"><span>${esc(t('ded.totalDone'))}</span><b>${esc(SAR(money(total)))}</b></div>` : ''}`;
}
/* print in a chosen language (Arabic or English), whatever the dashboard language is */
function withLang(l, fn) { const old = LANG; LANG = l === 'ar' ? 'ar' : 'en'; try { return fn(); } finally { LANG = old; } }
function noticeFormHTML(r) {
  /* a notice that deducts from the salary is a deduction notice, whatever type was picked */
  const e = emp(r.empId), amt = Number(r.deduct) || 0, kind = noticeKindOf(r);
  const info = [[t('req.id'), r.id], [t('req.date'), fmtDate(r.date)], [t('notice.kind'), t('notice.' + kind)], [t('req.status'), t('st.' + r.status)]];
  const who = [[t('nf.name'), (LANG === 'en' && e && e.nameEn) || r.subjectName || (e && e.name) || '—'], [t('print.empNo'), r.empId || '—'], [t('emp.job'), e ? trLabel(e.job) : '—'], [t('emp.dept'), e && e.dept ? t('dept.' + e.dept) : '—']];
  const ded = amt > 0 ? [[t('notice.deduct'), SAR(money(amt))], [t('ded.state'), r.ded ? (r.ded.status === 'done' ? `${t('ded.done')}${r.ded.month ? ' · ' + r.ded.month : ''}` : t('ded.due')) : t('ded.waiting')]] : null;
  const body = `<h2>${esc(t('nf.info'))}</h2>${kvRows(info)}
    <h2>${esc(t('nf.employee'))}</h2>${kvRows(who)}
    ${ded ? `<h2>${esc(t('nf.deduction'))}</h2>${kvRows(ded)}` : ''}
    <h2>${esc(t('nf.reason'))}</h2><div class="box" dir="${LANG === 'en' && r.detailsEn ? 'ltr' : 'auto'}">${esc((LANG === 'en' && r.detailsEn) || r.details || '—')}</div>
    <h2>${esc(t('nf.issued'))}</h2>${kvRows([[t('nf.issuedBy'), personTxt(r.from)], [t('req.date'), fmtDate(r.date)]])}
    ${pathTable(r)}
    <h2>${esc(t('nf.ackT'))}</h2><div class="box">${esc(t(amt > 0 ? 'nf.ackDed' : 'nf.ack', { a: SAR(money(amt)) }))}</div>
    ${sigBoxes([t('nf.empSign'), t('wf.hrx'), t('wf.ceo')])}`;
  return docHTML({ title: t('nf.title.' + kind), ref: r.id, sub: who[0][1] === '—' ? '' : who[0][1], body });
}
/* the English copy prints the English reason; a notice saved before that field existed asks for it once (HR only) */
A_.printNotice = d => {
  const r = DB.requests.find(x => x.id === d.id); if (!r) return;
  const go = () => printHTML(withLang(d.l, () => noticeFormHTML(r)));
  if (d.l !== 'en' || r.detailsEn || !canEdit('people')) return go();
  openModal({
    title: t('notice.reasonEnAdd'), desc: `${r.id} · ${r.details || ''}`, size: 'sm', submit: t('nf.printEn'),
    fields: [{ id: 'en', label: t('notice.reasonEn'), type: 'textarea', req: true, wide: true, max: 250, hint: t('notice.reasonEnHint') }],
    onSubmit: v => {
      const en = String(v.en || '').trim(); if (!en) return t('notice.reasonEnReq');
      closeModal();
      if (!SRV.on) { r.detailsEn = en; save(); go(); return true; }
      (async () => {
        const x = await sb.rpc('notice_reason_en', { p_id: r.id, p_text: en });
        if (x.error) { toast(t('sync.denied'), 'bad'); return; }
        r.detailsEn = en; go(); pull(true);
      })();
      return true;
    }
  });
};
/* job titles and role names saved as Arabic text are printed in the copy's language; people's names stay as written */
const ROLE_TXT = [['المدير التنفيذي', 'CEO'], ['مدير الموارد البشرية', 'HR manager'], ['مسؤول شؤون الموظفين', 'Personnel officer'], ['مسؤول العلاقات الحكومية', 'Government relations officer'],
  ['مدير العمليات', 'Operations manager'], ['مشرف العمليات', 'Operations supervisor'], ['مدير الأسطول', 'Fleet manager'], ['مشرف الأسطول', 'Fleet supervisor'], ['مدير المالية', 'Finance manager'],
  ['المسؤول المالي', 'Finance officer'], ['المحاسب', 'Accountant'], ['أمين الصندوق', 'Cashier'], ['الموظف', 'Employee'], ['المندوب', 'Courier'], ['مندوب', 'Courier'], ['مندوب توصيل', 'Delivery courier'], ['سائق', 'Driver']];
/* a person's name in the copy's language: the English name from the employee record when it has one */
function personTxt(v) {
  const s2 = String(v ?? '').trim(); if (!s2) return v;
  const tr = trLabel(s2); if (tr !== s2) return tr;
  if (LANG === 'en') { const e = DB.employees.find(x => x.name === s2 && x.nameEn); if (e) return e.nameEn; }
  return s2;
}
function trLabel(v) {
  const s2 = String(v ?? '').trim(); if (!s2) return v;
  const hit = ROLE_TXT.find(([a, en]) => s2 === a || s2.toLowerCase() === en.toLowerCase());
  return hit ? hit[LANG === 'ar' ? 0 : 1] : v;
}

const finBadge = () => (canEdit('finance') ? finReqs().filter(r => payOf(r).status === 'due').length + dueSettles().length + dedReqs().filter(r => r.ded.status === 'due').length : 0);

function mLabel(k) { return DICT.en['fin.m.' + k] !== undefined ? t('fin.m.' + k) : t('cs.m.' + k); }

/* ================= print & PDF: company letterhead forms and reports ================= */

const DOC_CSS = `
@page{size:A4 portrait;margin:13mm 12mm 20mm;@bottom-center{content:counter(page) " / " counter(pages);font:9px sans-serif;color:#6b7c93}}
@page land{size:A4 landscape}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#fff}
body{padding-bottom:9mm}
@media screen{body{padding:12mm 12mm 14mm}.foot{position:static!important;margin-top:18px}}
body{font:11.5px/1.5 "Plus Jakarta Sans","Readex Pro","Segoe UI",Tahoma,Arial,sans-serif;color:#0a2038;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body.land{page:land}
.lh{display:flex;align-items:center;gap:16px;padding-bottom:12px;border-bottom:3px solid #1c8fd8;margin-bottom:16px}
.lh img{width:88px;height:88px;object-fit:contain}
.lh .wm b{display:block;font:800 25px/1 "Sora","Plus Jakarta Sans",Arial,sans-serif;letter-spacing:-.01em;direction:ltr;text-align:start}
.lh .wm b em{font-style:normal;color:#1c8fd8}.lh .wm small{display:block;margin-top:3px;font:600 9px/1 "Plus Jakarta Sans",Arial,sans-serif;letter-spacing:.28em;color:#6b7c93;direction:ltr;text-align:start}
.lh .dt{margin-inline-start:auto;text-align:end}.lh .dt h1{margin:0;font:800 19px/1.2 "Sora","Readex Pro",Arial,sans-serif}.lh .dt p{margin:4px 0 0;color:#516479;font-size:10.5px}
.ref{display:inline-block;margin-top:6px;padding:3px 10px;border-radius:99px;background:#e8f3fb;color:#0d5c94;font-weight:700;font-size:10.5px;direction:ltr}
h2{margin:18px 0 7px;font:800 12px/1 "Sora","Readex Pro",Arial,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:#1c8fd8;display:flex;align-items:center;gap:8px}
h2::after{content:"";flex:1;height:1px;background:#d6e4f0}
table{width:100%;border-collapse:collapse}
.kv td{padding:6px 10px;border:1px solid #d6e4f0;vertical-align:top}.kv td.k{width:20%;background:#f2f7fb;color:#516479;font-weight:600}
.grid4 td.k{width:15%}.grid4 td.v{width:35%}
.list th{background:#0b3a5e;color:#fff;padding:7px 8px;font-size:10px;text-align:start;font-weight:700;white-space:nowrap}
.list td{padding:6px 8px;border-bottom:1px solid #e1ebf3;vertical-align:top;font-size:10.5px}
.list tbody tr:nth-child(even) td{background:#f6fafd}
.list thead{display:table-header-group}.list tr{break-inside:avoid}
body.land .list th,body.land .list td{font-size:9px;padding:5px 6px}
.list tfoot td{font-weight:800;background:#eaf3fa;border-top:2px solid #0b3a5e}
.pill{display:inline-block;padding:1px 9px;border-radius:99px;font-weight:700;font-size:10px;border:1px solid}
.pill.ok{color:#0a7a52;background:#e3f7ee;border-color:#a6e3c8}.pill.bad{color:#b3261e;background:#fdeceb;border-color:#f3b8b4}.pill.warn{color:#8a5a00;background:#fff3d9;border-color:#f0d08a}.pill.info{color:#0d5c94;background:#e8f3fb;border-color:#b6d7ef}
.box{border:1px solid #d6e4f0;border-radius:6px;padding:9px 11px;min-height:46px;white-space:pre-line}
.sig{display:grid;grid-template-columns:repeat(var(--n,3),1fr);gap:14px;margin-top:16px;break-inside:avoid}
.sig div{border:1px solid #c5d7e6;border-radius:6px;padding:8px 10px;height:92px;position:relative}
.sig b{display:block;font-size:10.5px}.sig small{color:#6b7c93;font-size:9.5px}
.sig i{position:absolute;inset-inline:10px;bottom:22px;border-top:1px solid #8aa0b5}.sig u{position:absolute;inset-inline:10px;bottom:6px;text-decoration:none;font-size:9px;color:#6b7c93}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.kpis div{border:1px solid #d6e4f0;border-radius:8px;padding:10px 12px;background:#f6fafd}.kpis b{display:block;font:800 21px/1.1 "Sora",Arial,sans-serif;direction:ltr;text-align:start}.kpis span{color:#516479;font-size:10px}
.bar{display:flex;height:12px;border-radius:99px;overflow:hidden;background:#e1ebf3;margin:6px 0}.bar i{display:block;height:100%}
.legend{display:flex;gap:16px;flex-wrap:wrap;font-size:10px;color:#516479}.legend i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-inline-end:5px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.foot{position:fixed;bottom:0;inset-inline:0;font-size:8.5px;color:#6b7c93;border-top:1px solid #d6e4f0;padding-top:4px;display:flex;justify-content:space-between}
.empty{color:#6b7c93;padding:8px 0}
`;
function docHTML({ title, ref, sub, body, land }) {
  const who = userName(user()), when = new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date());
  return `<!doctype html><html lang="${LANG}" dir="${LANG === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${esc(title)} ${esc(ref || '')}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sora:wght@600;800&family=Plus+Jakarta+Sans:wght@400;600;700&family=Readex+Pro:wght@400;600;700&display=swap"><style>${DOC_CSS}</style></head>
<body class="${land ? 'land' : ''}"><div class="lh"><img alt="oceanrise" src="${LOGO_SRC}"><div class="wm"><b>ocean<em>rise</em></b><small>3PL LOGISTICS</small></div><div class="dt"><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}${ref ? `<span class="ref">${esc(ref)}</span>` : ''}</div></div>
${body}
<div class="foot"><span>oceanrise · 3PL Logistics</span><span>${esc(t('print.by', { u: who, d: when }))}</span></div></body></html>`;
}
let LAST_PRINT = '';
function printHTML(html) {
  LAST_PRINT = html;
  const old = document.getElementById('pvov'); if (old) old.remove();
  const ov = document.createElement('div'); ov.id = 'pvov';
  ov.innerHTML = `<div class="pvbar"><b>${esc(t('print.preview'))}</b><span class="sp"></span><button class="btn pri" data-pv="print">${ic('printer')}${esc(t('print.printPdf'))}</button><button class="btn" data-pv="tab">${ic('external-link')}${esc(t('print.newTab'))}</button><button class="btn" data-pv="dl">${ic('download')}${esc(t('print.dlHtml'))}</button><button class="btn" data-pv="x">${ic('x')}${esc(t('act.close'))}</button></div><div class="pvhint">${esc(t('print.hint'))}</div><iframe class="pvfr" title="preview"></iframe>`;
  document.body.appendChild(ov);
  const f = ov.querySelector('iframe'); f.srcdoc = html;
  const blobUrl = () => URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  const tab = () => { const w = window.open(blobUrl(), '_blank'); if (!w) { toast(t('print.fail'), 'bad'); return false; } return true; };
  ov.addEventListener('click', e => {
    const b = e.target.closest('[data-pv]'); if (!b) return; const k = b.dataset.pv;
    if (k === 'x') ov.remove();
    else if (k === 'tab') tab();
    else if (k === 'dl') { const a = document.createElement('a'); a.href = blobUrl(); a.download = 'oceanrise-document.html'; document.body.appendChild(a); a.click(); a.remove(); }
    else if (k === 'print') { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (err) { if (tab()) toast(t('print.useTab'), 'warn'); } }
  });
  document.addEventListener('keydown', function esc_(e) { if (e.key === 'Escape') { ov.remove(); document.removeEventListener('keydown', esc_); } });
}
const dash = v => (v === undefined || v === null || v === '' ? '—' : v);
const kvRows = (pairs, cols = 2) => {
  const rows = []; for (let i = 0; i < pairs.length; i += cols) rows.push(pairs.slice(i, i + cols));
  return `<table class="kv ${cols === 2 ? 'grid4' : ''}">${rows.map(r => `<tr>${r.map(([k, v]) => `<td class="k">${esc(k)}</td><td class="v">${esc(dash(v))}</td>`).join('')}${r.length < cols ? '<td class="k"></td><td class="v"></td>'.repeat(cols - r.length) : ''}</tr>`).join('')}</table>`;
};
const pill = (txt, tone) => `<span class="pill ${tone}">${esc(txt)}</span>`;
const stTone = s => (['approved', 'done', 'closed'].includes(s) ? 'ok' : ['rejected', 'declined'].includes(s) ? 'bad' : 'warn');
const filesList = fs => (fs && fs.length ? `<table class="list"><thead><tr><th>${esc(t('print.file'))}</th><th>${esc(t('print.kind'))}</th><th>${esc(t('print.size'))}</th></tr></thead><tbody>${fs.map(f => `<tr><td>${esc(f.name)}</td><td>${esc(f.kind && f.kind !== 'attach' ? t('fk.' + f.kind) : t('fk.attach'))}</td><td>${esc(fmtSize(f.size))}</td></tr>`).join('')}</tbody></table>` : `<div class="empty">${esc(t('print.none'))}</div>`);
function pathTable(r) {
  const wf = r.workflow || []; if (!wf.length) return '';
  return `<h2>${esc(t('req.flow'))}</h2><table class="list"><thead><tr><th>#</th><th>${esc(t('print.step'))}</th><th>${esc(t('print.approver'))}</th><th>${esc(t('docs.status'))}</th><th>${esc(t('req.date'))}</th><th>${esc(t('req.note'))}</th></tr></thead><tbody>${wf.map((w, i) => `<tr><td>${i + 1}</td><td>${esc(t('wf.' + w.role))}</td><td>${esc(dash(personTxt(w.by)))}</td><td>${w.status === 'done' ? pill(t('wfs.done'), 'ok') : w.status === 'rejected' ? pill(t('wfs.rejected'), 'bad') : pill(t('wfs.' + w.status), 'warn')}</td><td>${esc(w.at ? fmtDate(w.at) : '—')}</td><td>${esc(dash(w.note))}</td></tr>`).join('')}</tbody></table>`;
}
const sigBoxes = labels => `<div class="sig" style="--n:${labels.length}">${labels.map(l => `<div><b>${esc(l)}</b><small>${esc(t('print.nameSign'))}</small><i></i><u>${esc(t('print.dateLine'))}</u></div>`).join('')}</div>`;

/* ---------- request form ---------- */
function reqFormHTML(r) {
  const e = emp(r.empId), m = r.maintId ? maintOf(r.maintId) : null;
  const who = [[t('req.from'), r.from], [t('print.empNo'), e ? e.id : '—'], [t('emp.job'), e ? e.job : '—'], [t('emp.dept'), e && e.dept ? t('dept.' + e.dept) : '—']];
  const info = [[t('req.id'), r.id], [t('req.type'), t('rtype.' + r.type)], [t('req.date'), fmtDate(r.date)], [t('req.status'), t('st.' + r.status)]];
  const det = [];
  if (r.type === 'leave') det.push([t('lk.label'), t('lk.' + r.leaveKind)], [t('req.days'), t('req.daysN', { n: r.days })], [t('req.from_d'), fmtDate(r.fromDate)], [t('req.to_d'), fmtDate(r.to)], ...(e ? [[t('leave.balance'), t('req.daysN', { n: leaveBalance(e) })]] : []));
  if (r.type === 'balance') det.push([t('req.days'), `+${t('req.daysN', { n: r.days })}`], ...(e ? [[t('leave.balance'), t('req.daysN', { n: leaveBalance(e) })]] : []));
  if (r.amount && r.type !== 'leave') det.push([t('req.amount'), SAR(r.amount)]);
  if (m) det.push([t('req.maint'), `${maintLabel(m)} — ${m.issue}`]);
  if (r.vendor) det.push([t('req.vendor'), r.vendor]);
  if (r.holderName) det.push([t('req.holder'), r.holderName]);
  if (r.type === 'task') det.push([t('task.assignee'), r.assignee]);
  if (r.assignedName) det.push([t('req.assigned'), r.assignedName]);
  const body = `<h2>${esc(t('print.reqInfo'))}</h2>${kvRows(info)}
    <h2>${esc(t('print.requester'))}</h2>${kvRows(who)}
    ${det.length ? `<h2>${esc(t('print.reqDetails'))}</h2>${kvRows(det)}` : ''}
    <h2>${esc(t('req.details'))}</h2><div class="box">${esc(r.type === 'task' ? `${r.title}\n${r.details || ''}` : r.details || '—')}</div>
    ${r.items ? `<h2>${esc(t('req.items'))}</h2><div class="box">${esc(r.items)}</div>` : ''}
    ${r.note ? `<h2>${esc(t('req.note'))}</h2><div class="box">${esc(r.note)}</div>` : ''}
    <h2>${esc(t('req.files'))}</h2>${filesList(r.files)}
    ${pathTable(r)}
    ${sigBoxes([t('print.requesterSign'), ...(r.workflow || []).map(w => t('wf.' + w.role))].slice(0, 5))}
    ${['custody', 'custody_maint'].includes(r.type) ? `<h2>${esc(t('print.custodyAck'))}</h2><div class="box">${esc(t('print.custodyText'))}</div>${sigBoxes([t('print.receiver'), t('print.issuer')])}` : ''}`;
  return docHTML({ title: t('print.reqForm'), ref: r.id, sub: t('rtype.' + r.type), body });
}
/* a printed form follows the language of what is written in it (Arabic text -> Arabic form, English text -> English form);
   only when nothing written decides it does the dashboard language apply. Record numbers (REQ-, E-, LTR-) do not count. */
function textLang(...vals) {
  const s = vals.flat().filter(v => v !== undefined && v !== null).join(' ').replace(/\b[A-Z]{1,4}-\d+\b/g, '');
  const ar = (s.match(/[\u0600-\u06FF]/g) || []).length, la = (s.match(/[A-Za-z]/g) || []).length;
  return ar || la ? (ar >= la ? 'ar' : 'en') : LANG;
}
const reqLang = r => { const e = emp(r.empId); return textLang(r.details, r.title, r.items, r.note, r.vendor, r.holderName, r.assignee, r.subjectName, r.from, e && e.name, e && e.job, (r.workflow || []).map(w => w.note)); };
A_.printReq = d => { const r = DB.requests.find(x => x.id === d.id); if (r) printHTML(withLang(reqLang(r), () => (r.type === 'notice' ? noticeFormHTML(r) : reqFormHTML(r)))); };

/* ---------- maintenance order form ---------- */
function maintFormHTML(m) {
  const v = veh(m.vehicleId) || {}, lr = linkedReqs(m), inv = m.invoice;
  const order = maintOrder(m), idx = order.indexOf(m.status);
  const info = [[t('mnt.details'), m.id], [t('req.status'), t('mst.' + m.status)], [t('veh.vehicle'), `${v.type || ''} ${v.plate || m.plate || '—'}`.trim()], [t('mnt.priority'), t('pr.' + (m.priority || 'medium'))], [t('mnt.by'), m.by], [t('req.date'), fmtDate(m.opened)], [t('mnt.assigned'), [m.assignedName, m.technician].filter(Boolean).join(' · ') || '—'], [t('mnt.acceptedOn'), m.accepted ? fmtDate(m.accepted) : '—'], [t('mnt.vendor'), m.vendor], [t('mnt.cost'), m.cost ? SAR(m.cost) : '—'], [t('mnt.purchasedOn'), m.purchased ? fmtDate(m.purchased) : '—'], [t('mnt.closedOn'), m.closed ? fmtDate(m.closed) : '—']].concat(m.settle ? [[t('cs.issued'), SAR(m.settle.issued)], [t('cs.spent'), SAR(m.settle.spent)], [t(m.settle.dir === 'return' ? 'cs.left' : 'cs.over'), SAR(m.settle.amount)], [t('cs.holder'), m.settle.holder || '—'], [t('print.step'), t('cs.st.' + m.settle.status)]] : []);
  const body = `<h2>${esc(t('print.mntInfo'))}</h2>${kvRows(info)}
    <h2>${esc(t('mnt.issue'))}</h2><div class="box">${esc(m.issue)}</div>
    ${m.note ? `<h2>${esc(t('req.note'))}</h2><div class="box">${esc(m.note)}</div>` : ''}
    <h2>${esc(t('mnt.path'))}</h2><table class="list"><thead><tr>${order.map(k => `<th>${esc(t('mst.' + k))}</th>`).join('')}</tr></thead><tbody><tr>${order.map((k, i) => `<td>${i < idx || m.status === 'closed' ? pill(t('wfs.done'), 'ok') : i === idx ? pill(t('wfs.current'), 'warn') : pill(t('wfs.pending'), 'info')}</td>`).join('')}</tr></tbody></table>
    <h2>${esc(t('mnt.linked'))}</h2>${lr.length ? `<table class="list"><thead><tr><th>${esc(t('req.id'))}</th><th>${esc(t('req.type'))}</th><th>${esc(t('req.vendor'))} / ${esc(t('req.holder'))}</th><th>${esc(t('req.amount'))}</th><th>${esc(t('docs.status'))}</th><th>${esc(t('req.flow'))}</th></tr></thead><tbody>${lr.map(r => `<tr><td>${esc(r.id)}</td><td>${esc(t('rtype.' + r.type))}</td><td>${esc(dash(r.vendor || r.holderName))}</td><td>${r.amount ? esc(SAR(r.amount)) : '—'}</td><td>${pill(t('st.' + r.status), stTone(r.status))}</td><td>${esc((r.workflow || []).map(w => `${t('wf.' + w.role)}: ${t('wfs.' + w.status)}`).join(' › '))}</td></tr>${r.items ? `<tr><td></td><td colspan="5" style="white-space:pre-line;color:#516479">${esc(r.items)}</td></tr>` : ''}`).join('')}</tbody></table>` : `<div class="empty">${esc(t('mnt.noLinked'))}</div>`}
    ${inv ? `<h2>${esc(t('mnt.invoice'))}</h2>${kvRows([[t('mnt.invNo'), inv.no], [t('mnt.invAmount'), inv.amount ? SAR(inv.amount) : '—']])}${filesList(inv.files)}` : ''}
    <h2>${esc(t('req.files'))}</h2>${filesList(m.files)}
    ${sigBoxes([t('print.reporter'), t('wf.fleet'), t('wf.ops'), t('wf.ceo')])}`;
  return docHTML({ title: t('print.mntForm'), ref: m.id, sub: m.issue.slice(0, 80), body });
}
A_.printMaint = d => { const m = maintOf(d.id); if (m) printHTML(withLang(textLang(m.issue, m.note, m.by, m.technician, m.assignedName, (veh(m.vehicleId) || {}).type), () => maintFormHTML(m))); };

/* ---------- reports as PDF ---------- */
const PDF_EXTRA = {
  maintenance: () => [[t('mnt.details'), t('veh.vehicle'), t('mnt.issue'), t('mnt.priority'), t('req.status'), t('mnt.by'), t('req.date'), t('mnt.vendor'), t('mnt.cost'), t('mnt.invNo'), t('cs.issued'), t('cs.left'), t('cs.holder'), t('req.status') + ' (' + t('cs.title') + ')'], ...DB.maint.map(m => { const v = veh(m.vehicleId) || {}; return [m.id, `${v.type || ''} ${v.plate || m.plate || ''}`.trim(), m.issue, t('pr.' + (m.priority || 'medium')), t('mst.' + m.status), m.by, m.opened, m.vendor, m.cost, m.invoice && m.invoice.no, m.settle && m.settle.issued, m.settle && (m.settle.dir === 'return' ? m.settle.amount : -m.settle.amount), m.settle && m.settle.holder, m.settle && t('cs.st.' + m.settle.status)]; })],
  custody: () => [[t('req.id'), t('req.type'), t('req.from'), t('req.holder'), t('req.maint'), t('req.amount'), t('req.date'), t('req.status')], ...DB.requests.filter(r => ['custody', 'custody_maint', 'parts', 'advance'].includes(r.type)).map(r => [r.id, t('rtype.' + r.type), r.from, r.holderName, r.maintId, r.amount, r.date, t('st.' + r.status)])]
};
Object.assign(EXPORTS, PDF_EXTRA);
const REPORT_TITLE = { couriers: 'rep.couriers', employees: 'rep.employees', vehicles: 'rep.vehicles', licenses: 'rep.licenses', requests: 'rep.requests', ops: 'rep.ops', maintenance: 'rep.maintenance', custody: 'rep.custody', payments: 'rep.payments', vouchers: 'rep.vouchers', entitlement: 'rep.entitlement', deductions: 'fin.tab.deductions' };
function tableReportHTML(k) {
  const rows = EXPORTS[k](), head = rows[0], data = rows.slice(1);
  const wide = head.length > 6;
  const cell = (v, i) => { let s = String(v ?? '—'); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) s = fmtDate(s); return esc(s.length > 90 ? s.slice(0, 88) + '…' : s); };
  const amtCol = head.findIndex(h => [t('req.amount'), t('mnt.cost')].includes(h));
  const total = amtCol >= 0 ? data.reduce((s, r) => s + (Number(r[amtCol]) || 0), 0) : null;
  const body = `<table class="list"><thead><tr><th>#</th>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${data.map((r, i) => `<tr><td>${i + 1}</td>${r.map(cell).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>${total !== null ? `<tfoot><tr><td colspan="${amtCol + 1}">${esc(t('print.total'))}</td><td>${esc(SAR(total))}</td><td colspan="${head.length - amtCol - 1}"></td></tr></tfoot>` : ''}</table>`;
  return docHTML({ title: t(REPORT_TITLE[k]), ref: `RPT-${k.toUpperCase()}-${today()}`, sub: t('print.records', { n: data.length }), body, land: wide });
}
function summaryHTML() {
  const s = stats(), al = collectAlerts();
  const pct = v => (v === null || v === undefined ? '—' : Math.round(v * 100) + '%');
  const cnt = (arr, f) => arr.filter(f).length;
  /* performance: the current month to date; everything else: as of now */
  const ep = s.perf;
  const kpPerf = [[t('kpi.orders'), ep.has ? nf(ep.orders) : '—'], [t('g.monAch'), pct(ep.monAch)], [t('g.dayAch'), pct(ep.dayAch)], [t('exec.ridersWorked'), ep.has ? nf(ep.riders) : '—']];
  const kp = [[t('kpi.emps'), s.emps], [t('rep.vehicles'), s.vehs], [t('kpi.fleet'), pct(s.readyPct)], [t('print.compliance'), pct(s.compPct)], [t('kpi.pending'), s.pending], [t('kpi.maintOpen'), cnt(DB.maint, m => ['requested', 'open', 'purchased'].includes(m.status))], [t('page.alerts'), s.alerts]];
  const bar = (parts) => { const tot = parts.reduce((a, p) => a + p[1], 0) || 1; return `<div class="bar">${parts.map(p => `<i style="width:${p[1] / tot * 100}%;background:${p[2]}"></i>`).join('')}</div><div class="legend">${parts.map(p => `<span><i style="background:${p[2]}"></i>${esc(p[0])} · ${p[1]}</span>`).join('')}</div>`; };
  /* amounts: approved and pending only; a rejected request is counted but carries no money */
  const amt = l => { const v = l.reduce((x, r) => x + Number(r.amount || 0), 0); return v ? esc(SAR(v)) : '—'; };
  const types = ['leave', 'advance', 'balance', 'custody', 'parts', 'custody_maint', 'expense', 'iqama_renew', 'license_renew', 'hire_courier', 'notice', 'general', 'task'];
  const reqRows = types.map(ty => { const a = DB.requests.filter(r => r.type === ty); return a.length ? `<tr><td>${esc(t('rtype.' + ty))}</td><td>${a.length}</td><td>${cnt(a, r => r.status === 'pending')}</td><td>${cnt(a, r => r.status === 'approved' || r.status === 'done')}</td><td>${cnt(a, r => r.status === 'rejected')}</td><td>${amt(a.filter(r => r.status === 'approved' || r.status === 'done'))}</td><td>${amt(a.filter(r => r.status === 'pending'))}</td></tr>` : ''; }).join('');
  const mCost = DB.maint.reduce((x, m) => x + Number(m.cost || 0), 0);
  const kpis = l => `<div class="kpis">${l.map(([k, v]) => `<div><b>${esc(String(v))}</b><span>${esc(k)}</span></div>`).join('')}</div>`;
  const body = `<h2>${esc(t('exec.perfHead', { p: periodTxt(ep.from, ep.to) }))}</h2>${kpis(kpPerf)}<p style="margin:6px 0 0;font-size:10.5px;color:#64748b">${esc(ep.has ? t('exec.lastHs', { d: ep.last ? fmtDate(ep.last) : '—' }) : t('exec.noHs'))}</p>
    <h2>${esc(t('exec.nowHead'))}</h2>${kpis(kp)}
    <div class="two"><div><h2>${esc(t('rep.health'))}</h2>${s.tracked ? bar([[t('rep.valid'), s.healthy, '#22b07d'], [t('rep.soon'), s.soon, '#f0a020'], [t('rep.expired'), s.expired, '#e5484d']]) : `<div class="empty">${esc(t('print.none'))}</div>`}</div>
    <div><h2>${esc(t('pipe.title'))}</h2>${DB.maint.length ? bar([['requested', 'requested', '#6aa8ff'], ['open', 'open', '#f0a020'], ['purchased', 'purchased', '#1ec8bd'], ['closed', 'closed', '#22b07d']].map(([k, , c]) => [t('mst.' + k), cnt(DB.maint, m => m.status === k), c])) + `<div class="legend" style="margin-top:4px">${esc(t('mnt.cost'))}: <b>${esc(SAR(mCost))}</b></div>` : `<div class="empty">${esc(t('print.none'))}</div>`}</div></div>
    <h2>${esc(t('rep.flow'))}</h2>${reqRows ? `<table class="list"><thead><tr><th>${esc(t('req.type'))}</th><th>${esc(t('print.count'))}</th><th>${esc(t('st.pending'))}</th><th>${esc(t('st.approved'))}</th><th>${esc(t('st.rejected'))}</th><th>${esc(t('exec.amtApproved'))}</th><th>${esc(t('exec.amtPending'))}</th></tr></thead><tbody>${reqRows}</tbody></table>` : `<div class="empty">${esc(t('print.none'))}</div>`}
    <h2>${esc(t('radar.title'))}</h2>${al.length ? `<table class="list"><thead><tr><th>${esc(t('print.subject'))}</th><th>${esc(t('docs.doc'))}</th><th>${esc(t('docs.expiry'))}</th><th>${esc(t('docs.status'))}</th></tr></thead><tbody>${al.slice(0, 25).map(a => `<tr><td>${esc(a.who)}</td><td>${esc(t(a.doc))}</td><td>${esc(fmtDate(a.date))}</td><td>${pill(a.days < 0 ? t('exp.expired', { n: -a.days }) : t('exp.left', { n: a.days }), a.days < 0 ? 'bad' : a.days <= 30 ? 'warn' : 'info')}</td></tr>`).join('')}</tbody></table>` : `<div class="empty">${esc(t('print.none'))}</div>`}`;
  return docHTML({ title: t('print.summary'), ref: `RPT-SUMMARY-${today()}`, sub: `${t('exec.perfHead', { p: periodTxt(ep.from, ep.to) })} · ${t('exec.issued', { t: nowTxt() })}`, body });
}
A_.pdfReport = d => {
  if (!repAllowed(d.k)) { toast(t('sync.denied'), 'bad'); return; }
  if (d.k === 'summary') { printHTML(summaryHTML()); return; }
  if (!EXPORTS[d.k] || EXPORTS[d.k]().length < 2) { toast(t('rep.nodata'), 'warn'); return; }
  printHTML(tableReportHTML(d.k));
};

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
function snapshot(atMap) {
  SNAP = { settings: { perms: sig(DB.perms), ops: sig(DB.ops), target: sig(DB.target), rates: sig(DB.rates), limits: sig(DB.limits) }, users: new Map(DB.users.map(u => [u.id, sig(userRow(u))])) };
  for (const k in COLS) SNAP[k] = new Map(DB[k].map(o => [o.id, sig(o)]));
  if (atMap) SNAP_AT = atMap;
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
const norm = db => sig([...Object.keys(COLS).map(k => [...db[k]].sort((a, b) => (a.id < b.id ? -1 : 1))), db.perms, db.ops, db.target, db.rates, db.limits, db.grants, [...db.users].sort((a, b) => (a.id < b.id ? -1 : 1)).map(u => ({ ...u, username: u.username, mustChange: undefined }))]);
function adopt(db) { const atMap = db._at; delete db._at; DB = db; SRV.dirty = false; snapshot(atMap); }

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
      const snap = SNAP[k]; let cur, ins, up;
      const diff = () => { cur = new Map(DB[k].map(o => [o.id, o])); ins = []; up = []; for (const [id, o] of cur) { const prev = snap.get(id); if (prev === undefined) ins.push(rowOf(k, o)); else if (prev !== sig(o)) up.push(rowOf(k, o)); } };
      diff();
      if (ins.length) {
        let r = await sb.from(k).insert(ins).select('id,data,updated_at');
        /* someone else took the same number: renumber the new records atomically and try once more */
        if (r.error && r.error.code === '23505' && await reId(k, ins)) { diff(); SRV.dirty = true; r = await sb.from(k).insert(ins).select('id,data,updated_at'); }
        if (r.error) throw r.error;
        /* keep the server's copy (it builds approval routes) and record updated_at for optimistic locking */
        for (const row of r.data || []) {
          const i = DB[k].findIndex(o => o.id === row.id);
          if (i >= 0) { DB[k][i] = { ...row.data, id: row.id }; snap.set(row.id, sig(DB[k][i])); }
          if (SNAP_AT[k]) SNAP_AT[k].set(row.id, row.updated_at || null);
        }
        diff();
      }
      const del = [...snap.keys()].filter(id => !cur.has(id));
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
      SNAP[k] = new Map([...cur].map(([id, o]) => [id, sig(o)]));
    }
    for (const key of ['perms', 'ops', 'target', 'rates', 'limits']) {
      if (sig(DB[key]) === SNAP.settings[key]) continue;
      if (key === 'ops' && isField(user())) { SNAP.settings[key] = sig(DB[key]); continue; }
      const r = await sb.from('settings').upsert({ key, value: DB[key], updated_at: new Date().toISOString() }); if (r.error) throw r.error;
      SNAP.settings[key] = sig(DB[key]);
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
    if (!force && norm(db) === norm(DB)) { if (HS.key) render(); return; }
    adopt(db); render();
  } catch (e) {}
}
setInterval(() => { if (SRV.on && sb && SRV.me && !SRV.me.must && !MODAL && !document.hidden && !SRV.dirty && !SRV.inflight) pull(false); }, 15000);

/* ---------- sign-in ---------- */
async function enter() {
  const { data } = await sb.auth.getSession(); const uid = data.session.user.id;
  const pr = await sb.from('profiles').select('*').eq('id', uid).single();
  if (pr.error || pr.data.status !== 'active') { await sb.auth.signOut(); throw new Error('profile'); }
  if (pr.data.role === 'courier' || pr.data.role === 'technician') { SRV.leaving = true; try { await sb.auth.signOut(); } catch (e) {} location.replace('/app/courier-v2/'); return; }
  const me = userObj(pr.data); SRV.me = { userId: uid, must: me.mustChange }; SRV.stamp = null; SRV.tst = null; CUR = uid;
  let db; if (me.mustChange) { db = defaults(); db.users = [me]; } else { const [tr, d] = await Promise.all([sb.rpc('data_stamp_tables'), fetchAll()]); if (!tr.error && tr.data && typeof tr.data === 'object') SRV.tst = tr.data; db = d; }
  adopt(db); $('#loginRoot').innerHTML = ''; document.body.classList.add('authed');
  UI.page = firstPage(); render(true);
  if (me.mustChange) pwModal(true); else { zohoResult(); dpSync(); }
}
async function bootServer() {
  if (!sbConfig()) return false;
  SRV.on = true; document.body.classList.add('srv');
  try { await loadScript(SB_CDN, SB_SRI); } catch (e) { showLogin(t('auth.offline')); return true; }
  /* each tab keeps its own session, so it also keeps its own lock: a frozen background tab can no longer block sign-in in the others */
  const tabLock = (() => { let q = Promise.resolve(); return (name, timeout, run) => { const r = q.then(() => run()); q = r.catch(() => {}); return r; }; })();
  sb = window.supabase.createClient(OR_CONFIG.url, OR_CONFIG.anonKey, { auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, lock: tabLock } });
  sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && document.body.classList.contains('authed')) { DB = defaults(); showLogin(SRV.leaving ? '' : t('auth.expired')); } SRV.leaving = false; });
  const { data } = await sb.auth.getSession();
  if (data.session) { try { await enter(); return true; } catch (e) {} }
  showLogin(); return true;
}
/* opened inside a preview pane (for example a chat app) instead of a real browser tab: it cannot reach the server */
const inPreview = () => { try { if (window.self !== window.top) return true; } catch (e) { return true; } return !/^(file|https?):$/.test(location.protocol); };
function showLogin(msg, keepUser) {
  if (!msg && inPreview()) msg = t('auth.preview');
  SRV.me = null; document.body.classList.remove('authed'); closeModal();
  document.documentElement.lang = LANG; document.documentElement.dir = LANG === 'ar' ? 'rtl' : 'ltr';
  const root = $('#loginRoot');
  root.innerHTML = `<div class="login"><form class="lcard glass" id="lform" autocomplete="on" novalidate>
    <div class="lbrand"><span class="logo"><img alt="oceanrise" src="${LOGO_SRC}"></span><div class="wordmark"><b>ocean<em>rise</em></b><small>3PL LOGISTICS</small></div></div>
    <h1>${esc(t('auth.title'))}</h1><p>${esc(t('auth.sub'))}</p>
    <div class="fld"><label for="lu">${esc(t('auth.user'))}</label><input class="in" id="lu" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" dir="ltr" placeholder="E-001" value="${esc(keepUser || '')}"></div>
    <div class="fld"><label for="lp">${esc(t('auth.pass'))}</label><div class="pwrap"><input class="in" id="lp" name="password" type="password" autocomplete="current-password" dir="ltr"><button type="button" class="pw-eye" data-act="eye" aria-label="${esc(t('auth.show'))}">${ic('eye')}</button></div></div>
    <div class="lerr" id="lerr" role="alert">${msg ? esc(msg) : ''}</div>
    <button class="btn pri lgo" type="submit">${esc(t('auth.signin'))}</button>
    <div class="llang"><button type="button" class="${LANG === 'en' ? 'on' : ''}" data-act="loginLang" data-v="en">English</button><button type="button" class="${LANG === 'ar' ? 'on' : ''}" data-act="loginLang" data-v="ar">${esc(t('lang.arName'))}</button></div>
  </form></div>`;
  const f = $('#lform'), err = m => { $('#lerr').textContent = m; f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); };
  f.onsubmit = async e => {
    e.preventDefault();
    const u = $('#lu').value.replace(/\s+/g, ''), p = $('#lp').value; if (!u || !p) { err(t('auth.bad')); return; }
    const b = $('.lgo', f); b.disabled = true;
    try {
      const r = await fn('login', { username: u, password: p });
      if (r.ok) {
        const s = await sb.auth.setSession({ access_token: r.data.access_token, refresh_token: r.data.refresh_token });
        if (s.error) { err(t('auth.offline')); }
        else { try { await enter(); return; } catch (x) { err(t('auth.bad')); } }
      } else if (r.status === 429) err(t('auth.locked', { s: 15 })); else err(t('auth.bad'));
    } catch (x) { err(t('auth.offline')); }
    b.disabled = false;
  };
  setTimeout(() => $(keepUser ? '#lp' : '#lu')?.focus(), 60);
}
A_.loginLang = d => { const u = $('#lu')?.value; LANG = d.v; setPref('lang', LANG); applyShell(); showLogin('', u); };
A_.eye = () => { const i = $('#lp'); i.type = i.type === 'password' ? 'text' : 'password'; $('.pw-eye').innerHTML = ic(i.type === 'password' ? 'eye' : 'eye-off'); i.focus(); };
A_.logout = async () => { try { await flush(); } catch (e) {} DB = defaults(); UI.page = 'overview'; showLogin(); SRV.leaving = true; try { await sb.auth.signOut(); } catch (e) {} SRV.leaving = false; };

/* ---------- change password ---------- */
function pwModal(locked) {
  openModal({
    title: t('auth.changePw'), desc: locked ? t('auth.must') : t('auth.pwHint'), locked: !!locked, size: 'sm',
    fields: [{ id: 'old', label: t('auth.old'), type: 'password', req: true, wide: true }, { id: 'nw', label: t('auth.new'), type: 'password', req: true, wide: true, hint: t('auth.pwHint') }, { id: 'nw2', label: t('auth.new2'), type: 'password', req: true, wide: true }],
    submit: t('act.save'), noCancel: !!locked,
    onSubmit: v => {
      if (v.nw !== v.nw2) return t('auth.mismatch');
      if (v.nw.length < 8 || !/[A-Za-z]/.test(v.nw) || !/[0-9]/.test(v.nw)) return t('auth.weak');
      (async () => {
        const r = await fn('change-password', { oldPassword: v.old, newPassword: v.nw });
        if (!r.ok) { toast(r.status === 429 ? t('auth.locked', { s: 15 }) : t(r.data.error === 'wrongOld' ? 'auth.wrongOld' : r.data.error === 'same' ? 'auth.same' : r.data.error === 'leaked' ? 'auth.leaked' : 'auth.weak'), 'warn'); return; }
        closeModal(); toast(t('auth.pwDone'));
        if (SRV.me && SRV.me.must) { SRV.me.must = false; try { adopt(await fetchAll()); UI.page = firstPage(); render(true); } catch (e) { toast(t('sync.fail'), 'bad'); } }
      })();
      return false;
    }
  });
}
A_.changePw = () => pwModal(false);

/* ---------- generated accounts ---------- */
const fmtPw = p => p.slice(0, 5) + '-' + p.slice(5);
function credModal(title, who, username, password) {
  const pw = fmtPw(password);
  openModal({
    title, desc: who ? `${who}` : t('acct.createdD'), size: 'sm', noSubmit: true, cancel: t('acct.done'),
    body: `<p class="credNote">${esc(t('acct.createdD'))}</p>
      <div class="cred"><div class="crow"><span>${esc(t('acct.user'))}</span><b dir="ltr">${esc(username)}</b><button type="button" class="iconbtn sm" data-act="copyText" data-v="${esc(username)}" aria-label="${esc(t('acct.copy'))}">${ic('copy')}</button></div>
      <div class="crow"><span>${esc(t('acct.pass'))}</span><b dir="ltr" class="pwv">${esc(pw)}</b><button type="button" class="iconbtn sm" data-act="copyText" data-v="${esc(pw)}" aria-label="${esc(t('acct.copy'))}">${ic('copy')}</button></div></div>
      <div class="note info" style="margin:12px 0 0">${ic('info')}<div>${esc(t('acct.once'))}</div></div>`,
    extraFoot: btn('copyText', t('acct.copyBoth'), { icon: 'copy', data: { v: `${username}\n${pw}` } }) + btn('printCred', t('acct.print'), { icon: 'download', data: { u: username, p: pw, n: who || '' } })
  });
}
A_.copyText = d => {
  const done = () => toast(t('acct.copied'));
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(d.v).then(done, () => {});
  else { const ta = document.createElement('textarea'); ta.value = d.v; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} ta.remove(); }
};
A_.printCred = d => {
  const w = window.open('', '_blank', 'width=460,height=560'); if (!w) return;
  const h = s => esc(s);
  w.document.write(`<!doctype html><meta charset="utf-8"><title>oceanrise</title><body style="font:16px system-ui;padding:36px;color:#0a2038"><h2 style="margin:0">ocean<span style="color:#1c8fd8">rise</span></h2><small>3PL LOGISTICS</small><hr style="margin:18px 0">${d.n ? `<p><b>${h(d.n)}</b></p>` : ''}<p>${h(t('acct.user'))}<br><b style="font:700 24px monospace">${h(d.u)}</b></p><p>${h(t('acct.pass'))}<br><b style="font:700 24px monospace">${h(d.p)}</b></p><p style="color:#556">${h(t('acct.once'))}</p>`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 250);
};

const accErr = r => t(r.data.error === 'clash' ? 'acct.clash' : r.data.error === 'username' ? 'acct.badUser' : r.data.error === 'forbidden' ? 'sync.denied' : 'acct.fail');
async function createAccount(payload, who) {
  const r = await fn('provision', { action: 'create', ...payload });
  if (!r.ok) { toast(accErr(r), 'bad'); return null; }
  const u = r.data.user; DB.users.push(u); SNAP.users.set(u.id, sig(userRow(u)));
  credModal(t('acct.created'), who, r.data.username, r.data.password); render(); return u;
}
async function provisionEmployee(e) {
  save(); await flush();
  const ex = DB.users.find(x => x.empId === e.id);
  if (ex) return resetPassword(ex, `${e.name} · ${e.id}`);
  await createAccount({ empId: e.id, name: e.name, email: e.email || '', role: empKind(e) === 'courier' ? 'courier' : empKind(e) === 'technician' ? 'technician' : 'employee' }, `${e.name} · ${e.id}`);
}
async function resetPassword(u, who) {
  await flush();
  const r = await fn('provision', { action: 'reset', userId: u.id });
  if (!r.ok) { toast(accErr(r), 'bad'); return; }
  u.mustChange = true; credModal(t('acct.reset'), who, r.data.username, r.data.password);
}
async function deleteAccount(id) {
  const r = await fn('provision', { action: 'delete', userId: id });
  if (!r.ok) { toast(accErr(r), 'bad'); return; }
  DB.users = DB.users.filter(u => u.id !== id); SNAP.users.delete(id); toast(t('toast.deleted'), 'warn'); render();
}
A_.resetPw = d => { const u = DB.users.find(x => x.id === d.id); if (!u) return; closeModal(); confirmBox({ title: t('acct.resetBtn'), text: t('acct.resetConfirm'), ok: t('acct.resetBtn'), danger: false, onOk: () => setTimeout(() => resetPassword(u, userName(u)), 50) }); };
A_.resetEmpPw = d => { const e = emp(d.id); const u = DB.users.find(x => x.empId === d.id); if (!u) return provisionEmployee(e); A_.resetPw({ id: u.id }); };


/* ================= main: shell · render · events ================= */
const MAIN_NAV = ['overview', 'people', 'fleet', 'ops', 'licenses', 'approvals', 'finance', 'reports', 'corr', 'attendance', 'alerts', 'portal'];
const SYS_NAV = ['users', 'settings'];
/* live tracking board (separate page in this folder, same sign-in): ops or fleet viewers only; the database checks again */
const canTrack = () => SRV.on && (canView('ops') || canView('fleet'));
const trackBtn = () => { const l = LANG === 'ar' ? 'التتبع المباشر' : 'Live tracking'; return `<button data-act="openTracking" title="${esc(l)}">${ic('radar')}<span class="lbl">${esc(l)}</span></button>`; };
A_.openTracking = () => { if (canTrack()) location.href = '/app/dashbord/tracking/'; };

function applyShell() {
  const root = document.documentElement;
  root.lang = LANG; root.dir = LANG === 'ar' ? 'rtl' : 'ltr'; root.setAttribute('data-theme', THEME);
  document.title = `oceanrise · ${t('app.title')}`;
  $('#brandLogo').innerHTML = `<img alt="oceanrise" src="${LOGO_SRC}">`;
  $('#navLabelMain').textContent = t('nav.main'); $('#navLabelSys').textContent = t('nav.system');
  $('#cmdText').textContent = t('cmd.search'); $('#crumbSmall').textContent = t('crumb.small');
  $('#crumbTitle').textContent = t('page.' + UI.page);
  $('#langSeg').dataset.v = LANG === 'ar' ? '1' : '0';
  $$('#langSeg button').forEach(b => b.classList.toggle('on', b.dataset.v === LANG));
  $('#themeBtn').innerHTML = ic(THEME === 'dark' ? 'sun' : 'moon');
  $('#menuBtn').innerHTML = ic('menu'); $('#minibtn').innerHTML = ic('collapse', 'flip'); $('#bell').innerHTML = ic('bell') + '<em class="dot" hidden></em>';
  $('#cmdIcon').innerHTML = ic('search');
  const meta = $('meta[name="theme-color"]'); if (meta) meta.content = THEME === 'dark' ? '#030b16' : '#e8f1f8';
  const s = stats();
  const mkNav = list => list.filter(canView).map(p => {
    const n = p === 'approvals' ? s.pending : p === 'alerts' ? s.alerts + s.notices : p === 'fleet' && canEdit('fleet') ? s.maintReq : p === 'finance' ? finBadge() : p === 'corr' ? coCount() : 0;
    return `<button class="${UI.page === p ? 'on' : ''}" data-act="go" data-p="${p}" title="${esc(t('page.' + p))}">${ic(PAGE_ICON[p])}<span class="lbl">${esc(t('page.' + p))}</span>${n ? `<span class="badge">${n}</span>` : ''}</button>`;
  }).join('');
  const nav = $('#nav'); $$('button', nav).forEach(b => b.remove()); nav.insertAdjacentHTML('beforeend', mkNav(MAIN_NAV) + (canTrack() ? trackBtn() : ''));
  const sys = $('#sysNav'); $$('button', sys).forEach(b => b.remove()); sys.insertAdjacentHTML('beforeend', mkNav(SYS_NAV));
  $('#sysWrap').hidden = !SYS_NAV.some(canView);
  const bell = $('#bell .dot'), bn = s.alerts + s.notices; if (bn) { bell.hidden = false; bell.textContent = bn > 9 ? '9+' : bn; }
  const u = user();
  $('#uAvatar').innerHTML = avatar(userName(u));
  $('#userSel').innerHTML = DB.users.filter(x => x.status === 'active').map(x => `<option value="${x.id}" ${x.id === u.id ? 'selected' : ''}>${esc(userName(x))}</option>`).join('');
  $('#userSel').title = t('usr.switch');
  if (SRV.on) { $('#uName').textContent = userName(u); $('#uName').title = u.username || ''; $('#pwBtn').innerHTML = ic('key'); $('#pwBtn').title = t('auth.changePw'); $('#outBtn').innerHTML = ic('logout'); $('#outBtn').title = t('auth.logout'); }
  requestAnimationFrame(movePill);
}
function movePill() {
  $$('.nav .pill').forEach(p => (p.style.opacity = 0));
  const b = $('.nav button.on'); if (!b) return;
  const p = b.parentElement.querySelector('.pill'); p.style.height = b.offsetHeight + 'px'; p.style.transform = `translateY(${b.offsetTop}px)`; p.style.opacity = 1;
}
/* actions that need more than edit access (permissions document) */
const GATE = { hsFollowClose: () => ['ops_manager', 'ceo'].includes(user().role), editRates: () => user().role === 'ceo', pickOps: () => canEdit('ops'), editTarget: () => canEdit('ops'), hsClearDay: () => canFull('ops'), hsLink: () => canEdit('people'), resetEmpPw: () => canFull('people'), addEmp: () => canFull('people'), delEmp: () => canFull('people'), adjBalance: () => canFull('people'), delVeh: () => canFull('fleet'), delLic: () => canFull('licenses'), maintAccept: () => canApprove('fleet'), maintDecline: () => canApprove('fleet') };
function gateActs(root) { for (const a in GATE) if (!GATE[a]()) $$(`[data-act="${a}"]`, root).forEach(b => b.remove()); }
for (const a in GATE) { const f = A_[a]; if (f) A_[a] = d => (GATE[a]() ? f(d) : toast(t('err.noaccess'), 'warn')); }
function render(animate) {
  if (!canView(UI.page)) UI.page = firstPage();
  const act = document.activeElement; const keep = act && act.dataset && act.dataset.search ? { id: act.id, s: act.selectionStart } : null;
  applyShell();
  const v = $('#view');
  v.innerHTML = VIEWS[UI.page]();
  gateActs(v);
  if (animate) { v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); clearTimeout(render.t); render.t = setTimeout(() => v.classList.remove('enter'), 1500); }
  countUp();
  if (keep) { const el = $('#' + keep.id); if (el) { el.focus(); try { el.setSelectionRange(keep.s, keep.s); } catch (e) {} } }
}
function go(p) {
  if (!canView(p)) { toast(t('err.noaccess'), 'warn'); return; }
  UI.page = p; $('#rail').classList.remove('open'); render(true); window.scrollTo({ top: 0 });
}
function countUp() {
  $$('#view :is(div,span)[data-count]').forEach(el => {
    const target = Number(el.dataset.count); if (!isFinite(target) || target <= 0) return;
    el.textContent = nf(target);   /* light version: the number is shown at once, no counting up */
  });
}

/* ---------- events ---------- */
A_.tab = d => { UI.tab[d.page] = d.tab; render(true); };
A_.closeModal = () => { if (!MODAL || !MODAL.locked) closeModal(); };
A_.cmdk = () => openCmdk();
A_.bell = () => go('alerts');
A_.openRail = () => $('#rail').classList.add('open');
A_.mini = () => { $('#rail').classList.toggle('mini'); setPref('mini', $('#rail').classList.contains('mini') ? '1' : '0'); setTimeout(movePill, 480); setTimeout(movePill, 60); };
document.addEventListener('click', e => {
  const c = e.target.closest('[data-cmd]'); if (c) { runCmd(Number(c.dataset.cmd)); return; }
  if (e.target.id === 'cback') { closeCmdk(); return; }
  const el = e.target.closest('[data-act]');
  if (el && A_[el.dataset.act]) { e.preventDefault(); A_[el.dataset.act](el.dataset, e); }
});
document.addEventListener('change', e => {
  const el = e.target; if (!el.dataset || !el.dataset.drange) return;
  const pg = el.dataset.drange; UI.dr[pg] = { ...(UI.dr[pg] || {}), [el.dataset.k]: el.value }; render();
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset && el.dataset.search) { UI.q[el.dataset.search] = el.value; render(); return; }
  if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.dataset.count) {
    const c = $('#c-' + el.id.replace('f-', '')); if (c) { const m = Number(el.dataset.count); c.textContent = `${el.value.length} / ${m}`; c.classList.toggle('hot', el.value.length > m * .85); }
  }
});
const plateCells = el => $$('.pc', el.closest('.platebox'));
document.addEventListener('input', e => {
  const el = e.target; if (!el.classList || !el.classList.contains('pc')) return;
  const L = el.classList.contains('l');
  let v = L ? el.value.replace(/[^\p{L}]/gu, '') : el.value.replace(/[^0-9]/g, '');
  el.value = v.slice(-1).toUpperCase();
  if (el.value) { const c = plateCells(el); const nx = c[c.indexOf(el) + 1]; if (nx) nx.focus(); }
}, true);
document.addEventListener('keydown', e => {
  const el = e.target; if (!el.classList || !el.classList.contains('pc')) return;
  const c = plateCells(el), i = c.indexOf(el);
  if (e.key === 'Backspace' && !el.value && c[i - 1]) { c[i - 1].focus(); c[i - 1].value = ''; e.preventDefault(); }
  else if (e.key === 'ArrowLeft' && c[i - 1]) { c[i - 1].focus(); e.preventDefault(); }
  else if (e.key === 'ArrowRight' && c[i + 1]) { c[i + 1].focus(); e.preventDefault(); }
});
document.addEventListener('paste', e => {
  const el = e.target; if (!el.classList || !el.classList.contains('pc')) return;
  e.preventDefault(); const sp = splitPlate((e.clipboardData || window.clipboardData).getData('text'));
  const c = plateCells(el); const L = c.filter(x => x.classList.contains('l')), N = c.filter(x => x.classList.contains('n'));
  L.forEach((x, i) => (x.value = (sp.l[i] || '').toUpperCase())); N.forEach((x, i) => (x.value = sp.n[i] || ''));
  (N[Math.min(sp.n.length, 3)] || N[3]).focus();
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset && el.dataset.fp) { addFiles(el.dataset.fp, [...el.files]); el.value = ''; return; }
  if (el.id === 'userSel') { CUR = el.value; setPref('user', CUR); if (!canView(UI.page)) UI.page = firstPage(); render(true); return; }
  if (el.id === 'opsfile') { handleOpsFiles(el.files); el.value = ''; return; }
  if (el.id === 'jsonfile') {
    const f = el.files[0]; if (!f) return; const r = new FileReader();
    r.onload = () => { try { const o = JSON.parse(r.result); if (!Array.isArray(o.employees)) throw 0; DB = Object.assign(defaults(), o); save(); toast(t('set.imported')); render(true); } catch (x) { toast(t('set.badFile'), 'bad'); } };
    r.readAsText(f); el.value = ''; return;
  }
  const k = el.dataset && el.dataset.change; if (!k) return;
  if (k === 'urole') { const u = DB.users.find(x => x.id === el.dataset.id); u.role = el.value; }
  if (k === 'ulink') { const u = DB.users.find(x => x.id === el.dataset.id); u.empId = el.value; }
  if (k === 'perm') { (DB.perms[el.dataset.role] = DB.perms[el.dataset.role] || {})[el.dataset.page] = el.value; }
  if (k === 'limit') { DB.limits = DB.limits || {}; if (el.value === '') delete DB.limits[el.dataset.role]; else DB.limits[el.dataset.role] = Math.max(0, Number(el.value) || 0); }
  save(); toast(t('toast.saved')); render();
});
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#cmdRoot').innerHTML ? closeCmdk() : openCmdk(); return; }
  if (e.key === 'Escape') { if ($('#cmdRoot').innerHTML) closeCmdk(); else if (MODAL && !MODAL.locked) closeModal(); else $('#rail').classList.remove('open'); }
});
/* light version: no mouse-follow light on cards (it repainted the card on every mouse move) */
['dragover', 'dragleave', 'drop'].forEach(ev => document.addEventListener(ev, e => {
  const fp = e.target.closest && e.target.closest('.filepick');
  if (fp) { e.preventDefault(); fp.classList.toggle('over', ev === 'dragover'); if (ev === 'drop') addFiles(fp.id.replace('f-', ''), [...e.dataTransfer.files]); return; }
  const z = e.target.closest && e.target.closest('#dropzone'); if (!z) return;
  e.preventDefault();
  if (ev === 'dragover') z.classList.add('over'); else z.classList.remove('over');
  if (ev === 'drop' && e.dataTransfer.files.length) handleOpsFiles(e.dataTransfer.files);
}));
window.addEventListener('resize', () => requestAnimationFrame(movePill));
setInterval(() => { const c = $('#clock'); if (c) c.textContent = clockText(); }, 30000);


/* ---------- Web Push helpers (shared by office notifications & courier push composer) ---------- */
const KIND_LIST = ['circular', 'admin', 'general', 'task_new', 'task_update', 'schedule'];
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const vapidKey = () => (typeof OR_CONFIG !== 'undefined' && OR_CONFIG && OR_CONFIG.vapidPublicKey) || '';
A_.appUpdate = () => dashReload();

/* ---------- a new version of the dashboard: offered to everyone signed in, applied with one tap, no sign-out ----------
   Every publish changes index.html (the ?v= tags of boot.js and app.js, or the styles). The page compares the
   index.html on the server with the one it was opened from, and offers the update when they differ. */
const UPD = { mine: null, base: null, shown: false, at: 0, busy: false, going: false };
const updTags = html => (String(html).match(/\/app\/dashbord\/[a-z0-9-]+\.js\?v=[0-9a-z]+/g) || []).sort().join('|');
const updHash = str => { let h = 0; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0; return h; };
const updMine = () => (UPD.mine ??= updTags([...document.querySelectorAll('script[src]')].map(x => x.getAttribute('src')).join(' ')));
async function updCheck(force) {
  if (document.readyState === 'loading') return;
  const mine = updMine();
  if (UPD.shown || UPD.busy || !mine || (!force && Date.now() - UPD.at < 60000)) return;
  UPD.busy = true; UPD.at = Date.now();
  try {
    const r = await fetch(location.pathname + '?_=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' });
    if (r.ok) {
      const html = await r.text(), tags = updTags(html);
      if (tags && tags !== mine) dashUpdBar();
      else if (tags) { const h = updHash(html); if (UPD.base === null) UPD.base = h; else if (h !== UPD.base) dashUpdBar(); }
    }
  } catch (e) {}
  UPD.busy = false;
}
function dashUpdBar() {
  if (UPD.shown || $('#updbar')) return;
  UPD.shown = true;
  const b = document.createElement('div'); b.id = 'updbar'; b.className = 'updbar dash glass'; b.setAttribute('role', 'status');
  b.innerHTML = `${ic('sparkles')}<span>${esc(t('upd.dash'))}</span>${btn('appUpdate', t('upd.now'), { cls: 'sm pri', icon: 'refresh' })}`;
  document.body.appendChild(b); gateActs(b);
}
async function dashReload() {
  if (UPD.going) return;
  if (typeof coDirty === 'function' && coDirty()) { toast(t('upd.saveFirst'), 'warn'); return; }
  if (MODAL) { toast(t('upd.closeFirst'), 'warn'); return; }
  UPD.going = true;
  const bt = $('#updbar [data-act="appUpdate"]'); if (bt) { bt.disabled = true; bt.lastElementChild.textContent = t('upd.wait'); }
  try { if (SRV.on && (SRV.dirty || SRV.inflight)) await Promise.race([flush(), new Promise(r => setTimeout(r, 8000))]); } catch (e) {}
  /* a fresh address so neither the browser nor the site's cache hands back the old page; the session lives in this tab and survives */
  try { const u = new URL(location.href); u.searchParams.set('u', Date.now().toString(36)); location.replace(u.toString()); } catch (e) { location.reload(); }
}
/* the ?u= used for the reload is removed from the address once the new page is open */
try { const u = new URL(location.href); if (u.searchParams.has('u')) { u.searchParams.delete('u'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } } catch (e) {}
{
  setTimeout(() => updCheck(true), 15000);
  setInterval(() => { if (!document.hidden) updCheck(); }, 300000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) updCheck(); });
  window.addEventListener('focus', () => updCheck());
  window.addEventListener('online', () => updCheck(true));
}
/* ---------- device notifications for office staff (v40) ----------
   Off until the employee turns them on himself in "بوابتي". Then notices addressed to him (for example: the system checked
   you out automatically) also reach this computer or phone, even with the dashboard closed. */
const DP_BASE = '/app/dashbord/';
const DVN = { ready: false, busy: false, supported: false, perm: 'default', reg: null, sub: null };
function dpLangSave() { try { if (window.caches) caches.open('or-dash-prefs').then(c => c.put('/__lang', new Response(LANG))).catch(() => {}); } catch (e) {} }
async function dpRefresh() {
  DVN.supported = pushSupported() && !!vapidKey();
  if (DVN.supported) {
    DVN.perm = Notification.permission;
    try { DVN.reg = await navigator.serviceWorker.getRegistration(DP_BASE); DVN.sub = DVN.reg ? await DVN.reg.pushManager.getSubscription() : null; } catch (e) { DVN.reg = null; DVN.sub = null; }
  }
  DVN.ready = true;
}
const dpSave = async sub => { const j = sub.toJSON(); const r = await sb.rpc('push_subscribe', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_ua: navigator.userAgent.slice(0, 300) }); return !r.error; };
/* after sign-in: a device that already has notifications on is moved to the account now signed in */
async function dpSync() {
  await dpRefresh(); dpLangSave();
  if (!DVN.supported || DVN.perm !== 'granted' || !DVN.sub || !SRV.on || !SRV.me || SRV.me.must) return;
  try { await dpSave(DVN.sub); } catch (e) {}
}
function dpCard() {
  if (!SRV.on || !sb) return '';
  if (!DVN.ready) { setTimeout(() => dpRefresh().then(() => { if (UI.page === 'portal') render(); }), 0); return ''; }
  const head = `<div style="flex:1"><b>${esc(t('dp.title'))}</b> `;
  if (!DVN.supported) return `<div class="note info">${ic('bell')}${head}${esc(t('dp.unsupported'))}</div></div>`;
  if (DVN.perm === 'granted' && DVN.sub) return `<div class="note" style="align-items:center">${ic('circle-check')}${head}${esc(t('dp.on'))}</div>${btn('dpOff', t('dp.turnOff'), { cls: 'sm ghost' })}</div>`;
  if (DVN.perm === 'denied') return `<div class="note warn" style="align-items:center">${ic('bell')}${head}${esc(t('dp.denied'))}</div></div>`;
  return `<div class="note info" style="align-items:center">${ic('bell')}${head}${esc(t('dp.off'))}</div>${btn('dpOn', t('dp.turnOn'), { cls: 'sm pri', icon: 'bell' })}</div>`;
}
A_.dpOn = async () => {
  if (DVN.busy) return; DVN.busy = true;
  try {
    const p = await Notification.requestPermission(); DVN.perm = p;
    if (p !== 'granted') { DVN.busy = false; render(); return; }
    const reg = await navigator.serviceWorker.register(DP_BASE + 'sw.js', { scope: DP_BASE });
    await navigator.serviceWorker.ready;
    DVN.reg = reg;
    DVN.sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(vapidKey()) }));
    dpLangSave();
    if (await dpSave(DVN.sub)) toast(t('dp.done')); else toast(t('dp.fail'), 'bad');
  } catch (e) { toast(t('dp.fail'), 'bad'); }
  DVN.busy = false; render();
};
A_.dpOff = () => confirmBox({ title: t('dp.turnOff'), text: t('dp.offD'), ok: t('dp.turnOff'), danger: false, onOk: async () => {
  try { await dpRefresh(); if (DVN.sub) { const ep = DVN.sub.endpoint; await sb.rpc('push_unsubscribe', { p_endpoint: ep }); await DVN.sub.unsubscribe(); DVN.sub = null; } toast(t('dp.offDone'), 'warn'); } catch (e) { toast(t('dp.fail'), 'bad'); }
  render();
} });

/* ================= dashboard: send notifications to couriers ================= */
/* who may send: the existing Operations permission at "edit" or above (checked again on the server) */
const canSendPush = () => SRV.on && canEdit('ops');
const pushPool = () => DB.users.filter(u => u.status === 'active' && isCourier(u));
A_.pushCompose = () => {
  const pool = pushPool();
  if (!pool.length) { toast(t('ps.noCouriers'), 'warn'); return; }
  const reqs = DB.requests.filter(r => !['rejected'].includes(r.status)).slice(-60).reverse();
  openModal({ title: t('ps.title'), desc: t('ps.desc'), size: 'lg', submit: t('ps.send'),
    fields: [
      { id: 'kind', label: t('ps.kind'), type: 'select', wide: true, opts: KIND_LIST.map(k => [k, t('nk.' + k)]) },
      { id: 'aud', label: t('ps.to'), type: 'select', wide: true, opts: [['all', t('ps.toAll', { n: pool.length })], ['pick', t('ps.toPick')]] },
      { id: 'title', label: t('ps.tTitle'), req: true, wide: true, max: 120 },
      { id: 'body', label: t('ps.tBody'), type: 'textarea', req: true, wide: true, max: 1000 },
      { id: 'ref', label: t('ps.ref'), type: 'select', wide: true, opts: [['', t('opt.none')], ...reqs.map(r => [r.id, `${r.id} · ${reqTitle(r)}`])] }
    ],
    body: `<div id="psPick" hidden style="margin-top:4px"><input class="in" id="psSearch" data-psfilter="1" placeholder="${esc(t('ps.search'))}" style="margin-bottom:8px"><div class="pslist">${pool.map(u => `<label class="pschk"><input type="checkbox" value="${esc(u.id)}" data-pspick="1"><span>${esc(userName(u))}</span><small class="mut">${esc(u.username || '')}${u.empId ? ' · ' + esc(u.empId) : ''}</small></label>`).join('')}</div><div class="sm mut" id="psCount" style="margin-top:6px"></div></div>
      <div class="note warn" style="margin-top:12px">${ic('alert')}<div>${esc(t('ps.private'))}</div></div>`,
    onSubmit: v => {
      const ids = v.aud === 'pick' ? $$('#modalRoot [data-pspick]:checked').map(x => x.value) : [];
      if (v.aud === 'pick' && !ids.length) return t('ps.pickOne');
      const payload = { audience: v.aud === 'all' ? 'all' : ids.length === 1 ? 'one' : 'group', user_ids: ids, title: v.title.trim(), body: v.body.trim(), kind: v.kind, ref_type: v.ref ? 'request' : null, ref_id: v.ref || null };
      const b = $('#modalRoot button[type="submit"]'); if (b) { b.disabled = true; b.textContent = t('ps.sending'); }
      (async () => {
        const r = await fn('push-send', payload);
        if (!r.ok) { if (b) { b.disabled = false; b.textContent = t('ps.send'); } toast(r.status === 403 ? t('err.noaccess') : t('ps.fail'), 'bad'); return; }
        closeModal(); pushResult(r.data);
      })();
      return false;
    } });
  const sel = $('#modalRoot [name="aud"], #modalRoot #f-aud');
  /* the courier list sits directly under the "recipients" field, so choosing "pick couriers" shows it right there */
  const box = $('#psPick'), fld = sel && sel.closest('.fld'); if (box && fld) fld.appendChild(box);
  const upd = () => { const pick = ($('#f-aud') || {}).value === 'pick'; $('#psPick').hidden = !pick; const n = $$('#modalRoot [data-pspick]:checked').length; $('#psCount').textContent = t('ps.selected', { n }); };
  if (sel) sel.addEventListener('change', () => { upd(); if (sel.value === 'pick') { try { $('#psPick').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} } });
  $('#modalRoot').addEventListener('change', e => { if (e.target.matches('[data-pspick]')) upd(); });
  $('#modalRoot').addEventListener('input', e => { if (e.target.matches('[data-psfilter]')) { const q = e.target.value.trim().toLowerCase(); $$('#modalRoot .pschk').forEach(l => { l.hidden = q && !l.textContent.toLowerCase().includes(q); }); } });
  upd();
};
function pushResult(d) {
  const rows = [[t('ps.rTargets'), d.targets], [t('ps.rDevices'), d.devices], [t('ps.rOk'), d.sent], [t('ps.rFail'), d.failed], [t('ps.rExpired'), d.expired], [t('ps.rNoDevice'), d.noDevice]];
  openModal({ title: t('ps.doneT'), size: 'sm', noSubmit: true, cancel: t('act.close'),
    body: `<div class="list">${rows.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${nf(v || 0)}</b></div>`).join('')}</div><div class="note info" style="margin-top:12px">${ic('info')}<div>${esc(t('ps.inboxNote'))}</div></div>` });
}
A_.pushLog = async () => {
  const r = await sb.from('notifications').select('id,title,kind,audience,created_at,sender_name,target_count,device_count,sent_ok,sent_fail,expired_count,notification_recipients(read_at)').order('created_at', { ascending: false }).limit(50);
  if (r.error) { toast(t('sync.denied'), 'bad'); return; }
  const rows = r.data || [];
  openModal({ title: t('ps.log'), size: 'lg', noSubmit: true, cancel: t('act.close'),
    body: rows.length ? `<div class="tw"><table><thead><tr>${[t('ps.tTitle'), t('ps.kind'), t('ps.to'), t('ps.rOk'), t('ps.rFail'), t('ps.read'), t('nt.from'), t('req.date')].map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(x => { const rc = x.notification_recipients || [], rd = rc.filter(y => y.read_at).length; return `<tr><td><b>${esc(x.title)}</b></td><td>${esc(t('nk.' + x.kind))}</td><td>${nf(x.target_count)}</td><td>${nf(x.sent_ok)}</td><td>${nf(x.sent_fail + x.expired_count)}</td><td>${nf(rd)} / ${nf(rc.length)}</td><td>${esc(x.sender_name || '')}</td><td dir="ltr" style="white-space:nowrap">${esc(String(x.created_at).slice(0, 16).replace('T', ' '))}</td></tr>`; }).join('')}</tbody></table></div>` : emptyState(t('ps.logEmptyT'), t('ps.logEmptyD')) });
};
const pushBtns = () => (canSendPush() ? btn('pushCompose', t('ps.btn'), { icon: 'send' }) + btn('pushLog', t('ps.log'), { icon: 'clipboard' }) : '');
