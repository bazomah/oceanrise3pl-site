/* the app's state and the facts derived from it */
import * as api from './api.js';
import { today, daysUntil, monthStart, sig } from './util.js';

export const S = {
  me: null,            // { uid, name, role, empId, mustChange }
  emp: null,           // own employee file
  vehicles: [],        // vehicles RLS lets this courier see (normally his own)
  requests: [],
  maint: [],
  inbox: { items: [], loaded: false },
  perf: undefined,     // undefined: loading · null: none
  shift: { ready: null, current: null },   // ready=false until the shift functions exist
  top3: { ready: null, list: [], day: null },
  loc: { state: 'idle', last: null, sentAt: 0, failed: false },   // idle | searching | on | weak | denied | unsupported
  stamp: null,
  page: 'home'
};

export function reset() {
  Object.assign(S, { me: null, emp: null, vehicles: [], requests: [], maint: [], inbox: { items: [], loaded: false }, perf: undefined,
    shift: { ready: null, current: null }, top3: { ready: null, list: [], day: null }, loc: { state: 'idle', last: null, sentAt: 0, failed: false }, stamp: null, page: 'home' });
}

/* load (or reload) everything this courier sees; answers true when something changed */
export async function loadAll() {
  const before = sig([S.emp, S.vehicles, S.requests, S.maint]);
  const d = await api.myData(S.me.empId);
  S.emp = d.emp; S.vehicles = d.vehicles; S.requests = d.requests; S.maint = d.maint;
  return before !== sig([S.emp, S.vehicles, S.requests, S.maint]);
}
export async function loadPerf() {
  try { S.perf = await api.performance(monthStart(), today()); } catch (e) { S.perf = null; }
}
export async function loadShift() {
  /* due: a shift that closed automatically and still waits for its hand-over photos (v43) */
  let due = S.shift.due || null;
  try { const d = await api.shiftDue(); due = d.ready ? d.data || null : null; } catch (e) { /* keep what is known */ }
  try { const r = await api.shiftCurrent(); S.shift = { ready: r.ready, current: r.ready ? r.data || null : null, due }; }
  catch (e) { S.shift = { ready: S.shift.ready, current: S.shift.current, due }; }
}
export async function loadTop3() {
  try {
    const r = await api.top3();
    if (!r.ready) { S.top3 = { ready: false, list: [], day: null }; return; }
    const d = r.data || {};
    S.top3 = { ready: true, list: Array.isArray(d.list) ? d.list.slice(0, 3) : [], day: d.day || null };
  } catch (e) { S.top3 = { ready: S.top3.ready, list: S.top3.list, day: S.top3.day }; }
}

/* ---------- derived ---------- */
export const myVehicle = () => {
  const vid = S.emp && S.emp.vehicleId;
  return (vid && S.vehicles.find(v => v.id === vid)) || (S.vehicles.length === 1 ? S.vehicles[0] : null);
};
export const vehicleLabel = v => (v ? [v.type, v.plate].filter(Boolean).join(' · ') || v.id : '');
export function leaveUsed() {
  if (!S.emp) return 0;
  return S.requests.filter(r => r.type === 'leave' && r.empId === S.emp.id && r.status === 'approved' && r.leaveKind === 'annual').reduce((s, r) => s + Number(r.days || 0), 0);
}
export const leaveTotal = () => Number((S.emp && S.emp.annual) ?? 21);
export const leaveBalance = () => Math.max(0, leaveTotal() - leaveUsed());
export const myRequests = () => S.requests.filter(r => r.type !== 'task' && (!S.emp || r.empId === S.emp.id || r.createdBy === S.me.uid));
export const myMaint = () => S.maint.filter(m => m.byUser === S.me.uid || (S.emp && m.empId === S.emp.id));
export const inboxUnread = () => S.inbox.items.filter(i => !i.read_at).length;

/* money paid to this courier that he still has to confirm (same rule as the dashboard) */
const FIN_TYPES = ['custody', 'advance', 'parts', 'custody_maint', 'expense', 'supplies', 'doc_renew'];
export const payToConfirm = () => S.requests.filter(r => FIN_TYPES.includes(r.type) && r.status === 'approved' && r.pay && r.pay.status === 'sent' && S.emp && r.empId === S.emp.id);
const mySettle = m => m.settle && ((S.emp && m.settle.empId === S.emp.id) || m.settle.userId === S.me.uid);
export const settleToConfirm = () => S.maint.filter(m => mySettle(m) && m.settle.status === 'sent');
export const settleDue = () => S.maint.filter(m => mySettle(m) && m.settle.status === 'due' && m.settle.dir === 'return');
/* general custody: after receiving it the holder submits a clearance; any difference is then settled */
const mine = r => S.emp && r.empId === S.emp.id;
export const custodyToClear = () => S.requests.filter(r => mine(r) && r.type === 'custody' && r.status === 'approved' && r.pay && r.pay.status === 'done' && !r.settle && !(r.clear && ['review', 'approved'].includes(r.clear.status)));
export const reqSettleToConfirm = () => S.requests.filter(r => mine(r) && r.settle && r.settle.status === 'sent');

/* documents and the vehicle: expired or due within 60 days */
export function docAlerts() {
  const out = [];
  const add = (doc, date, ref) => { const d = daysUntil(date); if (d !== null && d <= 60) out.push({ doc, date, days: d, ref }); };
  const e = S.emp;
  if (e) { add('doc.iqama', e.iqamaExpiry, e.id); add('doc.ajeer', e.ajeerExpiry, e.id); add('doc.driver', e.driverExpiry, e.id); }
  const v = myVehicle();
  if (v) { add('doc.registration', v.registrationExpiry, v.id); add('doc.inspection', v.inspectionExpiry, v.id); add('doc.opcard', v.opCardExpiry, v.id); }
  return out.sort((a, b) => a.days - b.days);
}
/* decisions on his requests during the last 14 days */
export function requestUpdates() {
  const cut = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
  return myRequests().filter(r => ['approved', 'rejected'].includes(r.status)).map(r => ({ r, d: r.decidedAt || (r.workflow || []).map(w => w.at).filter(Boolean).sort().pop() }))
    .filter(x => x.d && String(x.d).slice(0, 10) >= cut).sort((a, b) => (a.d < b.d ? 1 : -1));
}
export const alertCount = () => docAlerts().filter(a => a.days <= 30).length + payToConfirm().length + settleToConfirm().length + reqSettleToConfirm().length + custodyToClear().length;
