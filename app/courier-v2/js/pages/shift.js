/* المناوبة: تصوير المركبة من 4 جهات بالكاميرا فقط (بدون رفع من المعرض) مع إطار يحدد المسافة.
   Order of checks: shift state -> vehicle assigned -> location allowed -> live camera -> 4 photos -> upload -> save.
   This page owns its DOM while open (the camera stream must survive), so the app never re-renders it in the background. */
import { CONFIG } from '../config.js';
import { S, myVehicle, vehicleLabel, loadShift, loadAll } from '../core/store.js';
import * as api from '../core/api.js';
import * as loc from '../core/location.js';
import { t, fmtDate, fmtTime } from '../core/i18n.js';
import { $, $$, esc, today, online } from '../core/util.js';
import { ic, toast, setBusy } from '../core/ui.js';
import * as N from '../core/native.js';
import * as Ready from './ready.js';

const SIDES = ['front', 'right', 'back', 'left'];
const F = { mode: 'start', phase: 'loc', step: 0, shots: {}, pos: null, watch: null, stream: null, root: null, busy: false, snapping: false, folder: null, done: new Set() };

/* start · end · late (the shift closed automatically and its hand-over photos are taken afterwards) */
const modeTitle = () => t({ end: 'shift.endT', late: 'shift.lateT' }[F.mode] || 'shift.startT');
const sideName = s => t('side.' + s);

export function render(params) {
  F.mode = ['end', 'late'].includes(params.get('m')) ? params.get('m') : 'start';
  return `<div class="shift-flow">
    <header class="flow-head">
      <a class="icon-btn" href="#/home" aria-label="${esc(t('act.close'))}">${ic('x')}</a>
      <div class="grow"><b class="t17">${esc(modeTitle())}</b><span class="mut t12" id="sf-count"></span></div>
      <span class="chip" dir="auto" id="sf-veh"></span>
    </header>
    <div class="steps" aria-hidden="true">${SIDES.map(s => `<i data-side="${s}"></i>`).join('')}</div>
    <div id="sf-body" class="flow-body"></div>
  </div>`;
}

export async function mount(root) {
  F.root = root; F.step = 0; F.shots = {}; F.pos = null; F.busy = false; F.folder = null; F.done = new Set();
  F.phase = 'loc'; paint();
  await Promise.all([loadShift(), loadAll().catch(() => {})]);
  if (!F.root) return;
  const cur = S.shift.current;
  if (F.mode === 'end' && S.shift.ready && !cur) { location.hash = '#/home'; return; }
  if (F.mode === 'start' && (cur || S.shift.due)) { location.hash = '#/home'; if (!cur) toast(t('shift.errLate'), 'warn'); return; }
  if (F.mode === 'late' && !S.shift.due) { location.hash = '#/home'; return; }
  const v = myVehicle();
  $('#sf-veh', root).textContent = F.mode === 'late' ? (S.shift.due.vehicle_label || S.shift.due.vehicle_id) : cur ? (cur.vehicle_label || cur.vehicle_id) : (v ? vehicleLabel(v) : '—');
  /* 1) a vehicle must be assigned to this courier before the shift can start */
  if (F.mode === 'start' && !(S.emp && S.emp.vehicleId && v && v.id === S.emp.vehicleId)) { F.phase = 'noVeh'; paint(); return; }
  /* one running shift per vehicle: say so before any photo is taken */
  if (F.mode === 'start' && !(await vehicleFree())) { F.phase = 'vehBusy'; paint(); return; }
  /* the Android app: the phone must be able to send location with the app closed */
  if (F.mode === 'start' && N.isApp && !N.ready(await Ready.check())) { F.phase = 'appReady'; paint(); return; }
  await checkLocation();
}
/* back from the phone settings while the readiness screen shows */
window.addEventListener('cv2:appready', () => {
  if (!F.root || F.phase !== 'appReady') return;
  if (N.ready(S.app)) checkLocation(); else paint();
});
export function unmount() {
  stopCamera(); stopWatch();
  Object.values(F.shots).forEach(s => URL.revokeObjectURL(s.url)); F.shots = {}; F.root = null;
}

async function vehicleFree() {
  try { const r = await api.vehicleFree(); return !r.ready || r.data !== false; } catch (e) { return true; }   // the server checks again on save
}

/* ---------- 2) location: no location, no shift start ---------- */
async function checkLocation() {
  F.phase = 'loc'; paint();
  try { F.pos = await loc.position(20000, 30000); }
  catch (e) {
    F.pos = null;
    if (F.mode === 'start') { F.phase = e && e.code === 'denied' || e && e.code === 'unsupported' ? 'locDenied' : 'locWeak'; paint(); return; }
  }
  startWatch();
  await startCamera();
}
/* keep the newest point while photographing, so each photo carries where it was taken */
function startWatch() {
  if (F.watch !== null || !('geolocation' in navigator)) return;
  F.watch = navigator.geolocation.watchPosition(
    p => { F.pos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0), at: Date.now() }; },
    () => {}, { enableHighAccuracy: true, maximumAge: 15000, timeout: 60000 });
}
function stopWatch() { if (F.watch !== null) { navigator.geolocation.clearWatch(F.watch); F.watch = null; } }

/* ---------- 3) live camera only (no file picker anywhere on this page) ---------- */
async function startCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { F.phase = 'camNone'; paint(); return; }
  try {
    F.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } } });
  } catch (e) { F.phase = 'camFail'; paint(); return; }
  if (!F.root) { stopCamera(); return; }
  F.phase = 'camera'; paint();
  const vid = $('#sf-video', F.root);
  if (vid) { vid.srcObject = F.stream; try { await vid.play(); } catch (e) {} }
}
function stopCamera() { if (F.stream) { F.stream.getTracks().forEach(tr => tr.stop()); F.stream = null; } }

function stampText(side, pos) {
  const where = pos ? `${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}` : '—';
  return `${sideName(side)}${F.mode === 'late' ? ' · ' + t('shift.lateTag') : ''} · ${fmtDate(today())} ${fmtTime(new Date())} · ${where} · ${S.me.empId || ''}`;
}
const toBlob = (c, q) => new Promise(r => c.toBlob(r, 'image/jpeg', q));

/* the sharpest picture the phone can give:
   - Android (Chrome): a real still photo from the camera sensor (ImageCapture.takePhoto), much sharper than a video frame
   - iPhone and the rest: the current frame of the live camera, requested at the highest resolution the camera offers */
async function grab(vid) {
  const track = F.stream && F.stream.getVideoTracks()[0];
  if (track && 'ImageCapture' in window) {
    try {
      const blob = await Promise.race([new window.ImageCapture(track).takePhoto(), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 6000))]);
      const bmp = await createImageBitmap(blob);
      if (bmp.width >= vid.videoWidth) return { src: bmp, w: bmp.width, h: bmp.height, close: () => bmp.close() };
      bmp.close();
    } catch (e) { /* fall back to the video frame */ }
  }
  return { src: vid, w: vid.videoWidth, h: vid.videoHeight, close: () => {} };
}

/* the stamp goes in its own strip UNDER the photo, so it never hides damage on the lower part of the car */
async function compress(vid, side, pos) {
  const shot = await grab(vid);
  try {
    const steps = [[CONFIG.photoMaxSide, CONFIG.photoQuality], [CONFIG.photoMaxSide, 0.84], [1920, 0.8], [1600, 0.78]];
    for (const [max, q] of steps) {
      const k = Math.min(1, max / Math.max(shot.w, shot.h));
      const w = Math.round(shot.w * k), h = Math.round(shot.h * k);
      const bar = Math.max(30, Math.round(Math.max(w, h) * 0.028));
      const c = document.createElement('canvas'); c.width = w; c.height = h + bar;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(shot.src, 0, 0, w, h);
      g.fillStyle = '#111111'; g.fillRect(0, h, w, bar);
      g.fillStyle = '#FFFFFF'; g.font = `${Math.round(bar * 0.5)}px system-ui, sans-serif`; g.textBaseline = 'middle';
      g.direction = 'ltr'; g.textAlign = 'left'; g.fillText(stampText(side, pos), Math.round(bar * 0.4), h + bar / 2);
      const blob = await toBlob(c, q);
      if (blob && (blob.size <= CONFIG.photoMaxBytes || max === 1600)) return blob;
    }
    return null;
  } finally { shot.close(); }
}
async function snap() {
  const vid = $('#sf-video', F.root); if (!vid || !vid.videoWidth || F.busy || F.snapping) return;
  const side = SIDES[F.step];
  const pos = F.pos && Date.now() - F.pos.at < 120000 ? { ...F.pos } : null;
  const btn = $('.shutter', F.root);
  F.snapping = true; if (btn) { btn.classList.add('busy'); btn.disabled = true; }
  let blob = null;
  try { blob = await compress(vid, side, pos); } finally { F.snapping = false; if (btn) { btn.classList.remove('busy'); btn.disabled = false; } }
  if (!F.root) return;
  if (!blob) { toast(t('shift.snapFail'), 'bad'); return; }
  if (F.shots[side]) URL.revokeObjectURL(F.shots[side].url);
  F.shots[side] = { blob, url: URL.createObjectURL(blob), at: new Date().toISOString(), pos };
  F.folder = null; F.done = new Set();   // new photos: a new upload folder
  const next = SIDES.findIndex(s => !F.shots[s]);
  if (next === -1) { F.phase = 'review'; stopCamera(); paint(); return; }
  F.step = next; paint(true);
}

/* ---------- 4) upload the 4 photos, then save the shift ---------- */
const ERR = { 'vehicle in use': 'shift.busyD', 'location required': 'shift.errLoc', 'no vehicle': 'shift.errVeh', 'shift already active': 'shift.errActive', 'no active shift': 'shift.errNoShift', 'late photos required': 'shift.errLate', 'no photos due': 'shift.errNotDue', 'photo not uploaded': 'shift.errPhotos', 'four photos required': 'shift.errPhotos' };
async function confirm() {
  if (F.busy) return;
  if (!online()) { toast(t('net.off'), 'warn'); return; }
  if (S.shift.ready === false) { await loadShift(); if (S.shift.ready === false) { toast(t('shift.notReady'), 'warn'); return; } }
  F.busy = true;
  const btn = $('#sf-confirm', F.root); setBusy(btn, true, t('shift.saving'));
  try {
    /* start needs a current location: take a fresh one if the last is old */
    let pos = F.pos && Date.now() - F.pos.at < 120000 ? F.pos : null;
    if (!pos) { try { pos = await loc.position(15000, 30000); } catch (e) { pos = null; } }
    if (F.mode === 'start' && !pos) { F.busy = false; setBusy(btn, false); F.phase = 'locDenied'; paint(); return; }

    /* the same folder is reused if the courier presses again after a dropped upload, so nothing is sent twice */
    F.folder = F.folder || `${S.me.empId}/${today()}/${F.mode}-${Date.now()}`;
    const vid = (F.mode === 'late' && S.shift.due && S.shift.due.vehicle_id) || (S.shift.current && S.shift.current.vehicle_id) || (myVehicle() || {}).id || '';
    let i = 0;
    for (const s of SIDES) {
      const path = `${F.folder}/${s}.jpg`;
      if (!F.done.has(path)) {
        setBusy(btn, true, t('shift.uploading', { n: ++i }));
        const meta = { emp: S.me.empId, vehicle: vid, kind: F.mode, side: s, taken_at: F.shots[s].at, lat: String(F.shots[s].pos?.lat ?? ''), lng: String(F.shots[s].pos?.lng ?? '') };
        try { await api.upload(CONFIG.shiftBucket, path, F.shots[s].blob, 'image/jpeg', meta); }
        catch (e) { await api.upload(CONFIG.shiftBucket, path, F.shots[s].blob, 'image/jpeg', meta); }   // one retry
        F.done.add(path);
      } else i++;
    }
    setBusy(btn, true, t('shift.saving'));
    const photos = SIDES.map(s => {
      const p = F.shots[s].pos;
      return { side: s, path: `${F.folder}/${s}.jpg`, at: F.shots[s].at, lat: p ? p.lat : null, lng: p ? p.lng : null, acc: p ? p.acc : null };
    });
    const r = F.mode === 'late' ? await api.shiftLatePhotos(photos) : F.mode === 'end' ? await api.shiftEnd(photos, pos) : await api.shiftStart(photos, pos);
    if (!r.ready) { toast(t('shift.notReady'), 'warn'); F.busy = false; setBusy(btn, false); return; }
    await loadShift(); loc.sync();
    toast(t({ end: 'shift.ended', late: 'shift.lateDone' }[F.mode] || 'shift.started'));
    location.hash = '#/home';
  } catch (e) {
    console.warn('shift save failed', e);
    F.busy = false; setBusy(btn, false);
    const key = ERR[(e && e.message) || ''];
    /* the 11-hour limit passed while he was photographing: the same photos are saved as late photos */
    if (key === 'shift.errNoShift' && F.mode === 'end') { await loadShift(); if (S.shift.due) { F.mode = 'late'; return confirm(); } }
    if (['shift.errActive', 'shift.errNoShift', 'shift.errLate', 'shift.errNotDue'].includes(key)) { await loadShift(); loc.sync(); toast(t(key), 'warn'); location.hash = '#/home'; return; }
    toast(t(key || 'shift.saveFail'), 'bad');
  }
}

/* ---------- drawing ---------- */
function paint(onlyCamera) {
  const r = F.root; if (!r) return;
  $('#sf-count', r).textContent = F.phase === 'review' ? t('shift.doneN') : F.phase === 'camera' ? t('shift.photoN', { n: F.step + 1 }) : '';
  $$('.steps i', r).forEach((el, i) => { el.className = F.shots[SIDES[i]] ? 'done' : (F.phase === 'camera' && i === F.step ? 'cur' : ''); });
  const body = $('#sf-body', r);
  if (F.phase === 'camera' && onlyCamera) { updateCameraParts(); return; }
  if (F.phase === 'loc') body.innerHTML = `<div class="flow-msg">${ic('pin')}<b class="t16">${esc(t('loc.checking'))}</b></div>`;
  else if (F.phase === 'noVeh') body.innerHTML = `<div class="flow-msg">${ic('car', 'big')}<b class="t18">${esc(t('shift.noVehT'))}</b><p class="t14">${esc(t('shift.noVehD'))}</p>
      <a class="btn ghost big" href="#/home">${esc(t('act.back'))}</a></div>`;
  else if (F.phase === 'vehBusy') body.innerHTML = `<div class="flow-msg">${ic('car', 'big')}<b class="t18">${esc(t('shift.busyT'))}</b><p class="t14">${esc(t('shift.busyD'))}</p>
      <button type="button" class="btn yellow big" data-act="sfRecheck">${ic('refresh')}${esc(t('act.retry'))}</button>
      <a class="btn ghost big" href="#/home">${esc(t('act.back'))}</a></div>`;
  else if (F.phase === 'locDenied' || F.phase === 'locWeak') body.innerHTML = `<div class="flow-msg">${ic('pinOff', 'big')}<b class="t18">${esc(t(F.phase === 'locWeak' ? 'loc.weakT' : 'loc.needT'))}</b>
      <p class="t14">${esc(t(F.phase === 'locWeak' ? 'loc.weakD' : 'loc.needD'))}</p>
      ${F.phase === 'locDenied' ? `<ol class="how">${['loc.how1', 'loc.how2', 'loc.how3'].map(k => `<li>${esc(t(k))}</li>`).join('')}</ol>` : ''}
      <button type="button" class="btn yellow big" data-act="sfRetryLoc">${ic('refresh')}${esc(t('act.retry'))}</button></div>`;
  else if (F.phase === 'appReady') body.innerHTML = `<div class="stack14">${Ready.readyHTML(S.app)}<a class="btn ghost big" href="#/home">${esc(t('act.back'))}</a></div>`;
  else if (F.phase === 'camFail' || F.phase === 'camNone') body.innerHTML = `<div class="flow-msg">${ic('camera', 'big')}<b class="t16">${esc(t(F.phase === 'camNone' ? 'shift.camNone' : 'shift.camFail'))}</b>
      <button type="button" class="btn yellow big" data-act="sfRetryCam">${ic('refresh')}${esc(t('act.retry'))}</button></div>`;
  else if (F.phase === 'camera') {
    body.innerHTML = `<div class="finder">
        <video id="sf-video" playsinline muted autoplay></video>
        <div class="frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        <span class="finder-tag" id="sf-side"></span>
        <span class="finder-hint">${esc(t('shift.frame'))}</span>
      </div>
      <div class="finder-foot">
        <div class="thumbs" id="sf-thumbs"></div>
        <button type="button" class="shutter" data-act="sfSnap" aria-label="${esc(t('shift.snap'))}"><span></span></button>
        <span class="mut t12 center">${esc(t('shift.noUpload'))}</span>
      </div>`;
    updateCameraParts();
    if (F.stream) { const vid = $('#sf-video', r); vid.srcObject = F.stream; vid.play().catch(() => {}); }
  } else if (F.phase === 'review') {
    body.innerHTML = `<div class="review stack14">
        <div class="flow-msg slim"><span class="okdot">${ic('check')}</span><b class="t18">${esc(t('shift.reviewT'))}</b><span class="mut t13">${esc(t('shift.reviewD'))}</span></div>
        <div class="grid2">${SIDES.map(s => `<figure class="shot"><img src="${F.shots[s].url}" alt="${esc(sideName(s))}"><figcaption>${esc(sideName(s))} · ${Math.max(1, Math.round(F.shots[s].blob.size / 1024))} KB</figcaption></figure>`).join('')}</div>
        <button type="button" class="btn ${F.mode === 'end' ? 'dark' : 'yellow'} big" id="sf-confirm" data-act="sfConfirm">${esc(t({ end: 'shift.confirmEnd', late: 'shift.confirmLate' }[F.mode] || 'shift.confirmStart'))}</button>
        <button type="button" class="btn ghost" data-act="sfRestart">${esc(t('shift.retake'))}</button>
      </div>`;
  }
}
function updateCameraParts() {
  const r = F.root; const tag = $('#sf-side', r); if (tag) tag.textContent = t('shift.shoot', { s: sideName(SIDES[F.step]) });
  const th = $('#sf-thumbs', r);
  if (th) th.innerHTML = SIDES.map((s, i) => `<button type="button" class="thumb ${i === F.step ? 'cur' : ''} ${F.shots[s] ? 'done' : ''}" data-act="sfPick" data-i="${i}">
      ${F.shots[s] ? `<img src="${F.shots[s].url}" alt="">` : ''}<span>${esc(sideName(s))}</span></button>`).join('');
}

export const actions = {
  sfSnap: () => snap(),
  sfPick: d => { F.step = Number(d.i) || 0; paint(true); },
  sfConfirm: () => confirm(),
  sfRestart: async () => { Object.values(F.shots).forEach(s => URL.revokeObjectURL(s.url)); F.shots = {}; F.step = 0; F.folder = null; F.done = new Set(); await startCamera(); },
  sfRetryLoc: () => checkLocation(),
  sfRecheck: async () => { F.phase = 'loc'; paint(); if (await vehicleFree()) await checkLocation(); else { F.phase = 'vehBusy'; paint(); } },
  sfRetryCam: () => startCamera()
};
