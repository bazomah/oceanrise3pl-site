/* الطلبات: القائمة، طلب جديد، التفاصيل، تأكيد استلام المبالغ */
import { S, myRequests, myMaint, myVehicle, vehicleLabel, leaveBalance, payToConfirm, custodyToClear, reqSettleToConfirm } from '../core/store.js';
import * as api from '../core/api.js';
import { CONFIG } from '../config.js';
import { t, fmtDate, sar } from '../core/i18n.js';
import { $, esc, today, daysBetween, uid12 } from '../core/util.js';
import { ic, chip, empty, toast, openSheet, closeSheet, setBusy } from '../core/ui.js';
import { openNotice, reasonOf } from '../core/print.js';

const TYPE_IC = { leave: 'calendar', advance: 'receipt', custody: 'briefcase', general: 'file', balance: 'calendar', parts: 'wrench', custody_maint: 'wallet', expense: 'receipt', notice: 'bell', iqama_renew: 'file', license_renew: 'file', hire_courier: 'file' };
const tone = s => (s === 'approved' || s === 'done' || s === 'closed' ? 'ok' : s === 'rejected' || s === 'declined' ? 'bad' : 'warn');
const MAX_FILE = 10 * 1024 * 1024;

function reqRow(r) {
  const meta = [r.id, r.type === 'leave' && r.days ? t('f.daysN', { n: r.days }) : '', r.amount ? sar(r.amount) : '', r.type === 'notice' && r.noticeKind ? t('notice.' + (r.noticeKind === 'deduction' || Number(r.deduct) > 0 ? 'deduction' : 'warning')) : '', r.type === 'notice' && Number(r.deduct) > 0 ? sar(r.deduct) : ''].filter(Boolean).join(' · ');
  const pay = r.pay && r.pay.status === 'sent' ? `<span class="chip y">${esc(t('pay.confirm'))}</span>` : '';
  return `<button type="button" class="item" data-act="reqDetail" data-id="${esc(r.id)}">
    <span class="item-ic">${ic(TYPE_IC[r.type] || 'file')}</span>
    <span class="grow"><b class="t14">${esc(t('rtype.' + r.type))}</b><span class="mut t12" dir="auto">${esc(meta)}</span></span>
    ${pay}${chip(t('st.' + r.status), tone(r.status))}
  </button>`;
}
function maintRow(m) {
  return `<button type="button" class="item" data-act="maintDetail" data-id="${esc(m.id)}">
    <span class="item-ic">${ic('wrench')}</span>
    <span class="grow"><b class="t14">${esc(String(m.issue || '').slice(0, 60))}</b><span class="mut t12" dir="auto">${esc([m.id, m.plate || m.vehicleId].filter(Boolean).join(' · '))}</span></span>
    ${chip(t('mst.' + m.status), tone(m.status))}
  </button>`;
}

export function render() {
  const reqs = myRequests(), mnts = myMaint();
  return `<div class="page">
    <header class="top"><div class="grow"><h1 class="t22">${esc(t('req.title'))}</h1><span class="mut t13">${esc(t('req.sub'))}</span></div>
      <button type="button" class="btn yellow sm" data-act="newReq" data-type="general">${ic('plus')}${esc(t('req.new'))}</button></header>
    <main class="stack16">
      ${reqs.length ? `<section class="list">${reqs.map(reqRow).join('')}</section>` : empty(t('req.empty'), '', 'file')}
      ${mnts.length ? `<section class="stack10"><h2 class="t16">${esc(t('req.maintTitle'))}</h2><div class="list">${mnts.map(maintRow).join('')}</div></section>` : ''}
    </main>
  </div>`;
}

/* ---------- new request ---------- */
const field = (id, label, input, hint = '') => `<div class="fld"><label for="${id}">${esc(label)}</label>${input}${hint ? `<small class="mut">${esc(hint)}</small>` : ''}</div>`;
const filesField = () => field('nr-files', t('f.files'), `<label class="filepick">${ic('clip')}<span>${esc(t('f.addFile'))}</span><input id="nr-files" type="file" multiple hidden></label><div class="filelist" id="nr-flist"></div>`);

function formFor(type) {
  const kinds = ['annual', 'sick', 'emergency'];
  if (type === 'leave') return `
    <fieldset class="fld"><legend>${esc(t('lk.label'))}</legend><div class="pills" role="radiogroup">${kinds.map((k, i) => `<label class="pill"><input type="radio" name="kind" value="${k}" ${i ? '' : 'checked'}><span>${esc(t('lk.' + k))}</span></label>`).join('')}</div></fieldset>
    <div class="grid2">${field('nr-from', t('f.from'), `<input class="in" id="nr-from" type="date" value="${today()}" required>`)}${field('nr-to', t('f.to'), `<input class="in" id="nr-to" type="date" value="${today()}" required>`)}</div>
    <div class="tile row between" id="nr-days"></div>
    ${field('nr-details', t('f.details'), `<textarea class="in" id="nr-details" rows="3" maxlength="250" placeholder="${esc(t('f.detailsPh'))}"></textarea>`)}
    ${filesField()}`;
  if (type === 'maint') {
    const v = myVehicle(), opts = S.vehicles.map(x => `<option value="${esc(x.id)}" ${v && v.id === x.id ? 'selected' : ''}>${esc(vehicleLabel(x))}</option>`).join('');
    return `${field('nr-veh', t('f.vehicle'), `<select class="in" id="nr-veh">${opts}<option value="" ${v ? '' : 'selected'}>${esc(t('f.otherVehicle'))}</option></select>`)}
      ${field('nr-plate', t('f.plate'), `<input class="in" id="nr-plate" maxlength="20" dir="auto">`, t('f.plateHint'))}
      ${field('nr-issue', t('f.issue'), `<textarea class="in" id="nr-issue" rows="3" maxlength="250" required placeholder="${esc(t('f.issuePh'))}"></textarea>`)}
      <fieldset class="fld"><legend>${esc(t('f.priority'))}</legend><div class="pills">${['low', 'medium', 'high'].map(k => `<label class="pill"><input type="radio" name="prio" value="${k}" ${k === 'medium' ? 'checked' : ''}><span>${esc(t('pr.' + k))}</span></label>`).join('')}</div></fieldset>
      ${filesField()}`;
  }
  const amount = type === 'advance' || type === 'custody';
  return `${amount ? field('nr-amount', t('f.amount'), `<input class="in" id="nr-amount" type="number" inputmode="decimal" min="0" step="1" ${type === 'advance' ? 'required' : ''}>`) : ''}
    ${field('nr-details', t('f.details'), `<textarea class="in" id="nr-details" rows="4" maxlength="250" required placeholder="${esc(t('f.detailsPh'))}"></textarea>`)}
    ${filesField()}`;
}

export function openNew(type) {
  type = ['leave', 'advance', 'custody', 'general', 'maint'].includes(type) ? type : 'general';
  const title = { leave: 'svc.leave', advance: 'svc.advance', custody: 'svc.custody', general: 'svc.general', maint: 'svc.maint' }[type];
  const files = [];
  openSheet({
    title: t(title),
    body: `<form id="nr" class="stack14" novalidate>${formFor(type)}<p class="err" id="nr-err" role="alert"></p></form>`,
    foot: `<button type="submit" form="nr" class="btn yellow big">${esc(t('act.send'))}</button>`,
    onOpen: root => {
      const f = $('#nr', root);
      const days = () => {
        const box = $('#nr-days', root); if (!box) return;
        const a = $('#nr-from', root).value, b = $('#nr-to', root).value;
        const n = a && b && b >= a ? daysBetween(a, b) : 0;
        box.innerHTML = `<span>${esc(t('f.days'))}</span><b>${n ? esc(t('f.daysN', { n })) + ' · ' + esc(t('f.left', { n: leaveBalance() })) : '—'}</b>`;
      };
      days(); f.addEventListener('input', days);
      const fin = $('#nr-files', root);
      if (fin) fin.addEventListener('change', () => {
        for (const file of fin.files) { if (file.size > MAX_FILE) { toast(t('err.fileSize'), 'bad'); continue; } files.push(file); }
        fin.value = '';
        $('#nr-flist', root).innerHTML = files.map(x => `<span class="chip">${esc(x.name)}</span>`).join('');
      });
      f.addEventListener('submit', e => { e.preventDefault(); submitNew(type, root, files); });
    }
  });
}

async function storeFiles(files, scope) {
  const out = [], folder = S.me.empId || 'unlinked';
  for (const file of files) {
    const id = 'F-' + uid12();
    const path = `${folder}/${scope}/${id}-${file.name.replace(/[^A-Za-z0-9._-]/g, '_')}`;
    await api.upload(CONFIG.filesBucket, path, file);
    out.push({ id, name: file.name, type: file.type || 'application/octet-stream', size: file.size, kind: 'attach', at: today(), by: S.me.name, path });
  }
  return out;
}

async function submitNew(type, root, files) {
  const err = m => { $('#nr-err', root).textContent = m; };
  const val = id => ($('#' + id, root) || {}).value?.trim?.() ?? '';
  const name = (S.emp && S.emp.name) || S.me.name, empId = S.emp ? S.emp.id : '';
  let rec;
  if (type === 'maint') {
    const vehicleId = val('nr-veh'), plate = val('nr-plate'), issue = val('nr-issue');
    if (!vehicleId && !plate) return err(t('err.vehOrPlate'));
    if (!issue) return err(t('err.required'));
    rec = { vehicleId, plate, issue, priority: ($('input[name="prio"]:checked', root) || {}).value || 'medium', status: 'requested', source: 'portal', opened: today(), by: name, byUser: S.me.uid, empId };
  } else {
    const details = val('nr-details');
    const base = { type, from: name, empId, details, date: today() };
    if (type === 'leave') {
      const a = val('nr-from'), b = val('nr-to'), kind = ($('input[name="kind"]:checked', root) || {}).value || 'annual';
      if (!a || !b || b < a) return err(t('err.dates'));
      const n = daysBetween(a, b);
      if (kind === 'annual' && n > leaveBalance()) return err(t('err.balance', { n: leaveBalance() }));
      rec = { ...base, details: details || t('lk.' + kind), leaveKind: kind, fromDate: a, to: b, days: n };
    } else {
      if (!details) return err(t('err.required'));
      if (type === 'advance' && !(Number(val('nr-amount')) > 0)) return err(t('err.amount'));
      rec = type === 'advance' || type === 'custody' ? { ...base, amount: Number(val('nr-amount')) || 0 } : base;
    }
  }
  const btn = $('.sheet-foot .btn', root.closest('#sheet') || document);
  setBusy(btn, true, files.length ? t('req.uploading') : '…');
  try {
    const saved = await storeFiles(files, type === 'maint' ? 'mnt' : 'req');
    if (type === 'maint') {
      const m = await api.addMaint({ ...rec, files: saved }, empId, S.maint.map(x => x.id));
      S.maint.unshift(m); toast(t('ok.maint'));
    } else {
      const r = await api.addRequest({ ...rec, files: saved }, empId, S.requests.map(x => x.id));
      S.requests.unshift(r); toast(t('ok.sent'));
    }
    closeSheet();
    location.hash = '#/requests';
    window.dispatchEvent(new Event('cv2:render'));
  } catch (e) {
    console.warn('save failed', e);
    setBusy(btn, false);
    err(t(e && e.code === '42501' ? 'err.denied' : 'err.save'));
  }
}

/* ---------- details ---------- */
async function openFile(path, name) {
  try {
    const r = await api.sb.storage.from(CONFIG.filesBucket).createSignedUrl(path, 300);
    if (r.error) throw r.error;
    const a = document.createElement('a'); a.href = r.data.signedUrl; a.target = '_blank'; a.rel = 'noopener'; a.download = name || '';
    document.body.appendChild(a); a.click(); a.remove();
  } catch (e) { toast(t('err.save'), 'bad'); }
}
const kv = (k, v) => `<div class="kv"><span class="mut">${esc(k)}</span><b dir="auto">${esc(v)}</b></div>`;
const filesHTML = list => (list || []).filter(f => f.path).map(f => `<button type="button" class="chip link" data-act="openFile" data-path="${esc(f.path)}" data-name="${esc(f.name)}">${ic('clip')}${esc(f.name)}</button>`).join('');

export function reqDetail(id) {
  const r = S.requests.find(x => x.id === id); if (!r) return;
  const rows = [kv(t('rd.type'), t('rtype.' + r.type)), kv(t('rd.date'), fmtDate(r.date)), kv(t('rd.status'), t('st.' + r.status))];
  if (r.type === 'leave') rows.push(kv(t('rd.period'), `${t('lk.' + r.leaveKind)} · ${fmtDate(r.fromDate)} → ${fmtDate(r.to)} (${t('f.daysN', { n: r.days })})`));
  if (r.amount) rows.push(kv(t('rd.amount'), sar(r.amount)));
  if (r.type === 'notice') {
    rows.push(kv(t('rd.kind'), t('notice.' + (r.noticeKind === 'deduction' || Number(r.deduct) > 0 ? 'deduction' : 'warning'))));
    if (Number(r.deduct) > 0) rows.push(kv(t('rd.deduct'), sar(r.deduct)), kv(t('rd.dedState'), r.ded ? (r.ded.status === 'done' ? t('ded.done') + (r.ded.month ? ' · ' + r.ded.month : '') : t('ded.due')) : t('ded.waiting')));
  }
  if (r.type === 'advance' && r.ded) rows.push(kv(t('rd.dedState'), r.ded.status === 'done' ? t('ded.done') + (r.ded.month ? ' · ' + r.ded.month : '') : t('ded.due')));
  rows.push(kv(t('rd.details'), (r.type === 'notice' ? reasonOf(r) : r.details) || '—'));
  if (r.type === 'custody' && r.pay && r.pay.status === 'done') {
    rows.push(kv(t('clr.title'), t('clr.st.' + (r.clear ? r.clear.status : 'none'))));
    if (r.clear) rows.push(kv(t('clr.spent'), sar(r.clear.spent)));
    if (r.clear && r.clear.decisionNote) rows.push(kv(t('rd.note'), r.clear.decisionNote));
    if (r.settle) rows.push(kv(t(r.settle.dir === 'return' ? 'clr.toReturn' : 'clr.toYou'), `${sar(r.settle.amount)} · ${t('clr.s.' + r.settle.status)}`));
  }
  const flow = (r.workflow || []).map(w => `<li class="${esc(w.status)}"><span class="dot"></span><span class="grow">${esc(t('wf.' + w.role))}</span><span class="mut t12">${esc(t('wfs.' + w.status))}${w.at ? ' · ' + esc(fmtDate(w.at)) : ''}</span>${w.note ? `<p class="t12">${esc(w.note)}</p>` : ''}</li>`).join('');
  const canAck = payToConfirm().some(x => x.id === r.id), canClear = custodyToClear().some(x => x.id === r.id), canAckSet = reqSettleToConfirm().some(x => x.id === r.id);
  openSheet({
    title: `${t('rtype.' + r.type)} · ${r.id}`,
    body: `<div class="stack14">${canAck ? `<div class="note y">${ic('wallet')}<span>${esc(t('pay.sent'))}</span></div>` : ''}
      <div class="kvs">${rows.join('')}</div>
      ${flow ? `<div><h3 class="t14">${esc(t('rd.flow'))}</h3><ol class="flow">${flow}</ol></div>` : ''}
      ${(r.files || []).length ? `<div><h3 class="t14">${esc(t('rd.files'))}</h3><div class="wrap">${filesHTML(r.files)}</div></div>` : ''}</div>`,
    foot: canAck ? `<button type="button" class="btn yellow big" data-act="ackPay" data-id="${esc(r.id)}">${ic('check')}${esc(t('pay.confirm'))}</button>`
      : canAckSet ? `<button type="button" class="btn yellow big" data-act="ackReqSettle" data-id="${esc(r.id)}">${ic('check')}${esc(t('pay.confirm'))}</button>`
      : canClear ? `<button type="button" class="btn yellow big" data-act="clearOpen" data-id="${esc(r.id)}">${ic('receipt')}${esc(t('clr.submit'))}</button>`
      : r.type === 'notice' && r.status === 'approved' ? `<button type="button" class="btn dark big" data-act="noticePrint" data-id="${esc(r.id)}">${ic('file')}${esc(t('nf.print'))}</button>` : ''
  });
}
export function maintDetail(id) {
  const m = S.maint.find(x => x.id === id); if (!m) return;
  const rows = [kv(t('rd.status'), t('mst.' + m.status)), kv(t('rd.date'), fmtDate(m.opened)), kv(t('f.vehicle'), m.plate || m.vehicleId || '—'), kv(t('f.priority'), t('pr.' + (m.priority || 'medium'))), kv(t('f.issue'), m.issue || '—')];
  if (m.declineNote || m.note) rows.push(kv(t('rd.note'), m.declineNote || m.note));
  const canAck = m.settle && m.settle.status === 'sent';
  openSheet({
    title: `${t('svc.maint')} · ${m.id}`,
    body: `<div class="stack14"><div class="kvs">${rows.join('')}</div>${(m.files || []).length ? `<div class="wrap">${filesHTML(m.files)}</div>` : ''}</div>`,
    foot: canAck ? `<button type="button" class="btn yellow big" data-act="ackSettle" data-id="${esc(m.id)}">${ic('check')}${esc(t('pay.confirm'))}</button>` : ''
  });
}

/* confirm receipt: the database checks it is really you, issues the voucher and records the movement */
async function ack(table, id, src) {
  const list = table === 'requests' ? S.requests : S.maint;
  const o = list.find(x => x.id === id); if (!o) return;
  const btn = $('.sheet-foot .btn'); setBusy(btn, true, '…');
  try {
    if (table === 'requests' && !src) await api.finCall('fin_ack', { p_id: id, p_note: '' });
    else await api.finCall('fin_ack_settle', { p_src: table === 'requests' ? 'request' : 'maint', p_id: id, p_note: '' });
    const fresh = await api.reload(table, id); if (fresh) { for (const k of Object.keys(o)) delete o[k]; Object.assign(o, fresh); }
    closeSheet(); toast(t('pay.done'));
    window.dispatchEvent(new Event('cv2:render'));
  } catch (e) { setBusy(btn, false); toast(finErr(e), 'bad'); }
}
const finErr = e => { const m = String((e && e.message) || ''); return t(/period closed/.test(m) ? 'err.closed' : /invoices required/.test(m) ? 'clr.needInv' : e && e.code === '42501' || /only the/.test(m) ? 'err.denied' : 'err.save'); };

/* general custody: tell Finance what you spent, with the invoices */
function clearOpen(id) {
  const r = S.requests.find(x => x.id === id); if (!r) return;
  const files = [], amt = Number((r.pay && r.pay.amount) || r.amount);
  openSheet({
    title: `${t('clr.submit')} · ${r.id}`,
    body: `<form id="cl" class="stack14" novalidate><div class="tile row between"><span>${esc(t('clr.issued'))}</span><b>${esc(sar(amt))}</b></div>
      ${field('cl-spent', t('clr.spent'), `<input class="in" id="cl-spent" type="number" inputmode="decimal" min="0" step="0.01" required>`)}
      <div class="fld"><label for="cl-files">${esc(t('clr.invoices'))}</label><label class="filepick">${ic('clip')}<span>${esc(t('f.addFile'))}</span><input id="cl-files" type="file" multiple hidden></label><div class="filelist" id="cl-flist"></div></div>
      ${field('cl-note', t('rd.note'), `<textarea class="in" id="cl-note" rows="2" maxlength="300"></textarea>`)}
      <p class="mut t12" id="cl-diff"></p><p class="err" id="cl-err" role="alert"></p></form>`,
    foot: `<button type="submit" form="cl" class="btn yellow big">${esc(t('act.send'))}</button>`,
    onOpen: root => {
      const f = $('#cl', root), fin = $('#cl-files', root);
      const diff = () => { const v = Number($('#cl-spent', root).value); const d = Math.round((amt - v) * 100) / 100; $('#cl-diff', root).textContent = $('#cl-spent', root).value === '' ? '' : d > 0 ? t('clr.willReturn', { n: sar(d) }) : d < 0 ? t('clr.willGet', { n: sar(-d) }) : t('clr.even'); };
      f.addEventListener('input', diff);
      fin.addEventListener('change', () => { for (const file of fin.files) { if (file.size > MAX_FILE) { toast(t('err.fileSize'), 'bad'); continue; } files.push(file); } fin.value = ''; $('#cl-flist', root).innerHTML = files.map(x => `<span class="chip">${esc(x.name)}</span>`).join(''); });
      f.addEventListener('submit', async e => {
        e.preventDefault();
        const err = m => { $('#cl-err', root).textContent = m; };
        const raw = $('#cl-spent', root).value, spent = Math.round(Number(raw) * 100) / 100;
        if (raw === '' || !(spent >= 0)) return err(t('err.amount'));
        if (spent > 0 && !files.length) return err(t('clr.needInv'));
        const btn = $('.sheet-foot .btn', root.closest('#sheet') || document); setBusy(btn, true, files.length ? t('req.uploading') : '…');
        try {
          const saved = await storeFiles(files, 'req');
          await api.finCall('fin_clear_submit', { p_id: r.id, p_spent: spent, p_files: saved, p_note: $('#cl-note', root).value.trim() });
          const fresh = await api.reload('requests', r.id); if (fresh) Object.assign(r, fresh);
          closeSheet(); toast(t('clr.sent')); window.dispatchEvent(new Event('cv2:render'));
        } catch (x) { setBusy(btn, false); err(finErr(x)); }
      });
    }
  });
}

export const actions = {
  newReq: d => openNew(d.type),
  reqDetail: d => reqDetail(d.id),
  noticePrint: d => { const r = S.requests.find(x => x.id === d.id); if (r) { closeSheet(); openNotice(r); } },
  maintDetail: d => maintDetail(d.id),
  openFile: d => openFile(d.path, d.name),
  ackPay: d => ack('requests', d.id),
  ackSettle: d => ack('maint', d.id),
  ackReqSettle: d => ack('requests', d.id, true),
  clearOpen: d => clearOpen(d.id)
};
