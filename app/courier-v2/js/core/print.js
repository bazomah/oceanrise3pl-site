/* طباعة إشعار الإنذار / الخصم بلغة التطبيق الحالية للمندوب (عربي أو إنجليزي).
   The notice opens full screen inside the app (works on every phone); "Print / Save as PDF" prints only that page. */
import { S } from './store.js';
import { t, lang, fmtDate, fmtTime, sar } from './i18n.js';
import { esc } from './util.js';
import { ic } from './ui.js';

/* job titles and role names saved as text (e.g. "المدير التنفيذي", "مندوب") are shown in the notice's language;
   names of people stay exactly as written; the reason has an Arabic and an English copy */
const ROLE_LBL = {
  ceo: ['المدير التنفيذي', 'General manager', 'CEO'], hr_manager: ['مدير الموارد البشرية', 'HR manager'], hr: ['مدير الموارد البشرية', 'HR manager'],
  hr_officer: ['مسؤول شؤون الموظفين', 'Personnel officer'], gov_relations: ['مسؤول العلاقات الحكومية', 'Government relations officer'],
  ops_manager: ['مدير العمليات', 'Operations manager'], ops: ['مدير العمليات', 'Operations manager'], ops_supervisor: ['مشرف العمليات', 'Operations supervisor'],
  fleet_manager: ['مدير الأسطول', 'Fleet manager'], fleet: ['مدير الأسطول', 'Fleet manager'], fleet_supervisor: ['مشرف الأسطول', 'Fleet supervisor'],
  finance_manager: ['مدير المالية', 'Finance manager'], finance: ['المسؤول المالي', 'Finance officer'], accountant: ['المحاسب', 'Accountant'], cashier: ['أمين الصندوق', 'Cashier'],
  employee: ['الموظف', 'Employee'], courier: ['المندوب', 'Courier']
};
const JOBS = [['مندوب', 'Courier'], ['المندوب', 'Courier'], ['مندوب توصيل', 'Delivery courier'], ['سائق', 'Driver']];
export function trLabel(v) {
  const s = String(v ?? '').trim(); if (!s) return v;
  const low = s.toLowerCase(), i = lang() === 'ar' ? 0 : 1;
  for (const k in ROLE_LBL) { const L = ROLE_LBL[k]; if (s === L[0] || L.slice(1).some(x => low === x.toLowerCase()) || low === k) return L[i]; }
  for (const j of JOBS) if (s === j[0] || low === j[1].toLowerCase()) return j[i];
  return v;
}
/* the reason in the app's language: English when HR wrote it in English, otherwise as written */
export const reasonOf = r => (lang() === 'en' && r.detailsEn) || r.details;
const kv = rows => `<table class="nd-kv">${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td dir="auto">${esc(v ?? '—')}</td></tr>`).join('')}</table>`;

export function noticeDoc(r) {
  /* a notice that deducts from the salary is a deduction notice, whatever type was picked */
  const amt = Number(r.deduct) || 0;
  const kind = r.noticeKind === 'violation' && !(amt > 0) ? 'violation' : r.noticeKind === 'deduction' || amt > 0 ? 'deduction' : 'warning';
  const e = S.emp && S.emp.id === r.empId ? S.emp : null;
  const ded = r.ded ? (r.ded.status === 'done' ? t('ded.done') + (r.ded.month ? ' · ' + r.ded.month : '') : t('ded.due')) : t('ded.waiting');
  const flow = (r.workflow || []).map((w, i) => `<tr><td>${i + 1}</td><td>${esc(t('wf.' + w.role))}</td><td dir="auto">${esc(trLabel(w.by) || '—')}</td><td>${esc(t('wfs.' + w.status))}</td><td>${esc(w.at ? fmtDate(w.at) : '—')}</td></tr>`).join('');
  const sig = l => `<div class="nd-sig"><b>${esc(l)}</b><small>${esc(t('nf.sign'))}</small><i></i><u>${esc(t('nf.signDate'))}</u></div>`;
  return `<article class="nd" lang="${lang()}" dir="${lang() === 'ar' ? 'rtl' : 'ltr'}">
    <header class="nd-head"><img src="icons/logo-print.png" alt="oceanrise"><div class="nd-wm" dir="ltr"><b>ocean<em>rise</em></b><small>3PL LOGISTICS</small></div>
      <div class="nd-title"><h1>${esc(t('nf.title.' + kind))}</h1><span class="nd-ref" dir="ltr">${esc(r.id)}</span></div></header>
    <h2>${esc(t('nf.info'))}</h2>${kv([[t('nf.ref'), r.id], [t('nf.date'), fmtDate(r.date)], [t('rd.kind'), t('notice.' + kind)], [t('nf.status'), t('st.' + r.status)]])}
    <h2>${esc(t('nf.employee'))}</h2>${kv([[t('nf.name'), (lang() === 'en' && e && e.nameEn) || r.subjectName || (e && e.name) || '—'], [t('nf.empNo'), r.empId || '—'], [t('nf.job'), trLabel(e && e.job) || '—']])}
    ${amt > 0 ? `<h2>${esc(t('nf.deduction'))}</h2>${kv([[t('rd.deduct'), sar(amt)], [t('rd.dedState'), ded]])}` : ''}
    <h2>${esc(t('nf.reason'))}</h2><div class="nd-box" dir="auto">${esc(reasonOf(r) || '—')}</div>
    <h2>${esc(t('nf.issuedBy'))}</h2>${kv([[t('nf.issuedBy'), trLabel(r.from) || '—'], [t('nf.date'), fmtDate(r.date)]])}
    ${flow ? `<h2>${esc(t('nf.flow'))}</h2><table class="nd-list"><thead><tr><th>#</th><th>${esc(t('nf.step'))}</th><th>${esc(t('nf.by'))}</th><th>${esc(t('nf.status'))}</th><th>${esc(t('nf.date'))}</th></tr></thead><tbody>${flow}</tbody></table>` : ''}
    <h2>${esc(t('nf.ackT'))}</h2><div class="nd-box">${esc(t(amt > 0 ? 'nf.ackDed' : 'nf.ack', { a: sar(amt) }))}</div>
    <div class="nd-sigs">${sig(t('nf.empSign'))}${sig(t('wf.hrx'))}${sig(t('wf.ceo'))}</div>
    <footer class="nd-foot"><span dir="ltr">oceanrise · 3PL Logistics</span><span>${esc(t('nf.printed', { d: `${fmtDate(new Date().toISOString())} ${fmtTime(new Date())}` }))}</span></footer>
  </article>`;
}

export function openNotice(r) {
  closeNotice();
  const ov = document.createElement('div');
  ov.id = 'nd-view'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  ov.innerHTML = `<div class="nd-bar"><button type="button" class="btn yellow" data-nd="print">${ic('file')}${esc(t('nf.printNow'))}</button>
      <button type="button" class="btn ghost" data-nd="close">${ic('x')}${esc(t('act.close'))}</button></div>
    <p class="nd-hint mut t12">${esc(t('nf.hint'))}</p>${noticeDoc(r)}`;
  document.body.appendChild(ov);
  document.body.classList.add('nd-open');
  ov.addEventListener('click', ev => {
    const b = ev.target.closest('[data-nd]'); if (!b) return;
    if (b.dataset.nd === 'close') closeNotice();
    else { try { window.print(); } catch (e) { /* the notice stays on screen */ } }
  });
}
export function closeNotice() {
  const o = document.getElementById('nd-view'); if (o) o.remove();
  document.body.classList.remove('nd-open');
}
