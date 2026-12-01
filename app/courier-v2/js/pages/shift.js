/* الشفت: تصوير السيارة من 4 جهات بالكاميرا فقط (بدون رفع من المعرض) مع إطار يحدد المسافة.
   This page owns its DOM while open (the camera stream must survive), so the app never re-renders it in the background. */
import { CONFIG } from '../config.js';
import { S, myVehicle, loadShift } from '../core/store.js';
import * as api from '../core/api.js';
import * as loc from '../core/location.js';
import { t, fmtDate, fmtTime } from '../core/i18n.js';
import { $, $$, esc, today } from '../core/util.js';
import { ic, toast, setBusy } from '../core/ui.js';

const SIDES = ['front', 'right', 'back', 'left'];
const F = { mode: 'start', phase: 'loc', step: 0, shots: {}, pos: null, stream: null, root: null, busy: false };

const modeTitle = () => t(F.mode === 'end' ? 'shift.endT' : 'shift.startT');
const sideName = s => t('side.' + s);

export function render(params) {
  F.mode = params.get('m') === 'end' ? 'end' : 'start';
  return `<div class="shift-flow">
    <header class="flow-head">
      <a class="icon-btn" href="#/home" aria-label="${esc(t('act.close'))}">${ic('x')}</a>
      <div class="grow"><b class="t17">${esc(modeTitle())}</b><span class="mut t12" id="sf-count"></span></div>
      <span class="chip" dir="ltr" id="sf-veh"></span>
    </header>
    <div class="steps" aria-hidden="true">${SIDES.map(s => `<i data-side="${s}"></i>`).join('')}</div>
    <div id="sf-body" class="flow-body"></div>
  </div>`;
}

export async function mount(root) {
  F.root = root; F.step = 0; F.shots = {}; F.pos = null; F.busy = false;
  const v = myVehicle();
  $('#sf-veh', root).textContent = (S.shift.current && (S.shift.current.vehicle_label || S.shift.current.vehicle_id)) || (v ? (v.plate || v.id) : '—');
  if (F.mode === 'end' && !S.shift.current && S.shift.ready) { location.hash = '#/home'; return; }
  await checkLocation();
}
export function unmount() { stopCamera(); Object.values(F.shots).forEach(s => URL.revokeObjectURL(s.url)); F.shots = {}; F.root = null; }

/* ---------- 1) location first: no location, no shift start ---------- */
async function checkLocation() {
  F.phase = 'loc'; paint();
  try { F.pos = await loc.position(); }
  catch (e) {
    F.pos = null;
    if (F.mode === 'start') { F.phase = 'locDenied'; paint(); return; }
  }
  await startCamera();
}

/* ---------- 2) live camera only ---------- */
async function startCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { F.phase = 'camNone'; paint(); return; }
  try {
    F.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
  } catch (e) { F.phase = 'camFail'; paint(); return; }
  F.phase = 'camera'; paint();
  const vid = $('#sf-video', F.root);
  if (vid) { vid.srcObject = F.stream; try { await vid.play(); } catch (e) {} }
}
function stopCamera() { if (F.stream) { F.stream.getTracks().forEach(tr => tr.stop()); F.stream = null; } }

function stampText(side) {
  const d = new Date();
  const where = F.pos ? `${F.pos.lat.toFixed(5)}, ${F.pos.lng.toFixed(5)}` : '—';
  return `${sideName(side)} · ${fmtDate(today())} ${fmtTime(d)} · ${where} · ${S.me.empId || ''}`;
}
async function snap() {
  const vid = $('#sf-video', F.root); if (!vid || !vid.videoWidth) return;
  const side = SIDES[F.step];
  const k = Math.min(1, 1280 / Math.max(vid.videoWidth, vid.videoHeight));
  const w = Math.round(vid.videoWidth * k), h = Math.round(vid.videoHeight * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.drawImage(vid, 0, 0, w, h);
  const bar = Math.max(28, Math.round(h * 0.05));
  g.fillStyle = 'rgba(0,0,0,0.62)'; g.fillRect(0, h - bar, w, bar);
  g.fillStyle = '#FFFFFF'; g.font = `${Math.round(bar * 0.5)}px system-ui, sans-serif`; g.textBaseline = 'middle';
  g.direction = 'ltr'; g.textAlign = 'left'; g.fillText(stampText(side), Math.round(bar * 0.4), h - bar / 2);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.72));
  if (!blob) return;
  if (F.shots[side]) URL.revokeObjectURL(F.shots[side].url);
  F.shots[side] = { blob, url: URL.createObjectURL(blob), at: new Date().toISOString() };
  const next = SIDES.findIndex(s => !F.shots[s]);
  if (next === -1) { F.phase = 'review'; stopCamera(); paint(); return; }
  F.step = next; paint(true);
}

/* ---------- 3) save ---------- */
async function confirm() {
  if (F.busy) return;
  await loadShift();
  if (S.shift.ready === false) { toast(t('shift.notReady'), 'warn'); return; }
  F.busy = true;
  const btn = $('#sf-confirm', F.root); setBusy(btn, true, t('shift.saving'));
  try {
    const folder = `${S.me.empId || S.me.uid}/${today()}/${F.mode}-${Date.now()}`;
    const paths = [];
    for (const s of SIDES) paths.push(await api.upload(CONFIG.shiftBucket, `${folder}/${s}.jpg`, F.shots[s].blob, 'image/jpeg'));
    const photos = SIDES.map((s, i) => ({ side: s, path: paths[i], at: F.shots[s].at }));
    const v = myVehicle();
    const r = F.mode === 'end' ? await api.shiftEnd(photos, F.pos) : await api.shiftStart(v ? v.id : '', photos, F.pos);
    if (!r.ready) { toast(t('shift.notReady'), 'warn'); F.busy = false; setBusy(btn, false); return; }
    await loadShift(); loc.sync();
    toast(t(F.mode === 'end' ? 'shift.ended' : 'shift.started'));
    location.hash = '#/home';
  } catch (e) {
    console.warn('shift save failed', e);
    F.busy = false; setBusy(btn, false); toast(t('shift.saveFail'), 'bad');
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
  else if (F.phase === 'locDenied') body.innerHTML = `<div class="flow-msg">${ic('pinOff', 'big')}<b class="t18">${esc(t('loc.needT'))}</b><p class="t14">${esc(t('loc.needD'))}</p>
      <ol class="how">${['loc.how1', 'loc.how2', 'loc.how3'].map(k => `<li>${esc(t(k))}</li>`).join('')}</ol>
      <button type="button" class="btn yellow big" data-act="sfRetryLoc">${ic('refresh')}${esc(t('act.retry'))}</button></div>`;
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
        <div class="grid2">${SIDES.map(s => `<figure class="shot"><img src="${F.shots[s].url}" alt="${esc(sideName(s))}"><figcaption>${esc(sideName(s))}</figcaption></figure>`).join('')}</div>
        <button type="button" class="btn ${F.mode === 'end' ? 'dark' : 'yellow'} big" id="sf-confirm" data-act="sfConfirm">${esc(t(F.mode === 'end' ? 'shift.confirmEnd' : 'shift.confirmStart'))}</button>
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
  sfRestart: async () => { Object.values(F.shots).forEach(s => URL.revokeObjectURL(s.url)); F.shots = {}; F.step = 0; await startCamera(); },
  sfRetryLoc: () => checkLocation(),
  sfRetryCam: () => startCamera()
};
