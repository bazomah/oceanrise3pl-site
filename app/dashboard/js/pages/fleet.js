/* ================= FLEET ================= */
function vehForm(id) {
  const v = id ? veh(id) : {};
  const f = [
    { section: t('veh.secVehicle'), desc: t('veh.secVehicleD'), icon: 'truck', tone: 't-bl' },
    { id: 'type', label: t('veh.type'), req: true, value: v.type, ph: t('veh.typePh'), wide: true },
    { id: 'plate', label: t('veh.plate'), type: 'plate', req: true, value: v.plate, hint: t('veh.plateHint'), wide: true },
    { section: t('doc.registration'), desc: t('veh.secRegD'), icon: 'file', tone: 't-gr' },
    { id: 'registrationNo', label: t('veh.regNo'), req: true, value: v.registrationNo }, { id: 'registrationExpiry', label: t('veh.regExp'), type: 'date', req: true, value: v.registrationExpiry },
    { section: t('doc.inspection'), desc: t('veh.secInspD'), icon: 'shield', tone: 't-cy' },
    { id: 'inspectionExpiry', label: t('veh.inspExp'), type: 'date', req: true, value: v.inspectionExpiry, wide: true },
    { section: t('doc.opcard'), desc: t('veh.secOpD'), icon: 'circle-check', tone: 't-vi' },
    { id: 'opCardNo', label: t('veh.opNo'), value: v.opCardNo }, { id: 'opCardExpiry', label: t('veh.opExp'), type: 'date', value: v.opCardExpiry },
    { section: t('veh.secMaint'), desc: t('veh.secMaintD'), icon: 'wrench', tone: 't-sa' },
    { id: 'lastMaintenance', label: t('veh.lastMaint'), type: 'date', value: v.lastMaintenance, wide: true }
  ];
  openModal({
    title: id ? t('veh.edit') : t('veh.add'), desc: t('veh.desc'), size: 'xl', fields: f, submit: id ? t('act.save') : t('veh.add'),
    onSubmit: x => {
      if ((x.opCardNo && !x.opCardExpiry) || (!x.opCardNo && x.opCardExpiry)) return t('err.pair');
      if (DB.vehicles.some(o => o.id !== id && o.plate === x.plate)) return t('err.dupPlate');
      if (id) Object.assign(v, x); else DB.vehicles.push({ id: nextId('veh', 'V-'), ...x, status: 'ready', drivers: [], log: [] });
      save(); toast(t(id ? 'toast.saved' : 'toast.added')); render();
    }
  });
}
A_.addVeh = () => vehForm();
A_.editVeh = d => vehForm(d.id);
A_.delVeh = d => delWithReason(t('veh.delConfirm'), () => [...DB.vehicles.filter(v => v.id === d.id), ...DB.maint.filter(m => m.vehicleId === d.id)], () => { DB.vehicles = DB.vehicles.filter(v => v.id !== d.id); DB.maint = DB.maint.filter(m => m.vehicleId !== d.id); });
A_.renewVeh = d => {
  const v = veh(d.id);
  renewModal({ title: t('act.renew'), desc: `${v.type} · ${v.plate}`, kindOpts: opts(Object.keys(VDOC_KINDS), 'doc.'), current: k => v[VDOC_KINDS[k]], onDone: (nd, f) => { v[VDOC_KINDS[f.kind]] = nd; (v.log = v.log || []).push({ date: today(), text: t('log.renewed', { d: t('doc.' + f.kind), x: fmtDate(nd) }) }); } });
};
A_.assignDriver = d => {
  const v = veh(d.id);
  openModal({
    title: t('drv.add'), desc: `${v.type} · ${v.plate}`, submit: t('act.assign'),
    fields: [{ id: 'emp', label: t('drv.emp'), type: 'select', opts: [['', t('opt.choose')], ...empOpts()], wide: true }, { id: 'name', label: t('drv.name'), hint: t('drv.nameHint'), wide: true }, { id: 'since', label: t('drv.since'), type: 'date', value: today(), req: true }],
    onSubmit: x => {
      const e = x.emp ? emp(x.emp) : null; const name = e ? e.name : x.name;
      if (!name) return t('err.driver');
      v.drivers.push({ name, empId: e ? e.id : '', since: x.since, active: true });
      if (e) e.vehicleId = v.id;
      (v.log = v.log || []).push({ date: today(), text: t('log.assigned', { n: name }) });
      save(); toast(t('toast.assigned')); render();
    }
  });
};
A_.handover = d => {
  const v = veh(d.id); const dr = v.drivers[Number(d.i)]; if (!dr) return;
  dr.active = false; dr.until = today(); const e = emp(dr.empId); if (e && e.vehicleId === v.id) e.vehicleId = '';
  (v.log = v.log || []).push({ date: today(), text: t('log.handover', { n: dr.name }) });
  save(); toast(t('toast.handover')); render();
};
A_.vehLog = d => {
  const v = veh(d.id);
  const drv = v.drivers.map(x => `<div class="kv"><span>${avatar(x.name, 'sm')} &nbsp; <b style="color:var(--ink)">${esc(x.name)}</b></span><b>${esc(fmtDate(x.since))} → ${x.active ? esc(t('drv.current')) : esc(fmtDate(x.until))}</b></div>`).join('') || `<div class="mut">${esc(t('drv.none'))}</div>`;
  const log = (v.log || []).slice().reverse().map(l => `<div class="kv"><span>${esc(fmtDate(l.date))}</span><b>${esc(l.text)}</b></div>`).join('') || `<div class="mut">${esc(t('log.none'))}</div>`;
  const mt = DB.maint.filter(m => m.vehicleId === v.id).map(m => `<div class="kv"><span>${esc(fmtDate(m.opened))}</span><b>${esc(m.issue)} — ${esc(t('mst.' + m.status))}</b></div>`).join('');
  openModal({ title: `${v.type} · ${v.plate}`, desc: t('veh.logDesc'), size: 'lg', noSubmit: true, cancel: t('act.close'), body: `<h4 style="margin-bottom:6px">${esc(t('drv.history'))}</h4>${drv}<h4 style="margin:22px 0 6px">${esc(t('log.title'))}</h4>${log}${mt ? `<h4 style="margin:22px 0 6px">${esc(t('tab.maint'))}</h4>${mt}` : ''}` });
};
function docBar(label, date, span = 365) {
  const d = daysUntil(date);
  const w = d === null ? 0 : clamp(d / span * 100, 4, 100);
  return `<div class="dbar"><span>${esc(label)}</span><div class="bar"><i style="--w:${w};--bc:${expTone(d)}"></i></div><span style="color:${expTone(d)}">${d === null ? '—' : d < 0 ? t('exp.expShort') : d + t('unit.d')}</span></div>`;
}
function newMaintModal(vid) {
  if (!DB.vehicles.length) { toast(t('err.needVeh'), 'warn'); return; }
  openModal({
    title: t('mnt.new'), desc: t('mnt.desc'), submit: t('mnt.open'),
    fields: [{ id: 'vehicleId', label: t('veh.vehicle'), type: 'select', opts: vehOpts(), value: vid, wide: true }, { id: 'issue', label: t('mnt.issue'), type: 'textarea', req: true, wide: true, max: 250 }, { id: 'priority', label: t('mnt.priority'), type: 'select', opts: opts(['low', 'medium', 'high'], 'pr.'), value: 'medium' }, { id: 'files', label: t('mnt.photos'), type: 'files', kind: 'attach', wide: true }],
    onSubmit: x => withFiles(x.files, 'mnt', saved => { DB.maint.push({ id: nextId('mnt', 'M-'), vehicleId: x.vehicleId, issue: x.issue, priority: x.priority, status: 'open', opened: today(), by: userName(user()), files: saved }); const v = veh(x.vehicleId); if (v) v.status = 'maintenance'; save(); closeModal(); toast(t('toast.maintOpened')); UI.tab.fleet = 'maint'; render(); })
  });
}
A_.portalMaint = () => {
  const e = myEmp(); const u = user();
  openModal({
    title: t('portal.maint'), desc: t('portal.maintDesc'), submit: t('portal.maintSend'),
    fields: [
      { id: 'vehicleId', label: t('veh.vehicle'), type: 'select', opts: [['', t('mnt.vehOther')], ...vehOpts()], value: e && e.vehicleId ? e.vehicleId : '', wide: true },
      { id: 'plate', label: t('mnt.plateText'), hint: t('mnt.plateHint'), wide: true },
      { id: 'issue', label: t('mnt.issue'), type: 'textarea', req: true, wide: true, max: 250, ph: t('mnt.issuePh') },
      { id: 'priority', label: t('mnt.priority'), type: 'select', opts: opts(['low', 'medium', 'high'], 'pr.'), value: 'medium', wide: true },
      { id: 'files', label: t('mnt.photos'), type: 'files', kind: 'attach', wide: true }
    ],
    onSubmit: x => {
      if (!x.vehicleId && !x.plate) return t('err.vehOrPlate');
      return withFiles(x.files, 'mnt', saved => {
        DB.maint.push({ id: nextId('mnt', 'M-'), vehicleId: x.vehicleId, plate: x.plate, issue: x.issue, priority: x.priority, status: 'requested', source: 'portal', opened: today(), by: e ? e.name : userName(u), byUser: u.id, empId: e ? e.id : '', files: saved });
        save(); closeModal(); toast(t('portal.maintSent')); render();
      });
    }
  });
};
A_.newMaint = d => { if (!canView('fleet')) go(firstPage()); newMaintModal(d?.id); };
A_.maintAccept = d => { const m = DB.maint.find(z => z.id === d.id); m.status = 'open'; m.accepted = today(); const v = veh(m.vehicleId); if (v) { v.status = 'maintenance'; (v.log = v.log || []).push({ date: today(), text: t('log.maintOpen', { i: m.issue }) }); } save(); toast(t('toast.maintAccepted')); render(); };
A_.maintDecline = d => openModal({ title: t('mnt.decline'), desc: t('mnt.declineDesc'), submit: t('mnt.decline'), danger: true, fields: [{ id: 'note', label: t('mnt.declineReason'), type: 'textarea', req: true, wide: true }], onSubmit: x => { const m = DB.maint.find(z => z.id === d.id); Object.assign(m, { status: 'declined', note: x.note, declinedAt: today() }); save(); toast(t('toast.maintDeclined'), 'warn'); render(); } });
A_.maintBuy = d => {
  const m = maintOf(d.id); const lr = linkedReqs(m).filter(r => r.type === 'parts');
  const pr = lr.filter(r => r.status === 'approved').pop(), waiting = lr.some(r => r.status === 'pending');
  openModal({
    title: t('mnt.buy'), desc: t('mnt.buyDesc'), submit: t('act.confirm'),
    pre: waiting && !pr ? `<div class="note warn" style="margin:0 0 14px">${ic('info')}<div>${esc(t('mnt.partsPending'))}</div></div>` : '',
    fields: [{ id: 'vendor', label: t('mnt.vendor'), req: true, value: m.vendor || (pr && pr.vendor) || '' }, { id: 'cost', label: `${t('mnt.cost')} (${t('sar')})`, type: 'number', min: 0, req: true, value: m.cost || (pr && pr.amount) || '' }, { id: 'files', label: t('mnt.receipt'), type: 'files', kind: 'receipt', wide: true }],
    onSubmit: x => withFiles(x.files, 'mnt', saved => { Object.assign(m, { vendor: x.vendor, cost: x.cost, status: 'purchased', purchased: today() }); if (saved.length) m.files = [...(m.files || []), ...saved]; save(); closeModal(); toast(t('toast.saved')); render(); })
  });
};
A_.maintClose = d => openModal({
  title: t('mnt.close'), desc: t('mnt.closeDesc'), submit: t('mnt.close'),
  fields: [{ id: 'note', label: t('mnt.note'), type: 'textarea', wide: true }, { id: 'invNo', label: t('mnt.invNo') }, { id: 'invAmount', label: `${t('mnt.invAmount')} (${t('sar')})`, type: 'number', min: 0 }, { id: 'files', label: t('mnt.invoice'), type: 'files', kind: 'invoice', wide: true, hint: t('mnt.invHint') }],
  onSubmit: x => withFiles(x.files, 'mnt', saved => {
    const m = DB.maint.find(z => z.id === d.id);
    Object.assign(m, { status: 'closed', closed: today(), note: x.note });
    if (x.invNo || x.invAmount || saved.length) { m.invoice = { no: x.invNo, amount: Number(x.invAmount) || 0, files: saved }; if (!m.cost && m.invoice.amount) m.cost = m.invoice.amount; }
    const v = veh(m.vehicleId); if (v) { v.lastMaintenance = today(); if (!DB.maint.some(z => z.vehicleId === v.id && ['open', 'purchased'].includes(z.status))) v.status = 'ready'; (v.log = v.log || []).push({ date: today(), text: t('log.maint', { i: m.issue }) }); }
    save(); closeModal(); toast(t('toast.maintClosed')); render();
  })
});
A_.maintParts = d => A_.newReq({ type: 'parts', maintId: d.id });
A_.maintCustody = d => A_.newReq({ type: 'custody_maint', maintId: d.id });
A_.maintAssign = d => {
  const m = maintOf(d.id);
  openModal({
    title: t('assign.btn'), desc: t('assign.maintHint'), size: 'sm', submit: t('act.save'),
    fields: [{ id: 'user', label: t('assign.to'), type: 'select', opts: userOpts(), value: m.assignedTo || '', wide: true }, { id: 'tech', label: t('assign.tech'), value: m.technician || '', wide: true }],
    onSubmit: x => { const u = DB.users.find(z => z.id === x.user); m.assignedTo = x.user; m.assignedName = u ? userName(u) : ''; m.technician = x.tech; save(); toast(t('assign.done')); render(); }
  });
};
function linkedReqHTML(m, full) {
  const lr = linkedReqs(m);
  if (!lr.length) return `<div class="mut sm" style="margin-top:8px">${esc(t('mnt.noLinked'))}</div>`;
  return lr.map(r => {
    const tone = r.status === 'approved' ? 'ok' : r.status === 'rejected' ? 'bad' : 'warn';
    return `<div class="lreq"><div class="lh">${chip(t('rtype.' + r.type), 'info nodot')}${chip(t('st.' + r.status), tone)}<span class="mut sm">${esc(r.id)}</span>${r.amount ? `<b>${esc(SAR(r.amount))}</b>` : ''}</div>${r.vendor ? `<div class="sm">${esc(t('req.vendor'))}: <b>${esc(r.vendor)}</b></div>` : ''}${r.holderName ? `<div class="sm">${esc(t('req.holder'))}: <b>${esc(r.holderName)}</b></div>` : ''}${full && r.items ? `<div class="ltxt">${esc(r.items)}</div>` : ''}${wfSteps(r)}${filesHTML(r.files)}<div>${btn('reqDetail', t('act.details'), { cls: 'sm', icon: 'file', data: { id: r.id } })}</div></div>`;
  }).join('');
}
const maintOrder = m => (m.source === 'portal' ? ['requested', 'open', 'purchased', 'closed'] : ['open', 'purchased', 'closed']);
const maintSteps = m => { const order = maintOrder(m), idx = order.indexOf(m.status); return stepsHTML(order.map((k, i) => ({ label: t('mst.' + k), st: i < idx ? 'done' : i === idx ? (m.status === 'closed' ? 'done' : 'cur') : '' }))); };
A_.maintDetail = d => {
  const m = maintOf(d.id); if (!m) return;
  const v = veh(m.vehicleId) || {}, staff = !isField(user());
  const kv = [[t('veh.vehicle'), `${v.type || ''} ${v.plate || m.plate || '—'}`.trim()], [t('mnt.priority'), t('pr.' + m.priority)], [t('req.status'), t('mst.' + m.status)], [t('mnt.by'), m.by || '—'], [t('req.date'), fmtDate(m.opened)]];
  if (m.assignedName || m.technician) kv.push([t('mnt.assigned'), [...new Set([m.assignedName, m.technician].filter(Boolean))].join(' · ')]);
  if (m.accepted) kv.push([t('mnt.acceptedOn'), fmtDate(m.accepted)]);
  if (m.vendor) kv.push([t('mnt.vendor'), m.vendor]);
  if (m.cost) kv.push([t('mnt.cost'), SAR(m.cost)]);
  if (m.purchased) kv.push([t('mnt.purchasedOn'), fmtDate(m.purchased)]);
  if (m.closed) kv.push([t('mnt.closedOn'), fmtDate(m.closed)]);
  if (m.note) kv.push([t('req.note'), m.note]);
  kv.push(...mFleetKV(m));
  const inv = m.invoice;
  openModal({
    title: `${t('mnt.details')} ${m.id}`, desc: m.issue, size: 'lg', noSubmit: true, cancel: t('act.close'),
    body: kv.map(([k, val]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(val)}</b></div>`).join('') + mLocHTML(m) +
      ((m.files || []).length ? `<h4 style="margin:18px 0 2px">${esc(t('req.files'))}</h4>${filesHTML(m.files)}` : '') +
      (m.status === 'declined' ? '' : `<h4 style="margin:20px 0 4px">${esc(t('mnt.path'))}</h4>${maintSteps(m)}`) +
      (staff ? `<h4 style="margin:22px 0 0">${esc(t('mnt.linked'))}</h4>${linkedReqHTML(m, true)}` : '') +
      (staff ? settleKV(m) : '') +
      (staff && inv ? `<h4 style="margin:22px 0 2px">${esc(t('mnt.invoice'))}</h4>${inv.no ? `<div class="kv"><span>${esc(t('mnt.invNo'))}</span><b>${esc(inv.no)}</b></div>` : ''}${inv.amount ? `<div class="kv"><span>${esc(t('mnt.invAmount'))}</span><b>${esc(SAR(inv.amount))}</b></div>` : ''}${filesHTML(inv.files)}` : ''),
    extraFoot: btn('printMaint', t('print.form'), { icon: 'printer', data: { id: m.id } }) + (m.settle ? settleBtns(m) : '') + (canEdit('fleet') && ['open', 'purchased'].includes(m.status) ? btn('maintParts', t('mnt.partsReq'), { icon: 'package', data: { id: m.id } }) + btn('maintCustody', t('mnt.custodyReq'), { icon: 'wallet', data: { id: m.id } }) : '')
  });
};
/* reports from the mobile app (v38): kind, the technician's step and his inspection */
const mStage = m => (m.status === 'closed' ? 'done' : m.stage || '');
const mKindChips = m => (m.kind ? chip(t('mk.' + m.kind), m.kind === 'breakdown' ? 'bad' : 'info nodot') + (m.status !== 'declined' && mStage(m) ? chip(t('mstg.' + mStage(m)), mStage(m) === 'done' ? 'ok' : ['tow', 'part'].includes(mStage(m)) ? 'bad' : 'warn') : '') : '');
function mFleetKV(m) {
  const kv = [];
  if (m.kind) kv.push([t('mnt.kind'), t('mk.' + m.kind)]);
  if (m.cat) kv.push([t('mnt.cat'), t((m.kind === 'service' ? 'msv.' : 'mcat.') + m.cat)]);
  if (m.stage) kv.push([t('mnt.stage'), t('mstg.' + mStage(m))]);
  if (m.km) kv.push([t('mnt.km'), Number(m.km).toLocaleString('en-US')]);
  const x = m.inspect;
  if (x) { kv.push([t('mnt.fault'), t('mft.' + x.fault)], [t('mnt.action'), t('ma.' + x.action)]); if (x.part) kv.push([t('mnt.part'), x.part]); if (x.notes) kv.push([t('mnt.techNotes'), x.notes]); }
  if (m.finish && m.finish.notes) kv.push([t('mstg.done'), m.finish.notes]);
  return kv;
}
const mLocHTML = m => (m.loc && isFinite(m.loc.lat) ? `<div class="kv"><span>${esc(t('mnt.loc'))}</span><b><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(m.loc.lat + ',' + m.loc.lng)}" target="_blank" rel="noopener">${esc(t('mnt.map'))}</a></b></div>` : '');
function maintCard(m) {
  const v = veh(m.vehicleId) || {}, ed = canEdit('fleet'), plate = v.plate || m.plate || '—';
  const tone = m.status === 'requested' ? 't-vi' : m.priority === 'high' ? 't-co' : m.priority === 'medium' ? 't-sa' : 't-gr';
  const acts = [btn('maintDetail', t('act.details'), { cls: 'sm', icon: 'file', data: { id: m.id } }), btn('printMaint', '', { cls: 'sm', icon: 'printer', title: t('print.form'), data: { id: m.id } })];
  if (ed && m.status === 'requested') acts.push(btn('maintAccept', t('mnt.accept'), { cls: 'ok sm', icon: 'check', data: { id: m.id } }), btn('maintDecline', t('mnt.decline'), { cls: 'sm bad', icon: 'x', data: { id: m.id } }));
  if (ed && ['requested', 'open', 'purchased'].includes(m.status)) acts.push(btn('maintAssign', '', { cls: 'sm', icon: 'user-check', data: { id: m.id }, title: t('assign.btn') }));
  if (ed && m.status === 'open') acts.push(btn('maintParts', t('mnt.partsReq'), { cls: 'sm', icon: 'package', data: { id: m.id } }));
  if (ed && ['open', 'purchased'].includes(m.status)) acts.push(btn('maintCustody', t('mnt.custodyReq'), { cls: 'sm', icon: 'wallet', data: { id: m.id } }));
  if (ed && m.status === 'open') acts.push(btn('maintBuy', t('mnt.buy'), { cls: 'sm', icon: 'receipt', data: { id: m.id } }));
  if (m.settle) acts.push(settleBtns(m));
  if (ed && ['open', 'purchased'].includes(m.status)) acts.push(btn('maintClose', t('mnt.close'), { cls: 'ok sm', icon: 'check', data: { id: m.id } }));
  const lr = linkedReqs(m), nf_ = (m.files || []).length;
  const assigned = [...new Set([m.assignedName, m.technician].filter(Boolean))].join(' · ');
  return `<div class="rq rqwide card glass spot"><span class="orb ${tone}">${ic('wrench')}</span><div><div style="display:flex;gap:9px;align-items:center;margin-bottom:6px;flex-wrap:wrap">${m.source === 'portal' ? chip(t('mnt.fromEmployee'), 'info nodot') : ''}${mKindChips(m)}${chip(t('pr.' + m.priority), m.priority === 'high' ? 'bad' : m.priority === 'medium' ? 'warn' : 'ok')}${m.status === 'declined' ? chip(t('mst.declined'), 'bad') : ''}${settleChip(m)}<span class="mut sm">${esc(m.id)}</span></div><h4>${esc(m.issue)}</h4><div class="meta"><span>${ic('truck')}${esc(v.type || '')} ${esc(plate)}</span>${m.source === 'portal' || m.source === 'app' ? `<span>${ic('user')}${esc(m.by)}</span>` : ''}<span>${ic('calendar')}${esc(fmtDate(m.opened))}</span>${m.cost ? `<span>${esc(SAR(m.cost))}${m.vendor ? ' · ' + esc(m.vendor) : ''}</span>` : ''}${assigned ? `<span>${ic('user-check')}${esc(assigned)}</span>` : ''}${nf_ ? `<span>${ic('paperclip')}${nf_}</span>` : ''}</div>${m.status === 'declined' ? (m.note ? `<div class="mut sm" style="margin-top:8px">${esc(t('req.note'))}: ${esc(m.note)}</div>` : '') : maintSteps(m)}${lr.length ? `<div style="margin-top:6px">${linkedReqHTML(m, false)}</div>` : ''}${m.invoice && m.invoice.files && m.invoice.files.length ? `<div style="margin-top:8px"><span class="mut sm">${esc(t('mnt.invoice'))}${m.invoice.no ? ' · ' + esc(m.invoice.no) : ''}</span>${filesHTML(m.invoice.files)}</div>` : ''}</div><div class="ra">${acts.join('')}</div></div>`;
}
/* ================= ACCIDENTS (fleet phase 2, migration v39) =================
   Reported by the courier in the app, reviewed and referred by the technician; then the fleet manager
   (papers and fault share), HR (company papers and the claim) and finance (the compensation).
   Every step goes through a database function; the table is read here and never written directly. */
const ACC = { rows: null, at: 0, busy: false, missing: false, saved: undefined };
const ACC_VIEW = { fleet: 'fleet', people: 'hr', finance: 'finance' };
function loadAccidents(force) {
  if (!SRV.on || ACC.busy || (!force && ACC.rows && Date.now() - ACC.at < 20000)) return;
  ACC.busy = true;
  sb.from('accidents').select('id,data,created_at').order('created_at', { ascending: false }).limit(300).then(r => {
    ACC.busy = false; ACC.at = Date.now();
    if (r.error) { ACC.missing = true; ACC.rows = []; } else { ACC.missing = false; ACC.rows = r.data.map(x => ({ ...x.data, id: x.id })); }
    render();
  }, () => { ACC.busy = false; });
}
const accList = () => ACC.rows || [];
const accStage = a => (a.status === 'closed' ? 'closed' : a.stage || 'new');
const accTone = a => ({ closed: 'ok', fleet: 'warn', hr: 'warn', finance: 'warn' }[accStage(a)] || 'bad');
const accCount = st => accList().filter(a => accStage(a) === st).length;
const accActionable = (a, view) => accStage(a) === view && canEdit(view === 'hr' ? 'people' : view);
function accTab(page) {
  const view = ACC_VIEW[page];
  if (SRV.on) loadAccidents(false); else if (ACC.rows === null) ACC.rows = [];
  if (ACC.rows === null) return card(`<p class="mut">${esc(t('acc.loading'))}</p>`);
  if (ACC.missing) return card(emptyState(t('acc.notReady'), '', ''));
  const list = accList().slice().sort((x, y) => (accActionable(y, view) - accActionable(x, view)) || ((accStage(x) === 'closed') - (accStage(y) === 'closed')) || String(y.reportedAt || y.opened || '').localeCompare(String(x.reportedAt || x.opened || '')));
  return `<div class="note" style="margin-bottom:14px">${ic('info')}<div>${esc(t('acc.flow'))}</div></div>` +
    (list.length ? `<div class="list stag">${list.map(a => accCard(a, view)).join('')}</div>` : card(emptyState(t('acc.emptyT'), t('acc.emptyD'), '')));
}
function accCard(a, view) {
  const v = veh(a.vehicleId) || {}, st = accStage(a), f = a.fleet || {};
  const act = accActionable(a, view) ? btn('accStep', t('acc.do.' + view), { cls: 'pri sm', icon: 'check', data: { id: a.id } }) : '';
  return `<div class="rq rqwide card glass spot"><span class="orb ${accTone(a)}">${ic('alert')}</span><div>
    <div style="display:flex;gap:9px;align-items:center;margin-bottom:6px;flex-wrap:wrap">${chip(t('acc.st.' + st), accTone(a))}${a.injury ? chip(t('acc.injury'), 'bad') : ''}${a.damage ? chip(t('acc.sev.' + a.damage.severity), a.damage.severity === 'severe' ? 'bad' : a.damage.severity === 'medium' ? 'warn' : 'ok') : ''}${f.fault !== undefined ? chip(t('acc.faultChip', { n: f.fault }), 'info nodot') : ''}<span class="mut sm">${esc(a.id)}</span></div>
    <h4 dir="auto">${esc(String((a.tri && a.tri.corrected) || a.desc || '').slice(0, 140))}</h4>
    <div class="meta"><span>${ic('truck')}${esc(v.type || '')} ${esc(a.plate || '')}</span><span>${ic('user')}${esc(a.by || '—')}</span><span>${ic('calendar')}${esc(fmtDate(a.opened))}</span>${a.tech && a.tech.name ? `<span>${ic('user-check')}${esc(a.tech.name)}</span>` : ''}${a.fin && a.fin.amount ? `<span>${esc(SAR(a.fin.amount))}</span>` : ''}</div></div>
    <div class="ra">${btn('accDetail', t('act.details'), { cls: 'sm', icon: 'file', data: { id: a.id } })}${act}</div></div>`;
}
const accKV = (k, v) => `<div class="kv"><span>${esc(k)}</span><b dir="auto">${esc(v)}</b></div>`;
const accDocs = (docs, keys) => keys.filter(k => docs && docs[k] && docs[k].length).map(k => `<div class="mut sm" style="margin-top:8px">${esc(t('acc.doc.' + k))}</div>${filesHTML(docs[k])}`).join('');
function accBody(a) {
  const d = a.damage || {}, h = a.how || {}, tri = a.tri, f = a.fleet, hr = a.hr, fin = a.fin;
  const loc = a.loc && isFinite(a.loc.lat) ? `<div class="kv"><span>${esc(t('mnt.loc'))}</span><b><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.loc.lat + ',' + a.loc.lng)}" target="_blank" rel="noopener">${esc(t('mnt.map'))}</a></b></div>` : '';
  let s = `<h4 style="margin:0 0 2px">${esc(t('acc.h.report'))}</h4>` +
    accKV(t('acc.stage'), t('acc.st.' + accStage(a))) + accKV(t('acc.by'), a.by || '—') + accKV(t('veh.vehicle'), [(veh(a.vehicleId) || {}).type, a.plate].filter(Boolean).join(' ') || '—') + accKV(t('acc.date'), fmtDate(a.opened)) +
    accKV(t('acc.injury'), a.injury ? t('acc.yes') + (a.injuryNote ? ' · ' + a.injuryNote : '') : t('acc.no')) +
    accKV(t('acc.zones'), (d.zones || []).map(z => t('acc.z.' + z)).join('، ') || '—') + accKV(t('acc.sev'), d.severity ? t('acc.sev.' + d.severity) : '—') + accKV(t('acc.drivable'), d.drivable === false ? t('acc.no') : t('acc.yes')) +
    accKV(t('acc.how'), h.type ? t('acc.how.' + h.type) : '—') + (h.otherPlate ? accKV(t('acc.otherPlate'), h.otherPlate) : '') + accKV(t('acc.desc'), a.desc || '—') + loc +
    ((a.photos || []).length || (a.extra || []).length ? `<div class="mut sm" style="margin-top:8px">${esc(t('acc.photos'))}</div>${filesHTML([...(a.photos || []), ...(a.extra || [])])}` : '');
  if (tri) s += `<h4 style="margin:20px 0 2px">${esc(t('acc.h.tech'))}</h4>` + accKV(t('acc.tech'), tri.by || (a.tech && a.tech.name) || '—') + accKV(t('acc.corrected'), tri.corrected) +
    accKV(t('acc.drivable'), tri.drivable ? t('acc.yes') : t('acc.no')) + accKV(t('acc.tow'), tri.tow ? t('acc.yes') : t('acc.no')) + accKV(t('acc.techNotes'), tri.notes || '—') + ((tri.photos || []).length ? filesHTML(tri.photos) : '');
  if (f) s += `<h4 style="margin:20px 0 2px">${esc(t('acc.h.fleet'))}</h4>` + accKV(t('acc.reportType'), t('acc.rt.' + f.reportType)) + (f.reportNo ? accKV(t('acc.reportNo'), f.reportNo) : '') +
    (f.estimate ? accKV(t('acc.estimate'), SAR(f.estimate)) : '') + accKV(t('acc.fault'), f.fault + '%') + accKV(t('acc.doneBy'), (f.by || '—') + ' · ' + fmtDate(String(f.at || '').slice(0, 10))) + accDocs(f.docs, ['registration', 'license', 'report', 'estimate']);
  if (hr) s += `<h4 style="margin:20px 0 2px">${esc(t('acc.h.hr'))}</h4>` + (hr.claimNo ? accKV(t('acc.claimNo'), hr.claimNo) : '') + (hr.insurer ? accKV(t('acc.insurer'), hr.insurer) : '') +
    accKV(t('acc.comp'), hr.compensation ? t('acc.yes') : t('acc.no')) + accKV(t('acc.doneBy'), (hr.by || '—') + ' · ' + fmtDate(String(hr.at || '').slice(0, 10))) + accDocs(hr.docs, ['cr', 'vat', 'iban', 'address']);
  if (fin) s += `<h4 style="margin:20px 0 2px">${esc(t('acc.h.fin'))}</h4>` + accKV(t('acc.amount'), SAR(fin.amount)) + (fin.ref ? accKV(t('acc.ref'), fin.ref) : '') + accKV(t('acc.recvDate'), fmtDate(fin.date)) + accKV(t('acc.doneBy'), fin.by || '—') + ((fin.files || []).length ? filesHTML(fin.files) : '');
  if (a.outcome) s += `<div class="note" style="margin-top:16px">${ic('check')}<div>${esc(t('acc.out.' + a.outcome))}</div></div>`;
  return s;
}
A_.accDetail = d => {
  const a = accList().find(x => x.id === d.id); if (!a) return;
  const view = ACC_VIEW[UI.page];
  openModal({ title: `${t('acc.one')} ${a.id}`, desc: a.plate || '', size: 'lg', noSubmit: !accActionable(a, view), cancel: t('act.close'), body: accBody(a),
    ...(accActionable(a, view) ? { submit: t('acc.do.' + view), onSubmit: () => { closeModal(); A_.accStep({ id: a.id }); return false; } } : {}) });
};
async function accRpc(name, args) {
  const r = await sb.rpc(name, args);
  if (r.error) { toast(t(r.error.code === '42501' ? 'sync.denied' : /wrong step/.test(r.error.message || '') ? 'acc.err.stale' : 'acc.err.save'), 'bad'); loadAccidents(true); return null; }
  const i = accList().findIndex(x => x.id === r.data.id); if (i >= 0) ACC.rows[i] = r.data;
  closeModal(); toast(t('acc.saved')); render(); loadAccidents(true);
  return r.data;
}
/* uploads several file fields at once; answers { key: [files] } */
function accUpload(x, keys, cb) {
  const items = keys.flatMap(k => (x[k] || []).map(it => ({ ...it, kind: k })));
  return withFiles(items, 'acc', saved => { const docs = {}; keys.forEach(k => { docs[k] = saved.filter(f => f.kind === k); }); cb(docs); });
}
A_.accStep = async d => {
  const a = accList().find(x => x.id === d.id); if (!a) return;
  const view = ACC_VIEW[UI.page]; if (!accActionable(a, view)) return;
  if (view === 'fleet') {
    openModal({ title: t('acc.do.fleet') + ' · ' + a.id, desc: t('acc.fleetD'), size: 'lg', submit: t('acc.send.fleet'),
      fields: [
        { id: 'registration', label: t('acc.doc.registration'), type: 'files', kind: 'registration', req: true, wide: true },
        { id: 'license', label: t('acc.doc.license'), type: 'files', kind: 'license', req: true, wide: true },
        { id: 'reportType', label: t('acc.reportType'), type: 'select', opts: [['najm', t('acc.rt.najm')], ['traffic', t('acc.rt.traffic')]], value: 'najm' },
        { id: 'reportNo', label: t('acc.reportNo'), max: 40 },
        { id: 'report', label: t('acc.doc.report'), type: 'files', kind: 'report', req: true, wide: true },
        { id: 'estimate', label: t('acc.doc.estimate'), type: 'files', kind: 'estimate', req: true, wide: true },
        { id: 'estAmount', label: t('acc.estimate'), type: 'number', min: 0 },
        { id: 'fault', label: t('acc.fault'), type: 'select', opts: [0, 25, 50, 75, 100].map(n => [String(n), t('acc.faultOpt', { n })]), value: '0', hint: t('acc.faultH') }
      ],
      onSubmit: x => accUpload(x, ['registration', 'license', 'report', 'estimate'], docs =>
        accRpc('acc_fleet', { p_id: a.id, p_docs: docs, p_report_type: x.reportType, p_report_no: x.reportNo, p_estimate: x.estAmount === '' ? null : Number(x.estAmount), p_fault: Number(x.fault) })) && false });
    return;
  }
  if (view === 'hr') {
    if (ACC.saved === undefined && sb) { const r = await sb.rpc('acc_company_docs'); ACC.saved = r.error ? null : (r.data && r.data.docs) || null; }
    const saved = ACC.saved, have = k => saved && saved[k] && saved[k].length;
    openModal({ title: t('acc.do.hr') + ' · ' + a.id, desc: t('acc.hrD'), size: 'lg', submit: t('acc.send.hr'),
      body: saved ? `<div class="note" style="margin-bottom:12px">${ic('info')}<div>${esc(t('acc.savedNote'))}</div></div>` : '',
      fields: [
        ...['cr', 'vat', 'iban', 'address'].map(k => ({ id: k, label: t('acc.doc.' + k) + (have(k) ? ' — ' + t('acc.savedHave') : ''), type: 'files', kind: k, req: !have(k), wide: true })),
        { id: 'claimNo', label: t('acc.claimNo'), max: 60 },
        { id: 'insurer', label: t('acc.insurer'), max: 80 },
        { id: 'comp', label: t('acc.comp'), type: 'select', opts: [['1', t('acc.compYes')], ['0', t('acc.compNo')]], value: '1' }
      ],
      onSubmit: x => accUpload(x, ['cr', 'vat', 'iban', 'address'], docs => {
        ['cr', 'vat', 'iban', 'address'].forEach(k => { if (!docs[k].length && have(k)) docs[k] = saved[k]; });
        accRpc('acc_hr', { p_id: a.id, p_docs: docs, p_claim_no: x.claimNo, p_insurer: x.insurer, p_compensation: x.comp === '1' }).then(r => { if (r) ACC.saved = docs; });
      }) && false });
    return;
  }
  openModal({ title: t('acc.do.finance') + ' · ' + a.id, desc: t('acc.finD'), submit: t('acc.send.finance'),
    fields: [
      { id: 'amount', label: t('acc.amount'), type: 'number', min: 0, req: true },
      { id: 'date', label: t('acc.recvDate'), type: 'date', value: today(), req: true },
      { id: 'ref', label: t('acc.ref'), max: 60 },
      { id: 'files', label: t('acc.receipt'), type: 'files', kind: 'receipt', wide: true }
    ],
    onSubmit: x => {
      if (!(Number(x.amount) > 0)) { toast(t('acc.err.amount'), 'bad'); return false; }
      return withFiles(x.files, 'acc', files => accRpc('acc_finance', { p_id: a.id, p_amount: Number(x.amount), p_ref: x.ref, p_date: x.date || today(), p_files: files })) && false;
    } });
};

/* ---------- drivers' papers (fleet): driver card, residence permit and Ajeer contract of everyone who drives ---------- */
const drvList = () => DB.employees.filter(e => empKind(e) === 'courier' || DB.vehicles.some(v => (v.drivers || []).some(d => d.active && d.empId === e.id)));
const drvVeh = e => DB.vehicles.find(v => (v.drivers || []).some(d => d.active && d.empId === e.id)) || veh(e.vehicleId);
const drvKinds = e => (isSaudi(e) ? ['driver'] : ['driver', 'iqama', 'ajeer']);
function drvState(e) {
  const ds = drvKinds(e).map(k => daysUntil(e[DOC_KINDS[k]]));
  if (ds.some(d => d !== null && d < 0)) return 'expired';
  if (ds.some(d => d === null)) return 'missing';
  if (ds.some(d => d <= 30)) return 'soon';
  return 'ok';
}
function driversTab() {
  const all = drvList(), f = UI.flt.drvdocs || 'all', ed = canEdit('people');
  const cnt = k => all.filter(e => k === 'all' || drvState(e) === k).length;
  const rank = { expired: 0, missing: 1, soon: 2, ok: 3 };
  const list = all.filter(e => (f === 'all' || drvState(e) === f) && matchQ('fleet', e.name, e.id, e.phone || '', e.driverNo || '', (drvVeh(e) || {}).plate || ''))
    .sort((a, b) => rank[drvState(a)] - rank[drvState(b)] || Math.min(...drvKinds(a).map(k => daysUntil(a[DOC_KINDS[k]]) ?? 9e9)) - Math.min(...drvKinds(b).map(k => daysUntil(b[DOC_KINDS[k]]) ?? 9e9)));
  const cell = (e, k) => {
    if (!drvKinds(e).includes(k)) return `<td class="mut">${esc(t('drv.na'))}</td>`;
    const no = e[DOC_NO[k]], dt = e[DOC_KINDS[k]];
    return `<td><div style="display:flex;flex-direction:column;gap:4px;align-items:flex-start">${dt ? expChip(dt) : chip(t('drv.missing'), 'bad')}<small class="mut">${esc(no || '—')}${dt ? ' · ' + esc(fmtDate(dt)) : ''}</small>${ed && dt ? btn('renewDoc', t('act.renew'), { cls: 'sm', icon: 'refresh', data: { id: e.id, k } }) : ''}</div></td>`;
  };
  const chips = ['all', 'expired', 'soon', 'missing', 'ok'].map(k => `<button class="${f === k ? 'on' : ''}" data-act="flt" data-page="drvdocs" data-v="${k}">${esc(t('drv.f.' + k))} · ${cnt(k)}</button>`).join('');
  return `<div class="toolbar">${searchBox('fleet', t('drv.search'))}<div class="fchips">${chips}</div></div>` +
    (list.length ? `<div class="tw"><table><thead><tr><th>${esc(t('drv.driver'))}</th><th>${esc(t('veh.vehicle'))}</th><th>${esc(t('doc.driver'))}</th><th>${esc(t('doc.iqama'))}</th><th>${esc(t('doc.ajeer'))}</th></tr></thead><tbody>${list.map(e => { const v = drvVeh(e); return `<tr><td><div class="person">${avatar(e.name)}<div><b>${esc(e.name)}</b><small>${esc(e.id)}${e.phone ? ' · ' + esc(e.phone) : ''}</small></div></div></td><td>${v ? `<b>${esc(v.type || '')}</b><br><small class="mut">${esc(v.plate || '')}</small>` : `<span class="mut">${esc(t('drv.noVeh'))}</span>`}</td>${cell(e, 'driver')}${cell(e, 'iqama')}${cell(e, 'ajeer')}</tr>`; }).join('')}</tbody></table></div>`
      : emptyState(t(all.length ? 'drv.noMatch' : 'drv.emptyT'), all.length ? '' : t('drv.emptyD')));
}
function pgFleet() {
  const tab = UI.tab.fleet || 'vehicles';
  let body = '';
  if (tab === 'vehicles') {
    const f = UI.flt.fleet || 'all';
    const list = DB.vehicles.filter(v => (f === 'all' || v.status === f) && matchQ('fleet', v.type, v.plate, v.id));
    body = `<div class="toolbar">${searchBox('fleet', t('veh.search'))}<div class="fchips">${['all', 'ready', 'maintenance'].map(k => `<button class="${f === k ? 'on' : ''}" data-act="flt" data-page="fleet" data-v="${k}">${esc(t(k === 'all' ? 'f.all' : 'vst.' + k))}</button>`).join('')}</div></div>` +
      (list.length ? `<div class="grid gcards stag">${list.map(v => {
        const act = v.drivers.map((x, i) => ({ ...x, i })).filter(x => x.active);
        const ed = canEdit('fleet');
        return `<div class="card glass spot"><div class="vtop"><div><h4>${esc(v.type)}</h4>${plateHTML(v.plate)}</div>${chip(t('vst.' + v.status), v.status === 'ready' ? 'ok' : 'warn')}</div>
          <div class="drv">${act.length ? act.map(x => `<span class="tag">${avatar(x.name)}${esc(x.name)}${ed ? `<button class="btn sm ghost" style="height:22px;padding:0 6px" data-act="handover" data-id="${v.id}" data-i="${x.i}" title="${esc(t('drv.handover'))}">${ic('x')}</button>` : ''}</span>`).join('') : `<span class="mut sm">${esc(t('drv.none'))}</span>`}</div>
          <div class="docbars">${docBar(t('doc.registration'), v.registrationExpiry)}${docBar(t('doc.inspection'), v.inspectionExpiry)}${v.opCardExpiry ? docBar(t('doc.opcard'), v.opCardExpiry) : ''}</div>
          <div class="vnums">${v.registrationNo ? `<span>${esc(t('doc.registration'))} <b>${esc(v.registrationNo)}</b></span>` : ''}${v.opCardNo ? `<span>${esc(t('doc.opcard'))} <b>${esc(v.opCardNo)}</b></span>` : ''}<span>${esc(t('veh.lastMaint'))} <b>${esc(fmtDate(v.lastMaintenance))}</b></span></div>
          <div class="cacts">${btn('vehLog', t('act.log'), { cls: 'sm', icon: 'clipboard', data: { id: v.id } })}${ed ? btn('assignDriver', t('drv.add'), { cls: 'sm', icon: 'plus', data: { id: v.id } }) + btn('renewVeh', t('act.renew'), { cls: 'ok sm', icon: 'refresh', data: { id: v.id } }) + btn('newMaint', '', { cls: 'sm', icon: 'wrench', data: { id: v.id }, title: t('mnt.new') }) + btn('editVeh', '', { cls: 'sm', icon: 'edit', data: { id: v.id }, title: t('act.edit') }) + btn('delVeh', '', { cls: 'sm bad', icon: 'trash', data: { id: v.id }, title: t('act.delete') }) : ''}</div></div>`;
      }).join('')}</div>` : card(emptyState(DB.vehicles.length ? t('empty.noMatch') : t('veh.emptyT'), DB.vehicles.length ? '' : t('veh.emptyD'), canEdit('fleet') && !DB.vehicles.length ? btn('addVeh', t('veh.add'), { cls: 'pri', icon: 'plus' }) : '')));
  } else if (tab === 'accidents') {
    body = accTab('fleet');
  } else if (tab === 'drivers') {
    body = card(driversTab());
  } else {
    const list = DB.maint.slice().reverse();
    body = list.length ? `<div class="list stag">${list.map(maintCard).join('')}</div>` : card(emptyState(t('mnt.emptyT'), t('mnt.emptyD'), canEdit('fleet') ? btn('newMaint', t('mnt.new'), { cls: 'pri', icon: 'plus' }) : ''));
  }
  const act = canEdit('fleet') ? btn('newMaint', t('mnt.new'), { icon: 'wrench' }) + btn('addVeh', t('veh.add'), { cls: 'pri', icon: 'plus' }) : '';
  return `<div class="pg">${phead(t('page.fleet'), t('fleet.desc'), act)}${tabsBar('fleet', [['vehicles', t('tab.vehicles'), DB.vehicles.length], ['maint', t('tab.maint'), DB.maint.filter(m => ['requested', 'open', 'purchased'].includes(m.status)).length], ['accidents', t('acc.tab'), accCount('fleet')], ['drivers', t('drv.tab'), drvList().filter(e => ['expired', 'missing', 'soon'].includes(drvState(e))).length]])}<div>${body}</div></div>`;
}
A_.flt = d => { UI.flt[d.page] = d.page === 'approvals' && UI.flt[d.page] === d.v ? 'all' : d.v; render(); };
A_.clearRange = d => { UI.dr[d.page] = {}; render(); };
