/* التنبيهات: الوثائق والمركبة، المبالغ اللي تنتظر تأكيد الاستلام، وتحديثات الطلبات */
import { docAlerts, payToConfirm, settleToConfirm, settleDue, requestUpdates, custodyToClear, reqSettleToConfirm } from '../core/store.js';
import { t, fmtDate, sar } from '../core/i18n.js';
import { esc } from '../core/util.js';
import { ic, chip, empty } from '../core/ui.js';

const when = a => (a.days < 0 ? t('al.ago') : a.days === 0 ? t('al.today') : t('al.inDays', { n: a.days }));
const docRow = a => `<div class="item static">
  <span class="item-ic ${a.days < 0 ? 'dark' : 'y'}">${ic(a.doc.startsWith('doc.reg') || a.doc.startsWith('doc.insp') || a.doc.startsWith('doc.op') ? 'car' : 'file')}</span>
  <span class="grow"><b class="t14">${esc(t(a.doc))}</b><span class="mut t12">${esc(t(a.days < 0 ? 'al.expiredOn' : 'al.expiresOn', { d: fmtDate(a.date) }))}</span></span>
  ${chip(when(a), a.days < 0 ? 'dark' : 'y')}
</div>`;

export function render() {
  const docs = docAlerts();
  const urgent = docs.filter(a => a.days < 0), soon = docs.filter(a => a.days >= 0);
  const acts = [
    ...payToConfirm().map(r => `<button type="button" class="item" data-act="reqDetail" data-id="${esc(r.id)}"><span class="item-ic y">${ic('wallet')}</span><span class="grow"><b class="t14">${esc(t('pay.confirm'))} · ${esc(sar(r.amount))}</b><span class="mut t12">${esc(t('rtype.' + r.type))} · ${esc(r.id)}</span></span>${ic('chevron', 'flip')}</button>`),
    ...settleToConfirm().map(m => `<button type="button" class="item" data-act="maintDetail" data-id="${esc(m.id)}"><span class="item-ic y">${ic('wallet')}</span><span class="grow"><b class="t14">${esc(t('pay.confirm'))} · ${esc(sar(m.settle.amount))}</b><span class="mut t12">${esc(m.id)}</span></span>${ic('chevron', 'flip')}</button>`),
    ...reqSettleToConfirm().map(r => `<button type="button" class="item" data-act="reqDetail" data-id="${esc(r.id)}"><span class="item-ic y">${ic('wallet')}</span><span class="grow"><b class="t14">${esc(t('pay.confirm'))} · ${esc(sar(r.settle.amount))}</b><span class="mut t12">${esc(t('clr.title'))} · ${esc(r.id)}</span></span>${ic('chevron', 'flip')}</button>`),
    ...custodyToClear().map(r => `<button type="button" class="item" data-act="reqDetail" data-id="${esc(r.id)}"><span class="item-ic y">${ic('receipt')}</span><span class="grow"><b class="t14">${esc(t('clr.submit'))} · ${esc(sar((r.pay && r.pay.amount) || r.amount))}</b><span class="mut t12">${esc(t('rtype.custody'))} · ${esc(r.id)}</span></span>${ic('chevron', 'flip')}</button>`),
    ...settleDue().map(m => `<button type="button" class="item" data-act="maintDetail" data-id="${esc(m.id)}"><span class="item-ic">${ic('wallet')}</span><span class="grow"><b class="t14">${esc(sar(m.settle.amount))}</b><span class="mut t12">${esc(m.id)} · ${esc(m.issue || '')}</span></span></button>`)
  ];
  const ups = requestUpdates().map(({ r, d }) => `<button type="button" class="item" data-act="reqDetail" data-id="${esc(r.id)}"><span class="item-ic">${ic('file')}</span><span class="grow"><b class="t14">${esc(t('rtype.' + r.type))} · ${esc(r.id)}</b><span class="mut t12">${esc(fmtDate(d))}</span></span>${chip(t('st.' + r.status), r.status === 'approved' ? 'ok' : 'bad')}</button>`);
  const nothing = !docs.length && !acts.length && !ups.length;
  return `<div class="page">
    <header class="top"><div class="grow"><h1 class="t22">${esc(t('al.title'))}</h1><span class="mut t13">${esc(t('al.sub'))}</span></div></header>
    <div class="grid2">
      <div class="stat dark"><b class="t26">${urgent.length}</b><span class="t13">${esc(t('al.expired'))}</span></div>
      <div class="stat y"><b class="t26">${soon.filter(a => a.days <= 30).length}</b><span class="t13">${esc(t('al.soon'))}</span></div>
    </div>
    <main class="stack16">
      ${acts.length ? `<section class="stack10"><h2 class="t16">${esc(t('al.actions'))}</h2><div class="list">${acts.join('')}</div></section>` : ''}
      ${docs.length ? `<section class="list">${[...urgent, ...soon].map(docRow).join('')}</section>` : ''}
      ${ups.length ? `<section class="stack10"><h2 class="t16">${esc(t('al.updates'))}</h2><div class="list">${ups.join('')}</div></section>` : ''}
      ${nothing ? empty(t('al.empty'), '', 'check') : ''}
    </main>
  </div>`;
}
