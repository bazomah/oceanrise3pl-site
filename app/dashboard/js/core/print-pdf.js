/* ================= print & PDF: company letterhead forms and reports ================= */

const DOC_CSS = `
@page{size:A4 portrait;margin:13mm 12mm 20mm;@bottom-center{content:counter(page) " / " counter(pages);font:9px sans-serif;color:#6b7c93}}
@page land{size:A4 landscape}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#fff}
body{padding-bottom:9mm}
@media screen{body{padding:12mm 12mm 14mm}.foot{position:static!important;margin-top:18px}}
body{font:11.5px/1.5 "Plus Jakarta Sans","Readex Pro","Segoe UI",Tahoma,Arial,sans-serif;color:#0a2038;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body.land{page:land}
.lh{display:flex;align-items:center;gap:16px;padding-bottom:12px;border-bottom:3px solid #1c8fd8;margin-bottom:16px}
.lh img{width:88px;height:88px;object-fit:contain}
.lh .wm b{display:block;font:800 25px/1 "Sora","Plus Jakarta Sans",Arial,sans-serif;letter-spacing:-.01em;direction:ltr;text-align:start}
.lh .wm b em{font-style:normal;color:#1c8fd8}.lh .wm small{display:block;margin-top:3px;font:600 9px/1 "Plus Jakarta Sans",Arial,sans-serif;letter-spacing:.28em;color:#6b7c93;direction:ltr;text-align:start}
.lh .dt{margin-inline-start:auto;text-align:end}.lh .dt h1{margin:0;font:800 19px/1.2 "Sora","Readex Pro",Arial,sans-serif}.lh .dt p{margin:4px 0 0;color:#516479;font-size:10.5px}
.ref{display:inline-block;margin-top:6px;padding:3px 10px;border-radius:99px;background:#e8f3fb;color:#0d5c94;font-weight:700;font-size:10.5px;direction:ltr}
h2{margin:18px 0 7px;font:800 12px/1 "Sora","Readex Pro",Arial,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:#1c8fd8;display:flex;align-items:center;gap:8px}
h2::after{content:"";flex:1;height:1px;background:#d6e4f0}
table{width:100%;border-collapse:collapse}
.kv td{padding:6px 10px;border:1px solid #d6e4f0;vertical-align:top}.kv td.k{width:20%;background:#f2f7fb;color:#516479;font-weight:600}
.grid4 td.k{width:15%}.grid4 td.v{width:35%}
.list th{background:#0b3a5e;color:#fff;padding:7px 8px;font-size:10px;text-align:start;font-weight:700;white-space:nowrap}
.list td{padding:6px 8px;border-bottom:1px solid #e1ebf3;vertical-align:top;font-size:10.5px}
.list tbody tr:nth-child(even) td{background:#f6fafd}
.list thead{display:table-header-group}.list tr{break-inside:avoid}
body.land .list th,body.land .list td{font-size:9px;padding:5px 6px}
.list tfoot td{font-weight:800;background:#eaf3fa;border-top:2px solid #0b3a5e}
.pill{display:inline-block;padding:1px 9px;border-radius:99px;font-weight:700;font-size:10px;border:1px solid}
.pill.ok{color:#0a7a52;background:#e3f7ee;border-color:#a6e3c8}.pill.bad{color:#b3261e;background:#fdeceb;border-color:#f3b8b4}.pill.warn{color:#8a5a00;background:#fff3d9;border-color:#f0d08a}.pill.info{color:#0d5c94;background:#e8f3fb;border-color:#b6d7ef}
.box{border:1px solid #d6e4f0;border-radius:6px;padding:9px 11px;min-height:46px;white-space:pre-line}
.sig{display:grid;grid-template-columns:repeat(var(--n,3),1fr);gap:14px;margin-top:16px;break-inside:avoid}
.sig div{border:1px solid #c5d7e6;border-radius:6px;padding:8px 10px;height:92px;position:relative}
.sig b{display:block;font-size:10.5px}.sig small{color:#6b7c93;font-size:9.5px}
.sig i{position:absolute;inset-inline:10px;bottom:22px;border-top:1px solid #8aa0b5}.sig u{position:absolute;inset-inline:10px;bottom:6px;text-decoration:none;font-size:9px;color:#6b7c93}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.kpis div{border:1px solid #d6e4f0;border-radius:8px;padding:10px 12px;background:#f6fafd}.kpis b{display:block;font:800 21px/1.1 "Sora",Arial,sans-serif;direction:ltr;text-align:start}.kpis span{color:#516479;font-size:10px}
.bar{display:flex;height:12px;border-radius:99px;overflow:hidden;background:#e1ebf3;margin:6px 0}.bar i{display:block;height:100%}
.legend{display:flex;gap:16px;flex-wrap:wrap;font-size:10px;color:#516479}.legend i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-inline-end:5px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.foot{position:fixed;bottom:0;inset-inline:0;font-size:8.5px;color:#6b7c93;border-top:1px solid #d6e4f0;padding-top:4px;display:flex;justify-content:space-between}
.empty{color:#6b7c93;padding:8px 0}
`;
function docHTML({ title, ref, sub, body, land }) {
  const who = userName(user()), when = new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date());
  return `<!doctype html><html lang="${LANG}" dir="${LANG === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${esc(title)} ${esc(ref || '')}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sora:wght@600;800&family=Plus+Jakarta+Sans:wght@400;600;700&family=Readex+Pro:wght@400;600;700&display=swap"><style>${DOC_CSS}</style></head>
<body class="${land ? 'land' : ''}"><div class="lh"><img alt="oceanrise" src="${LOGO_SRC}"><div class="wm"><b>ocean<em>rise</em></b><small>3PL LOGISTICS</small></div><div class="dt"><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}${ref ? `<span class="ref">${esc(ref)}</span>` : ''}</div></div>
${body}
<div class="foot"><span>oceanrise · 3PL Logistics</span><span>${esc(t('print.by', { u: who, d: when }))}</span></div></body></html>`;
}
let LAST_PRINT = '';
function printHTML(html) {
  LAST_PRINT = html;
  const old = document.getElementById('pvov'); if (old) old.remove();
  const ov = document.createElement('div'); ov.id = 'pvov';
  ov.innerHTML = `<div class="pvbar"><b>${esc(t('print.preview'))}</b><span class="sp"></span><button class="btn pri" data-pv="print">${ic('printer')}${esc(t('print.printPdf'))}</button><button class="btn" data-pv="tab">${ic('external-link')}${esc(t('print.newTab'))}</button><button class="btn" data-pv="dl">${ic('download')}${esc(t('print.dlHtml'))}</button><button class="btn" data-pv="x">${ic('x')}${esc(t('act.close'))}</button></div><div class="pvhint">${esc(t('print.hint'))}</div><iframe class="pvfr" title="preview"></iframe>`;
  document.body.appendChild(ov);
  const f = ov.querySelector('iframe'); f.srcdoc = html;
  const blobUrl = () => URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  const tab = () => { const w = window.open(blobUrl(), '_blank'); if (!w) { toast(t('print.fail'), 'bad'); return false; } return true; };
  ov.addEventListener('click', e => {
    const b = e.target.closest('[data-pv]'); if (!b) return; const k = b.dataset.pv;
    if (k === 'x') ov.remove();
    else if (k === 'tab') tab();
    else if (k === 'dl') { const a = document.createElement('a'); a.href = blobUrl(); a.download = 'oceanrise-document.html'; document.body.appendChild(a); a.click(); a.remove(); }
    else if (k === 'print') { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (err) { if (tab()) toast(t('print.useTab'), 'warn'); } }
  });
  document.addEventListener('keydown', function esc_(e) { if (e.key === 'Escape') { ov.remove(); document.removeEventListener('keydown', esc_); } });
}
const dash = v => (v === undefined || v === null || v === '' ? '—' : v);
const kvRows = (pairs, cols = 2) => {
  const rows = []; for (let i = 0; i < pairs.length; i += cols) rows.push(pairs.slice(i, i + cols));
  return `<table class="kv ${cols === 2 ? 'grid4' : ''}">${rows.map(r => `<tr>${r.map(([k, v]) => `<td class="k">${esc(k)}</td><td class="v">${esc(dash(v))}</td>`).join('')}${r.length < cols ? '<td class="k"></td><td class="v"></td>'.repeat(cols - r.length) : ''}</tr>`).join('')}</table>`;
};
const pill = (txt, tone) => `<span class="pill ${tone}">${esc(txt)}</span>`;
const stTone = s => (['approved', 'done', 'closed'].includes(s) ? 'ok' : ['rejected', 'declined'].includes(s) ? 'bad' : 'warn');
const filesList = fs => (fs && fs.length ? `<table class="list"><thead><tr><th>${esc(t('print.file'))}</th><th>${esc(t('print.kind'))}</th><th>${esc(t('print.size'))}</th></tr></thead><tbody>${fs.map(f => `<tr><td>${esc(f.name)}</td><td>${esc(f.kind && f.kind !== 'attach' ? t('fk.' + f.kind) : t('fk.attach'))}</td><td>${esc(fmtSize(f.size))}</td></tr>`).join('')}</tbody></table>` : `<div class="empty">${esc(t('print.none'))}</div>`);
function pathTable(r) {
  const wf = r.workflow || []; if (!wf.length) return '';
  return `<h2>${esc(t('req.flow'))}</h2><table class="list"><thead><tr><th>#</th><th>${esc(t('print.step'))}</th><th>${esc(t('print.approver'))}</th><th>${esc(t('docs.status'))}</th><th>${esc(t('req.date'))}</th><th>${esc(t('req.note'))}</th></tr></thead><tbody>${wf.map((w, i) => `<tr><td>${i + 1}</td><td>${esc(t('wf.' + w.role))}</td><td>${esc(dash(personTxt(w.by)))}</td><td>${w.status === 'done' ? pill(t('wfs.done'), 'ok') : w.status === 'rejected' ? pill(t('wfs.rejected'), 'bad') : pill(t('wfs.' + w.status), 'warn')}</td><td>${esc(w.at ? fmtDate(w.at) : '—')}</td><td>${esc(dash(w.note))}</td></tr>`).join('')}</tbody></table>`;
}
const sigBoxes = labels => `<div class="sig" style="--n:${labels.length}">${labels.map(l => `<div><b>${esc(l)}</b><small>${esc(t('print.nameSign'))}</small><i></i><u>${esc(t('print.dateLine'))}</u></div>`).join('')}</div>`;

/* ---------- request form ---------- */
function reqFormHTML(r) {
  const e = emp(r.empId), m = r.maintId ? maintOf(r.maintId) : null;
  const who = [[t('req.from'), r.from], [t('print.empNo'), e ? e.id : '—'], [t('emp.job'), e ? e.job : '—'], [t('emp.dept'), e && e.dept ? t('dept.' + e.dept) : '—']];
  const info = [[t('req.id'), r.id], [t('req.type'), t('rtype.' + r.type)], [t('req.date'), fmtDate(r.date)], [t('req.status'), t('st.' + r.status)]];
  const det = [];
  if (r.type === 'leave') det.push([t('lk.label'), t('lk.' + r.leaveKind)], [t('req.days'), t('req.daysN', { n: r.days })], [t('req.from_d'), fmtDate(r.fromDate)], [t('req.to_d'), fmtDate(r.to)], ...(e ? [[t('leave.balance'), t('req.daysN', { n: leaveBalance(e) })]] : []));
  if (r.type === 'balance') det.push([t('req.days'), `+${t('req.daysN', { n: r.days })}`], ...(e ? [[t('leave.balance'), t('req.daysN', { n: leaveBalance(e) })]] : []));
  if (r.amount && r.type !== 'leave') det.push([t('req.amount'), SAR(r.amount)]);
  if (m) det.push([t('req.maint'), `${maintLabel(m)} — ${m.issue}`]);
  if (r.vendor) det.push([t('req.vendor'), r.vendor]);
  if (r.holderName) det.push([t('req.holder'), r.holderName]);
  if (r.type === 'task') det.push([t('task.assignee'), r.assignee]);
  if (r.assignedName) det.push([t('req.assigned'), r.assignedName]);
  const body = `<h2>${esc(t('print.reqInfo'))}</h2>${kvRows(info)}
    <h2>${esc(t('print.requester'))}</h2>${kvRows(who)}
    ${det.length ? `<h2>${esc(t('print.reqDetails'))}</h2>${kvRows(det)}` : ''}
    <h2>${esc(t('req.details'))}</h2><div class="box">${esc(r.type === 'task' ? `${r.title}\n${r.details || ''}` : r.details || '—')}</div>
    ${r.items ? `<h2>${esc(t('req.items'))}</h2><div class="box">${esc(r.items)}</div>` : ''}
    ${r.note ? `<h2>${esc(t('req.note'))}</h2><div class="box">${esc(r.note)}</div>` : ''}
    <h2>${esc(t('req.files'))}</h2>${filesList(r.files)}
    ${pathTable(r)}
    ${sigBoxes([t('print.requesterSign'), ...(r.workflow || []).map(w => t('wf.' + w.role))].slice(0, 5))}
    ${['custody', 'custody_maint'].includes(r.type) ? `<h2>${esc(t('print.custodyAck'))}</h2><div class="box">${esc(t('print.custodyText'))}</div>${sigBoxes([t('print.receiver'), t('print.issuer')])}` : ''}`;
  return docHTML({ title: t('print.reqForm'), ref: r.id, sub: t('rtype.' + r.type), body });
}
/* a printed form follows the language of what is written in it (Arabic text -> Arabic form, English text -> English form);
   only when nothing written decides it does the dashboard language apply. Record numbers (REQ-, E-, LTR-) do not count. */
function textLang(...vals) {
  const s = vals.flat().filter(v => v !== undefined && v !== null).join(' ').replace(/\b[A-Z]{1,4}-\d+\b/g, '');
  const ar = (s.match(/[\u0600-\u06FF]/g) || []).length, la = (s.match(/[A-Za-z]/g) || []).length;
  return ar || la ? (ar >= la ? 'ar' : 'en') : LANG;
}
const reqLang = r => { const e = emp(r.empId); return textLang(r.details, r.title, r.items, r.note, r.vendor, r.holderName, r.assignee, r.subjectName, r.from, e && e.name, e && e.job, (r.workflow || []).map(w => w.note)); };
A_.printReq = d => { const r = DB.requests.find(x => x.id === d.id); if (r) printHTML(withLang(reqLang(r), () => (r.type === 'notice' ? noticeFormHTML(r) : reqFormHTML(r)))); };

/* ---------- maintenance order form ---------- */
function maintFormHTML(m) {
  const v = veh(m.vehicleId) || {}, lr = linkedReqs(m), inv = m.invoice;
  const order = maintOrder(m), idx = order.indexOf(m.status);
  const info = [[t('mnt.details'), m.id], [t('req.status'), t('mst.' + m.status)], [t('veh.vehicle'), `${v.type || ''} ${v.plate || m.plate || '—'}`.trim()], [t('mnt.priority'), t('pr.' + (m.priority || 'medium'))], [t('mnt.by'), m.by], [t('req.date'), fmtDate(m.opened)], [t('mnt.assigned'), [m.assignedName, m.technician].filter(Boolean).join(' · ') || '—'], [t('mnt.acceptedOn'), m.accepted ? fmtDate(m.accepted) : '—'], [t('mnt.vendor'), m.vendor], [t('mnt.cost'), m.cost ? SAR(m.cost) : '—'], [t('mnt.purchasedOn'), m.purchased ? fmtDate(m.purchased) : '—'], [t('mnt.closedOn'), m.closed ? fmtDate(m.closed) : '—']].concat(m.settle ? [[t('cs.issued'), SAR(m.settle.issued)], [t('cs.spent'), SAR(m.settle.spent)], [t(m.settle.dir === 'return' ? 'cs.left' : 'cs.over'), SAR(m.settle.amount)], [t('cs.holder'), m.settle.holder || '—'], [t('print.step'), t('cs.st.' + m.settle.status)]] : []);
  const body = `<h2>${esc(t('print.mntInfo'))}</h2>${kvRows(info)}
    <h2>${esc(t('mnt.issue'))}</h2><div class="box">${esc(m.issue)}</div>
    ${m.note ? `<h2>${esc(t('req.note'))}</h2><div class="box">${esc(m.note)}</div>` : ''}
    <h2>${esc(t('mnt.path'))}</h2><table class="list"><thead><tr>${order.map(k => `<th>${esc(t('mst.' + k))}</th>`).join('')}</tr></thead><tbody><tr>${order.map((k, i) => `<td>${i < idx || m.status === 'closed' ? pill(t('wfs.done'), 'ok') : i === idx ? pill(t('wfs.current'), 'warn') : pill(t('wfs.pending'), 'info')}</td>`).join('')}</tr></tbody></table>
    <h2>${esc(t('mnt.linked'))}</h2>${lr.length ? `<table class="list"><thead><tr><th>${esc(t('req.id'))}</th><th>${esc(t('req.type'))}</th><th>${esc(t('req.vendor'))} / ${esc(t('req.holder'))}</th><th>${esc(t('req.amount'))}</th><th>${esc(t('docs.status'))}</th><th>${esc(t('req.flow'))}</th></tr></thead><tbody>${lr.map(r => `<tr><td>${esc(r.id)}</td><td>${esc(t('rtype.' + r.type))}</td><td>${esc(dash(r.vendor || r.holderName))}</td><td>${r.amount ? esc(SAR(r.amount)) : '—'}</td><td>${pill(t('st.' + r.status), stTone(r.status))}</td><td>${esc((r.workflow || []).map(w => `${t('wf.' + w.role)}: ${t('wfs.' + w.status)}`).join(' › '))}</td></tr>${r.items ? `<tr><td></td><td colspan="5" style="white-space:pre-line;color:#516479">${esc(r.items)}</td></tr>` : ''}`).join('')}</tbody></table>` : `<div class="empty">${esc(t('mnt.noLinked'))}</div>`}
    ${inv ? `<h2>${esc(t('mnt.invoice'))}</h2>${kvRows([[t('mnt.invNo'), inv.no], [t('mnt.invAmount'), inv.amount ? SAR(inv.amount) : '—']])}${filesList(inv.files)}` : ''}
    <h2>${esc(t('req.files'))}</h2>${filesList(m.files)}
    ${sigBoxes([t('print.reporter'), t('wf.fleet'), t('wf.ops'), t('wf.ceo')])}`;
  return docHTML({ title: t('print.mntForm'), ref: m.id, sub: m.issue.slice(0, 80), body });
}
A_.printMaint = d => { const m = maintOf(d.id); if (m) printHTML(withLang(textLang(m.issue, m.note, m.by, m.technician, m.assignedName, (veh(m.vehicleId) || {}).type), () => maintFormHTML(m))); };

/* ---------- reports as PDF ---------- */
const PDF_EXTRA = {
  maintenance: () => [[t('mnt.details'), t('veh.vehicle'), t('mnt.issue'), t('mnt.priority'), t('req.status'), t('mnt.by'), t('req.date'), t('mnt.vendor'), t('mnt.cost'), t('mnt.invNo'), t('cs.issued'), t('cs.left'), t('cs.holder'), t('req.status') + ' (' + t('cs.title') + ')'], ...DB.maint.map(m => { const v = veh(m.vehicleId) || {}; return [m.id, `${v.type || ''} ${v.plate || m.plate || ''}`.trim(), m.issue, t('pr.' + (m.priority || 'medium')), t('mst.' + m.status), m.by, m.opened, m.vendor, m.cost, m.invoice && m.invoice.no, m.settle && m.settle.issued, m.settle && (m.settle.dir === 'return' ? m.settle.amount : -m.settle.amount), m.settle && m.settle.holder, m.settle && t('cs.st.' + m.settle.status)]; })],
  custody: () => [[t('req.id'), t('req.type'), t('req.from'), t('req.holder'), t('req.maint'), t('req.amount'), t('req.date'), t('req.status')], ...DB.requests.filter(r => ['custody', 'custody_maint', 'parts', 'advance'].includes(r.type)).map(r => [r.id, t('rtype.' + r.type), r.from, r.holderName, r.maintId, r.amount, r.date, t('st.' + r.status)])]
};
Object.assign(EXPORTS, PDF_EXTRA);
const REPORT_TITLE = { couriers: 'rep.couriers', employees: 'rep.employees', vehicles: 'rep.vehicles', licenses: 'rep.licenses', requests: 'rep.requests', ops: 'rep.ops', maintenance: 'rep.maintenance', custody: 'rep.custody', payments: 'rep.payments', vouchers: 'rep.vouchers', entitlement: 'rep.entitlement', deductions: 'fin.tab.deductions' };
function tableReportHTML(k) {
  const rows = EXPORTS[k](), head = rows[0], data = rows.slice(1);
  const wide = head.length > 6;
  const cell = (v, i) => { let s = String(v ?? '—'); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) s = fmtDate(s); return esc(s.length > 90 ? s.slice(0, 88) + '…' : s); };
  const amtCol = head.findIndex(h => [t('req.amount'), t('mnt.cost')].includes(h));
  const total = amtCol >= 0 ? data.reduce((s, r) => s + (Number(r[amtCol]) || 0), 0) : null;
  const body = `<table class="list"><thead><tr><th>#</th>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${data.map((r, i) => `<tr><td>${i + 1}</td>${r.map(cell).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>${total !== null ? `<tfoot><tr><td colspan="${amtCol + 1}">${esc(t('print.total'))}</td><td>${esc(SAR(total))}</td><td colspan="${head.length - amtCol - 1}"></td></tr></tfoot>` : ''}</table>`;
  return docHTML({ title: t(REPORT_TITLE[k]), ref: `RPT-${k.toUpperCase()}-${today()}`, sub: t('print.records', { n: data.length }), body, land: wide });
}
function summaryHTML() {
  const s = stats(), al = collectAlerts();
  const pct = v => (v === null || v === undefined ? '—' : Math.round(v * 100) + '%');
  const cnt = (arr, f) => arr.filter(f).length;
  /* performance: the current month to date; everything else: as of now */
  const ep = s.perf;
  const kpPerf = [[t('kpi.orders'), ep.has ? nf(ep.orders) : '—'], [t('g.monAch'), pct(ep.monAch)], [t('g.dayAch'), pct(ep.dayAch)], [t('exec.ridersWorked'), ep.has ? nf(ep.riders) : '—']];
  const kp = [[t('kpi.emps'), s.emps], [t('rep.vehicles'), s.vehs], [t('kpi.fleet'), pct(s.readyPct)], [t('print.compliance'), pct(s.compPct)], [t('kpi.pending'), s.pending], [t('kpi.maintOpen'), cnt(DB.maint, m => ['requested', 'open', 'purchased'].includes(m.status))], [t('page.alerts'), s.alerts]];
  const bar = (parts) => { const tot = parts.reduce((a, p) => a + p[1], 0) || 1; return `<div class="bar">${parts.map(p => `<i style="width:${p[1] / tot * 100}%;background:${p[2]}"></i>`).join('')}</div><div class="legend">${parts.map(p => `<span><i style="background:${p[2]}"></i>${esc(p[0])} · ${p[1]}</span>`).join('')}</div>`; };
  /* amounts: approved and pending only; a rejected request is counted but carries no money */
  const amt = l => { const v = l.reduce((x, r) => x + Number(r.amount || 0), 0); return v ? esc(SAR(v)) : '—'; };
  const types = ['leave', 'advance', 'balance', 'custody', 'parts', 'custody_maint', 'expense', 'iqama_renew', 'license_renew', 'hire_courier', 'notice', 'general', 'task'];
  const reqRows = types.map(ty => { const a = DB.requests.filter(r => r.type === ty); return a.length ? `<tr><td>${esc(t('rtype.' + ty))}</td><td>${a.length}</td><td>${cnt(a, r => r.status === 'pending')}</td><td>${cnt(a, r => r.status === 'approved' || r.status === 'done')}</td><td>${cnt(a, r => r.status === 'rejected')}</td><td>${amt(a.filter(r => r.status === 'approved' || r.status === 'done'))}</td><td>${amt(a.filter(r => r.status === 'pending'))}</td></tr>` : ''; }).join('');
  const mCost = DB.maint.reduce((x, m) => x + Number(m.cost || 0), 0);
  const kpis = l => `<div class="kpis">${l.map(([k, v]) => `<div><b>${esc(String(v))}</b><span>${esc(k)}</span></div>`).join('')}</div>`;
  const body = `<h2>${esc(t('exec.perfHead', { p: periodTxt(ep.from, ep.to) }))}</h2>${kpis(kpPerf)}<p style="margin:6px 0 0;font-size:10.5px;color:#64748b">${esc(ep.has ? t('exec.lastHs', { d: ep.last ? fmtDate(ep.last) : '—' }) : t('exec.noHs'))}</p>
    <h2>${esc(t('exec.nowHead'))}</h2>${kpis(kp)}
    <div class="two"><div><h2>${esc(t('rep.health'))}</h2>${s.tracked ? bar([[t('rep.valid'), s.healthy, '#22b07d'], [t('rep.soon'), s.soon, '#f0a020'], [t('rep.expired'), s.expired, '#e5484d']]) : `<div class="empty">${esc(t('print.none'))}</div>`}</div>
    <div><h2>${esc(t('pipe.title'))}</h2>${DB.maint.length ? bar([['requested', 'requested', '#6aa8ff'], ['open', 'open', '#f0a020'], ['purchased', 'purchased', '#1ec8bd'], ['closed', 'closed', '#22b07d']].map(([k, , c]) => [t('mst.' + k), cnt(DB.maint, m => m.status === k), c])) + `<div class="legend" style="margin-top:4px">${esc(t('mnt.cost'))}: <b>${esc(SAR(mCost))}</b></div>` : `<div class="empty">${esc(t('print.none'))}</div>`}</div></div>
    <h2>${esc(t('rep.flow'))}</h2>${reqRows ? `<table class="list"><thead><tr><th>${esc(t('req.type'))}</th><th>${esc(t('print.count'))}</th><th>${esc(t('st.pending'))}</th><th>${esc(t('st.approved'))}</th><th>${esc(t('st.rejected'))}</th><th>${esc(t('exec.amtApproved'))}</th><th>${esc(t('exec.amtPending'))}</th></tr></thead><tbody>${reqRows}</tbody></table>` : `<div class="empty">${esc(t('print.none'))}</div>`}
    <h2>${esc(t('radar.title'))}</h2>${al.length ? `<table class="list"><thead><tr><th>${esc(t('print.subject'))}</th><th>${esc(t('docs.doc'))}</th><th>${esc(t('docs.expiry'))}</th><th>${esc(t('docs.status'))}</th></tr></thead><tbody>${al.slice(0, 25).map(a => `<tr><td>${esc(a.who)}</td><td>${esc(t(a.doc))}</td><td>${esc(fmtDate(a.date))}</td><td>${pill(a.days < 0 ? t('exp.expired', { n: -a.days }) : t('exp.left', { n: a.days }), a.days < 0 ? 'bad' : a.days <= 30 ? 'warn' : 'info')}</td></tr>`).join('')}</tbody></table>` : `<div class="empty">${esc(t('print.none'))}</div>`}`;
  return docHTML({ title: t('print.summary'), ref: `RPT-SUMMARY-${today()}`, sub: `${t('exec.perfHead', { p: periodTxt(ep.from, ep.to) })} · ${t('exec.issued', { t: nowTxt() })}`, body });
}
A_.pdfReport = d => {
  if (!repAllowed(d.k)) { toast(t('sync.denied'), 'bad'); return; }
  if (d.k === 'summary') { printHTML(summaryHTML()); return; }
  if (!EXPORTS[d.k] || EXPORTS[d.k]().length < 2) { toast(t('rep.nodata'), 'warn'); return; }
  printHTML(tableReportHTML(d.k));
};
