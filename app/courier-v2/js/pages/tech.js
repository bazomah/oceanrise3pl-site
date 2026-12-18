/* the maintenance technician's pages (employee numbers starting with M-):
   reports by priority, on the way / arrived, the inspection with four photos, general maintenance, the vehicles' logs */
import { S, vehicleLabel } from '../core/store.js';
import * as api from '../core/api.js';
import * as photo from '../core/photo.js';
import { t, fmtDate, ago } from '../core/i18n.js';
import { $, esc, online } from '../core/util.js';
import { ic, chip, empty, toast, openSheet, closeSheet, setBusy } from '../core/ui.js';
import { kindOf, stageOf, stageLabel, stageTone, trackHTML, inspectRows, photosHTML } from './fault.js';
import '../core/i18n-fleet.js';
import { accRows, techTriage } from './accident.js';

export const Q = { items: [], ready: null, loaded: false };

/* the queue (the database orders it: accident, road breakdown, mechanical, maintenance; oldest first) */
export async function loadQueue() {
  try {
    const r = await api.techQueue();
    const before = JSON.stringify(Q.items);
    Q.ready = r.ready; Q.items = r.ready ? (r.data || []) : []; Q.loaded = true;
    return before !== JSON.stringify(Q.items);
  } catch (e) { Q.loaded = true; return false; }
}
const rankOf = m => Number(m.rank) || ({ accident: 1, breakdown: 2, mechanical: 3, service: 4 }[m.kind] || 3);
const mine = m => m.tech && m.tech.uid === S.me.uid;
const otherTech = m => m.tech && m.tech.uid && m.tech.uid !== S.me.uid;
const kv = (k, v) => `<div class="kv"><span class="mut">${esc(k)}</span><b dir="auto">${esc(v)}</b></div>`;
const vehOf = m => (m.vehicle ? [m.vehicle.type, m.vehicle.plate].filter(Boolean).join(' · ') : '') || m.plate || m.vehicleId || '—';

function card(m) {
  const k = kindOf(m), s = stageOf(m);
  const when = m.reportedAt || m.opened;
  return `<button type="button" class="item tcard r${rankOf(m)}" data-act="tkOpen" data-id="${esc(m.id)}">
    <span class="item-ic ${rankOf(m) <= 2 ? 'y' : ''}">${ic(k === 'breakdown' || k === 'accident' ? 'alert' : 'wrench')}</span>
    <span class="grow"><b class="t14" dir="auto">${esc((m.courier && m.courier.name) || m.by || '—')} · ${esc(k === 'accident' ? t('kind.accident') + (m.injury ? ' · ' + t('ac.injYes') : '') : m.cat ? t('cat.' + m.cat) : String(m.issue || '').slice(0, 40))}</b>
      <span class="mut t12" dir="auto">${esc([m.id, vehOf(m), when ? ago(when) : ''].filter(Boolean).join(' · '))}</span>
      ${otherTech(m) ? `<span class="t12 mut">${esc(t('tq.other'))}: ${esc(m.tech.name)}</span>` : ''}</span>
    ${mine(m) && s !== 'new' ? chip(t('tq.mine'), 'y') : ''}${chip(stageLabel(m), stageTone(m))}
  </button>`;
}

/* ---------- page: reports ---------- */
export const QueuePage = {
  render() {
    const groups = [1, 2, 3, 4].map(r => [r, Q.items.filter(m => rankOf(m) === r)]).filter(([, l]) => l.length);
    return `<div class="page">
      <header class="top"><div class="grow"><h1 class="t22">${esc(t('tq.title'))}</h1><span class="mut t13">${esc(t('tq.sub'))}</span></div>
        <button type="button" class="icon-btn" data-act="tqRefresh" aria-label="${esc(t('tq.refresh'))}">${ic('refresh')}</button></header>
      <main class="stack16">
        ${!Q.loaded ? `<p class="mut center">${esc(t('common.loading'))}</p>`
          : Q.ready === false ? `<div class="note">${ic('info')}<span>${esc(t('err.save'))}</span></div>`
          : groups.length ? groups.map(([r, l]) => `<section class="stack10"><h2 class="t16 prio p${r}">${esc(t('tq.p' + r))} <span class="mut t13">${l.length}</span></h2><div class="list">${l.map(card).join('')}</div></section>`).join('')
          : empty(t('tq.empty'), t('tq.emptyD'), 'check')}
      </main></div>`;
  }
};

/* ---------- one report ---------- */
const mapLink = p => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.lat + ',' + p.lng)}`;
function ticket(id) {
  const m = Q.items.find(x => x.id === id) || S.maint.find(x => x.id === id); if (!m) return;
  const k = kindOf(m), s = stageOf(m);
  const c = m.courier || { name: m.by, phone: '' };
  const rows = [kv(t('md.kind'), t('kind.' + k)), kv(t('rd.status'), stageLabel(m)), kv(t('tk.courier'), c.name || '—'), kv(t('tk.vehicle'), vehOf(m))];
  if (m.cat) rows.push(kv(t('tk.cat'), t('cat.' + m.cat)));
  rows.push(kv(t('tk.desc'), m.issue || m.desc || '—'));
  const accExtra = k === 'accident' ? accRows(m) : '';
  const locBox = m.loc || m.live ? `<div class="stack8">
      ${m.loc ? `<a class="item" href="${esc(mapLink(m.loc))}" target="_blank" rel="noopener">${ic('pin')}<span class="grow"><b class="t14">${esc(t('tk.loc'))}</b><span class="mut t12">${esc(t('tk.map'))} · ${esc(ago(m.loc.at))}</span></span>${ic('chevron', 'flip')}</a>` : ''}
      ${m.live ? `<a class="item" href="${esc(mapLink(m.live))}" target="_blank" rel="noopener">${ic('pin')}<span class="grow"><b class="t14">${esc(t('tk.live'))}</b><span class="mut t12">${esc(t('tk.map'))} · ${esc(ago(m.live.at))}</span></span>${ic('chevron', 'flip')}</a>` : ''}</div>`
    : k === 'breakdown' || k === 'accident' ? `<div class="note">${ic('pinOff')}<span>${esc(t('tk.noLoc'))}</span></div>` : '';
  const call = c.phone ? `<a class="btn sm" href="tel:${esc(String(c.phone).replace(/[^0-9+]/g, ''))}">${ic('bell')}${esc(t('tk.call'))}</a>` : '';
  let foot = '';
  const closed = m.status === 'closed' || m.status === 'declined';
  if (!closed && !otherTech(m)) {
    const b = (act, label, cls = 'yellow big') => `<button type="button" class="btn ${cls}" data-act="${act}" data-id="${esc(m.id)}">${esc(label)}</button>`;
    if (k === 'accident') foot = s === 'new' ? b('tkEnroute', t('tk.enroute')) : s === 'enroute' ? b('tkArrived', t('tk.arrived')) : s === 'arrived' ? b('tkTriage', t('ac.tri')) : '';
    else if (s === 'new' && k === 'breakdown') foot = b('tkEnroute', t('tk.enroute'));
    else if (s === 'new') foot = b('tkInspect', t('tk.inspect')) + b('tkEnroute', t('tk.enroute'), 'ghost');
    else if (s === 'enroute') foot = b('tkArrived', t('tk.arrived'));
    else if (s === 'arrived' || (s === 'work' && !m.stage)) foot = b('tkInspect', t('tk.inspect'));
    else if (['tow', 'part', 'work'].includes(s)) foot = b('tkFinish', t('tk.finish'));
  }
  openSheet({
    title: `${t('kind.' + k)} · ${m.id}`,
    body: `<div class="stack14">${otherTech(m) && !closed ? `<div class="note">${ic('info')}<span>${esc(t('tk.taken'))} (${esc(m.tech.name)})</span></div>` : ''}
      <div class="row between"><div class="grow"></div>${call}</div>
      <div class="kvs">${rows.join('')}${accExtra}${inspectRows(m)}</div>${m.injury ? `<div class="note y">${ic('alert')}<span>${esc(t('ac.injYes'))}${m.injuryNote ? ' · ' + esc(m.injuryNote) : ''}</span></div>` : ''}${locBox}${photosHTML(k === 'accident' ? [...(m.photos || []), ...(m.extra || []), ...((m.tri && m.tri.photos) || [])] : m.files)}${trackHTML(m)}</div>`,
    foot,
    onOpen: root => photo.fill(root),
    onClose: () => window.dispatchEvent(new Event('cv2:render'))   // the list behind may have changed while it was open
  });
}

async function step(fn, id, okMsg) {
  const btn = $('.sheet-foot .btn'); setBusy(btn, true, '…');
  try {
    const r = await fn(id);
    if (!r.ready) throw { code: 'missing' };
    upsert(r.data);
    toast(okMsg); closeSheet(true); ticket(id);
    window.dispatchEvent(new Event('cv2:render'));
  } catch (e) { setBusy(btn, false); toast(errMsg(e), 'bad'); loadQueue().then(() => window.dispatchEvent(new Event('cv2:render'))); }
}
const errMsg = e => { const m = String((e && e.message) || ''); return t(/taken/.test(m) ? 'tk.taken' : e && e.code === '42501' ? 'err.denied' : 'err.save'); };
function upsert(d) {
  if (!d || !d.id) return;
  const i = Q.items.findIndex(x => x.id === d.id);
  const keep = i >= 0 ? { courier: Q.items[i].courier, vehicle: Q.items[i].vehicle, live: Q.items[i].live } : {};
  const row = { ...d, ...keep };
  if (d.status === 'closed' || d.status === 'declined' || (d.kind === 'accident' && !['new', 'enroute', 'arrived'].includes(d.stage))) { if (i >= 0) Q.items.splice(i, 1); }
  else if (i >= 0) Q.items[i] = row; else Q.items.push(row);
  const j = S.maint.findIndex(x => x.id === d.id);
  if (j >= 0) S.maint[j] = d; else S.maint.unshift(d);
}

/* ---------- the inspection ---------- */
const SIDES = ['front', 'back', 'right', 'left'];
const FAULTS = ['engine', 'battery', 'tire', 'electrical', 'brakes', 'cooling', 'transmission', 'other'];
function inspect(id) {
  const m = Q.items.find(x => x.id === id) || S.maint.find(x => x.id === id); if (!m) return;
  const shots = {};
  const guess = { battery: 'battery', tire: 'tire', overheat: 'cooling', engine: 'engine', brakes: 'brakes', electrical: 'electrical', no_start: 'engine' }[m.cat] || 'other';
  openSheet({
    title: `${t('in.title')} · ${m.id}`,
    body: `<form id="in" class="stack14" novalidate>
      <div class="fld"><span class="lbl">${esc(t('in.photos'))}</span><div class="sides">${SIDES.map(sd => `<label class="side" data-side="${sd}"><input type="file" accept="image/*" capture="environment" hidden data-side="${sd}"><span class="side-img"></span><b>${esc(t('in.' + sd))}</b></label>`).join('')}</div></div>
      <fieldset class="fld"><legend>${esc(t('in.fault'))}</legend><div class="pills">${FAULTS.map(f => `<label class="pill"><input type="radio" name="fault" value="${f}" ${f === guess ? 'checked' : ''}><span>${esc(t('ft.' + f))}</span></label>`).join('')}</div></fieldset>
      <fieldset class="fld"><legend>${esc(t('in.action'))}</legend><div class="pills">${['fixed', 'tow', 'part'].map((a, i) => `<label class="pill"><input type="radio" name="action" value="${a}" ${i ? '' : 'checked'}><span>${esc(t('in.a.' + a))}</span></label>`).join('')}</div></fieldset>
      <div class="fld" id="in-part-f" hidden><label for="in-part">${esc(t('in.part'))}</label><input class="in" id="in-part" maxlength="200" placeholder="${esc(t('in.partPh'))}" dir="auto"></div>
      <div class="fld"><label for="in-notes">${esc(t('in.notes'))}</label><textarea class="in" id="in-notes" rows="3" maxlength="1000" placeholder="${esc(t('in.notesPh'))}"></textarea></div>
      <p class="err" id="in-err" role="alert"></p></form>`,
    foot: `<button type="submit" form="in" class="btn yellow big">${esc(t('in.save'))}</button>`,
    onOpen: root => {
      root.querySelectorAll('input[type=file][data-side]').forEach(inp => inp.addEventListener('change', () => {
        const f = inp.files[0]; if (!f) return;
        if (shots[inp.dataset.side]) URL.revokeObjectURL(shots[inp.dataset.side].u);
        shots[inp.dataset.side] = { f, u: URL.createObjectURL(f) };
        const box = inp.closest('.side'); box.classList.add('ok');
        $('.side-img', box).innerHTML = `<img src="${esc(shots[inp.dataset.side].u)}" alt="">`;
        inp.value = '';
      }));
      $('#in', root).addEventListener('change', e => { if (e.target.name === 'action') $('#in-part-f', root).hidden = e.target.value !== 'part'; });
      $('#in', root).addEventListener('submit', async e => {
        e.preventDefault();
        const err = s => { $('#in-err', root).textContent = s; };
        if (SIDES.some(sd => !shots[sd])) return err(t('in.need4'));
        const action = $('input[name="action"]:checked', root).value, part = $('#in-part', root).value.trim();
        if (action === 'part' && !part) return err(t('in.needPart'));
        const btn = $('.sheet-foot .btn', root.closest('#sheet') || document); setBusy(btn, true, t('req.uploading'));
        try {
          const photos = [];
          for (const sd of SIDES) photos.push(await photo.store(shots[sd].f, { side: sd }));
          const r = await api.techInspect(id, { photos, fault: $('input[name="fault"]:checked', root).value, action, part, notes: $('#in-notes', root).value.trim() });
          if (!r.ready) throw { code: 'missing' };
          SIDES.forEach(sd => URL.revokeObjectURL(shots[sd].u));
          upsert(r.data); toast(t('in.saved')); closeSheet(true); ticket(id);
          window.dispatchEvent(new Event('cv2:render'));
        } catch (x) { console.warn('inspection failed', x); setBusy(btn, false); err(errMsg(x)); }
      });
    }
  });
}

function finish(id) {
  openSheet({
    title: t('tk.finish'),
    body: `<form id="fn" class="stack14" novalidate><div class="fld"><label for="fn-n">${esc(t('tk.finishNote'))}</label><textarea class="in" id="fn-n" rows="3" maxlength="1000"></textarea></div><p class="err" id="fn-err" role="alert"></p></form>`,
    foot: `<button type="submit" form="fn" class="btn yellow big">${esc(t('act.save'))}</button>`,
    onOpen: root => $('#fn', root).addEventListener('submit', async e => {
      e.preventDefault();
      const btn = $('.sheet-foot .btn', root.closest('#sheet') || document); setBusy(btn, true, '…');
      try {
        const r = await api.techFinish(id, $('#fn-n', root).value.trim()); if (!r.ready) throw { code: 'missing' };
        upsert(r.data); closeSheet(true); toast(t('tk.finishOk')); window.dispatchEvent(new Event('cv2:render'));
      } catch (x) { setBusy(btn, false); $('#fn-err', root).textContent = errMsg(x); }
    })
  });
}

/* ---------- page: maintenance (general work recorded by the technician) ---------- */
const TYPES = ['oil', 'filter', 'oil_filter', 'tires', 'light', 'medium', 'other'];
export const ServicePage = {
  render() {
    const my = S.maint.filter(m => (m.tech && m.tech.uid === S.me.uid) || m.byUser === S.me.uid)
      .sort((a, b) => String(b.opened || '').localeCompare(String(a.opened || '')) || String(b.id).localeCompare(String(a.id))).slice(0, 40);
    return `<div class="page">
      <header class="top"><div class="grow"><h1 class="t22">${esc(t('sv.title'))}</h1><span class="mut t13">${esc(t('sv.sub'))}</span></div>
        <button type="button" class="btn yellow sm" data-act="svNew">${ic('plus')}${esc(t('sv.new'))}</button></header>
      <main class="stack16"><section class="stack10"><h2 class="t16">${esc(t('sv.mine'))}</h2>
        ${my.length ? `<div class="list">${my.map(m => `<button type="button" class="item" data-act="tkOpen" data-id="${esc(m.id)}"><span class="item-ic">${ic('wrench')}</span>
          <span class="grow"><b class="t14" dir="auto">${esc(String(m.issue || '').slice(0, 60))}</b><span class="mut t12" dir="auto">${esc([m.id, m.plate || m.vehicleId, fmtDate(m.opened)].filter(Boolean).join(' · '))}</span></span>${chip(stageLabel(m), stageTone(m))}</button>`).join('')}</div>`
          : empty(t('sv.empty'), '', 'wrench')}</section></main></div>`;
  }
};
function serviceNew(vid) {
  const files = [];
  openSheet({
    title: t('sv.new'),
    body: `<form id="sv" class="stack14" novalidate>
      <div class="fld"><label for="sv-veh">${esc(t('f.vehicle'))}</label><select class="in" id="sv-veh"><option value="">—</option>${S.vehicles.map(v => `<option value="${esc(v.id)}" ${v.id === vid ? 'selected' : ''}>${esc(vehicleLabel(v))}</option>`).join('')}</select></div>
      <fieldset class="fld"><legend>${esc(t('sv.type'))}</legend><div class="pills">${TYPES.map((k, i) => `<label class="pill"><input type="radio" name="type" value="${k}" ${i ? '' : 'checked'}><span>${esc(t('sv.t.' + k))}</span></label>`).join('')}</div></fieldset>
      <div class="fld"><label for="sv-km">${esc(t('sv.km'))}</label><input class="in" id="sv-km" type="number" inputmode="numeric" min="0" step="1" dir="ltr"></div>
      <div class="fld"><label for="sv-notes">${esc(t('sv.notes'))}</label><textarea class="in" id="sv-notes" rows="3" maxlength="1000"></textarea></div>
      <fieldset class="fld"><legend>${esc(t('sv.state'))}</legend><div class="pills"><label class="pill"><input type="radio" name="done" value="1" checked><span>${esc(t('sv.done'))}</span></label><label class="pill"><input type="radio" name="done" value="0"><span>${esc(t('sv.open'))}</span></label></div></fieldset>
      <div class="fld"><span class="lbl">${esc(t('flt.photos'))}</span><div class="thumbs" id="sv-ph"></div><label class="filepick">${ic('camera')}<span>${esc(t('flt.addPhoto'))}</span><input id="sv-file" type="file" accept="image/*" capture="environment" hidden></label></div>
      <p class="err" id="sv-err" role="alert"></p></form>`,
    foot: `<button type="submit" form="sv" class="btn yellow big">${esc(t('sv.save'))}</button>`,
    onOpen: root => {
      const fin = $('#sv-file', root);
      fin.addEventListener('change', () => { for (const f of fin.files) if (files.length < 4) files.push({ f, u: URL.createObjectURL(f) }); fin.value = ''; $('#sv-ph', root).innerHTML = files.map(x => `<span class="thumb"><img src="${esc(x.u)}" alt=""></span>`).join(''); fin.closest('label').hidden = files.length >= 4; });
      $('#sv', root).addEventListener('submit', async e => {
        e.preventDefault();
        const err = s => { $('#sv-err', root).textContent = s; };
        const vehicleId = $('#sv-veh', root).value, type = $('input[name="type"]:checked', root).value, notes = $('#sv-notes', root).value.trim();
        const kmv = $('#sv-km', root).value.trim();
        if (!vehicleId) return err(t('sv.pickVeh'));
        if (['light', 'medium', 'other'].includes(type) && !notes) return err(t('sv.notesReq'));
        const btn = $('.sheet-foot .btn', root.closest('#sheet') || document); setBusy(btn, true, files.length ? t('req.uploading') : '…');
        try {
          const saved = []; for (const x of files) saved.push(await photo.store(x.f));
          const r = await api.techService({ vehicleId, type, notes, files: saved, km: kmv ? Math.round(Number(kmv)) : null, done: $('input[name="done"]:checked', root).value === '1' });
          if (!r.ready) throw { code: 'missing' };
          upsert(r.data);
          const v = S.vehicles.find(x => x.id === vehicleId);
          if (v) { (v.log = v.log || []).push({ date: r.data.opened, text: r.data.issue }); if (r.data.status === 'closed') v.lastMaintenance = r.data.opened; else v.status = 'maintenance'; }
          closeSheet(true); toast(t('sv.saved')); window.dispatchEvent(new Event('cv2:render'));
        } catch (x) { console.warn('service failed', x); setBusy(btn, false); err(errMsg(x)); }
      });
    }
  });
}

/* ---------- page: vehicles ---------- */
const vTone = s => (s === 'ready' ? 'ok' : s === 'maintenance' ? 'warn' : 'bad');
export const VehiclesPage = {
  render() {
    const list = S.vehicles.slice().sort((a, b) => (a.status === 'maintenance' ? -1 : 0) - (b.status === 'maintenance' ? -1 : 0) || String(a.plate || '').localeCompare(String(b.plate || '')));
    return `<div class="page">
      <header class="top"><div class="grow"><h1 class="t22">${esc(t('vh.title'))}</h1><span class="mut t13">${esc(t('vh.sub'))}</span></div></header>
      <main class="stack16">${list.length ? `<div class="list">${list.map(v => `<button type="button" class="item" data-act="vhOpen" data-id="${esc(v.id)}"><span class="item-ic">${ic('car')}</span>
        <span class="grow"><b class="t14" dir="auto">${esc(vehicleLabel(v))}</b><span class="mut t12">${esc(v.id)}${v.lastMaintenance ? ' · ' + esc(t('vh.last')) + ': ' + esc(fmtDate(v.lastMaintenance)) : ''}</span></span>
        ${v.status ? chip(t('vst.' + v.status), vTone(v.status)) : ''}</button>`).join('')}</div>` : empty(t('vh.empty'), '', 'car')}</main></div>`;
  }
};
function vehicle(id) {
  const v = S.vehicles.find(x => x.id === id); if (!v) return;
  const ms = S.maint.filter(m => m.vehicleId === id).sort((a, b) => String(b.opened || '').localeCompare(String(a.opened || '')));
  const log = (v.log || []).slice().reverse().slice(0, 60);
  openSheet({
    title: vehicleLabel(v), desc: v.id,
    body: `<div class="stack14">
      ${ms.length ? `<div><h3 class="t14">${esc(t('vh.maint'))}</h3><div class="list">${ms.map(m => `<button type="button" class="item" data-act="tkOpen" data-id="${esc(m.id)}"><span class="grow"><b class="t13" dir="auto">${esc(String(m.issue || (m.kind === 'accident' ? t('kind.accident') + ' · ' + (m.desc || '') : '')).slice(0, 60))}</b><span class="mut t12">${esc(m.id)} · ${esc(fmtDate(m.opened))}</span></span>${chip(stageLabel(m), stageTone(m))}</button>`).join('')}</div></div>` : ''}
      <div><h3 class="t14">${esc(t('vh.log'))}</h3>${log.length ? `<ol class="flow">${log.map(l => `<li class="done"><span class="dot"></span><span class="grow t13" dir="auto">${esc(l.text)}</span><span class="mut t12">${esc(fmtDate(l.date))}</span></li>`).join('')}</ol>` : `<p class="mut t13">—</p>`}</div></div>`,
    foot: `<button type="button" class="btn yellow big" data-act="svNew" data-v="${esc(v.id)}">${ic('plus')}${esc(t('sv.new'))}</button>`
  });
}

const isAcc = id => /^A-/.test(String(id)) || ((Q.items.find(x => x.id === id) || {}).kind === 'accident');

export const actions = {
  tqRefresh: async () => { if (!online()) return; await loadQueue(); window.dispatchEvent(new Event('cv2:render')); },
  tkOpen: d => { closeSheet(true); ticket(d.id); },
  tkEnroute: d => step(isAcc(d.id) ? api.accEnroute : api.techEnroute, d.id, t('tk.enrouteOk')),
  tkArrived: d => step(isAcc(d.id) ? api.accArrived : api.techArrived, d.id, t('tk.arrivedOk')),
  tkTriage: d => { const m = Q.items.find(x => x.id === d.id) || S.maint.find(x => x.id === d.id); if (!m) return; closeSheet(true); techTriage(m, r => { upsert(r); ticket(r.id); window.dispatchEvent(new Event('cv2:render')); }); },
  tkInspect: d => { closeSheet(true); inspect(d.id); },
  tkFinish: d => { closeSheet(true); finish(d.id); },
  svNew: d => { closeSheet(true); serviceNew(d.v || ''); },
  vhOpen: d => vehicle(d.id)
};
