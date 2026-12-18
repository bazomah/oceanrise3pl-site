/* accidents (fleet phase 2).
   Courier: safety first, where the damage is and how bad, how it happened, four photos, location, send.
   Technician: on the way, arrived, then reviews the description (the courier shows the approved text to the
   traffic police or Najm), writes the technical state and refers the case to the fleet manager and HR. */
import { S, myVehicle, vehicleLabel } from '../core/store.js';
import * as api from '../core/api.js';
import * as loc from '../core/location.js';
import * as photo from '../core/photo.js';
import { t, fmtDate, fmtTime } from '../core/i18n.js';
import { $, esc } from '../core/util.js';
import { ic, chip, toast, openSheet, closeSheet, setBusy } from '../core/ui.js';
import '../core/i18n-fleet.js';

export const ZONES = ['front', 'back', 'right', 'left', 'roof'];
export const HOWS = ['rear', 'front', 'side', 'junction', 'object', 'reversing', 'parked', 'other'];
const SIDES = ['front', 'back', 'right', 'left'];
const kv = (k, v) => `<div class="kv"><span class="mut">${esc(k)}</span><b dir="auto">${esc(v)}</b></div>`;
const tel = (n, label, cls = '') => `<a class="btn ${cls}" href="tel:${n}">${ic('phone')}${esc(label)} <span dir="ltr">${n}</span></a>`;

/* emergency and Najm numbers (my.gov.sa list: ambulance 997, unified 911, traffic 993; Najm 199033, WhatsApp 920000560) */
export const helpHTML = injury => injury
  ? `<div class="note y">${ic('alert')}<span>${esc(t('ac.injuryHelp'))}</span></div><div class="row wrap gap8">${tel('997', t('ac.ambulance'), 'yellow')}${tel('911', t('ac.unified'))}${tel('993', t('ac.traffic'))}</div>`
  : `<div class="note">${ic('info')}<span>${esc(t('ac.safeHelp'))}</span></div><div class="row wrap gap8">${tel('199033', t('ac.najm'), 'yellow')}<a class="btn" href="https://wa.me/966920000560" target="_blank" rel="noopener">${esc(t('ac.najmWa'))} <span dir="ltr">920000560</span></a>${tel('993', t('ac.traffic'))}</div>`;

/* top view of the vehicle: tap the damaged parts (the vehicle's own right and left) */
function carSVG(sel) {
  const on = z => (sel.includes(z) ? 'on' : '');
  return `<svg class="carmap" viewBox="0 0 220 300" role="group" aria-label="${esc(t('ac.zones'))}">
    <rect class="z ${on('front')}" data-z="front" x="40" y="10" width="140" height="62" rx="26" tabindex="0" role="checkbox" aria-checked="${sel.includes('front')}" aria-label="${esc(t('ac.z.front'))}"/>
    <rect class="z ${on('back')}" data-z="back" x="40" y="228" width="140" height="62" rx="26" tabindex="0" role="checkbox" aria-checked="${sel.includes('back')}" aria-label="${esc(t('ac.z.back'))}"/>
    <rect class="z ${on('left')}" data-z="left" x="10" y="78" width="38" height="144" rx="14" tabindex="0" role="checkbox" aria-checked="${sel.includes('left')}" aria-label="${esc(t('ac.z.left'))}"/>
    <rect class="z ${on('right')}" data-z="right" x="172" y="78" width="38" height="144" rx="14" tabindex="0" role="checkbox" aria-checked="${sel.includes('right')}" aria-label="${esc(t('ac.z.right'))}"/>
    <rect class="z ${on('roof')}" data-z="roof" x="56" y="78" width="108" height="144" rx="18" tabindex="0" role="checkbox" aria-checked="${sel.includes('roof')}" aria-label="${esc(t('ac.z.roof'))}"/>
    <text x="110" y="46">${esc(t('ac.z.front'))}</text><text x="110" y="264">${esc(t('ac.z.back'))}</text><text x="110" y="154">${esc(t('ac.z.roof'))}</text>
    <text x="29" y="154" transform="rotate(-90 29 154)">${esc(t('ac.z.left'))}</text><text x="191" y="154" transform="rotate(90 191 154)">${esc(t('ac.z.right'))}</text>
  </svg>`;
}

/* ---------- the courier's report, step by step ---------- */
let W = null;
export function openAccident() {
  const v = myVehicle();
  W = { step: 1, injury: null, injuryNote: '', zones: [], severity: '', drivable: true, how: '', parties: 2, otherPlate: '', desc: '', descTouched: false,
    vehicleId: v ? v.id : '', plate: '', shots: {}, extra: [], pos: null, posTried: false };
  openSheet({ title: t('ac.title'), body: '<div id="acw"></div>', onOpen: root => { paint(root); getPos(); }, onClose: () => { cleanup(); } });
}
function cleanup() { if (!W) return; Object.values(W.shots).forEach(x => URL.revokeObjectURL(x.u)); W.extra.forEach(x => URL.revokeObjectURL(x.u)); W = null; }
async function getPos() {
  if (!W) return;
  const last = S.loc.last;
  if (last && Date.now() - last.at < 120000) W.pos = last;
  else { try { W.pos = await loc.position(20000, 60000); } catch (e) { W.pos = null; } }
  if (W) { W.posTried = true; const r = document.getElementById('sheet'); if (r && W.step === 5) paint(r); }
}
const steps = () => `<ol class="wsteps" aria-label="${esc(t('ac.title'))}">${[1, 2, 3, 4, 5].map(n => `<li class="${n < W.step ? 'done' : n === W.step ? 'on' : ''}"><span>${n}</span></li>`).join('')}</ol>`;
const nav = (next, back = true) => `<div class="wnav">${back ? `<button type="button" class="btn ghost" data-act="acBack">${esc(t('act.back'))}</button>` : ''}<button type="button" class="btn yellow big grow" data-act="acNext">${esc(next)}</button></div>`;

function paint(root) {
  const box = $('#acw', root); if (!box || !W) return;
  let h = steps();
  if (W.step === 1) {
    h += `<h3 class="t16">${esc(t('ac.s1'))}</h3><p class="mut t13">${esc(t('ac.s1d'))}</p>
      <div class="pills">${[['yes', t('ac.injYes')], ['no', t('ac.injNo')]].map(([k, l]) => `<label class="pill"><input type="radio" name="inj" value="${k}" ${W.injury === (k === 'yes') ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>
      ${W.injury === null ? '' : helpHTML(W.injury)}
      ${W.injury ? `<div class="fld"><label for="ac-injn">${esc(t('ac.injNote'))}</label><input class="in" id="ac-injn" maxlength="300" value="${esc(W.injuryNote)}" dir="auto"></div>` : ''}
      <p class="err" id="ac-err" role="alert"></p>${nav(t('act.next'), false)}`;
  } else if (W.step === 2) {
    h += `<h3 class="t16">${esc(t('ac.s2'))}</h3><p class="mut t13">${esc(t('ac.s2d'))}</p>${carSVG(W.zones)}
      <fieldset class="fld"><legend>${esc(t('ac.sev'))}</legend><div class="stack8">${['light', 'medium', 'severe'].map(k => `<label class="choice"><input type="radio" name="sev" value="${k}" ${W.severity === k ? 'checked' : ''}><span><b>${esc(t('ac.sev.' + k))}</b><small class="mut">${esc(t('ac.sev.' + k + 'D'))}</small></span></label>`).join('')}</div></fieldset>
      <fieldset class="fld"><legend>${esc(t('ac.drivable'))}</legend><div class="pills"><label class="pill"><input type="radio" name="drv" value="1" ${W.drivable ? 'checked' : ''}><span>${esc(t('ac.drvYes'))}</span></label><label class="pill"><input type="radio" name="drv" value="0" ${W.drivable ? '' : 'checked'}><span>${esc(t('ac.drvNo'))}</span></label></div></fieldset>
      <p class="err" id="ac-err" role="alert"></p>${nav(t('act.next'))}`;
  } else if (W.step === 3) {
    h += `<h3 class="t16">${esc(t('ac.s3'))}</h3>
      <fieldset class="fld"><legend>${esc(t('ac.how'))}</legend><div class="pills">${HOWS.map(k => `<label class="pill"><input type="radio" name="how" value="${k}" ${W.how === k ? 'checked' : ''}><span>${esc(t('ac.how.' + k))}</span></label>`).join('')}</div></fieldset>
      <div class="grid2"><div class="fld"><label for="ac-par">${esc(t('ac.parties'))}</label><select class="in" id="ac-par">${[1, 2, 3, 4].map(n => `<option value="${n}" ${W.parties === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <div class="fld"><label for="ac-op">${esc(t('ac.otherPlate'))}</label><input class="in" id="ac-op" maxlength="30" value="${esc(W.otherPlate)}" dir="auto"></div></div>
      <div class="fld"><label for="ac-veh">${esc(t('f.vehicle'))}</label><select class="in" id="ac-veh">${S.vehicles.map(x => `<option value="${esc(x.id)}" ${W.vehicleId === x.id ? 'selected' : ''}>${esc(vehicleLabel(x))}</option>`).join('')}<option value="" ${W.vehicleId ? '' : 'selected'}>${esc(t('f.otherVehicle'))}</option></select></div>
      <div class="fld" id="ac-plate-f" ${W.vehicleId ? 'hidden' : ''}><label for="ac-plate">${esc(t('f.plate'))}</label><input class="in" id="ac-plate" maxlength="20" value="${esc(W.plate)}" dir="auto"></div>
      <div class="fld"><label for="ac-desc">${esc(t('ac.desc'))}</label><textarea class="in" id="ac-desc" rows="4" maxlength="1500" dir="auto">${esc(W.desc)}</textarea><small class="mut">${esc(t('ac.descH'))}</small></div>
      <p class="err" id="ac-err" role="alert"></p>${nav(t('act.next'))}`;
  } else if (W.step === 4) {
    h += `<h3 class="t16">${esc(t('ac.s4'))}</h3><p class="mut t13">${esc(t('ac.s4d'))}</p>
      <div class="sides">${SIDES.map(sd => `<label class="side ${W.shots[sd] ? 'ok' : ''}"><input type="file" accept="image/*" capture="environment" hidden data-side="${sd}"><span class="side-img">${W.shots[sd] ? `<img src="${esc(W.shots[sd].u)}" alt="">` : ''}</span><b>${esc(t('in.' + sd))}</b></label>`).join('')}</div>
      <div class="fld"><span class="lbl">${esc(t('ac.extra'))}</span><div class="thumbs">${W.extra.map((x, i) => `<span class="thumb"><img src="${esc(x.u)}" alt=""><button type="button" class="thumb-x" data-act="acXdel" data-i="${i}" aria-label="${esc(t('act.close'))}">${ic('x')}</button></span>`).join('')}</div>
        ${W.extra.length < 4 ? `<label class="filepick">${ic('camera')}<span>${esc(t('flt.addPhoto'))}</span><input id="ac-x" type="file" accept="image/*" capture="environment" hidden></label>` : ''}</div>
      <p class="err" id="ac-err" role="alert"></p>${nav(t('act.next'))}`;
  } else {
    h += `<h3 class="t16">${esc(t('ac.s5'))}</h3>
      <div class="kvs">${kv(t('ac.injury'), W.injury ? t('ac.injYes') : t('ac.injNo'))}${kv(t('ac.zones'), W.zones.map(z => t('ac.z.' + z)).join('، '))}${kv(t('ac.sev'), t('ac.sev.' + W.severity))}
        ${kv(t('ac.drivable'), W.drivable ? t('ac.drvYes') : t('ac.drvNo'))}${kv(t('ac.how'), t('ac.how.' + W.how))}${kv(t('f.vehicle'), (S.vehicles.find(x => x.id === W.vehicleId) ? vehicleLabel(S.vehicles.find(x => x.id === W.vehicleId)) : W.plate) || '—')}${kv(t('ac.desc'), W.desc)}</div>
      <div class="note ${W.pos ? '' : 'y'}">${ic(W.pos ? 'pin' : 'pinOff')}<span class="grow">${esc(W.pos ? t('flt.locOk', { m: W.pos.acc || '—' }) : W.posTried ? t('flt.locNo') : t('flt.locGetting'))}</span>${!W.pos && W.posTried ? `<button type="button" class="btn sm" data-act="acLoc">${esc(t('flt.locRetry'))}</button>` : ''}</div>
      <p class="err" id="ac-err" role="alert"></p>${nav(t('ac.send'))}`;
  }
  box.innerHTML = h;
  root.querySelector('.sheet-body').scrollTop = 0;
  bind(root);
}
function bind(root) {
  const box = $('#acw', root);
  box.querySelectorAll('input[name=inj]').forEach(i => i.addEventListener('change', () => { W.injury = i.value === 'yes'; paint(root); }));
  box.querySelectorAll('.carmap .z').forEach(z => {
    const tog = () => { const k = z.dataset.z; W.zones = W.zones.includes(k) ? W.zones.filter(x => x !== k) : [...W.zones, k]; paint(root); };
    z.addEventListener('click', tog); z.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(); } });
  });
  box.querySelectorAll('input[name=how]').forEach(i => i.addEventListener('change', () => {
    W.how = i.value; const d = $('#ac-desc', root);
    /* a first sentence to start from, written by the system; the courier edits it */
    if (d && (!d.value.trim() || !W.descTouched)) { d.value = t('ac.tpl.' + W.how); W.desc = d.value; }
  }));
  const d = $('#ac-desc', root); if (d) d.addEventListener('input', () => { W.descTouched = true; W.desc = d.value; });
  const veh = $('#ac-veh', root); if (veh) veh.addEventListener('change', () => { $('#ac-plate-f', root).hidden = !!veh.value; });
  box.querySelectorAll('input[type=file][data-side]').forEach(i => i.addEventListener('change', () => {
    const f = i.files[0]; if (!f) return; if (W.shots[i.dataset.side]) URL.revokeObjectURL(W.shots[i.dataset.side].u);
    W.shots[i.dataset.side] = { f, u: URL.createObjectURL(f) }; paint(root);
  }));
  const x = $('#ac-x', root); if (x) x.addEventListener('change', () => { for (const f of x.files) if (W.extra.length < 4) W.extra.push({ f, u: URL.createObjectURL(f) }); paint(root); });
}
function collect(root) {
  if (W.step === 1) { const n = $('#ac-injn', root); if (n) W.injuryNote = n.value.trim(); }
  if (W.step === 2) { const s = $('input[name=sev]:checked', root); W.severity = s ? s.value : ''; W.drivable = ($('input[name=drv]:checked', root) || {}).value !== '0'; }
  if (W.step === 3) {
    W.parties = Number($('#ac-par', root).value) || 1; W.otherPlate = $('#ac-op', root).value.trim();
    W.vehicleId = $('#ac-veh', root).value; W.plate = ($('#ac-plate', root) || { value: '' }).value.trim(); W.desc = $('#ac-desc', root).value.trim();
  }
}
function check() {
  if (W.step === 1 && W.injury === null) return t('ac.err.injury');
  if (W.step === 2 && !W.zones.length) return t('ac.err.zones');
  if (W.step === 2 && !W.severity) return t('ac.err.sev');
  if (W.step === 3 && !W.how) return t('ac.err.how');
  if (W.step === 3 && !W.vehicleId && !W.plate) return t('err.vehOrPlate');
  if (W.step === 3 && !W.desc) return t('ac.err.desc');
  if (W.step === 4 && SIDES.some(s => !W.shots[s])) return t('in.need4');
  return '';
}
async function next() {
  const root = document.getElementById('sheet'); if (!root || !W) return;
  collect(root);
  const e = check(); if (e) { $('#ac-err', root).textContent = e; return; }
  if (W.step < 5) { W.step++; paint(root); return; }
  const btn = $('[data-act=acNext]', root); setBusy(btn, true, t('req.uploading'));
  try {
    const photos = []; for (const s of SIDES) photos.push(await photo.store(W.shots[s].f, { side: s }));
    const extra = []; for (const x of W.extra) extra.push(await photo.store(x.f));
    const p = W.pos;
    const r = await api.accidentReport({ vehicleId: W.vehicleId, plate: W.plate, injury: W.injury, injuryNote: W.injuryNote, zones: W.zones, severity: W.severity, drivable: W.drivable,
      how: W.how, parties: W.parties, otherPlate: W.otherPlate, desc: W.desc, photos, extra, lat: p?.lat ?? null, lng: p?.lng ?? null, acc: p?.acc ?? null });
    if (!r.ready) throw { code: 'missing' };
    S.maint.unshift(r.data);
    closeSheet(true); cleanup(); toast(t('ac.sent'));
    location.hash = '#/requests'; window.dispatchEvent(new Event('cv2:render'));
    /* open it once the page has changed (the route change closes any open sheet) */
    setTimeout(() => accidentDetail(r.data.id), 150);
  } catch (x) {
    console.warn('accident report failed', x); setBusy(btn, false);
    $('#ac-err', root).textContent = t(x && x.code === 'missing' ? 'ac.err.notReady' : x && x.code === '42501' ? 'err.denied' : 'err.save');
  }
}

/* ---------- how an accident reads ---------- */
export const accStage = m => (m.status === 'closed' ? 'closed' : m.stage || 'new');
export const accLabel = m => t('stg.' + accStage(m));
export function accRows(m) {
  const r = [kv(t('ac.injury'), m.injury ? t('ac.injYes') : t('ac.injNo'))];
  if (m.damage) r.push(kv(t('ac.zones'), (m.damage.zones || []).map(z => t('ac.z.' + z)).join('، ')), kv(t('ac.sev'), t('ac.sev.' + m.damage.severity)), kv(t('ac.drivable'), m.damage.drivable ? t('ac.drvYes') : t('ac.drvNo')));
  if (m.how) { r.push(kv(t('ac.how'), t('ac.how.' + m.how.type))); if (m.how.otherPlate) r.push(kv(t('ac.otherPlate'), m.how.otherPlate)); }
  return r.join('');
}
const photosHTML = list => {
  const ph = (list || []).filter(f => f.path);
  return ph.length ? `<div class="thumbs">${ph.map(f => `<a class="thumb" data-act="openPhoto" data-path="${esc(f.path)}" href="#"><img data-path="${esc(f.path)}" alt="">${f.side ? `<span>${esc(t('in.' + f.side))}</span>` : ''}</a>`).join('')}</div>` : '';
};
const track = m => (Array.isArray(m.timeline) && m.timeline.length ? `<div><h3 class="t14">${esc(t('md.track'))}</h3><ol class="flow">${m.timeline.map(e => `<li class="done"><span class="dot"></span><span class="grow">${esc(t('ev.' + e.ev))}</span><span class="mut t12">${esc(e.at ? fmtDate(String(e.at).slice(0, 10)) + ' · ' + fmtTime(e.at) : '')}</span></li>`).join('')}</ol></div>` : '');

/* the courier's view: the approved description first, ready to show */
export function accidentDetail(id) {
  const m = S.maint.find(x => x.id === id); if (!m) return;
  const tri = m.tri;
  openSheet({
    title: `${t('kind.accident')} · ${m.id}`,
    body: `<div class="stack14">
      ${tri && tri.corrected ? `<section class="approved"><h3 class="t14">${ic('check')}${esc(t('ac.approved'))}</h3><p class="mut t12">${esc(t('ac.approvedD'))}</p><p class="t16 big-text" dir="auto">${esc(tri.corrected)}</p>
        <button type="button" class="btn sm" data-act="acCopy" data-id="${esc(m.id)}">${ic('copy')}${esc(t('ac.copy'))}</button></section>`
        : `<div class="note">${ic('clock')}<span>${esc(t('ac.waitTech'))}</span></div>`}
      <div class="kvs">${kv(t('rd.status'), accLabel(m))}${kv(t('rd.date'), fmtDate(m.opened))}${kv(t('f.vehicle'), m.plate || m.vehicleId || '—')}${accRows(m)}${kv(t('ac.myDesc'), m.desc || '—')}
        ${m.tech && m.tech.name ? kv(t('md.tech'), m.tech.name) : ''}${tri ? kv(t('md.notes'), tri.notes || '—') : ''}</div>
      ${accStage(m) === 'closed' ? '' : helpHTML(!!m.injury)}
      ${photosHTML([...(m.photos || []), ...(m.extra || [])])}${track(m)}</div>`,
    onOpen: root => photo.fill(root)
  });
}

/* ---------- the technician's review and referral ---------- */
export function techTriage(m, done) {
  const shots = [];
  openSheet({
    title: `${t('ac.tri')} · ${m.id}`,
    body: `<form id="tri" class="stack14" novalidate>
      <div class="kvs">${accRows(m)}</div>
      <div class="fld"><span class="lbl">${esc(t('ac.courierDesc'))}</span><p class="t14 quote" dir="auto">${esc(m.desc || '—')}</p></div>
      <div class="fld"><label for="tri-c">${esc(t('ac.corrected'))}</label><textarea class="in" id="tri-c" rows="5" maxlength="1500" dir="auto">${esc(m.desc || '')}</textarea><small class="mut">${esc(t('ac.correctedH'))}</small></div>
      <fieldset class="fld"><legend>${esc(t('ac.drivable'))}</legend><div class="pills"><label class="pill"><input type="radio" name="drv" value="1" ${m.damage && m.damage.drivable === false ? '' : 'checked'}><span>${esc(t('ac.drvYes'))}</span></label><label class="pill"><input type="radio" name="drv" value="0" ${m.damage && m.damage.drivable === false ? 'checked' : ''}><span>${esc(t('ac.drvNo'))}</span></label></div></fieldset>
      <fieldset class="fld"><legend>${esc(t('ac.tow'))}</legend><div class="pills"><label class="pill"><input type="radio" name="tow" value="0" checked><span>${esc(t('ac.towNo'))}</span></label><label class="pill"><input type="radio" name="tow" value="1"><span>${esc(t('ac.towYes'))}</span></label></div></fieldset>
      <div class="fld"><label for="tri-n">${esc(t('in.notes'))}</label><textarea class="in" id="tri-n" rows="3" maxlength="1000" placeholder="${esc(t('ac.notesPh'))}"></textarea></div>
      <div class="fld"><span class="lbl">${esc(t('flt.photos'))}</span><div class="thumbs" id="tri-ph"></div><label class="filepick">${ic('camera')}<span>${esc(t('flt.addPhoto'))}</span><input id="tri-f" type="file" accept="image/*" capture="environment" hidden></label></div>
      <p class="err" id="tri-err" role="alert"></p></form>`,
    foot: `<button type="submit" form="tri" class="btn yellow big">${esc(t('ac.refer'))}</button>`,
    onOpen: root => {
      photo.fill(root);
      const fin = $('#tri-f', root);
      fin.addEventListener('change', () => { for (const f of fin.files) if (shots.length < 4) shots.push({ f, u: URL.createObjectURL(f) }); fin.value = ''; $('#tri-ph', root).innerHTML = shots.map(x => `<span class="thumb"><img src="${esc(x.u)}" alt=""></span>`).join(''); fin.closest('label').hidden = shots.length >= 4; });
      $('#tri', root).addEventListener('submit', async e => {
        e.preventDefault();
        const err = s => { $('#tri-err', root).textContent = s; };
        const corrected = $('#tri-c', root).value.trim(), notes = $('#tri-n', root).value.trim();
        if (!corrected) return err(t('ac.err.corrected'));
        if (!notes) return err(t('ac.err.notes'));
        const btn = $('.sheet-foot .btn', root.closest('#sheet') || document); setBusy(btn, true, shots.length ? t('req.uploading') : '…');
        try {
          const photos = []; for (const x of shots) photos.push(await photo.store(x.f));
          const r = await api.accTriage(m.id, { corrected, notes, photos, drivable: $('input[name=drv]:checked', root).value === '1', tow: $('input[name=tow]:checked', root).value === '1' });
          if (!r.ready) throw { code: 'missing' };
          shots.forEach(x => URL.revokeObjectURL(x.u));
          closeSheet(true); toast(t('ac.referred')); done(r.data);
        } catch (x) { console.warn('triage failed', x); setBusy(btn, false); err(t(/taken/.test(String(x && x.message)) ? 'tk.taken' : x && x.code === '42501' ? 'err.denied' : 'err.save')); }
      });
    }
  });
}

export const actions = {
  newAccident: () => openAccident(),
  acNext: () => next(),
  acBack: () => { const root = document.getElementById('sheet'); if (!root || !W) return; collect(root); W.step = Math.max(1, W.step - 1); paint(root); },
  acXdel: d => { const root = document.getElementById('sheet'); if (!W) return; const x = W.extra.splice(Number(d.i), 1)[0]; if (x) URL.revokeObjectURL(x.u); paint(root); },
  acLoc: () => { if (!W) return; W.posTried = false; const r = document.getElementById('sheet'); if (r) paint(r); getPos(); },
  acDetail: d => accidentDetail(d.id),
  acCopy: async d => { const m = S.maint.find(x => x.id === d.id); if (!m || !m.tri) return; try { await navigator.clipboard.writeText(m.tri.corrected); toast(t('ac.copied')); } catch (e) { toast(t('err.save'), 'bad'); } }
};
