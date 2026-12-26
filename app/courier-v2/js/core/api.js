/* every call to Supabase goes through this file (same project, same Auth, same row level security as the current app) */
import { CONFIG } from '../config.js';

export let sb = null;

/* one lock per tab: a frozen background tab cannot block sign-in in another one */
const tabLock = (() => { let q = Promise.resolve(); return (name, timeout, run) => { const r = q.then(() => run()); q = r.catch(() => {}); return r; }; })();

function loadScript(src, sri) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.integrity = sri; s.crossOrigin = 'anonymous';
    s.onload = res; s.onerror = rej; document.head.appendChild(s);
  });
}

export async function init() {
  if (!window.supabase) await loadScript(CONFIG.supabaseJs, CONFIG.supabaseSri);
  sb = window.supabase.createClient(CONFIG.url, CONFIG.anonKey, {
    auth: { storage: window.localStorage, storageKey: CONFIG.authKey, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, lock: tabLock }
  });
  return sb;
}

/* edge functions (login, change-password) */
export async function fn(name, body) {
  let tok = CONFIG.anonKey;
  if (sb) { const { data } = await sb.auth.getSession(); if (data.session) tok = data.session.access_token; }
  const r = await fetch(`${CONFIG.url}/functions/v1/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: CONFIG.anonKey, Authorization: 'Bearer ' + tok },
    body: JSON.stringify(body || {})
  });
  let data = {}; try { data = await r.json(); } catch (e) {}
  return { ok: r.ok, status: r.status, data };
}

/* ---------- session ---------- */
export async function session() { const { data } = await sb.auth.getSession(); return data.session || null; }
export async function signIn(username, password) {
  const r = await fn('login', { username, password });
  if (!r.ok) return { ok: false, status: r.status };
  const s = await sb.auth.setSession({ access_token: r.data.access_token, refresh_token: r.data.refresh_token });
  return s.error ? { ok: false, status: 0 } : { ok: true };
}
export async function signOut() { try { await sb.auth.signOut(); } catch (e) {} }
export const changePassword = (oldPassword, newPassword) => fn('change-password', { oldPassword, newPassword });

/* ---------- reads (RLS returns this courier's own rows only) ---------- */
const rows = r => { if (r.error) throw r.error; return (r.data || []).map(x => ({ ...x.data, id: x.id })); };

export async function profile(uid) {
  const r = await sb.from('profiles').select('id,name,role,status,emp_id,username,must_change').eq('id', uid).single();
  if (r.error) throw r.error;
  return r.data;
}
export async function myData(empId) {
  const [emps, vehs, reqs, mnts, accs] = await Promise.all([
    empId ? sb.from('employees').select('id,data').eq('id', empId) : Promise.resolve({ data: [] }),
    sb.from('vehicles').select('id,data').limit(50),
    sb.from('requests').select('id,data,created_at').order('created_at', { ascending: false }).limit(300),
    sb.from('maint').select('id,data,created_at').order('created_at', { ascending: false }).limit(200),
    /* accidents (v39): kept with the maintenance reports in the app; nothing if the table is not there yet */
    sb.from('accidents').select('id,data,created_at').order('created_at', { ascending: false }).limit(100)
  ]);
  const acc = accs && !accs.error ? rows(accs) : [];
  return { emp: rows(emps)[0] || null, vehicles: rows(vehs), requests: rows(reqs), maint: [...acc, ...rows(mnts)] };
}
/* a tiny number that changes whenever anything is saved: download again only when it moves */
export async function hotspots() { const r = await sb.rpc('courier_hotspots'); if (r.error) throw r.error; return r.data || {}; }
export async function stamp() { const r = await sb.rpc('data_stamp'); return r.error ? null : r.data; }

export async function performance(d1, d2) {
  const r = await sb.rpc('hs_summary', { d1, d2 });
  if (r.error || !r.data) return null;
  return (r.data.riders || [])[0] || null;
}

/* ---------- writes ---------- */
/* ask the server for a guaranteed-free atomic record id (v45 next_record_id); fall back to probing only if unavailable */
async function insertNumbered(table, prefix, width, taken, build) {
  const kind = table === 'requests' ? 'req' : table === 'maint' ? 'mnt' : null;
  if (kind) {
    for (let t = 0; t < 3; t++) {
      const nid = await sb.rpc('next_record_id', { p_kind: kind });
      if (nid.error || typeof nid.data !== 'string' || !nid.data) break;
      const r = await sb.from(table).insert(build(nid.data)).select('id,data');
      if (!r.error) return { ...r.data[0].data, id: r.data[0].id };
      if (r.error.code !== '23505') throw r.error;
    }
  }
  let n = taken.reduce((m, id) => Math.max(m, parseInt(String(id).replace(/\D/g, ''), 10) || 0), 0) + 1;
  let step = 1;
  for (let i = 0; i < 14; i++) {
    const id = prefix + String(n).padStart(width, '0');
    const row = build(id);
    const r = await sb.from(table).insert(row).select('id,data');
    if (!r.error) return { ...r.data[0].data, id: r.data[0].id };
    if (r.error.code !== '23505') throw r.error;
    n += step; step *= 2;
  }
  throw { code: '23505' };
}
export function addRequest(rec, empId, ownIds) {
  return insertNumbered('requests', 'REQ-', 4, ownIds, id => {
    const data = { id, date: rec.date, status: 'pending', workflow: [], ...rec };
    return { id, emp_id: empId || '', data };
  });
}
export function addMaint(rec, empId, ownIds) {
  return insertNumbered('maint', 'M-', 3, ownIds, id => ({ id, emp_id: empId || '', data: { id, ...rec } }));
}
export async function updateData(table, id, data) {
  const r = await sb.from(table).update({ data, updated_at: new Date().toISOString() }).eq('id', id).select('id');
  if (r.error) throw r.error;
  if (!r.data || !r.data.length) throw { code: '42501' };
}
/* money steps go through database functions (v22): they check the rules, number the voucher and record the event */
export async function finCall(name, args) { const r = await sb.rpc(name, args || {}); if (r.error) throw r.error; return r.data; }
export async function reload(table, id) {
  const r = await sb.from(table).select('id,data').eq('id', id).maybeSingle();
  if (r.error) throw r.error; return r.data ? { ...r.data.data, id: r.data.id } : null;
}
export async function upload(bucket, path, file, type, metadata) {
  const opts = { contentType: type || file.type || 'application/octet-stream', upsert: false };
  if (metadata) opts.metadata = metadata;
  const r = await sb.storage.from(bucket).upload(path, file, opts);
  if (r.error) {
    /* a retry after a dropped connection: the same file is already there */
    if (/already exists|duplicate/i.test(r.error.message || '') || r.error.statusCode === '409') return path;
    throw r.error;
  }
  return path;
}

/* ---------- notifications ---------- */
export async function inbox(uid) {
  const r = await sb.from('notification_recipients')
    .select('notification_id,read_at,created_at,notifications(id,title,body,kind,created_at,sender_name,ref_type,ref_id,meta)')
    .eq('user_id', uid).order('created_at', { ascending: false }).limit(200);
  if (r.error) throw r.error;
  return (r.data || []).filter(x => x.notifications).map(x => ({ ...x.notifications, read_at: x.read_at }));
}
export async function markRead(ids) { const r = await sb.rpc('notif_mark_read', { p_ids: ids }); if (r.error) throw r.error; }
export async function pushSubscribe(j) {
  const r = await sb.rpc('push_subscribe', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_ua: navigator.userAgent.slice(0, 300) });
  if (r.error) throw r.error;
}
export async function pushUnsubscribe(endpoint) { try { await sb.rpc('push_unsubscribe', { p_endpoint: endpoint }); } catch (e) {} }

/* ---------- shifts, location and the monthly top 3 (database functions from migration v14) ----------
   If the functions are ever missing every call answers { ready: false } and the app says so instead of failing. */
const missing = e => !!e && (e.code === 'PGRST202' || e.code === '42883' || /could not find the function|does not exist/i.test(e.message || ''));
async function rpc(name, args) {
  const r = await sb.rpc(name, args || {});
  if (missing(r.error)) return { ready: false };
  if (r.error) throw r.error;
  return { ready: true, data: r.data };
}
export const shiftCurrent = () => rpc('courier_shift_current');
export const shiftStart = (photos, pos) => rpc('courier_shift_start', { p_photos: photos, p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null, p_acc: pos?.acc ?? null });
export const shiftDue = () => rpc('courier_shift_due');
export const shiftLatePhotos = photos => rpc('courier_shift_late_photos', { p_photos: photos });
export const shiftAck = ver => rpc('courier_shift_ack', { p_ver: ver });
export const shiftEnd = (photos, pos) => rpc('courier_shift_end', { p_photos: photos, p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null, p_acc: pos?.acc ?? null });
export const locationPing = pos => rpc('courier_location_ping', { p_lat: pos.lat, p_lng: pos.lng, p_acc: pos.acc ?? null });
export const trackToken = () => rpc('courier_track_token');
export const locationState = state => rpc('courier_location_state', { p_state: state });
export const top3 = () => rpc('courier_top3');
export const vehicleFree = () => rpc('courier_vehicle_free');

/* ---------- fleet (migration v38): the courier's fault report and the technician's steps ---------- */
export const faultReport = a => rpc('courier_fault_report', { p_kind: a.kind, p_cat: a.cat, p_issue: a.issue, p_vehicle: a.vehicleId || '', p_plate: a.plate || '', p_files: a.files || [], p_lat: a.lat ?? null, p_lng: a.lng ?? null, p_acc: a.acc ?? null });
export const techQueue = () => rpc('tech_queue');
export const techEnroute = id => rpc('tech_enroute', { p_id: id });
export const techArrived = id => rpc('tech_arrived', { p_id: id });
export const techInspect = (id, a) => rpc('tech_inspect', { p_id: id, p_photos: a.photos, p_fault: a.fault, p_action: a.action, p_notes: a.notes || '', p_part: a.part || '' });
export const techFinish = (id, notes) => rpc('tech_finish', { p_id: id, p_notes: notes || '' });
export const techService = a => rpc('tech_service', { p_vehicle: a.vehicleId, p_type: a.type, p_notes: a.notes || '', p_files: a.files || [], p_km: a.km ?? null, p_done: a.done !== false });

/* ---------- accidents (migration v39) ---------- */
export const accidentReport = p => rpc('courier_accident_report', { p });
export const accEnroute = id => rpc('acc_enroute', { p_id: id });
export const accArrived = id => rpc('acc_arrived', { p_id: id });
export const accTriage = (id, a) => rpc('acc_triage', { p_id: id, p_corrected: a.corrected, p_drivable: a.drivable, p_tow: a.tow, p_notes: a.notes, p_photos: a.photos || [] });
