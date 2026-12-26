/* ================= ALERTS ================= */
/* shifts that closed automatically without the hand-over photos (v43): for whoever can edit operations or fleet */
const SHP = { rows: [], at: 0, busy: false };
const canShp = () => canEdit('ops') || canEdit('fleet');
function loadShp() {
  if (!SRV.on || !sb || SHP.busy || !canShp() || Date.now() - SHP.at < 60000) return;
  SHP.busy = true;
  sb.from('shifts').select('id,emp_id,emp_name,vehicle_id,vehicle_label,ended_at').eq('photos_state', 'due').order('ended_at', { ascending: false }).limit(100).then(r => {
    SHP.busy = false; SHP.at = Date.now();
    const rows = r.error ? [] : r.data || [], ch = JSON.stringify(rows) !== JSON.stringify(SHP.rows);
    SHP.rows = rows; if (ch && !MODAL) render();
  }, () => { SHP.busy = false; SHP.at = Date.now(); });
}
setInterval(() => { if (!document.hidden && SRV.me && !SRV.me.must) loadShp(); }, 60000);
function shpNotices(out) {
  loadShp();
  if (canShp()) SHP.rows.forEach(s => out.push({ kind: 'shphoto', id: s.id, icon: 'truck', tone: 'warn', title: t('shp.title', { n: s.emp_name || s.emp_id }), sub: s.vehicle_label || s.vehicle_id, date: iso(new Date(s.ended_at)), chip: chip(t('shp.chip'), 'warn') }));
}
function noticeList() {
  const out = [], u = user(), me = myEmp();
  const cut = iso(new Date(Date.now() - 14 * 864e5));
  if (canEdit('fleet')) DB.maint.filter(m => m.status === 'requested').forEach(m => out.push({ kind: 'fault', id: m.id, icon: 'wrench', tone: m.priority === 'high' ? 'bad' : 'warn', title: m.issue, sub: `${t('mnt.fromEmployee')} · ${m.by || ''} · ${maintLabel(m)}`, date: m.opened, chip: chip(t('pr.' + m.priority), m.priority === 'high' ? 'bad' : m.priority === 'medium' ? 'warn' : 'ok') }));
  finNotices(out, me, u);
  cashNotices(out);
  shpNotices(out);
  DB.requests.filter(r => canAct(r)).forEach(r => out.push({ kind: 'approve', id: r.id, icon: (TYPE_TONE[r.type] || TYPE_TONE.general)[0], tone: 'warn', title: reqTitle(r), sub: `${t('rtype.' + r.type)} · ${r.from}${r.assignedTo === u.id ? ' · ' + t('assign.toMe') : ''}`, date: r.date, chip: chip(t('wf.' + curStep(r).role), 'info nodot') }));
  DB.maint.filter(m => m.byUser === u.id && m.status !== 'requested').forEach(m => { const d = [m.closed, m.purchased, m.accepted, m.declinedAt].filter(Boolean).sort().pop(); if (d && d >= cut) out.push({ kind: 'update', id: m.id, icon: 'wrench', tone: m.status === 'declined' ? 'bad' : 'ok', title: m.issue, sub: `${t('mnt.title')} · ${maintLabel(m)}`, date: d, chip: chip(t('mst.' + m.status), m.status === 'declined' ? 'bad' : m.status === 'closed' ? 'ok' : 'warn') }); });
  DB.requests.filter(r => me && r.empId === me.id && ['approved', 'rejected'].includes(r.status)).forEach(r => { const d = r.decidedAt || (r.workflow || []).map(w => w.at).filter(Boolean).sort().pop(); if (d && d >= cut) out.push({ kind: 'update', id: r.id, icon: (TYPE_TONE[r.type] || TYPE_TONE.general)[0], tone: r.status === 'approved' ? 'ok' : 'bad', title: reqTitle(r), sub: t('rtype.' + r.type), date: d, chip: chip(t('st.' + r.status), r.status === 'approved' ? 'ok' : 'bad') }); });
  return out.sort((a, b) => (a.date < b.date ? 1 : -1));
}
A_.goNotice = d => {
  if (d.k === 'fault') { UI.tab.fleet = 'maint'; go('fleet'); return; }
  if (d.k === 'shphoto') { location.href = '/app/dashboard/tracking/#s=' + encodeURIComponent(d.id); return; }
  if (d.k === 'cash') { UI.tab.ops = 'today'; go(canView('ops') ? 'ops' : 'alerts'); return; }
  if (String(d.id).startsWith('M-')) { A_.maintDetail({ id: d.id }); return; }
  A_.reqDetail({ id: d.id });
};
function pgAlerts() {
  const al = collectAlerts();
  const nt = noticeList();
  const nGroups = [['fault', t('al.faults'), 'bad'], ['cash', t('al.cash'), 'bad'], ['shphoto', t('al.shphoto'), 'warn'], ['pay', t('al.pay'), 'warn'], ['ack', t('al.ack'), 'info'], ['settle', t('al.settle'), 'warn'], ['approve', t('al.actions'), 'warn'], ['update', t('al.updates'), 'info']].map(([k, title, tone]) => [k, title, tone, nt.filter(n => n.kind === k)]).filter(g => g[3].length);
  const groups = [['bad', t('al.expired'), al.filter(a => a.days < 0)], ['warn', t('al.soon'), al.filter(a => a.days >= 0 && a.days <= 30)], ['info', t('al.next'), al.filter(a => a.days > 30)]].filter(g => g[2].length);
  const maint = DB.maint.filter(m => ['requested', 'open', 'purchased'].includes(m.status) && m.priority === 'high' && canView('fleet') && !(canEdit('fleet') && m.status === 'requested'));
  const nCards = nGroups.map(([k, title, tone, items]) => card(chead(title, t('al.count', { n: items.length })) + `<div class="tl">${items.map(n => `<div class="tli" data-act="goNotice" data-k="${n.kind}" data-id="${esc(n.id)}" style="--c:var(--${n.tone === 'ok' ? 'ok' : n.tone === 'bad' ? 'bad' : n.tone === 'warn' ? 'warn' : 'info'})"><i></i><div><b>${esc(n.title)}</b><small>${esc(n.sub)} · ${esc(fmtDate(n.date))}</small></div>${n.chip}</div>`).join('')}</div>`)).join('');
  return `<div class="pg">${phead(t('page.alerts'), t('al.desc'))}
    ${groups.length || maint.length || nGroups.length ? `<div class="grid stag">${nCards}${groups.map(([tone, title, items]) => card(chead(title, t('al.count', { n: items.length })) + `<div class="tl">${items.map(a => `<div class="tli" data-act="go" data-p="${canView(a.page) ? a.page : 'alerts'}" style="--c:${expTone(a.days)}"><i></i><div><b>${esc(a.who)}</b><small>${esc(t(a.doc))} · ${esc(fmtDate(a.date))}</small></div>${expChip(a.date)}</div>`).join('')}</div>`)).join('')}${maint.length ? card(chead(t('al.maint'), t('al.count', { n: maint.length })) + `<div class="tl">${maint.map(m => `<div class="tli" data-act="go" data-p="fleet" style="--c:var(--bad)"><i></i><div><b>${esc(m.issue)}</b><small>${esc((veh(m.vehicleId) || {}).plate || '')} · ${esc(fmtDate(m.opened))}</small></div>${chip(t('pr.high'), 'bad')}</div>`).join('')}</div>`) : ''}</div>` : card(emptyState(t('al.clearT'), t('al.clearD')))}</div>`;
}

/* ================= PORTAL ================= */
function pgPortal() {
  const u = user(), e = myEmp();
  const name = e ? e.name : userName(u);
  const mine = DB.requests.filter(r => (e && r.empId === e.id) || (!e && r.from === name) || r.createdBy === u.id).slice().reverse();
  const bal = e ? leaveBalance(e) : null;
  const myM = DB.maint.filter(m => m.byUser === u.id).slice().reverse();
  /* services are grouped by department in svcHTML() */
  return `<div class="pg">${phead(t('page.portal'), t('portal.desc'))}
    ${dpCard()}
    ${svcHTML()}
    <div class="grid split stag">
      ${card(`<div class="pc-top">${avatar(name)}<div><b style="font-size:20px">${esc(name)}</b><small>${esc(e ? (e.job || '') + ' · ' + e.id : t('role.' + u.role))}</small></div></div>${e ? Object.entries(DOC_KINDS).filter(([k, f]) => e[f]).map(([k, f]) => `<div class="kv"><span>${esc(t('doc.' + k))}${e[DOC_NO[k]] ? ` · ${esc(e[DOC_NO[k]])}` : ''}</span><b>${expChip(e[f])}</b></div>`).join('') + `<div class="kv"><span>${esc(t('emp.dept'))}</span><b>${esc(t('dept.' + e.dept))}</b></div>` : `<div class="note info" style="margin:6px 0 0">${ic('info')}<div>${esc(t('portal.noProfile'))}</div></div>`}`)}
      ${card(chead(t('leave.balance'), t('portal.balSub')) + (e ? `<div style="display:grid;justify-items:center;gap:6px">${(() => { const tot = Number(e.annual ?? 21) || 1; return `<div class="lring"><svg viewBox="0 0 110 110"><circle class="tr" cx="55" cy="55" r="46"/><circle class="vl" cx="55" cy="55" r="46" style="--p:${clamp(bal / tot, 0.02, 1)};--c:${bal === 0 ? 'var(--bad)' : 'var(--cy)'}"/></svg><b>${bal}<small>${esc(t('unit.days'))}</small></b></div>`; })()}<span class="mut sm">${esc(t('leave.used'))}: ${leaveUsed(e)} / ${e.annual ?? 21}</span></div>` : emptyState(t('portal.noBalT'), t('portal.noBalD'))))}
    </div>
    ${hsCard(e) ? `<div class="mt">${hsCard(e)}</div>` : ''}
    ${heldBy(e, u).length ? `<div class="mt">${heldCard(heldBy(e, u))}</div>` : ''}
    ${myM.length ? `<div class="mt">${card(chead(t('portal.maintMine'), t('portal.maintMineSub')) + `<div class="list">${myM.map(m => { const v = veh(m.vehicleId) || {}; const order = ['requested', 'open', 'purchased', 'closed']; const idx = order.indexOf(m.status); return `<div class="kv" style="display:block"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap"><div><b style="display:block">${esc(m.issue)}</b><span class="sm mut">${esc(v.plate || m.plate || '—')} · ${esc(fmtDate(m.opened))} · ${esc(m.id)}</span></div>${chip(t('mst.' + m.status), m.status === 'declined' ? 'bad' : m.status === 'closed' ? 'ok' : 'warn')}${btn('maintDetail', t('act.details'), { cls: 'sm', icon: 'file', data: { id: m.id } })}</div>${m.status === 'declined' ? `<div class="mut sm" style="margin-top:8px">${esc(t('req.note'))}: ${esc(m.note || '—')}</div>` : stepsHTML(order.map((k, i) => ({ label: t('mst.' + k), st: i < idx ? 'done' : i === idx ? (m.status === 'closed' ? 'done' : 'cur') : '' })))}</div>`; }).join('')}</div>`)}</div>` : ''}
    <div class="mt">${card(chead(t('portal.mine'), t('portal.mineSub')) + (mine.length ? `<div class="list">${mine.map(reqCard).join('')}</div>` : emptyState(t('req.emptyT'), t('req.emptyD'))))}</div></div>`;
}

/* ================= USERS ================= */
A_.addUser = () => openModal({
  title: t('usr.add'), desc: t('usr.desc'), fields: [{ id: 'name', label: t('usr.name'), req: true, wide: true }, { id: 'email', label: t('emp.email'), type: 'email', req: !SRV.on }, ...(SRV.on ? [{ id: 'username', label: t('usr.username'), hint: t('usr.usernameHint') }] : []), { id: 'role', label: t('usr.role'), type: 'select', opts: opts(ROLES, 'role.') }, { id: 'empId', label: t('usr.link'), type: 'select', opts: [['', t('opt.none')], ...empOpts()], wide: true }],
  onSubmit: v => { if (SRV.on) { createAccount(v, v.name); return true; } DB.users.push({ id: nextId('usr', 'U-', 1), ...v, status: 'active' }); save(); toast(t('toast.added')); render(); }
});
A_.userRole = d => {};
A_.toggleUser = d => { const u = DB.users.find(x => x.id === d.id); if (u.id === user().id) { toast(t('err.self'), 'warn'); return; } u.status = u.status === 'active' ? 'disabled' : 'active'; save(); render(); };
A_.delUser = d => { if (d.id === user().id) { toast(t('err.self'), 'warn'); return; } confirmBox({ title: t('act.delete'), text: t('usr.delConfirm'), ok: t('act.delete'), onOk: () => { if (SRV.on) { deleteAccount(d.id); return; } DB.users = DB.users.filter(u => u.id !== d.id); save(); render(); } }); };
function permExtras(ed) {
  const lim = card(chead(t('lim.title'), t('lim.sub')) + `<div class="tw"><table><tbody>${MANAGER_ROLES.map(r => `<tr><td><b>${esc(t('role.' + r))}</b></td><td style="width:220px"><input class="in" type="number" min="0" data-change="limit" data-role="${r}" value="${esc(String((DB.limits || {})[r] ?? ''))}" ${ed ? '' : 'disabled'} placeholder="${esc(t('lim.none'))}"></td></tr>`).join('')}<tr><td><b>${esc(t('role.ceo'))}</b></td><td>${esc(t('lim.ceo'))}</td></tr></tbody></table></div>`);
  const td = today(), name = id => { const u = DB.users.find(x => x.id === id); return u ? userName(u) : id; };
  const gr = card(chead(t('grant.title'), t('grant.sub'), ed ? btn('addGrant', t('grant.add'), { cls: 'sm pri', icon: 'plus' }) : '') + ((DB.grants || []).length ? `<div class="tw"><table><thead><tr><th>${esc(t('usr.name'))}</th><th>${esc(t('perm.module'))}</th><th>${esc(t('grant.level'))}</th><th>${esc(t('grant.period'))}</th><th>${esc(t('grant.reason'))}</th><th></th></tr></thead><tbody>${DB.grants.map(g => `<tr><td>${esc(name(g.user_id))}</td><td>${esc(t('page.' + g.page))}</td><td>${esc(t('lv.' + g.level))}</td><td dir="ltr">${esc(g.starts)} → ${esc(g.ends)} ${chip(g.starts <= td && td <= g.ends ? t('grant.active') : g.ends < td ? t('grant.expired') : t('grant.future'), g.starts <= td && td <= g.ends ? 'ok' : 'neutral')}</td><td>${esc(g.reason || '')}</td><td style="text-align:end">${ed ? btn('delGrant', '', { cls: 'sm bad', icon: 'trash', data: { id: String(g.id) } }) : ''}</td></tr>`).join('')}</tbody></table></div>` : emptyState(t('grant.emptyT'), t('grant.emptyD'))));
  const au = card(chead(t('audit.title'), t('audit.sub'), btn('openAudit', t('audit.open'), { cls: 'sm', icon: 'clipboard' })));
  return `<div class="mt">${lim}</div><div class="mt">${gr}</div><div class="mt">${au}</div>`;
}
A_.addGrant = () => {
  const users = DB.users.filter(u => u.status === 'active' && u.id !== user().id).map(u => [u.id, `${userName(u)} · ${t('role.' + u.role)}`]);
  openModal({ title: t('grant.add'), desc: t('grant.sub'), fields: [
    { id: 'user_id', label: t('usr.name'), type: 'select', opts: users, wide: true },
    { id: 'page', label: t('perm.module'), type: 'select', opts: PAGES.map(p => [p, t('page.' + p)]) },
    { id: 'level', label: t('grant.level'), type: 'select', opts: LEVELS.filter(l => l !== 'none').map(l => [l, t('lv.' + l)]) },
    { id: 'starts', label: t('grant.from'), type: 'date', value: today(), req: true },
    { id: 'ends', label: t('grant.to'), type: 'date', value: today(), req: true },
    { id: 'reason', label: t('grant.reason'), type: 'textarea', req: true, wide: true, max: 200 }],
    onSubmit: v => {
      if (!v.user_id) return t('err.required');
      if (v.ends < v.starts) return t('err.dates');
      const g = { user_id: v.user_id, page: v.page, level: v.level, starts: v.starts, ends: v.ends, reason: v.reason };
      if (!SRV.on) { DB.grants.push({ ...g, id: Date.now() }); save(); render(); toast(t('toast.saved')); return true; }
      sb.from('perm_grants').insert(g).then(async r => { if (r.error) { toast(t('sync.denied'), 'bad'); return; } await pull(true); toast(t('toast.saved')); });
      return true;
    } });
};
A_.delGrant = d => confirmBox({ title: t('grant.remove'), text: t('grant.removeConfirm'), ok: t('act.delete'), onOk: () => {
  if (!SRV.on) { DB.grants = DB.grants.filter(g => String(g.id) !== d.id); save(); render(); return; }
  sb.from('perm_grants').delete().eq('id', Number(d.id)).select('id').then(async r => { if (r.error || !(r.data || []).length) { toast(t('sync.denied'), 'bad'); return; } await pull(true); toast(t('toast.deleted'), 'warn'); });
} });
A_.openAudit = async () => {
  if (!SRV.on) { toast(t('audit.server'), 'warn'); return; }
  const r = await sb.from('audit_log').select('*').order('id', { ascending: false }).limit(300);
  if (r.error) { toast(t('sync.denied'), 'bad'); return; }
  const rows = r.data || [], act = a => t('audit.' + String(a).split(':')[0]) + (String(a).includes(':') ? ' · ' + t('mst.' + a.split(':')[1]) : '');
  openModal({ title: t('audit.title'), desc: t('audit.sub'), size: 'lg', noSubmit: true, cancel: t('act.close'),
    body: rows.length ? `<div class="tw"><table><thead><tr><th>${esc(t('audit.when'))}</th><th>${esc(t('audit.who'))}</th><th>${esc(t('audit.what'))}</th><th>${esc(t('audit.record'))}</th><th>${esc(t('audit.fields'))}</th></tr></thead><tbody>${rows.map(x => `<tr><td dir="ltr" style="white-space:nowrap">${esc(String(x.at).slice(0, 16).replace('T', ' '))}</td><td>${esc(x.user_name || '')}${x.role ? `<small class="mut"> · ${esc(t('role.' + x.role))}</small>` : ''}</td><td>${esc(act(x.action))}${x.reason ? `<div class="mut sm">${esc(t('del.reason'))}: ${esc(x.reason)}</div>` : ''}</td><td><code dir="ltr">${esc(x.tbl)} · ${esc(x.row_id || '')}</code></td><td class="mut sm">${esc((x.fields || []).filter(f => f !== 'id').slice(0, 8).join(', '))}</td></tr>`).join('')}</tbody></table></div>` : emptyState(t('audit.emptyT'), '') });
};
function pgUsers() {
  const ed = canEdit('users');
  const sel = (cls, id, cur, o, attr) => `<select class="in" data-change="${cls}" data-id="${id}" ${attr || ''} ${ed ? '' : 'disabled'}>${o.map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  return `<div class="pg">${phead(t('page.users'), t('usr.pageDesc'), ed ? btn('addUser', t('usr.add'), { cls: 'pri', icon: 'plus' }) : '')}
    ${card(chead(t('usr.accounts'), t('usr.accountsSub')) + `<div class="tw"><table><thead><tr><th>${esc(t('usr.name'))}</th><th>${esc(t('usr.role'))}</th>${SRV.on ? `<th>${esc(t('usr.username'))}</th>` : ''}<th>${esc(t('usr.link'))}</th><th>${esc(t('docs.status'))}</th><th></th></tr></thead><tbody>${DB.users.map(u => `<tr><td><div class="person">${avatar(userName(u))}<div><b>${esc(userName(u))}</b><small>${esc(u.email)}</small></div></div></td><td>${sel('urole', u.id, u.role, opts(ROLES, 'role.'))}</td>${SRV.on ? `<td><code dir="ltr">${esc(u.username || '—')}</code></td>` : ''}<td>${sel('ulink', u.id, u.empId, [['', t('opt.none')], ...empOpts()])}</td><td>${chip(t('ust.' + u.status), u.status === 'active' ? 'ok' : 'neutral')}</td><td style="text-align:end;white-space:nowrap">${ed ? `${SRV.on ? btn('resetPw', '', { cls: 'sm', icon: 'key', data: { id: u.id }, title: t('acct.resetBtn') }) + ' ' : ''}<button class="switch ${u.status === 'active' ? 'on' : ''}" data-act="toggleUser" data-id="${u.id}" title="${esc(t('usr.toggle'))}"></button> ${btn('delUser', '', { cls: 'sm bad', icon: 'trash', data: { id: u.id } })}` : ''}</td></tr>`).join('')}</tbody></table></div>`)}
    <div class="mt">${card(chead(t('perm.title'), t('perm.sub')) + `<div class="tw"><table class="mx"><thead><tr><th>${esc(t('perm.module'))}</th>${ROLES.map(r => `<th>${esc(t('role.' + r))}</th>`).join('')}</tr></thead><tbody>${PAGES.map(p => `<tr><td><b>${esc(t('page.' + p))}</b></td>${ROLES.map(r => { const lock = r === 'ceo' && ['users', 'settings', 'portal'].includes(p); return `<td><select class="in" data-change="perm" data-role="${r}" data-page="${p}" ${ed && !lock ? '' : 'disabled'}>${LEVELS.map(l => `<option value="${l}" ${(DB.perms[r] || {})[p] === l ? 'selected' : ''}>${esc(t('lv.' + l))}</option>`).join('')}</select></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`)}</div>${permExtras(ed)}</div>`;
}

/* ================= SETTINGS ================= */
A_.theme = () => { THEME = THEME === 'dark' ? 'light' : 'dark'; setPref('theme', THEME); applyShell(); if (UI.page === 'settings') render(); };
A_.lang = () => { LANG = LANG === 'en' ? 'ar' : 'en'; setPref('lang', LANG); dpLangSave(); render(true); };
A_.setLang = d => { LANG = d.v; setPref('lang', LANG); dpLangSave(); render(true); };
A_.setTheme = d => { THEME = d.v; setPref('theme', THEME); applyShell(); render(); };
A_.exportJSON = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(DB, null, 1)], { type: 'application/json' })); a.download = `oceanrise-backup-${today()}.json`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 600); toast(t('set.exported')); };
A_.importJSON = () => $('#jsonfile')?.click();
A_.resetAll = () => confirmBox({ title: t('set.reset'), text: t('set.resetConfirm'), ok: t('set.reset'), onOk: () => { DB = defaults(); CUR = DB.users[0].id; setPref('user', CUR); save(); UI.tab = {}; UI.q = {}; UI.flt = {}; UI.dr = {}; go('overview'); toast(t('set.resetDone')); } });
function pgSettings() {
  const segBtn = (act, cur, v, label) => `<button class="btn ${cur === v ? 'pri' : ''}" data-act="${act}" data-v="${v}">${esc(label)}</button>`;
  return `<div class="pg">${phead(t('page.settings'), t('set.desc'))}
  <div class="grid g2 stag">
    ${card(chead(t('set.look'), t('set.lookSub')) + `<div class="kv" style="align-items:center"><span>${esc(t('set.language'))}</span><div class="acts">${segBtn('setLang', LANG, 'en', 'English')}${segBtn('setLang', LANG, 'ar', t('lang.arName'))}</div></div><div class="kv" style="align-items:center"><span>${esc(t('set.theme'))}</span><div class="acts">${segBtn('setTheme', THEME, 'dark', t('set.dark'))}${segBtn('setTheme', THEME, 'light', t('set.light'))}</div></div>`)}
    ${card(chead(t('set.ops'), t('set.opsSub')) + `<div class="kv" style="align-items:center"><span>${esc(t('ops.targetLabel'))}</span><div class="acts"><b class="num" style="font-size:22px">${nf(DB.target)}</b>${canEdit('ops') ? btn('editTarget', t('act.edit'), { cls: 'sm', icon: 'edit' }) : ''}</div></div>`)}
    ${card(chead(t('set.data'), t('set.dataSub')) + `<div class="acts">${btn('exportJSON', t('set.export'), { icon: 'download' })}${SRV.on ? '' : btn('importJSON', t('set.import'), { icon: 'upload' }) + '<input type="file" id="jsonfile" hidden accept=".json,application/json">'}</div>`)}
    ${SRV.on ? '' : card(chead(t('set.danger'), t('set.dangerSub')) + btn('resetAll', t('set.reset'), { cls: 'bad', icon: 'trash' }))}
  </div></div>`;
}

const VIEWS = { overview: pgOverview, people: pgPeople, fleet: pgFleet, ops: () => pgOps(), licenses: pgLicenses, approvals: pgApprovals, reports: pgReports, alerts: pgAlerts, portal: pgPortal, users: pgUsers, settings: pgSettings };
