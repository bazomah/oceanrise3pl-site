/* ================= pages & actions ================= */
const UI = { page: 'overview', tab: {}, q: {}, flt: {}, dr: {} };
const A_ = {};
const PAGE_ICON = { overview: 'layout', people: 'users', fleet: 'truck', ops: 'activity', licenses: 'shield', approvals: 'circle-check', reports: 'chart', attendance: 'clock', alerts: 'bell', portal: 'user-circle', users: 'user-cog', settings: 'settings' };
const TYPE_TONE = { doc_renew: ['id', 't-cy'], supplies: ['package', 't-vi'], parts: ['package', 't-vi'], ops_request: ['clipboard', 't-bl'], custody: ['briefcase', 't-vi'], iqama_renew: ['shield', 't-cy'], license_renew: ['shield', 't-vi'], hire_courier: ['user', 't-gr'], expense: ['receipt', 't-co'], notice: ['bell', 't-co'], leave: ['calendar', 't-cy'], advance: ['receipt', 't-sa'], general: ['file', 't-bl'], task: ['clipboard', 't-vi'], balance: ['calendar-plus', 't-cy'], custody: ['briefcase', 't-vi'], parts: ['package', 't-sa'], custody_maint: ['wallet', 't-co'] };
/* approval routes of the permissions document (the server builds the same route) */
/* approval routes: wfRoute() in the request portal (the server builds the same route, v41) */
const STEP_ROLES = { hrm: ['hr_manager', 'ceo'], hrx: ['hr_manager'], hr: ['hr_manager', 'hr_officer', 'ceo'], ceo: ['ceo'], fim: ['finance_manager', 'ceo'], flm: ['fleet_manager', 'ceo'], opm: ['ops_manager', 'ceo'], ops: ['ops_manager', 'ceo'], fleet: ['fleet_manager', 'ceo'], direct: ['ops_manager', 'fleet_manager', 'ceo'] };
const overLimit = r => { const a = Number(r.amount) || 0, ro = user().role; if (a <= 0 || ro === 'ceo') return false; const l = (DB.limits || {})[ro]; return l === undefined || l === null || a > Number(l); };
const SAR = n => `${typeof n === 'string' ? n : nf(n)} ${t('sar')}`;
const maintOf = id => DB.maint.find(m => m.id === id);
const linkedReqs = m => DB.requests.filter(r => r.maintId === m.id);
const maintLabel = m => { if (!m) return ''; const v = veh(m.vehicleId) || {}; return `${m.id} · ${v.type || ''} ${v.plate || m.plate || ''}`.replace(/\s+/g, ' ').trim(); };
const staffUsers = () => DB.users.filter(u => u.status === 'active' && !isField(u));
const userOpts = () => [['', t('assign.none')], ...staffUsers().map(u => [u.id, `${userName(u)} · ${t('role.' + u.role)}`])];
const DEPTS = ['operations', 'hr', 'fleet', 'admin'];
const EXP_CATS = ['fuel', 'maintenance', 'government', 'rent', 'telecom', 'office', 'transport', 'other'];
const DOC_NO = { iqama: 'iqamaNo', ajeer: 'ajeerNo', driver: 'driverNo' };
const opts = (list, prefix) => list.map(k => [k, t(prefix + k)]);
const empOpts = () => DB.employees.map(e => [e.id, `${e.name} (${e.id})`]);
const vehOpts = () => DB.vehicles.map(v => [v.id, `${v.type || ''} · ${v.plate || v.id}`]);
const veh = id => DB.vehicles.find(v => v.id === id);
const emp = id => DB.employees.find(e => e.id === id);

/* ---------- requests ---------- */
function addRequest(o) {
  /* review steps that belong to the creator's own role are passed; the last step never is */
  const steps = wfRoute(o.type, o.empId, Number(o.amount) || 0); let skip = true;
  let workflow = o.type === 'task' ? [] : steps.map((role, i) => { if (skip && i < steps.length - 1 && STEP_ROLES[role].includes(user().role)) return { role, status: 'done', by: userName(user()), at: today(), note: '', auto: true }; const st = skip ? 'current' : 'pending'; skip = false; return { role, status: st }; });
  if (o.type === 'notice' && user().role === 'ceo') workflow = [{ role: 'ceo', status: 'done', by: userName(user()), at: today(), note: '', auto: true }, { role: 'hrx', status: 'current' }];
  const r = Object.assign({ id: nextId('req', 'REQ-', 4), date: today(), status: 'pending', workflow, createdBy: user().id }, o);
  if (o.type === 'task') r.status = 'in_progress';
  DB.requests.push(r); save(); return r;
}
const curStep = r => (r.workflow || []).find(w => w.status === 'current');
function canAct(r) {
  const c = curStep(r);
  return r.status === 'pending' && c && canApprove('approvals') && r.createdBy !== user().id && ((STEP_ROLES[c.role] || []).includes(user().role) || (r.type !== 'notice' && r.assignedTo === user().id));
}
function advanceReq(id, action, note, opt) {
  const r = DB.requests.find(x => x.id === id); if (!r) return;
  const c = curStep(r); if (!c) return;
  c.by = userName(user()); c.at = today(); c.note = note || '';
  if (action === 'approve' && opt && opt.amount !== undefined) r.amount = opt.amount;
  if (action === 'approve' && !r.workflow.some(w => w.status === 'pending') && overLimit(r)) {
    /* the last approver is above his limit: approved on his side, then the CEO decides */
    c.status = 'done'; r.workflow.push({ role: 'ceo', status: 'current' });
    toast(t('rq.toCeo', { n: SAR((DB.limits || {})[user().role] || 0) }), 'warn'); save(); render(); return;
  }
  if (action === 'approve') {
    c.status = 'done';
    const nx = r.workflow.find(w => w.status === 'pending');
    if (nx) nx.status = 'current';
    else {
      r.status = 'approved'; r.decidedAt = today();
      if (isFinReq(r)) r.pay = { status: 'due', at: today() };
      if (r.type === 'notice' && Number(r.deduct) > 0) r.ded = { status: 'due', amount: Number(r.deduct), at: today() };
      if (r.type === 'leave') { const e = emp(r.empId); if (e) e.lastLeave = r.to; }
      if (r.type === 'balance') { const e = emp(r.empId); if (e) { const n = Number(r.days || 0); e.annual = Number(e.annual ?? 21) + n; (e.balLog = e.balLog || []).push({ date: today(), days: n, reason: r.details || '', by: userName(user()), ref: r.id }); } }
    }
    toast(t('toast.approved'));
  } else { c.status = 'rejected'; r.status = 'rejected'; r.decidedAt = today(); r.note = note; toast(t('toast.rejected'), 'warn'); }
  save(); render();
}
function stepsHTML(steps) {
  return `<div class="steps">${steps.map((s, i) => `${i ? `<span class="conn ${steps[i - 1].st === 'done' ? 'done' : ''}"></span>` : ''}<div class="step ${s.st}"><span class="nd">${s.st === 'done' ? ic('check') : s.st === 'rej' ? ic('x') : s.st === 'cur' ? ic('hourglass') : ''}</span>${esc(s.label)}</div>`).join('')}</div>`;
}
const wfSteps = r => stepsHTML([...(r.workflow || []).map(w => ({ label: t('wf.' + w.role), st: w.status === 'done' ? 'done' : w.status === 'current' ? 'cur' : w.status === 'rejected' ? 'rej' : '' })), ...finSteps(r)]);
function reqTitle(r) {
  if (r.type === 'task') return r.title;
  if (r.type === 'parts' && r.partName) return `${r.partName} × ${r.qty || 1}`;
  if (r.type === 'supplies' && r.itemName) return `${t('rqsvc.sup.' + (r.supplyKind || 'supplies'))}: ${r.itemName} × ${r.qty || 1}`;
  if (r.type === 'doc_renew') return `${r.doc === 'other' && r.docName ? r.docName : t('rqsvc.doc.' + (r.doc || 'other'))} — ${r.subjectName || ''}`;
  return (r.details || t('rtype.' + r.type)).slice(0, 90);
}
function reqMeta(r) {
  const meta = [`${ic('user')}${esc(r.from)}`, `${ic('calendar')}${esc(fmtDate(r.date))}`];
  if (r.type === 'leave') meta.push(`${ic('clock')}${t('req.daysN', { n: r.days })} · ${t('lk.' + r.leaveKind)}`);
  if (r.type === 'balance') meta.push(`${ic('calendar-plus')}+${t('req.daysN', { n: r.days })}`);
  if (r.amount && r.type !== 'leave') meta.push(`${ic('receipt')}${SAR(r.amount)}`);
  if (r.vendor) meta.push(`${ic('package')}${esc(r.vendor)}`);
  if (r.maintId) meta.push(`${ic('wrench')}${esc(maintLabel(maintOf(r.maintId)) || r.maintId)}`);
  if (r.holderName) meta.push(`${ic('briefcase')}${esc(r.holderName)}`);
  if (r.subjectName) meta.push(`${ic('user')}${esc(r.subjectName)}`);
  if (r.refLabel) meta.push(`${ic('shield')}${esc(r.refLabel)}`);
  if (r.count) meta.push(`${ic('users')}${esc(t('hire.countN', { n: r.count }))}`);
  if (r.noticeKind) meta.push(`${ic('bell')}${esc(t('notice.' + noticeKindOf(r)))}${r.deduct ? ' · ' + SAR(r.deduct) : ''}`);
  if (r.priority) meta.push(`${ic('flag')}${esc(t('pr.' + r.priority))}`);
  if (r.vehicleId) { const v = veh(r.vehicleId); meta.push(`${ic('truck')}${esc(v ? `${v.type || ''} ${v.plate || v.id}`.trim() : r.vehicleId)}`); }
  if (r.ded) meta.push(dedChip(r));
  if (r.dept) meta.push(`${ic('layout')}${esc(t('dept.' + r.dept))}`);
  if ((r.files || []).length) meta.push(`${ic('paperclip')}${r.files.length}`);
  if (r.assignedName) meta.push(`${ic('user-check')}${esc(t('assign.to'))}: ${esc(r.assignedName)}`);
  return meta;
}
function reqCard(r) {
  const [i, tone] = TYPE_TONE[r.type] || TYPE_TONE.general;
  const tone2 = r.status === 'approved' || r.status === 'done' ? 'ok' : r.status === 'rejected' ? 'bad' : 'warn';
  const meta = reqMeta(r);
  const acts = [];
  if (canAct(r)) acts.push(btn('quickApprove', t('act.approve'), { cls: 'ok sm', icon: 'check', data: { id: r.id } }));
  if (r.type === 'task' && r.status === 'in_progress' && canEdit('overview')) acts.push(btn('taskDone', t('act.complete'), { cls: 'ok sm', icon: 'check', data: { id: r.id } }));
  acts.push(finBtns(r, true));
  acts.push(btn('reqDetail', t('act.details'), { cls: 'sm', icon: 'file', data: { id: r.id } }), btn('printReq', '', { cls: 'sm', icon: 'printer', title: t('print.form'), data: { id: r.id } }));
  return `<div class="rq card glass spot"><span class="orb ${tone}">${ic(i)}</span><div><div style="display:flex;gap:9px;align-items:center;margin-bottom:6px;flex-wrap:wrap">${chip(t('rtype.' + r.type), 'info nodot')}${chip(t('st.' + r.status), tone2)}${payChip(r)}<span class="mut sm">${esc(r.id)}</span></div><h4>${esc(reqTitle(r))}</h4><div class="meta">${meta.map(m => `<span style="display:inline-flex;gap:6px;align-items:center">${m}</span>`).join('')}</div>${r.workflow.length ? wfSteps(r) : ''}</div><div class="ra">${acts.join('')}</div></div>`;
}
A_.reqDetail = d => {
  const r = DB.requests.find(x => x.id === d.id); if (!r) return;
  const act = canAct(r), canAssign = r.status === 'pending' && r.type !== 'task' && r.type !== 'notice' && (canFull('approvals') || (canApprove('approvals') && !!curStep(r) && (STEP_ROLES[curStep(r).role] || []).includes(user().role)));
  const kv = [[t('req.from'), r.from], [t('req.type'), t('rtype.' + r.type)], [t('req.date'), fmtDate(r.date)], [t('req.status'), t('st.' + r.status)]];
  if (r.type === 'leave') kv.push([t('req.leave'), `${t('lk.' + r.leaveKind)} · ${fmtDate(r.fromDate)} → ${fmtDate(r.to)} (${t('req.daysN', { n: r.days })})`]);
  if (r.type === 'balance') kv.push([t('req.days'), `+${t('req.daysN', { n: r.days })}`]);
  if (r.amount && r.type !== 'leave') kv.push([t('req.amount'), SAR(r.amount)]);
  if (r.maintId) { const m = maintOf(r.maintId); kv.push([t('req.maint'), `${maintLabel(m) || r.maintId}${m ? ' — ' + m.issue : ''}`]); }
  if (r.vendor) kv.push([t('req.vendor'), r.vendor]);
  if (r.holderName) kv.push([t('req.holder'), r.holderName]);
  if (r.category) kv.push([t('exp.cat'), t('ecat.' + r.category)]);
  if (r.type === 'notice') { kv.push([t('req.subject'), `${r.subjectName || '—'} (${r.empId || '—'})`], [t('notice.kind'), t('notice.' + noticeKindOf(r))], [t('notice.deduct'), Number(r.deduct) > 0 ? SAR(r.deduct) : '—']); if (r.violation) kv.push([t('rq.violation'), r.violation]); if (r.issuedBy) kv.push([t('rq.issuedBy'), r.issuedBy]); if (r.ded) kv.push([t('ded.state'), dedChip(r), true]); }
  if (r.type === 'doc_renew') { kv.push([t('rq.doc'), r.doc === 'other' && r.docName ? r.docName : t('rqsvc.doc.' + (r.doc || 'other'))], [t('rq.docFor'), r.subjectName || '—']); if (r.months) kv.push([t('renew.extend'), t('renew.m' + r.months)]); }
  if (r.partName) kv.push([t('rq.partName'), `${r.partName} × ${r.qty || 1}`]);
  if (r.itemName) kv.push([t('rq.item'), `${t('rqsvc.sup.' + (r.supplyKind || 'supplies'))}: ${r.itemName} × ${r.qty || 1}`]);
  if (r.item) kv.push([t('rq.custodyItem'), r.item]);
  if (r.vehicleId) { const v = veh(r.vehicleId); kv.push([t('veh.vehicle'), v ? `${v.type || ''} ${v.plate || v.id}`.trim() : r.vehicleId]); }
  if (r.reason) kv.push([t('rq.need'), r.reason]);
  if (r.priority) kv.push([t('mnt.priority'), t('pr.' + r.priority)]);
  if (r.type === 'expense' && r.dept) kv.push([t('rq.beneficiary'), t('dept.' + r.dept)]);
  if (r.items) kv.push([t('req.items'), `<span style="white-space:pre-line">${esc(r.items)}</span>`, true]);
  if (r.type === 'task' && r.assignee) kv.push([t('task.assignee'), r.assignee]);
  if (r.assignedName) kv.push([t('req.assigned'), r.assignedName]);
  kv.push([t('req.details'), r.type === 'task' ? `${r.title} — ${r.details || ''}` : r.details || '—']);
  if (r.type === 'notice') kv.push([t('notice.reasonEn'), r.detailsEn ? `<span dir="ltr">${esc(r.detailsEn)}</span>` : '—', true]);
  if (r.note) kv.push([t('req.note'), r.note]);
  const hist = (r.workflow || []).filter(w => w.at).map(w => `<div class="kv"><span>${esc(t('wf.' + w.role))} · ${esc(w.by)} · ${esc(fmtDate(w.at))}</span><b>${esc(t('wfs.' + w.status))}${w.note ? ' — ' + esc(w.note) : ''}</b></div>`).join('');
  const alog = (r.assignLog || []).map(l => `<div class="kv"><span>${esc(t('req.assignLog'))} · ${esc(l.by)} · ${esc(fmtDate(l.date))}</span><b>${esc(l.to || t('assign.none'))}</b></div>`).join('');
  openModal({
    title: `${t('req.title')} ${r.id}`, size: 'lg', desc: t('rtype.' + r.type),
    body: kv.map(([k, v, raw]) => `<div class="kv"><span>${esc(k)}</span><b>${raw ? v : esc(v)}</b></div>`).join('') +
      ((r.files || []).length ? `<h4 style="margin:20px 0 2px">${esc(t('req.files'))}</h4>${filesHTML(r.files)}` : '') + payHTML(r) +
      (r.workflow.length ? `<h4 style="margin:20px 0 4px">${esc(t('req.flow'))}</h4>${wfSteps(r)}${hist}${alog}` : '') +
      (canAssign ? `<div class="fld" style="margin-top:18px"><label for="f-assign">${esc(t('assign.to'))}</label><select class="in" id="f-assign">${userOpts().map(([v, l]) => `<option value="${esc(v)}" ${v === (r.assignedTo || '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select><div class="hint">${esc(t('assign.hint'))}</div></div>` : '') +
      (act && ['parts', 'supplies'].includes(r.type) && curStep(r) && curStep(r).role === 'flm' ? `<div class="fld" style="margin-top:18px"><label for="f-cost">${esc(t('rq.setCost'))} (${esc(t('sar'))})</label><input class="in" id="f-cost" type="number" min="0" value="${Number(r.amount) || ''}"><div class="hint">${esc(t('rq.setCostHint'))}</div></div>` : '') +
      (act ? `<div class="fld" style="margin-top:18px"><label for="f-note">${esc(t('req.decision'))}</label><textarea class="in" id="f-note" placeholder="${esc(t('req.decisionPh'))}"></textarea></div>` : ''),
    noSubmit: !act, cancel: t('act.close'), submit: t('act.approve'),
    extraFoot: finBtns(r) + (r.type === 'notice' ? btn('printNotice', t('nf.printAr'), { icon: 'printer', data: { id: r.id, l: 'ar' } }) + btn('printNotice', t('nf.printEn'), { icon: 'printer', data: { id: r.id, l: 'en' } }) : btn('printReq', t('print.form'), { icon: 'printer', data: { id: r.id } })) + (canAssign ? btn('assignReq', t('assign.btn'), { icon: 'user-check', data: { id: r.id } }) : '') + (act ? btn('rejectReq', t('act.reject'), { cls: 'bad', icon: 'x', data: { id: r.id } }) : ''),
    onSubmit: act ? () => { const c = $('#f-cost'); advanceReq(r.id, 'approve', $('#f-note')?.value.trim(), c && c.value !== '' ? { amount: Number(c.value) } : undefined); return true; } : undefined
  });
};
A_.assignReq = d => {
  const r = DB.requests.find(x => x.id === d.id); if (!r) return;
  const id = $('#f-assign')?.value || ''; const u = DB.users.find(x => x.id === id);
  r.assignedTo = id; r.assignedName = u ? userName(u) : '';
  (r.assignLog = r.assignLog || []).push({ date: today(), by: userName(user()), to: r.assignedName });
  save(); closeModal(); toast(t('assign.done')); render();
};
A_.rejectReq = d => {
  const note = $('#f-note')?.value.trim();
  if (!note) { toast(t('err.reason'), 'warn'); $('#f-note')?.classList.add('err'); return; }
  closeModal(); advanceReq(d.id, 'reject', note);
};
A_.quickApprove = d => advanceReq(d.id, 'approve', '');
A_.taskDone = d => { const r = DB.requests.find(x => x.id === d.id); if (r) { r.status = 'done'; r.doneAt = today(); r.seen = false; save(); toast(t('toast.taskDone')); render(); } };
A_.seeTasks = () => { DB.requests.filter(r => r.type === 'task' && r.status === 'done').forEach(r => (r.seen = true)); save(); render(); };

/* who a task can go to: the dashboard staff (by name and role), then the employees (by name and job) */
function taskPeople() {
  const seen = new Set(), out = [['', t('task.pick')]];
  DB.users.filter(u => u.status === 'active' && u.role !== 'courier').forEach(u => { const n = userName(u); if (!seen.has(n)) { seen.add(n); const r = t('role.' + u.role); out.push([n, n === r ? n : `${n} · ${r}`]); } });
  DB.employees.filter(e => e.status !== 'terminated').forEach(e => { if (e.name && !seen.has(e.name)) { seen.add(e.name); out.push([e.name, `${e.name}${e.job ? ' · ' + e.job : ''} (${e.id})`]); } });
  return out;
}
A_.taskOrder = () => openModal({
  title: t('task.new'), desc: t('task.desc'), submit: t('task.issue'),
  fields: [{ id: 'title', label: t('task.title'), req: true, max: 60, wide: true }, { id: 'details', label: t('task.details'), type: 'textarea', max: 250, wide: true }, { id: 'assignee', label: t('task.assignee'), type: 'select', opts: taskPeople(), req: true, wide: true }],
  onSubmit: v => { if (!v.assignee) return t('task.pickErr'); addRequest({ type: 'task', title: v.title, details: v.details, assignee: v.assignee, from: userName(user()) }); toast(t('toast.taskIssued')); render(); }
});
/* ---------- request portal (v41): one form per service, grouped by department ----------
   Every service opens its own form: no list of request types, nothing carried over from another form.
   Who may raise each type and the route of each type are checked again by the database (guard_request_insert, wf_route). */
/* icons used by the portal (added only when missing) */
Object.entries({
  route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  id: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M15 8h2M15 12h2M7 16h10"/>',
  'user-plus': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
  wallet: '<path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4"/><path d="M4 6v12c0 1.1.9 2 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  'calendar-plus': '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M12 14v6M9 17h6"/>'
}).forEach(([k, v]) => { if (!ICONS[k]) ICONS[k] = v; });
const LEAVE_KINDS = ['annual', 'sick', 'emergency', 'marriage', 'newborn', 'bereavement', 'bereavement_sibling', 'hajj', 'maternity', 'exam', 'iddah', 'unpaid'];
const LEAVE_MAX = { marriage: 5, newborn: 3, bereavement: 5, bereavement_sibling: 3, hajj: 15, maternity: 84, iddah: 130 };
const RQ_DOCS = { iqama: 'emp', ajeer: 'emp', driver: 'emp', istimara: 'veh', insurance: 'veh', inspection: 'veh', opcard: 'veh', license: 'lic', other: '' };
const SUPPLY_KINDS = ['supplies', 'equipment', 'tech_need'];
const myRole = () => (user() || {}).role;
const REQ_CAN = {
  leave: () => true, advance: () => true, custody: () => true, general: () => true,
  balance: () => canFull('people'), doc_renew: () => canFull('people'),
  notice: () => canEdit('people') || ['ceo', 'ops_manager', 'fleet_manager', 'finance_manager'].includes(myRole()),
  parts: () => canEdit('fleet') || myRole() === 'technician', supplies: () => canEdit('fleet') || myRole() === 'technician',
  custody_maint: () => canEdit('fleet'), hire_courier: () => canFull('ops'),
  expense: () => ['ceo', 'ops_manager'].includes(myRole()), ops_request: () => ['ceo', 'ops_manager'].includes(myRole())
};
const canRaise = ty => !!(REQ_CAN[ty] && REQ_CAN[ty]());
/* the route the database builds for a new request: the employee's department manager, then the type's own steps */
const DEPT_STEP = { operations: 'opm', fleet: 'flm', hr: 'hrm', admin: 'ceo' };
function wfRoute(ty, empId, amount) {
  const dm = empId ? DEPT_STEP[(emp(empId) || {}).dept] : null;
  const s = { leave: [dm, 'hrm'], advance: [dm, 'fim'], custody: [dm, 'fim'], balance: ['hrm', 'ceo'], doc_renew: Number(amount) > 0 ? ['hrm', 'fim'] : ['hrm', 'ceo'],
    iqama_renew: ['hrm', 'ceo'], license_renew: ['flm'], hire_courier: ['hr', 'ceo'], expense: ['fim'], parts: ['flm', 'fim'], supplies: ['flm', 'fim'],
    custody_maint: ['flm', 'fim'], notice: ['hrx', 'ceo'], ops_request: ['ceo'] }[ty] || ['ceo'];
  return s.filter(Boolean).filter((x, i, a) => i === 0 || a[i - 1] !== x);
}
const routeText = (ty, empId, amount) => wfRoute(ty, empId, amount).map(r => t('wf.' + r)).join(' ← ');
const noticeKindOf = r => r.noticeKind === 'violation' ? 'violation' : (r.noticeKind === 'deduction' || Number(r.deduct) > 0 ? 'deduction' : 'warning');
const docName = r => t('rqdoc.' + (r.doc || 'other'));
const lic = id => (DB.licenses || []).find(l => l.id === id);
const licOpts = () => (DB.licenses || []).map(l => [l.id, l.name || l.type || l.id]);

/* the services of the portal, by department; a group shows only to people who may use at least one of its services */
function svcGroups() {
  const S = (icon, tone, label, act, data) => ({ icon, tone, label, act, data });
  const g = [
    { k: 'emp', icon: 'user', items: [S('calendar', 't-cy', 'svc.leave', 'newReq', { type: 'leave' }), S('receipt', 't-sa', 'svc.advance', 'newReq', { type: 'advance' }),
      S('briefcase', 't-vi', 'svc.custody', 'newReq', { type: 'custody' }), S('file', 't-bl', 'svc.general', 'newReq', { type: 'general' }), S('wrench', 't-co', 'svc.maint', 'portalMaint', {})] },
    { k: 'hr', icon: 'users', items: [S('calendar-plus', 't-cy', 'svc.balance', 'newReq', { type: 'balance' }), ...Object.keys(RQ_DOCS).map(d => S(RQ_DOCS[d] === 'veh' ? 'truck' : RQ_DOCS[d] === 'lic' ? 'shield' : 'id', 't-cy', 'rqsvc.doc.' + d, 'newReq', { type: 'doc_renew', doc: d }))] },
    { k: 'disc', icon: 'alert', items: ['warning', 'deduction', 'violation'].map(n => S(n === 'deduction' ? 'receipt' : n === 'violation' ? 'alert' : 'bell', 't-co', 'rqsvc.notice.' + n, 'newReq', { type: 'notice', nkind: n })) },
    { k: 'ops', icon: 'activity', items: [S('receipt', 't-co', 'rqsvc.expense', 'newReq', { type: 'expense' }), S('user-plus', 't-gr', 'rqsvc.hire', 'newReq', { type: 'hire_courier' }), S('clipboard', 't-bl', 'rqsvc.ops', 'newReq', { type: 'ops_request' })] },
    { k: 'fleet', icon: 'truck', items: [S('package', 't-vi', 'rqsvc.parts', 'newReq', { type: 'parts' }), ...SUPPLY_KINDS.map(s => S(s === 'equipment' ? 'wrench' : s === 'tech_need' ? 'user-cog' : 'package', 't-vi', 'rqsvc.sup.' + s, 'newReq', { type: 'supplies', skind: s })), S('wallet', 't-sa', 'rqsvc.custodyMaint', 'newReq', { type: 'custody_maint' })] }
  ];
  const out = g.map(x => ({ ...x, items: x.items.filter(i => i.act !== 'newReq' || canRaise(i.data.type)) })).filter(x => x.items.length);
  /* finance reviews and pays: shortcuts to its own queues, within its own approval limit */
  if (canView('finance') && ['ceo', 'finance_manager', 'accountant', 'cashier'].includes(myRole())) out.push({ k: 'fin', icon: 'wallet', fin: true });
  return out;
}
function svcHTML() {
  const groups = svcGroups();
  return groups.map(gr => {
    if (gr.fin) {
      const mine = DB.requests.filter(r => canAct(r)).length, due = finReqs().filter(r => payOf(r).status === 'due').length;
      const lim = myRole() === 'ceo' ? t('rq.noLimit') : (DB.limits || {})[myRole()] !== undefined ? SAR((DB.limits || {})[myRole()]) : '—';
      const btns = [['circle-check', 't-cy', t('rq.fin.review'), 'go', { p: 'approvals' }, mine], ['wallet', 't-sa', t('rq.fin.pay'), 'finTab', { tab: 'payments' }, due], ['receipt', 't-co', t('rq.fin.settle'), 'finTab', { tab: 'settlements' }]];
      return card(chead(t('rqg.fin'), t('rqg.fin.sub', { n: lim })) + `<div class="qa">${btns.map(([i, tone, l, a, d, n]) => `<button class="${tone}" data-act="${a}" ${Object.entries(d).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}><span class="orb">${ic(i)}</span>${esc(l)}${n ? ` <span class="badge">${n}</span>` : ''}</button>`).join('')}</div>`);
    }
    return card(chead(t('rqg.' + gr.k), t('rqg.' + gr.k + '.sub')) + `<div class="qa">${gr.items.map(i => `<button class="${i.tone}" data-act="${i.act}" ${Object.entries(i.data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}><span class="orb">${ic(i.icon)}</span>${esc(t(i.label))}</button>`).join('')}</div>`);
  }).map(h => `<div class="mt">${h}</div>`).join('');
}
A_.finTab = d => { UI.tab.finance = d.tab; go('finance'); };

/* with no service named (the command palette), a short list of the services this person may use */
A_.newReq = d => {
  const ty = d && d.type;
  if (!ty) {
    const items = svcGroups().filter(g => !g.fin).flatMap(g => g.items.map(i => ({ ...i, g: g.k })));
    openModal({ title: t('req.new'), desc: t('rq.pickDesc'), size: 'lg', noSubmit: true,
      body: svcGroups().filter(g => !g.fin).map(g => `<h4 style="margin:14px 0 8px">${esc(t('rqg.' + g.k))}</h4><div class="qa">${g.items.map(i => `<button type="button" class="${i.tone}" data-act="${i.act}" ${Object.entries(i.data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}><span class="orb">${ic(i.icon)}</span>${esc(t(i.label))}</button>`).join('')}</div>`).join('') || emptyState(t('rq.noneT'), '') });
    return items;
  }
  if (!canRaise(ty)) { toast(t('rq.notAllowed'), 'warn'); return; }
  const F = RQ_FORMS[ty]; if (!F) return;
  closeModal();
  const f = F(d || {});
  openModal({
    title: f.title, desc: f.desc || '', submit: t('act.submit'), size: 'lg',
    pre: `<div class="note info" style="margin-bottom:12px">${ic('route')}<div><b>${esc(t('rq.route'))}:</b> <span id="rqRoute">${esc(f.route ? f.route() : routeText(ty, f.empId || '', 0))}</span></div></div>`,
    fields: f.fields,
    onOpen: form => { if (f.onOpen) f.onOpen(form); },
    onSubmit: v => {
      const rec = f.build(v); if (typeof rec === 'string') return rec;
      const files = [...(v.files || []), ...(v.quote || [])];
      return withFiles(files, 'req', saved => { addRequest({ ...rec, files: saved }); closeModal(); toast(t('toast.submitted')); render(); });
    }
  });
};
const onBehalf = () => (!canEdit('people') || !DB.employees.length) ? [] : [{ id: 'emp', label: t('req.onBehalf'), type: 'select', opts: [['', t('opt.self')], ...empOpts()], wide: true }];
const who = v => { const e = v.emp ? emp(v.emp) : myEmp(); return { e, base: { from: e ? e.name : userName(user()), empId: e ? e.id : '' } }; };
const filesF = (label) => ({ id: 'files', label: label || t('file.title'), type: 'files', kind: 'attach', wide: true });
const prioF = () => ({ id: 'priority', label: t('mnt.priority'), type: 'select', opts: opts(['low', 'medium', 'high'], 'pr.'), value: 'medium' });
const RQ_FORMS = {
  leave: () => ({ title: t('svc.leave'), desc: t('rq.leaveDesc'),
    fields: [...onBehalf(),
      { id: 'kind', label: t('lk.label'), type: 'select', opts: LEAVE_KINDS.map(k => [k, t('lk.' + k) + (LEAVE_MAX[k] ? ` (${t('rq.upTo', { n: LEAVE_MAX[k] })})` : '')]), value: 'annual', wide: true },
      { id: 'from', label: t('req.from_d'), type: 'date', value: today(), req: true }, { id: 'to', label: t('req.to_d'), type: 'date', value: today(), req: true },
      { id: 'details', label: t('rq.leaveNote'), type: 'textarea', wide: true, max: 250 }, filesF(t('rq.leaveFiles'))],
    build: v => {
      const { e, base } = who(v);
      if (!v.from || !v.to || v.to < v.from) return t('err.dates');
      const days = daysBetween(v.from, v.to);
      if (LEAVE_MAX[v.kind] && days > LEAVE_MAX[v.kind]) return t('rq.leaveMax', { k: t('lk.' + v.kind), n: LEAVE_MAX[v.kind] });
      if (e && v.kind === 'annual' && days > leaveBalance(e)) return t('err.balance', { n: leaveBalance(e) });
      return { type: 'leave', ...base, details: v.details || t('lk.' + v.kind), leaveKind: v.kind, fromDate: v.from, to: v.to, days };
    }, empId: (myEmp() || {}).id }),
  advance: () => ({ title: t('svc.advance'), fields: [...onBehalf(), { id: 'amount', label: `${t('req.amount')} (${t('sar')})`, type: 'number', min: 1, req: true }, { id: 'details', label: t('rq.reason'), type: 'textarea', req: true, wide: true, max: 250 }, filesF()],
    build: v => { const { base } = who(v); if (!(Number(v.amount) > 0)) return t('err.amount'); return { type: 'advance', ...base, details: v.details, amount: Number(v.amount) }; }, empId: (myEmp() || {}).id }),
  custody: () => ({ title: t('svc.custody'), fields: [...onBehalf(), { id: 'item', label: t('rq.custodyItem'), req: true, wide: true, max: 80 }, { id: 'amount', label: `${t('rq.custodyValue')} (${t('sar')})`, type: 'number', min: 0 }, { id: 'details', label: t('rq.reason'), type: 'textarea', req: true, wide: true, max: 250 }, filesF()],
    build: v => { const { base } = who(v); return { type: 'custody', ...base, item: v.item, details: v.details, amount: Number(v.amount) || 0 }; }, empId: (myEmp() || {}).id }),
  general: () => ({ title: t('svc.general'), desc: t('rq.generalDesc'), fields: [...onBehalf(), { id: 'subj', label: t('rq.subject'), req: true, wide: true, max: 80 }, { id: 'details', label: t('req.details'), type: 'textarea', req: true, wide: true, max: 250 }, filesF()],
    build: v => { const { base } = who(v); return { type: 'general', ...base, subj: v.subj, details: `${v.subj} — ${v.details}` }; } }),
  balance: () => ({ title: t('svc.balance'), fields: [{ id: 'emp', label: t('rq.employee'), type: 'select', opts: empOpts(), req: true, wide: true }, { id: 'days', label: t('bal.days'), type: 'number', min: 1, req: true, hint: t('bal.hint') }, { id: 'details', label: t('rq.reason'), type: 'textarea', req: true, wide: true, max: 250 }],
    build: v => { const e = emp(v.emp); if (!e) return t('err.needEmp'); if (!(Number(v.days) >= 1)) return t('err.days'); return { type: 'balance', from: e.name, empId: e.id, details: v.details, days: Math.round(Number(v.days)) }; } }),
  doc_renew: d => {
    const doc = RQ_DOCS[d.doc] !== undefined ? d.doc : 'other', on = RQ_DOCS[doc];
    return { title: t('rqsvc.doc.' + doc), desc: t('rq.docDesc'),
      route: () => t('rq.docRoute'),
      fields: [
        ...(on === 'emp' ? [{ id: 'emp', label: t('rq.employee'), type: 'select', opts: empOpts(), req: true, wide: true }] : []),
        ...(on === 'veh' ? [{ id: 'veh', label: t('veh.vehicle'), type: 'select', opts: vehOpts(), req: true, wide: true }] : []),
        ...(on === 'lic' ? [{ id: 'lic', label: t('page.licenses'), type: 'select', opts: licOpts().length ? licOpts() : [['', t('opt.none')]], req: true, wide: true }] : []),
        ...(doc === 'other' ? [{ id: 'docName', label: t('rq.docName'), req: true, wide: true, max: 80 }] : []),
        { id: 'months', label: t('renew.extend'), type: 'select', opts: [['', '—'], ...['3', '6', '12', '24'].map(m => [m, t('renew.m' + m)])], value: doc === 'iqama' ? '12' : '' },
        { id: 'amount', label: `${t('rq.cost')} (${t('sar')})`, type: 'number', min: 0, hint: t('rq.costHint') },
        { id: 'details', label: t('req.details'), type: 'textarea', wide: true, max: 250 }, filesF(t('rq.docFiles'))],
      build: v => {
        const e = on === 'emp' ? emp(v.emp) : null, vh = on === 'veh' ? veh(v.veh) : null, l = on === 'lic' ? lic(v.lic) : null;
        if (on === 'emp' && !e) return t('err.needEmp');
        if (on === 'veh' && !vh) return t('rq.needVeh');
        if (on === 'lic' && !l) return t('err.required');
        const subject = e ? e.name : vh ? `${vh.type || ''} ${vh.plate || vh.id}`.trim() : l ? (l.name || l.type || l.id) : v.docName;
        return { type: 'doc_renew', from: userName(user()), empId: e ? e.id : '', doc, subjectName: subject, vehicleId: vh ? vh.id : '', licId: l ? l.id : '', docName: doc === 'other' ? v.docName : '',
          months: v.months ? Number(v.months) : null, amount: Number(v.amount) || 0, details: v.details || `${t('rqsvc.doc.' + doc)} — ${subject}` };
      } };
  },
  notice: d => {
    const k = ['warning', 'deduction', 'violation'].includes(d.nkind) ? d.nkind : 'warning';
    return { title: t('rqsvc.notice.' + k), desc: t('rq.noticeDesc'), route: () => routeText('notice'),
      fields: [{ id: 'subject', label: t('rq.employee'), type: 'select', opts: empOpts(), req: true, wide: true },
        ...(k === 'deduction' ? [{ id: 'deduct', label: `${t('notice.deduct')} (${t('sar')})`, type: 'number', min: 1, req: true }] : []),
        ...(k === 'violation' ? [{ id: 'violation', label: t('rq.violation'), req: true, wide: true, max: 80 }] : []),
        { id: 'details', label: t('rq.noticeReason'), type: 'textarea', req: true, wide: true, max: 250 },
        { id: 'detailsEn', label: t('notice.reasonEn'), type: 'textarea', req: true, wide: true, max: 250, hint: t('notice.reasonEnHint') },
        filesF(t('rq.evidence'))],
      build: v => {
        const s2 = emp(v.subject); if (!s2) return t('err.needEmp');
        if (k === 'deduction' && !(Number(v.deduct) > 0)) return t('err.amount');
        const en = String(v.detailsEn || '').trim(); if (!en) return t('notice.reasonEnReq');
        return { type: 'notice', from: userName(user()), empId: s2.id, subjectName: s2.name, noticeKind: k, deduct: k === 'deduction' ? Number(v.deduct) : 0,
          violation: k === 'violation' ? v.violation : '', details: v.details, detailsEn: en, issuedBy: userName(user()) };
      } };
  },
  expense: () => ({ title: t('rqsvc.expense'), desc: t('rq.expenseDesc'), route: () => t('rq.moneyRoute', { a: t('wf.fim') }),
    fields: [{ id: 'category', label: t('exp.cat'), type: 'select', opts: opts(EXP_CATS, 'ecat.'), req: true }, { id: 'amount', label: `${t('req.amount')} (${t('sar')})`, type: 'number', min: 1, req: true },
      { id: 'dept', label: t('rq.beneficiary'), type: 'select', opts: opts(DEPTS, 'dept.'), value: 'operations' },
      { id: 'details', label: t('rq.expenseReason'), type: 'textarea', req: true, wide: true, max: 250 }, filesF(t('rq.invoices'))],
    build: v => { if (!(Number(v.amount) > 0)) return t('err.amount'); return { type: 'expense', from: userName(user()), empId: '', dept: v.dept, category: v.category || 'other', amount: Number(v.amount), details: v.details }; } }),
  hire_courier: () => ({ title: t('rqsvc.hire'), fields: [{ id: 'count', label: t('hire.count'), type: 'number', min: 1, value: 1, req: true }, { id: 'details', label: t('rq.hireNote'), type: 'textarea', req: true, wide: true, max: 250 }, filesF()],
    build: v => ({ type: 'hire_courier', from: userName(user()), empId: '', count: Math.max(1, Math.round(Number(v.count) || 1)), details: v.details }) }),
  ops_request: () => ({ title: t('rqsvc.ops'), desc: t('rq.opsDesc'), fields: [{ id: 'subj', label: t('rq.subject'), req: true, wide: true, max: 80 }, { id: 'details', label: t('req.details'), type: 'textarea', req: true, wide: true, max: 250 }, prioF(), filesF()],
    build: v => ({ type: 'ops_request', from: userName(user()), empId: '', subj: v.subj, priority: v.priority, details: `${v.subj} — ${v.details}` }) }),
  parts: d => {
    const mOpts = DB.maint.filter(m => ['open', 'purchased', 'requested'].includes(m.status)).map(m => [m.id, `${maintLabel(m)} — ${String(m.issue).slice(0, 40)}`]);
    const m0 = d.maintId ? maintOf(d.maintId) : null;
    return { title: t('rqsvc.parts'), desc: t('rq.partsDesc'), route: () => t('rq.moneyRoute', { a: `${t('wf.flm')} ← ${t('wf.fim')}` }),
      fields: [{ id: 'veh', label: t('rq.vehicleAsset'), type: 'select', opts: vehOpts(), value: m0 ? m0.vehicleId : '', req: true, wide: true },
        { id: 'maintId', label: t('rq.maintOpt'), type: 'select', opts: [['', t('opt.none')], ...mOpts], value: d.maintId || '', wide: true },
        { id: 'partName', label: t('rq.partName'), req: true, max: 80 }, { id: 'qty', label: t('rq.qty'), type: 'number', min: 1, value: 1, req: true },
        { id: 'details', label: t('rq.partDesc'), type: 'textarea', req: true, wide: true, max: 250 }, { id: 'reason', label: t('rq.need'), type: 'textarea', req: true, wide: true, max: 250 },
        prioF(), { id: 'amount', label: `${t('rq.estCost')} (${t('sar')})`, type: 'number', min: 0, hint: t('rq.estHint') }, { id: 'vendor', label: t('mnt.vendor') },
        filesF(t('rq.photos'))],
      build: v => {
        const vh = veh(v.veh); if (!vh) return t('rq.needVeh');
        if (!(Number(v.qty) >= 1)) return t('rq.needQty');
        return { type: 'parts', from: userName(user()), empId: '', vehicleId: vh.id, maintId: v.maintId || '', partName: v.partName, items: `${v.partName} × ${Number(v.qty)}`, qty: Number(v.qty),
          details: v.details, reason: v.reason, priority: v.priority, vendor: v.vendor || '', amount: Number(v.amount) || 0 };
      } };
  },
  supplies: d => {
    const k = SUPPLY_KINDS.includes(d.skind) ? d.skind : 'supplies';
    return { title: t('rqsvc.sup.' + k), route: () => t('rq.moneyRoute', { a: `${t('wf.flm')} ← ${t('wf.fim')}` }),
      fields: [{ id: 'itemName', label: t('rq.item'), req: true, wide: true, max: 80 }, { id: 'qty', label: t('rq.qty'), type: 'number', min: 1, value: 1, req: true },
        { id: 'veh', label: t('rq.vehicleOpt'), type: 'select', opts: [['', t('opt.none')], ...vehOpts()], wide: true },
        { id: 'details', label: t('rq.need'), type: 'textarea', req: true, wide: true, max: 250 }, prioF(),
        { id: 'amount', label: `${t('rq.estCost')} (${t('sar')})`, type: 'number', min: 0, hint: t('rq.estHint') }, filesF(t('rq.photos'))],
      build: v => {
        if (!(Number(v.qty) >= 1)) return t('rq.needQty');
        return { type: 'supplies', from: userName(user()), empId: '', supplyKind: k, itemName: v.itemName, qty: Number(v.qty), vehicleId: v.veh || '', details: v.details, priority: v.priority, amount: Number(v.amount) || 0 };
      } };
  },
  custody_maint: d => {
    const mOpts = DB.maint.filter(m => ['open', 'purchased'].includes(m.status)).map(m => [m.id, `${maintLabel(m)} — ${String(m.issue).slice(0, 40)}`]);
    return { title: t('rqsvc.custodyMaint'), route: () => t('rq.moneyRoute', { a: `${t('wf.flm')} ← ${t('wf.fim')}` }),
      fields: [{ id: 'maintId', label: t('req.maint'), type: 'select', opts: mOpts.length ? mOpts : [['', t('opt.none')]], value: d.maintId || '', req: true, wide: true },
        ...(DB.employees.length ? [{ id: 'holder', label: t('req.holder'), type: 'select', opts: [['', t('cust.other')], ...empOpts()] }] : []),
        { id: 'amount', label: `${t('req.amount')} (${t('sar')})`, type: 'number', min: 1, req: true }, { id: 'details', label: t('req.details'), type: 'textarea', req: true, wide: true, max: 250 }, filesF()],
      build: v => {
        if (!v.maintId) return t('err.needMaint'); if (!(Number(v.amount) > 0)) return t('err.amount');
        const h = v.holder ? emp(v.holder) : null;
        return { type: 'custody_maint', from: userName(user()), empId: h ? h.id : '', holderName: h ? h.name : '', details: v.details, maintId: v.maintId, amount: Number(v.amount) };
      } };
  }
};
A_.leaveFor = d => {
  const e = emp(d.id); if (!e) return;
  openModal({
    title: t('leave.new'), desc: `${e.name} · ${t('leave.balance')}: ${t('req.daysN', { n: leaveBalance(e) })}`, submit: t('act.submit'),
    fields: [{ id: 'kind', label: t('lk.label'), type: 'select', opts: opts(['annual', 'sick', 'emergency'], 'lk.') }, { id: 'from', label: t('req.from_d'), type: 'date', value: today(), req: true }, { id: 'to', label: t('req.to_d'), type: 'date', value: today(), req: true }, { id: 'details', label: t('req.details'), type: 'textarea', wide: true, max: 250 }],
    onSubmit: v => {
      if (v.to < v.from) return t('err.dates');
      const days = daysBetween(v.from, v.to);
      if (v.kind === 'annual' && days > leaveBalance(e)) return t('err.balance', { n: leaveBalance(e) });
      addRequest({ type: 'leave', from: e.name, empId: e.id, details: v.details || t('lk.' + v.kind), leaveKind: v.kind, fromDate: v.from, to: v.to, days });
      toast(t('toast.submitted')); render();
    }
  });
};

/* ---------- renew helper ---------- */
/* periods offered: most documents 6 to 36 months; the residency (iqama) 3 to 12 months, and a typed date must stay inside that range */
const RENEW_MONTHS = { def: { opts: ['6', '12', '24', '36'], value: '12' }, iqama: { opts: ['3', '6', '9', '12'], value: '12', min: 3, max: 12 } };
function renewModal({ title, desc, current, onDone, kindOpts, months }) {
  const M = RENEW_MONTHS[months] || RENEW_MONTHS.def;
  openModal({
    title, desc, submit: t('act.renew'),
    fields: [
      ...(kindOpts ? [{ id: 'kind', label: t('renew.which'), type: 'select', opts: kindOpts, wide: true }] : []),
      { id: 'months', label: t('renew.extend'), type: 'select', opts: [...M.opts.map(m => [m, t('renew.m' + m)]), ['', t('renew.custom')]], value: M.value },
      { id: 'date', label: t('renew.newDate'), type: 'date', hint: M.min ? t('renew.hintRange', { a: M.min, b: M.max }) : t('renew.hint') },
      { id: 'note', label: t('renew.note'), wide: true }
    ],
    onSubmit: v => {
      let nd = v.date; const base = typeof current === 'function' ? current(v.kind) : current;
      if (!nd) { if (!v.months) return t('err.newdate'); nd = addMonths(base, v.months); }
      if (nd <= today()) return t('err.future');
      if (M.min && v.date && (nd < addMonths(base || today(), M.min) || nd > addMonths(base || today(), M.max))) return t('err.renewRange', { a: M.min, b: M.max });
      onDone(nd, v); save(); toast(t('toast.renewed')); render();
    }
  });
}
