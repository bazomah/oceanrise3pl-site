/* ================= PEOPLE ================= */
/* courier or office employee: couriers' numbers (and sign-in usernames) start with C, office staff with E */
const empKind = e => (e.kind || (/^C-/i.test(e.id || '') || DB.users.some(u => u.empId === e.id && u.role === 'courier') ? 'courier' : /^M-/i.test(e.id || '') || DB.users.some(u => u.empId === e.id && u.role === 'technician') ? 'technician' : 'staff'));
const isSaudi = e => (e || {}).nationality === 'sa';
function empForm(id) {
  const e = id ? emp(id) : {};
  const f = [
    { section: t('emp.secPersonal'), desc: t('emp.secPersonalD'), icon: 'user', tone: 't-cy' },
    { id: 'name', label: t('emp.name'), req: true, value: e.name, wide: true },
    { id: 'nameEn', label: t('emp.nameEn'), value: e.nameEn, wide: true, hint: t('emp.nameEnH') },
    { id: 'nationality', label: t('emp.nat'), type: 'select', req: true, opts: [['non', t('emp.nat.non')], ['sa', t('emp.nat.sa')]], value: e.nationality || 'non' },
    ...(id ? [] : [{ id: 'kind', label: t('emp.kind'), type: 'select', req: true, opts: [['courier', t('emp.kind.courier')], ['technician', t('emp.kind.technician')], ['staff', t('emp.kind.staff')]], value: 'courier', hint: t('emp.kindH') }]),
    { id: 'phone', label: t('emp.phone'), type: 'tel', value: e.phone, ph: '05XXXXXXXX' }, { id: 'email', label: t('emp.email'), type: 'email', value: e.email },
    { section: t('emp.secWork'), desc: t('emp.secWorkD'), icon: 'clipboard', tone: 't-bl' },
    { id: 'job', label: t('emp.job'), value: e.job }, { id: 'dept', label: t('emp.dept'), type: 'select', opts: opts(DEPTS, 'dept.'), value: e.dept || 'operations' },
    { id: 'joined', label: t('emp.joined'), type: 'date', value: e.joined || today() }, { id: 'annual', label: t('emp.annual'), type: 'number', min: 0, value: e.annual ?? 21 },
    { id: 'rider', label: t('emp.rider'), value: e.rider, wide: true },
    /* residency and Ajeer are for non-Saudis only: hidden (and not required) for a Saudi employee */
    { section: t('doc.iqama'), desc: t('emp.secIqamaD'), icon: 'shield', tone: 't-gr', for: ['non'] },
    { id: 'iqamaNo', label: t('emp.iqamaNo'), req: true, value: e.iqamaNo, ph: '2XXXXXXXXX', for: ['non'] }, { id: 'iqamaExpiry', label: t('emp.iqamaExp'), type: 'date', req: true, value: e.iqamaExpiry, for: ['non'] },
    { section: t('doc.ajeer'), desc: t('emp.secAjeerD'), icon: 'file', tone: 't-vi', for: ['non'] },
    { id: 'ajeerNo', label: t('emp.ajeerNo'), value: e.ajeerNo, for: ['non'] }, { id: 'ajeerExpiry', label: t('emp.ajeerExp'), type: 'date', value: e.ajeerExpiry, for: ['non'] },
    { section: t('doc.driver'), desc: t('emp.secDriverD'), icon: 'truck', tone: 't-sa' },
    { id: 'driverNo', label: t('emp.driverNo'), value: e.driverNo }, { id: 'driverExpiry', label: t('emp.driverExp'), type: 'date', value: e.driverExpiry }
  ];
  const nm = e.name || '';
  openModal({
    title: id ? t('emp.edit') : t('emp.add'), desc: t('emp.desc'), size: 'xl', fields: f, submit: id ? t('act.save') : t('emp.add'),
    pre: `<div class="empprev"><span class="avatar" id="prevAv" style="${avatarStyle(nm || 'new')}">${esc(nm ? initials(nm) : '+')}</span><div><b id="prevName">${esc(nm || t('emp.newPrev'))}</b><small id="prevJob">${esc(e.job || t('emp.newPrevD'))}</small></div></div>`,
    onOpen: () => {
      const upd = () => { const n = $('#f-name').value.trim(), j = $('#f-job').value.trim(); $('#prevAv').textContent = n ? initials(n) : '+'; $('#prevAv').style.cssText = avatarStyle(n || 'new'); $('#prevName').textContent = n || t('emp.newPrev'); $('#prevJob').textContent = j || t('emp.newPrevD'); };
      $('#f-name').addEventListener('input', upd); $('#f-job').addEventListener('input', upd);
      bindFor($('#modalRoot'), 'nationality');
      /* the HungerStation rider ID is for couriers only */
      const kindNow = () => ($('#f-kind') ? $('#f-kind').value : empKind(e));
      const riderRow = $('#f-rider').closest('.fld');
      const kindApply = () => { riderRow.hidden = kindNow() !== 'courier'; };
      if ($('#f-kind')) $('#f-kind').addEventListener('change', () => { if ($('#f-kind').value === 'courier') $('#f-dept').value = 'operations'; if ($('#f-kind').value === 'technician') $('#f-dept').value = DEPTS.includes('fleet') ? 'fleet' : $('#f-dept').value; kindApply(); });
      kindApply();
    },
    onSubmit: v => {
      if ((v.ajeerNo && !v.ajeerExpiry) || (!v.ajeerNo && v.ajeerExpiry) || (v.driverNo && !v.driverExpiry) || (!v.driverNo && v.driverExpiry)) return t('err.pair');
      if (DB.employees.some(x => x.id !== id && x.iqamaNo && x.iqamaNo === v.iqamaNo)) return t('err.dupIqama');
      const kind = id ? empKind(e) : v.kind;
      if (kind !== 'courier') v.rider = '';
      if (id) Object.assign(e, v, { kind, annual: Number(v.annual || 21) });
      else { var ne = { ...v, id: kind === 'courier' ? nextId('empc', 'C-') : kind === 'technician' ? nextId('empm', 'M-') : nextId('emp', 'E-'), kind, annual: Number(v.annual || 21), vehicleId: '' }; DB.employees.push(ne); }
      save(); toast(t(id ? 'toast.saved' : 'toast.added')); render();
      if (!id && SRV.on) provisionEmployee(ne);
    }
  });
}
A_.addEmp = () => empForm();
A_.editEmp = d => { closeModal(); empForm(d.id); };
A_.delEmp = d => { closeModal(); delWithReason(t('emp.delConfirm'), () => DB.employees.filter(e => e.id === d.id), () => { DB.employees = DB.employees.filter(e => e.id !== d.id); DB.users.filter(u => u.empId === d.id).forEach(u => (u.status = 'disabled')); }); };
A_.empProfile = d => {
  const e = emp(d.id); if (!e) return;
  const ed = canEdit('people');
  const docs = Object.entries(DOC_KINDS).filter(([k, f]) => e[f]).map(([k, f]) => `<div class="kv"><span>${esc(t('doc.' + k))}${e[DOC_NO[k]] ? ` · <b style="color:var(--ink)">${esc(e[DOC_NO[k]])}</b>` : ''}</span><b>${esc(fmtDate(e[f]))} &nbsp; ${expChip(e[f])}</b></div>`).join('');
  const v = veh(e.vehicleId);
  openModal({
    title: e.name, desc: `${e.job || '—'} · ${t('dept.' + e.dept)} · ${e.id}`, size: 'lg', noSubmit: true, cancel: t('act.close'),
    body: `<div class="grid g3" style="margin-bottom:18px">${[[t('leave.entitled'), e.annual ?? 21], [t('leave.used'), leaveUsed(e)], [t('leave.balance'), leaveBalance(e)]].map(([k, n]) => `<div class="card glass" style="padding:16px"><span class="mut sm">${esc(k)}</span><div class="num" style="font-size:30px;font-weight:800">${n}</div></div>`).join('')}</div>
      ${docs}<div class="kv"><span>${esc(t('emp.phone'))}</span><b>${esc(e.phone || '—')}</b></div><div class="kv"><span>${esc(t('emp.email'))}</span><b>${esc(e.email || '—')}</b></div><div class="kv"><span>${esc(t('emp.joined'))}</span><b>${esc(fmtDate(e.joined))}</b></div>${e.rider ? `<div class="kv"><span>${esc(t('emp.rider'))}</span><b>${esc(e.rider)}</b></div>` : ''}${v ? `<div class="kv"><span>${esc(t('emp.vehicle'))}</span><b>${esc(v.type)} · ${esc(v.plate)}</b></div>` : ''}${hsKV(e)}${heldBy(e).length ? `<div class="kv"><span>${esc(t('cs.mine'))}</span><b>${esc(SAR(heldBy(e).reduce((s, m) => s + m.settle.amount, 0)))} ${chip(t('cs.st.due'), 'warn')}</b></div>` : ''}${e.lastLeave ? `<div class="kv"><span>${esc(t('leave.last'))}</span><b>${esc(fmtDate(e.lastLeave))}</b></div>` : ''}${(e.balLog || []).length ? `<h4 style="margin:20px 0 4px">${esc(t('bal.log'))}</h4>${e.balLog.slice().reverse().map(l => `<div class="kv"><span>${esc(fmtDate(l.date))} · ${esc(l.by || '')}${l.reason ? ' — ' + esc(l.reason) : ''}</span><b>${l.days > 0 ? '+' : ''}${l.days}</b></div>`).join('')}` : ''}${empDedHTML(e)}`,
    extraFoot: ed ? (SRV.on ? btn('resetEmpPw', t('acct.resetBtn'), { icon: 'key', data: { id: e.id } }) : '') + btn('adjBalance', t('bal.adjust'), { icon: 'calendar-plus', data: { id: e.id } }) + btn('leaveFor', t('leave.new'), { icon: 'calendar', data: { id: e.id } }) + btn('editEmp', t('act.edit'), { icon: 'edit', data: { id: e.id } }) + btn('delEmp', '', { cls: 'bad', icon: 'trash', data: { id: e.id }, title: t('act.delete') }) : ''
  });
};
A_.leaveFor_ = A_.leaveFor;
A_.adjBalance = d => {
  const e = emp(d.id); if (!e) return; closeModal();
  openModal({
    title: t('bal.adjust'), desc: `${e.name} · ${t('leave.balance')}: ${t('req.daysN', { n: leaveBalance(e) })}`, size: 'sm', submit: t('act.save'),
    fields: [{ id: 'days', label: t('bal.adjDays'), type: 'number', req: true, hint: t('bal.adjHint'), wide: true }, { id: 'reason', label: t('bal.reason'), type: 'textarea', req: true, wide: true, max: 200 }],
    onSubmit: v => { const n = Math.round(Number(v.days)); if (!n) return t('err.days'); e.annual = Math.max(0, Number(e.annual ?? 21) + n); (e.balLog = e.balLog || []).push({ date: today(), days: n, reason: v.reason, by: userName(user()) }); save(); toast(t('toast.saved')); render(); }
  });
};
A_.renewDoc = d => {
  const e = emp(d.id); const f = DOC_KINDS[d.k];
  renewModal({ title: `${t('act.renew')} · ${t('doc.' + d.k)}`, desc: e.name, current: e[f], months: d.k === 'iqama' ? 'iqama' : '', onDone: nd => { e[f] = nd; (e.history = e.history || []).push({ date: today(), doc: d.k, to: nd }); } });
};
function pgPeople() {
  const tab = UI.tab.people || 'employees';
  const emps = DB.employees;
  let body = '';
  if (tab === 'employees') {
    const list = emps.filter(e => matchQ('people', e.name, e.job, e.id, e.phone || ''));
    body = `<div class="toolbar">${searchBox('people', t('emp.search'))}</div>` + (list.length ? `<div class="grid gcards stag">${list.map(e => {
      const d = daysUntil(e.iqamaExpiry);
      return `<div class="card glass spot pcard" data-act="empProfile" data-id="${e.id}"><div class="pc-top">${avatar(e.name)}<div><b>${esc(e.name)}</b><small>${esc(e.job || '—')} · ${esc(e.id)}</small></div></div>
        <div class="pc-chips">${chip(t('dept.' + e.dept), 'info nodot')}${isSaudi(e) ? chip(t('emp.nat.sa'), 'ok nodot') : expChip(e.iqamaExpiry)}</div>
        <div class="pc-meta"><div><b>${leaveBalance(e)}</b>${esc(t('leave.balance'))}</div>${isSaudi(e) ? `<div><b>${esc(t('emp.nat.sa'))}</b>${esc(t('emp.nat'))}</div>` : `<div><b>${esc(fmtDate(e.iqamaExpiry))}</b>${esc(t('doc.iqama'))}</div>`}</div></div>`;
    }).join('')}</div>` : card(emptyState(emps.length ? t('empty.noMatch') : t('emp.emptyT'), emps.length ? '' : t('emp.emptyD'), canEdit('people') && !emps.length ? btn('addEmp', t('emp.add'), { cls: 'pri', icon: 'plus' }) : '')));
  } else if (tab === 'accidents') {
    body = accTab('people');
  } else if (tab === 'documents') {
    const rows = [];
    emps.forEach(e => Object.entries(DOC_KINDS).forEach(([k, f]) => e[f] && rows.push({ e, k, date: e[f], days: daysUntil(e[f]) })));
    rows.sort((a, b) => a.days - b.days);
    body = card(chead(t('docs.title'), t('docs.sub')) + (rows.length ? `<div class="tw"><table><thead><tr><th>${esc(t('emp.name'))}</th><th>${esc(t('docs.doc'))}</th><th>${esc(t('docs.number'))}</th><th>${esc(t('docs.expiry'))}</th><th>${esc(t('docs.status'))}</th><th></th></tr></thead><tbody>${rows.map(r => `<tr><td><div class="person">${avatar(r.e.name)}<div><b>${esc(r.e.name)}</b><small>${esc(r.e.id)}</small></div></div></td><td>${esc(t('doc.' + r.k))}</td><td class="mut">${esc(r.e[DOC_NO[r.k]] || '—')}</td><td>${esc(fmtDate(r.date))}</td><td>${expChip(r.date)}</td><td style="text-align:end">${canEdit('people') ? btn('renewDoc', t('act.renew'), { cls: 'ok sm', icon: 'refresh', data: { id: r.e.id, k: r.k } }) : ''}</td></tr>`).join('')}</tbody></table></div>` : emptyState(t('docs.emptyT'), t('docs.emptyD'))));
  } else {
    const reqs = DB.requests.filter(r => r.type === 'leave');
    body = `<div class="grid split">${card(chead(t('leave.title'), t('leave.sub')) + (emps.length ? `<div class="tw"><table><thead><tr><th>${esc(t('emp.name'))}</th><th>${esc(t('leave.entitled'))}</th><th>${esc(t('leave.used'))}</th><th>${esc(t('leave.balance'))}</th><th></th></tr></thead><tbody>${emps.map(e => { const b = leaveBalance(e), tot = Number(e.annual ?? 21) || 1; return `<tr><td><div class="person">${avatar(e.name)}<b>${esc(e.name)}</b></div></td><td>${e.annual ?? 21}</td><td>${leaveUsed(e)}</td><td><div class="dbar" style="grid-template-columns:44px 90px"><b style="color:var(--ink)">${b}</b><div class="bar"><i style="--w:${clamp(b / tot * 100, 0, 100)};--bc:${b === 0 ? 'var(--bad)' : 'var(--grad)'}"></i></div></div></td><td style="text-align:end">${canEdit('people') ? btn('leaveFor', '', { cls: 'sm', icon: 'plus', data: { id: e.id }, title: t('leave.new') }) : ''}</td></tr>`; }).join('')}</tbody></table></div>` : emptyState(t('emp.emptyT'), t('emp.emptyD'))))}
      ${card(chead(t('leave.reqs'), t('leave.reqsSub')) + (reqs.length ? `<div class="list">${reqs.slice().reverse().slice(0, 6).map(reqCard).join('')}</div>` : emptyState(t('req.emptyT'), t('req.emptyD'))))}</div>`;
  }
  const act = canEdit('people') ? btn('addEmp', t('emp.add'), { cls: 'pri', icon: 'plus' }) : '';
  return `<div class="pg">${phead(t('page.people'), t('people.desc'), act)}${tabsBar('people', [['employees', t('tab.employees'), emps.length], ['documents', t('tab.documents')], ['leave', t('tab.leave')], ['accidents', t('acc.tabHr'), accCount('hr')]])}<div>${body}</div></div>`;
}
