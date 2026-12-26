/* ================= REPORTS ================= */
function downloadCSV(name, rows) {
  const csv = rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 600);
}
/* report cards per management role (from the management permissions sheet); roles not listed keep the general rules */
const REPORTS_BY_ROLE = {
  ops_manager: ['couriers', 'requests', 'ops', 'maintenance', 'vehicles'],
  finance_manager: ['requests', 'maintenance', 'custody', 'payments', 'vouchers', 'entitlement', 'deductions', 'finEvents', 'finReport'],
  hr_manager: ['employees', 'couriers', 'licenses', 'vehicles', 'empWork'],
  ops_supervisor: ['ops', 'requests'],
  fleet_manager: ['vehicles', 'maintenance', 'custody'],
  fleet_supervisor: ['maintenance', 'vehicles', 'custody']
};
const repList = () => REPORTS_BY_ROLE[user()?.role] || null;
const repAllowed = k => { const l = repList(); return k === 'summary' ? !l : (!l || l.includes(k)); };
const courierEmps = () => DB.employees.filter(e => e.dept === 'operations');
const EXPORTS = {
  couriers: () => [[t('emp.id'), t('emp.name'), t('emp.job'), t('emp.phone'), t('emp.rider'), t('emp.vehicle'), t('emp.driverNo'), t('emp.driverExp'), t('emp.iqamaExp'), t('emp.ajeerExp')], ...courierEmps().map(e => { const v = veh(e.vehicleId); return [e.id, e.name, e.job, e.phone, e.rider, v ? `${v.type || ''} ${v.plate || ''}`.trim() : '', e.driverNo, e.driverExpiry, e.iqamaExpiry, e.ajeerExpiry]; })],
  employees: () => [[t('emp.id'), t('emp.name'), t('emp.job'), t('emp.dept'), t('emp.phone'), t('emp.email'), t('emp.iqamaNo'), t('emp.iqamaExp'), t('emp.ajeerNo'), t('emp.ajeerExp'), t('emp.driverNo'), t('emp.driverExp'), t('leave.balance')], ...DB.employees.map(e => [e.id, e.name, e.job, t('dept.' + e.dept), e.phone, e.email, e.iqamaNo, e.iqamaExpiry, e.ajeerNo, e.ajeerExpiry, e.driverNo, e.driverExpiry, leaveBalance(e)])],
  vehicles: () => [[t('emp.id'), t('veh.type'), t('veh.plate'), t('docs.status'), t('veh.regNo'), t('veh.regExp'), t('veh.inspExp'), t('veh.opNo'), t('veh.opExp'), t('veh.lastMaint')], ...DB.vehicles.map(v => [v.id, v.type, v.plate, t('vst.' + v.status), v.registrationNo, v.registrationExpiry, v.inspectionExpiry, v.opCardNo, v.opCardExpiry, v.lastMaintenance])],
  licenses: () => [[t('lic.name'), t('lic.authority'), t('lic.ref'), t('docs.expiry')], ...DB.licenses.map(l => [l.name, l.authority, l.ref, l.expiry])],
  requests: () => [[t('req.id'), t('req.type'), t('req.from'), t('req.date'), t('req.status'), t('req.details')], ...DB.requests.map(r => [r.id, t('rtype.' + r.type), r.from, r.date, t('st.' + r.status), r.type === 'task' ? r.title : r.details])],
  ops: () => [[t('ops.courier'), t('ops.orders'), t('ops.achieve')], ...(DB.ops?.rows || []).map(r => [r.name, r.orders, Math.round(r.orders / DB.target * 100) + '%'])]
};
A_.exportCSV = d => { if (!repAllowed(d.k)) { toast(t('sync.denied'), 'bad'); return; } const rows = EXPORTS[d.k](); if (rows.length < 2) { toast(t('rep.nodata'), 'warn'); return; } downloadCSV(`oceanrise-${d.k}-${today()}.csv`, rows); };
/* ---------- employee work report: attendance and what he did in the system, for a chosen period ---------- */
const EW_TBL = ['requests', 'maint', 'accidents', 'employees', 'vehicles', 'licenses', 'settings', 'letters', 'perm_grants', 'emp_mail'];
const ewWho = () => [
  ...DB.employees.map(e => [e.id, `${e.name || e.id} · ${e.id}`]),
  ...DB.users.filter(u => !u.empId && u.status === 'active').map(u => ['U:' + u.id, `${userName(u)} · ${t('role.' + u.role)}`])
];
A_.empWork = () => {
  if (!repAllowed('empWork')) { toast(t('sync.denied'), 'bad'); return; }
  const d = new Date(), first = iso(new Date(d.getFullYear(), d.getMonth(), 1));
  openModal({ title: t('ew.title'), desc: t('ew.desc'), submit: t('ew.make'),
    fields: [
      { id: 'who', label: t('ew.who'), type: 'select', opts: ewWho(), req: true, wide: true },
      { id: 'from', label: t('ew.from'), type: 'date', value: first, req: true },
      { id: 'to', label: t('ew.to'), type: 'date', value: today(), req: true },
      { id: 'fmt', label: t('ew.fmt'), type: 'select', opts: [['pdf', t('rep.pdf')], ['csv', t('rep.export')]], value: 'pdf' }
    ],
    onSubmit: x => { if (x.from > x.to) { toast(t('ew.badRange'), 'bad'); return false; } empWorkMake(x); return false; } });
};
async function empWorkMake(x) {
  if (!SRV.on || !sb) { toast(t('audit.server'), 'warn'); return; }
  const isUser = x.who.startsWith('U:');
  const emp = isUser ? null : DB.employees.find(e => e.id === x.who);
  const acct = isUser ? DB.users.find(u => u.id === x.who.slice(2)) : DB.users.find(u => u.empId === x.who);
  const name = emp ? emp.name : userName(acct);
  const to1 = iso(new Date(pdate(x.to).getTime() + 86400000));
  const [att, aud] = await Promise.all([
    emp ? sb.from('att_days').select('*').eq('emp_id', emp.id).gte('d', x.from).lte('d', x.to).order('d', { ascending: true }).limit(400) : Promise.resolve({ data: [], error: null }),
    acct ? sb.from('audit_log').select('id,at,tbl,row_id,action,fields').eq('user_id', acct.id).gte('at', x.from + 'T00:00:00+03:00').lt('at', to1 + 'T00:00:00+03:00').order('at', { ascending: true }).limit(1500) : Promise.resolve({ data: [], error: null })
  ]);
  const days = att.error ? null : att.data || [];      // null: no right to read attendance
  const acts = aud.error ? null : aud.data || [];      // null: no right to read the audit log
  const R = { x, emp, acct, name, days, acts };
  closeModal();
  if (x.fmt === 'csv') { downloadCSV(`oceanrise-employee-work-${(emp && emp.id) || 'user'}-${x.from}-${x.to}.csv`, empWorkRows(R)); return; }
  await loadMod('print'); printHTML(empWorkHTML(R));
}
function empWorkSums(days) {
  const s = { present: 0, absent: 0, leave: 0, off: 0, late: 0, lateMin: 0, early: 0, earlyMin: 0, ot: 0, worked: 0, expected: 0, auto: 0, missing: 0 };
  (days || []).forEach(d => {
    if (d.status === 'present' || d.status === 'mission') s.present++; else if (d.status === 'absent') s.absent++; else if (d.status === 'leave' || d.status === 'excused') s.leave++; else s.off++;
    if (d.late_min) { s.late++; s.lateMin += d.late_min; } if (d.early_min) { s.early++; s.earlyMin += d.early_min; }
    s.ot += d.ot_min || 0; s.worked += d.worked_min || 0; s.expected += d.expected_min || 0; if (d.auto_out) s.auto++; if (d.missing_out) s.missing++;
  });
  return s;
}
const ewAct = a => { const [k, v] = String(a || '').split(':'); return t('audit.' + k) + (v ? ' · ' + t('mst.' + v) : ''); };
const ewTbl = k => (EW_TBL.includes(k) ? t('ew.tbl.' + k) : k);
const ewNote = d => [d.late_min ? t('at.f.late', { m: attMin(d.late_min) }) : '', d.early_min ? t('at.f.early', { m: attMin(d.early_min) }) : '', d.missing_out ? t('at.f.missing') : '', d.auto_out ? t('at.f.auto') : '', d.ot_min ? t('at.f.ot', { m: attMin(d.ot_min) }) : ''].filter(Boolean).join(' · ');
function empWorkRows(R) {
  const rows = [[t('ew.title'), R.name, periodTxt(R.x.from, R.x.to)], []];
  rows.push([t('ew.h.att')]);
  if (R.days === null) rows.push([t('ew.noAttRight')]);
  else { rows.push([t('at.date'), t('at.status'), t('at.firstIn'), t('at.lastOut'), t('at.worked'), t('at.notes')]); R.days.forEach(d => rows.push([d.d, t('at.s.' + d.status), attTime(d.first_in), d.open ? '—' : attTime(d.last_out), d.worked_min ? attMin(d.worked_min) : '', ewNote(d)])); }
  rows.push([], [t('ew.h.acts')]);
  if (R.acts === null) rows.push([t('ew.noAudRight')]);
  else { rows.push([t('audit.when'), t('ew.section'), t('audit.record'), t('audit.what'), t('audit.fields')]); R.acts.forEach(a => rows.push([new Date(a.at).toLocaleString(locale(), { timeZone: 'Asia/Riyadh' }), ewTbl(a.tbl), a.row_id || '', ewAct(a.action), (a.fields || []).join('، ')])); }
  return rows;
}
function empWorkHTML(R) {
  const e = R.emp || {}, s = empWorkSums(R.days);
  const kpis = l => `<div class="kpis">${l.map(([k, v]) => `<div><b>${esc(String(v))}</b><span>${esc(k)}</span></div>`).join('')}</div>`;
  const info = `<table class="list"><tbody>${[[t('emp.name'), R.name], [t('emp.id'), e.id || '—'], [t('emp.job'), e.job || (R.acct ? t('role.' + R.acct.role) : '—')], [t('emp.dept'), e.dept ? (t('dept.' + e.dept) === 'dept.' + e.dept ? e.dept : t('dept.' + e.dept)) : '—'], [t('ew.account'), R.acct ? (R.acct.username || userName(R.acct)) : t('ew.noAccount')]].map(([k, v]) => `<tr><td style="width:32%"><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`;
  let att;
  if (!R.emp) att = `<div class="empty">${esc(t('ew.noEmp'))}</div>`;
  else if (R.days === null) att = `<div class="empty">${esc(t('ew.noAttRight'))}</div>`;
  else if (!R.days.length) att = `<div class="empty">${esc(t('ew.noAtt'))}</div>`;
  else att = kpis([[t('ew.k.present'), s.present], [t('ew.k.absent'), s.absent], [t('ew.k.leave'), s.leave], [t('ew.k.late'), s.late ? `${s.late} · ${attMin(s.lateMin)}` : 0], [t('ew.k.early'), s.early ? `${s.early} · ${attMin(s.earlyMin)}` : 0], [t('ew.k.worked'), attMin(s.worked)], [t('ew.k.expected'), attMin(s.expected)], [t('ew.k.ot'), attMin(s.ot)], [t('ew.k.auto'), s.auto], [t('ew.k.missing'), s.missing]]) +
    `<table class="list"><thead><tr><th>${esc(t('at.date'))}</th><th>${esc(t('at.status'))}</th><th>${esc(t('at.firstIn'))}</th><th>${esc(t('at.lastOut'))}</th><th>${esc(t('at.worked'))}</th><th>${esc(t('at.notes'))}</th></tr></thead><tbody>${R.days.map(d => `<tr><td>${esc(attDow(d.d))} ${esc(fmtDate(d.d))}</td><td>${esc(t('at.s.' + d.status))}</td><td>${esc(attTime(d.first_in))}</td><td>${esc(d.open ? '—' : attTime(d.last_out))}</td><td>${esc(d.worked_min ? attMin(d.worked_min) : '—')}</td><td>${esc(ewNote(d))}</td></tr>`).join('')}</tbody></table>`;
  let act;
  if (!R.acct) act = `<div class="empty">${esc(t('ew.noAccount'))}</div>`;
  else if (R.acts === null) act = `<div class="empty">${esc(t('ew.noAudRight'))}</div>`;
  else if (!R.acts.length) act = `<div class="empty">${esc(t('ew.noActs'))}</div>`;
  else {
    const by = {}; R.acts.forEach(a => { const k = ewTbl(a.tbl); by[k] = (by[k] || 0) + 1; });
    const kinds = {}; R.acts.forEach(a => { const k = String(a.action || '').split(':')[0]; kinds[k] = (kinds[k] || 0) + 1; });
    const daysActive = new Set(R.acts.map(a => new Date(a.at).toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' }))).size;
    act = kpis([[t('ew.k.acts'), R.acts.length], [t('ew.k.activeDays'), daysActive], [t('audit.insert'), kinds.insert || 0], [t('audit.update'), (kinds.update || 0) + (kinds.status || 0) + (kinds.step || 0)], [t('audit.approved'), kinds.approved || 0], [t('audit.delete'), kinds.delete || 0]]) +
      `<div class="two"><div><h3 style="margin:8px 0">${esc(t('ew.bySection'))}</h3><table class="list"><tbody>${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<tr><td>${esc(k)}</td><td>${n}</td></tr>`).join('')}</tbody></table></div><div></div></div>` +
      `<table class="list"><thead><tr><th>${esc(t('audit.when'))}</th><th>${esc(t('ew.section'))}</th><th>${esc(t('audit.record'))}</th><th>${esc(t('audit.what'))}</th></tr></thead><tbody>${R.acts.map(a => `<tr><td>${esc(new Intl.DateTimeFormat(locale(), { timeZone: 'Asia/Riyadh', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(a.at)))}</td><td>${esc(ewTbl(a.tbl))}</td><td>${esc(a.row_id || '—')}</td><td>${esc(ewAct(a.action))}</td></tr>`).join('')}</tbody></table>`;
  }
  const body = `<h2>${esc(t('ew.h.emp'))}</h2>${info}<h2>${esc(t('ew.h.att'))}</h2>${att}<h2>${esc(t('ew.h.acts'))}</h2>${act}`;
  return docHTML({ title: t('ew.title'), ref: `RPT-WORK-${(e.id || 'USER').toUpperCase()}-${R.x.to}`, sub: `${R.name} · ${periodTxt(R.x.from, R.x.to)}`, body, land: true });
}
function pgReports() {
  const s = stats();
  const tiles = [['employees', 'users', 't-cy', DB.employees.length], ['couriers', 'users', 't-gr', courierEmps().length], ['vehicles', 'truck', 't-bl', DB.vehicles.length], ['licenses', 'shield', 't-vi', DB.licenses.length], ['requests', 'circle-check', 't-sa', DB.requests.length], ['ops', 'activity', 't-gr', OPS()?.rows.length || 0], ['maintenance', 'wrench', 't-co', DB.maint.length], ['custody', 'wallet', 't-sa', DB.requests.filter(r => ['custody', 'custody_maint', 'parts', 'advance'].includes(r.type)).length], ...(canView('finance') ? [['payments', 'wallet', 't-co', finReqs().length], ['vouchers', 'receipt', 't-vi', allVouchers().length]] : []), ...(seesEntitlement() ? [['entitlement', 'target', 't-sa', OPS()?.rows.length || DB.ops?.rows.length || 0]] : [])].filter(([k]) => repList() ? repList().includes(k) : k !== 'couriers');
  const tot = s.tracked || 1;
  const rq = k => DB.requests.filter(r => r.status === k).length;
  const rt = DB.requests.length || 1;
  return `<div class="pg">${phead(t('page.reports'), t('rep.desc'))}
    <div class="grid g3 stag">${tiles.map(([k, i, tone, n]) => `<div class="card glass spot kpi rtile ${tone}"><div class="top"><span>${esc(t('rep.' + k))}</span><span class="orb">${ic(i)}</span></div><div class="num" data-count="${n}">${nf(n)}</div><div class="rbtns">${btn('exportCSV', t('rep.export'), { cls: 'sm', icon: 'download', data: { k } })}${btn('pdfReport', t('rep.pdf'), { cls: 'sm pri', icon: 'file-pdf', data: { k } })}</div></div>`).join('')}</div>
    ${repAllowed('summary') ? card(chead(t('print.summary'), t('print.summarySub'), btn('pdfReport', t('rep.pdf'), { cls: 'pri', icon: 'file-pdf', data: { k: 'summary' } }))) : ''}
    ${repAllowed('empWork') ? `<div class="mt">${card(chead(t('ew.title'), t('ew.cardSub'), btn('empWork', t('ew.open'), { cls: 'pri', icon: 'file-pdf' })))}</div>` : ''}
    <div class="grid g2 mt stag">${card(chead(t('rep.health'), t('rep.healthSub')) + (s.tracked ? `<div class="stack"><i style="--w:${s.healthy / tot * 100};--c:var(--ok)"></i><i style="--w:${s.soon / tot * 100};--c:var(--warn)"></i><i style="--w:${s.expired / tot * 100};--c:var(--bad)"></i></div><div class="legend"><span><i style="--c:var(--ok)"></i>${esc(t('rep.valid'))} · ${s.healthy}</span><span><i style="--c:var(--warn)"></i>${esc(t('rep.soon'))} · ${s.soon}</span><span><i style="--c:var(--bad)"></i>${esc(t('rep.expired'))} · ${s.expired}</span></div>` : `<div class="mut">${esc(t('rep.nodata'))}</div>`))}
    ${card(chead(t('rep.flow'), t('rep.flowSub')) + (DB.requests.length ? `<div class="stack"><i style="--w:${rq('approved') / rt * 100};--c:var(--ok)"></i><i style="--w:${rq('pending') / rt * 100};--c:var(--warn)"></i><i style="--w:${rq('rejected') / rt * 100};--c:var(--bad)"></i><i style="--w:${(rq('in_progress') + rq('done')) / rt * 100};--c:var(--info)"></i></div><div class="legend"><span><i style="--c:var(--ok)"></i>${esc(t('st.approved'))} · ${rq('approved')}</span><span><i style="--c:var(--warn)"></i>${esc(t('st.pending'))} · ${rq('pending')}</span><span><i style="--c:var(--bad)"></i>${esc(t('st.rejected'))} · ${rq('rejected')}</span><span><i style="--c:var(--info)"></i>${esc(t('rep.tasks'))} · ${rq('in_progress') + rq('done')}</span></div>` : `<div class="mut">${esc(t('rep.nodata'))}</div>`))}</div></div>`;
}
