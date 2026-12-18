/* the courier reports a road breakdown or a mechanical fault; the report goes straight to the technicians.
   Also: how a maintenance report is shown (its progress), shared by the courier and the technician. */
import { S, myVehicle, vehicleLabel } from '../core/store.js';
import * as api from '../core/api.js';
import * as loc from '../core/location.js';
import * as photo from '../core/photo.js';
import { t, fmtDate, fmtTime } from '../core/i18n.js';
import { $, esc, today } from '../core/util.js';
import { ic, chip, toast, openSheet, closeSheet, setBusy } from '../core/ui.js';
import '../core/i18n-fleet.js';
import { accidentDetail } from './accident.js';

export const CATS = {
  breakdown: ['no_start', 'battery', 'tire', 'overheat', 'fuel', 'other'],
  mechanical: ['engine', 'brakes', 'ac', 'electrical', 'noise', 'leak', 'other']
};
const MAX_PHOTOS = 4;

/* ---------- how a report reads ---------- */
export const kindOf = m => (['breakdown', 'mechanical', 'service', 'accident'].includes(m.kind) ? m.kind : 'old');
export function stageOf(m) {
  if (m.kind === 'accident') return m.status === 'closed' ? 'closed' : m.stage || 'new';
  if (m.status === 'closed') return 'done';
  if (m.status === 'declined') return 'declined';
  return m.stage || (m.status === 'requested' ? 'new' : 'work');
}
export function stageLabel(m) {
  const s = stageOf(m);
  if (s === 'declined') return t('mst.declined');
  if (kindOf(m) === 'old' && s !== 'done') return t('mst.' + m.status);
  return t('stg.' + s);
}
export const stageTone = m => { const s = stageOf(m); return s === 'done' || s === 'closed' ? 'ok' : s === 'declined' ? 'bad' : s === 'tow' || s === 'part' ? 'bad' : 'warn'; };

const kv = (k, v) => `<div class="kv"><span class="mut">${esc(k)}</span><b dir="auto">${esc(v)}</b></div>`;
const at = s => (s ? `${fmtDate(String(s).slice(0, 10))} · ${fmtTime(s)}` : '');

/* the progress of a report as the courier and the technician see it */
export function trackHTML(m) {
  const tl = Array.isArray(m.timeline) ? m.timeline : [];
  if (!tl.length) return '';
  return `<div><h3 class="t14">${esc(t('md.track'))}</h3><ol class="flow">${tl.map(e => `<li class="done"><span class="dot"></span><span class="grow">${esc(t('ev.' + e.ev))}${e.ev === 'inspected' && e.action ? ' · ' + esc(t('in.a.' + e.action)) : ''}</span><span class="mut t12">${esc(at(e.at))}</span>${e.by ? `<p class="t12 mut">${esc(e.by)}</p>` : ''}</li>`).join('')}</ol></div>`;
}
export function inspectRows(m) {
  const rows = [];
  if (m.tech && m.tech.name) rows.push(kv(t('md.tech'), m.tech.name));
  const x = m.inspect;
  if (x) {
    rows.push(kv(t('md.fault'), t('ft.' + x.fault)), kv(t('md.action'), t('in.a.' + x.action)));
    if (x.part) rows.push(kv(t('md.part'), x.part));
    if (x.notes) rows.push(kv(t('md.notes'), x.notes));
  }
  if (m.finish && m.finish.notes) rows.push(kv(t('tk.finish'), m.finish.notes));
  return rows.join('');
}
export const photosHTML = list => {
  const ph = (list || []).filter(f => f.path && /^image\//.test(f.type || 'image/'));
  return ph.length ? `<div class="thumbs">${ph.map(f => `<a class="thumb" data-act="openPhoto" data-path="${esc(f.path)}" href="#" aria-label="${esc(f.side ? t('in.' + f.side) : f.name || '')}"><img data-path="${esc(f.path)}" alt="">${f.side ? `<span>${esc(t('in.' + f.side))}</span>` : ''}</a>`).join('')}</div>` : '';
};

/* the courier's own report */
export function courierDetail(m) {
  if (m.kind === 'accident') return accidentDetail(m.id);
  const rows = [kv(t('md.kind'), t('kind.' + kindOf(m))), kv(t('rd.status'), stageLabel(m)), kv(t('rd.date'), fmtDate(m.opened)),
    kv(t('f.vehicle'), m.plate || m.vehicleId || '—')];
  if (m.cat) rows.push(kv(t('flt.cat'), t('cat.' + m.cat)));
  rows.push(kv(t('f.issue'), m.issue || '—'));
  if (m.declineNote || (m.status === 'declined' && m.note)) rows.push(kv(t('rd.note'), m.declineNote || m.note));
  const canAck = m.settle && m.settle.status === 'sent';
  openSheet({
    title: `${t('kind.' + kindOf(m))} · ${m.id}`,
    body: `<div class="stack14">${stageOf(m) === 'enroute' ? `<div class="note y">${ic('car')}<span>${esc(t('ev.enroute'))}${m.tech && m.tech.name ? ' · ' + esc(m.tech.name) : ''}</span></div>` : ''}
      <div class="kvs">${rows.join('')}${inspectRows(m)}</div>${trackHTML(m)}${photosHTML(m.files)}</div>`,
    foot: canAck ? `<button type="button" class="btn yellow big" data-act="ackSettle" data-id="${esc(m.id)}">${ic('check')}${esc(t('pay.confirm'))}</button>` : '',
    onOpen: root => photo.fill(root)
  });
}

/* ---------- the report form ---------- */
export function openFault(kind) {
  if (!kind) {
    openSheet({
      title: t('flt.title'), desc: t('flt.choose'),
      body: `<div class="stack10"><button type="button" class="item big acc" data-act="newAccident">
        <span class="item-ic y">${ic('alert')}</span><span class="grow"><b class="t15">${esc(t('flt.k.accident'))}</b><span class="mut t13">${esc(t('flt.k.accidentD'))}</span></span>${ic('chevron', 'flip')}</button>${['breakdown', 'mechanical'].map(k => `<button type="button" class="item big" data-act="faultKind" data-k="${k}">
        <span class="item-ic ${k === 'breakdown' ? 'y' : ''}">${ic(k === 'breakdown' ? 'alert' : 'wrench')}</span>
        <span class="grow"><b class="t15">${esc(t('flt.k.' + k))}</b><span class="mut t13">${esc(t('flt.k.' + k + 'D'))}</span></span>${ic('chevron', 'flip')}</button>`).join('')}</div>`
    });
    return;
  }
  const v = myVehicle(), opts = S.vehicles.map(x => `<option value="${esc(x.id)}" ${v && v.id === x.id ? 'selected' : ''}>${esc(vehicleLabel(x))}</option>`).join('');
  const st = { files: [], pos: null, kind };
  openSheet({
    title: t('flt.k.' + kind),
    body: `<form id="ft" class="stack14" novalidate>
      <fieldset class="fld"><legend>${esc(t('flt.cat'))}</legend><div class="pills">${CATS[kind].map((c, i) => `<label class="pill"><input type="radio" name="cat" value="${c}" ${i ? '' : 'checked'}><span>${esc(t('cat.' + c))}</span></label>`).join('')}</div></fieldset>
      <div class="fld"><label for="ft-veh">${esc(t('f.vehicle'))}</label><select class="in" id="ft-veh">${opts}<option value="" ${v ? '' : 'selected'}>${esc(t('f.otherVehicle'))}</option></select></div>
      <div class="fld" id="ft-plate-f" ${v ? 'hidden' : ''}><label for="ft-plate">${esc(t('f.plate'))}</label><input class="in" id="ft-plate" maxlength="20" dir="auto"></div>
      <div class="fld"><label for="ft-issue">${esc(t('flt.issue'))}</label><textarea class="in" id="ft-issue" rows="3" maxlength="500" required placeholder="${esc(t('flt.issuePh'))}"></textarea></div>
      <div class="fld"><span class="lbl">${esc(t('flt.photos'))}</span><div class="thumbs" id="ft-ph"></div>
        <label class="filepick">${ic('camera')}<span>${esc(t('flt.addPhoto'))}</span><input id="ft-file" type="file" accept="image/*" capture="environment" hidden></label></div>
      ${kind === 'breakdown' ? `<div class="note" id="ft-loc" aria-live="polite">${ic('pin')}<span>${esc(t('flt.locGetting'))}</span></div>` : ''}
      <p class="err" id="ft-err" role="alert"></p></form>`,
    foot: `<button type="submit" form="ft" class="btn yellow big">${esc(t('flt.send'))}</button>
      <button type="button" class="btn ghost" data-act="faultBack">${esc(t('flt.back'))}</button>`,
    onOpen: root => {
      current = { root, st };
      $('#ft-veh', root).addEventListener('change', e => { $('#ft-plate-f', root).hidden = !!e.target.value; });
      const fin = $('#ft-file', root);
      const paint = () => { $('#ft-ph', root).innerHTML = st.files.map((f, i) => `<span class="thumb"><img src="${esc(f.u)}" alt=""><button type="button" class="thumb-x" data-i="${i}" aria-label="${esc(t('act.close'))}">${ic('x')}</button></span>`).join(''); fin.closest('label').hidden = st.files.length >= MAX_PHOTOS; };
      fin.addEventListener('change', () => { for (const f of fin.files) if (st.files.length < MAX_PHOTOS) st.files.push({ f, u: URL.createObjectURL(f) }); fin.value = ''; paint(); });
      $('#ft-ph', root).addEventListener('click', e => { const b = e.target.closest('.thumb-x'); if (!b) return; st.files.splice(Number(b.dataset.i), 1); paint(); });
      if (kind === 'breakdown') findMe(root, st);
      $('#ft', root).addEventListener('submit', e => { e.preventDefault(); send(root, st); });
    }
  });
}

async function findMe(root, st) {
  const box = $('#ft-loc', root); if (!box) return;
  box.innerHTML = `${ic('pin')}<span>${esc(t('flt.locGetting'))}</span>`;
  const last = S.loc.last;
  if (last && Date.now() - last.at < 120000) st.pos = last;
  else { try { st.pos = await loc.position(20000, 60000); } catch (e) { st.pos = null; } }
  if (!$('#ft-loc', root)) return;
  box.className = st.pos ? 'note' : 'note y';
  box.innerHTML = st.pos ? `${ic('pin')}<span>${esc(t('flt.locOk', { m: st.pos.acc || '—' }))}</span>`
    : `${ic('pinOff')}<span class="grow">${esc(t('flt.locNo'))}</span><button type="button" class="btn sm" data-act="faultLoc">${esc(t('flt.locRetry'))}</button>`;
}
let current = null;

async function send(root, st) {
  const err = m => { $('#ft-err', root).textContent = m; };
  const vehicleId = $('#ft-veh', root).value, plate = $('#ft-plate', root).value.trim(), issue = $('#ft-issue', root).value.trim();
  const cat = ($('input[name="cat"]:checked', root) || {}).value || 'other';
  if (!vehicleId && !plate) return err(t('err.vehOrPlate'));
  if (!issue) return err(t('err.required'));
  const btn = $('.sheet-foot .btn', root.closest('#sheet') || document);
  setBusy(btn, true, st.files.length ? t('req.uploading') : '…');
  try {
    const files = [];
    for (const x of st.files) files.push(await photo.store(x.f));
    const p = st.pos;
    const r = await api.faultReport({ kind: st.kind, cat, issue, vehicleId, plate, files, lat: p?.lat, lng: p?.lng, acc: p?.acc });
    let m;
    if (r.ready) m = { ...r.data, id: r.data.id };
    else {
      /* the new database functions are not there yet: the report goes the old way, to the fleet manager */
      const name = (S.emp && S.emp.name) || S.me.name;
      m = await api.addMaint({ vehicleId, plate, issue: `${t('flt.k.' + st.kind)} · ${t('cat.' + cat)}: ${issue}`, priority: st.kind === 'breakdown' ? 'high' : 'medium', status: 'requested', source: 'portal', opened: today(), by: name, byUser: S.me.uid, empId: S.emp ? S.emp.id : '', files }, S.emp ? S.emp.id : '', S.maint.map(x => x.id));
    }
    S.maint.unshift(m);
    st.files.forEach(x => URL.revokeObjectURL(x.u));
    closeSheet(); toast(t('flt.sent'));
    location.hash = '#/requests';
    window.dispatchEvent(new Event('cv2:render'));
  } catch (e) {
    console.warn('fault report failed', e);
    setBusy(btn, false);
    err(t(e && e.code === '42501' ? 'err.denied' : 'err.save'));
  }
}

async function openPhotoLink(path) {
  try { const u = await photo.url(path); const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); }
  catch (e) { toast(t('err.save'), 'bad'); }
}

export const actions = {
  faultKind: d => openFault(d.k),
  faultBack: () => openFault(),
  faultLoc: () => { if (current && document.body.contains(current.root)) findMe(current.root, current.st); },
  openPhoto: d => openPhotoLink(d.path)
};
