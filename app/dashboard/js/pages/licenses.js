/* ================= LICENSES ================= */
function licForm(id) {
  const l = id ? DB.licenses.find(x => x.id === id) : {};
  openModal({
    title: id ? t('lic.edit') : t('lic.add'), desc: t('lic.desc'), fields: [{ id: 'name', label: t('lic.name'), req: true, value: l.name, wide: true }, { id: 'authority', label: t('lic.authority'), value: l.authority }, { id: 'ref', label: t('lic.ref'), value: l.ref }, { id: 'expiry', label: t('docs.expiry'), type: 'date', req: true, value: l.expiry, wide: true }],
    onSubmit: v => { if (id) Object.assign(l, v); else DB.licenses.push({ id: nextId('lic', 'L-'), ...v }); save(); toast(t(id ? 'toast.saved' : 'toast.added')); render(); }
  });
}
A_.addLic = () => licForm(); A_.editLic = d => licForm(d.id);
A_.delLic = d => delWithReason(t('lic.delConfirm'), () => DB.licenses.filter(l => l.id === d.id), () => { DB.licenses = DB.licenses.filter(l => l.id !== d.id); });
A_.renewLic = d => { const l = DB.licenses.find(x => x.id === d.id); renewModal({ title: t('act.renew'), desc: l.name, current: l.expiry, onDone: nd => { l.expiry = nd; } }); };
function pgLicenses() {
  const ed = canEdit('licenses'); const list = DB.licenses.slice().sort((a, b) => daysUntil(a.expiry) - daysUntil(b.expiry));
  return `<div class="pg">${phead(t('page.licenses'), t('lic.pageDesc'), ed ? btn('addLic', t('lic.add'), { cls: 'pri', icon: 'plus' }) : '')}${list.length ? `<div class="grid gcards stag">${list.map(l => { const d = daysUntil(l.expiry); const p = d === null ? 0 : clamp(d / 365, 0.03, 1); const c = expTone(d); return `<div class="card glass spot lic"><div class="lring"><svg viewBox="0 0 110 110"><circle class="tr" cx="55" cy="55" r="46"/><circle class="vl" cx="55" cy="55" r="46" style="--p:${p};--c:${c}"/></svg><b>${d < 0 ? '!' : d}<small>${esc(d < 0 ? t('exp.expShort') : t('unit.days'))}</small></b></div><h4>${esc(l.name)}</h4><div class="sub">${esc(l.authority || '—')}${l.ref ? ' · ' + esc(l.ref) : ''}</div><div style="margin:12px 0">${expChip(l.expiry)}</div><div class="mut sm">${esc(fmtDate(l.expiry))}</div>${ed ? `<div class="cacts">${btn('renewLic', t('act.renew'), { cls: 'ok sm', icon: 'refresh', data: { id: l.id } })}${btn('editLic', '', { cls: 'sm', icon: 'edit', data: { id: l.id }, title: t('act.edit') })}${btn('delLic', '', { cls: 'sm bad', icon: 'trash', data: { id: l.id }, title: t('act.delete') })}</div>` : ''}</div>`; }).join('')}</div>` : card(emptyState(t('lic.emptyT'), t('lic.emptyD'), ed ? btn('addLic', t('lic.add'), { cls: 'pri', icon: 'plus' }) : ''))}</div>`;
}

/* ================= APPROVALS ================= */
function pgApprovals() {
  const f = UI.flt.approvals || 'all', me = user();
  const mine = r => canAct(r) || (r.assignedTo === me.id && r.status === 'pending');
  const all = DB.requests.slice().reverse();
  const hit = (r, k) => k === 'all' || (k === 'tasks' ? r.type === 'task' : k === 'mine' ? mine(r) : r.status === k);
  const cnt = k => all.filter(r => hit(r, k)).length;
  const dr = UI.dr.approvals || {};
  const list = all.filter(r => hit(r, f) && reqMatch(r, UI.q.approvals) && (!dr.from || (r.date || '') >= dr.from) && (!dr.to || (r.date || '') <= dr.to));
  return `<div class="pg">${phead(t('page.approvals'), t('appr.desc'), btn('newReq', t('req.new'), { cls: 'pri', icon: 'plus' }))}
    <div class="toolbar">${searchBox('approvals', t('appr.search'))}${dateRange('approvals')}<div class="fchips">${['mine', 'pending', 'approved', 'rejected', 'tasks'].map(k => `<button class="${f === k ? 'on' : ''}" data-act="flt" data-page="approvals" data-v="${k}">${esc(t('af.' + k))} · ${cnt(k)}</button>`).join('')}</div></div>
    ${list.length ? `<div class="list stag">${list.map(reqCard).join('')}</div>` : card(emptyState(all.length ? t('empty.noMatch') : t('req.emptyT'), all.length ? '' : t('req.emptyD'), !all.length ? btn('newReq', t('req.new'), { cls: 'pri', icon: 'plus' }) : ''))}</div>`;
}
