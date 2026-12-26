/* ================= OVERVIEW ================= */
/* operations manager: the command centre counts couriers only and shows no money figures */
const couriersOnly = () => user()?.role === 'ops_manager';
const noMoneyKpis = () => user()?.role === 'ops_manager';
function pgOverview() {
  const s = stats(), u = user();
  const h = new Date().getHours();
  const greet = h < 12 ? t('greet.morning') : h < 18 ? t('greet.afternoon') : t('greet.evening');
  const al = collectAlerts().slice(0, 6);
  const pend = DB.requests.filter(r => r.status === 'pending').slice(-5).reverse();
  const noData = !s.emps && !s.vehs && !DB.licenses.length;
  const sub = noData ? t('hero.start') : s.alerts ? t('hero.alerts', { n: s.alerts }) : t('hero.clear');
  const bubbles = Array.from({ length: 12 }, () => `<i class="bubble" style="--x:${(Math.random() * 92).toFixed(0)}%;--s:${(8 + Math.random() * 16).toFixed(0)}px;--d:${(7 + Math.random() * 7).toFixed(1)}s;--dl:${(Math.random() * 8).toFixed(1)}s"></i>`).join('');
  const wave = (c, o) => `<path d="M0 60c100 0 100-34 200-34s100 34 200 34 100-34 200-34 100 34 200 34 100-34 200-34 100 34 200 34 100-34 200-34 100 34 200 34V120H0z" fill="${c}" fill-opacity="${o}"/>`;
  const doneT = DB.requests.filter(r => r.type === 'task' && r.status === 'done' && !r.seen);
  const qa = [
    ['people', 'addEmp', 'user', 't-cy', 'qa.emp', canEdit('people')], ['fleet', 'addVeh', 'truck', 't-bl', 'qa.veh', canEdit('fleet')],
    ['fleet', 'newMaint', 'wrench', 't-sa', 'qa.maint', canEdit('fleet')], ['licenses', 'addLic', 'shield', 't-vi', 'qa.lic', canEdit('licenses')],
    ['ops', 'goOps', 'upload', 't-gr', 'qa.ops', canEdit('ops')], ['approvals', 'newReq', 'send', 't-co', 'qa.req', canView('approvals')]
  ].filter(x => x[5]);
  return `<div class="pg">
  ${s.maintReq && canEdit('fleet') ? `<div class="note warn">${ic('wrench')}<div style="flex:1"><b>${esc(t('note.maintReq', { n: s.maintReq }))}</b></div>${btn('goFleetMaint', t('act.open'), { cls: 'sm' })}</div>` : ''}
  ${doneT.length ? `<div class="note">${ic('circle-check')}<div style="flex:1"><b>${esc(t('note.tasks', { n: doneT.length }))}</b> ${esc(doneT[doneT.length - 1].title)}</div>${btn('seeTasks', t('act.dismiss'), { cls: 'sm ghost' })}</div>` : ''}
  <section class="hero">
    <div class="hero-fx">${bubbles}<svg class="w1" viewBox="0 0 800 120" preserveAspectRatio="none">${wave('#2ee6d6', .13)}</svg><svg class="w2" viewBox="0 0 800 120" preserveAspectRatio="none">${wave('#4d8dff', .22)}</svg></div>
    <div class="hero-main"><div class="eyebrow" id="clock">${esc(clockText())}</div>
      <h1>${esc(greet)},<br><span class="grad">${esc(userName(u))}</span></h1><p>${esc(sub)}</p>
      <div class="acts">${canEdit('overview') ? btn('taskOrder', t('task.new'), { cls: 'pri', icon: 'plus' }) : ''}${canView('approvals') ? btn('go', t('page.approvals'), { icon: 'circle-check', data: { p: 'approvals' } }) : ''}${canView('alerts') ? btn('go', t('page.alerts'), { icon: 'bell', data: { p: 'alerts' } }) : ''}</div></div>
    <div class="gauges four">${ring(s.readyPct, t('g.fleet'), '#2ee6d6')}${ring(s.compPct, t('g.compliance'), '#6aa8ff')}${ring(s.ach, t('g.monAch'), '#c4adff')}${ring(s.dayAch, t('g.dayAch'), '#ffb86b')}
      <small class="gnote" style="grid-column:1/-1;font-size:12px;opacity:.85;text-align:center">${esc(execNote(s.perf))}</small></div>
  </section>
  <div class="mut sm" style="margin:2px 2px 8px">${esc(t('exec.nowLine', { t: nowTxt() }))}</div>
  <div class="grid g4 stag">
    ${[(couriersOnly() ? ['t-cy', 'users', 'ops.couriers', s.couriers, t('kpi.couriersOnly')] : ['t-cy', 'users', 'kpi.emps', s.emps, t('kpi.couriers', { n: s.couriers })]), ['t-bl', 'truck', 'kpi.fleet', s.ready, t('kpi.ofVeh', { n: s.vehs })], ['t-sa', 'circle-check', 'kpi.pending', s.pending, t('kpi.tasks', { n: s.openTasks })], ['t-vi', 'activity', 'kpi.orders', s.totalOrders, s.perf.has ? periodTxt(s.perf.from, s.perf.to) : t('exec.noHs')]]
      .map(([tone, i, k, n, foot]) => `<div class="card glass spot kpi ${tone}"><div class="top"><span>${esc(t(k))}</span><span class="orb">${ic(i)}</span></div><div class="num" data-count="${n}">${nf(n)}</div><div class="foot">${esc(foot)}</div></div>`).join('')}
  </div>
  ${(() => {
    const act = DB.maint.filter(m => ['requested', 'open', 'purchased'].includes(m.status)).length;
    const partsP = DB.requests.filter(r => r.type === 'parts' && r.status === 'pending'), custP = DB.requests.filter(r => ['custody', 'custody_maint'].includes(r.type) && r.status === 'pending');
    const sum = a => a.reduce((x, r) => x + Number(r.amount || 0), 0);
    const custOut = sum(DB.requests.filter(r => ['custody', 'custody_maint'].includes(r.type) && r.status === 'approved'));
    const mineN = DB.requests.filter(canAct).length;
    const k2 = [['t-co', 'wrench', 'kpi.maintOpen', act, t('kpi.maintFoot', { n: s.maintReq })], ...(noMoneyKpis() ? [] : [['t-sa', 'package', 'kpi.parts', partsP.length, t('kpi.partsFoot', { n: SAR(sum(partsP)) })], ['t-vi', 'wallet', 'kpi.custody', custP.length, t('kpi.custFoot', { n: SAR(custOut) }) + (heldTotal() ? ' · ' + t('kpi.custLeft', { n: SAR(heldTotal()) }) : '')]]), ['t-cy', 'user-check', 'kpi.mine', mineN, t('kpi.mineFoot')]];
    return `<div class="grid g4 stag">${k2.map(([tone, i, k, n, foot]) => `<div class="card glass spot kpi ${tone}"><div class="top"><span>${esc(t(k))}</span><span class="orb">${ic(i)}</span></div><div class="num" data-count="${n}">${nf(n)}</div><div class="foot">${esc(foot)}</div></div>`).join('')}</div>`;
  })()}
  <div class="grid split mt stag">
    ${card(chead(t('radar.title'), t('radar.sub'), canView('alerts') ? btn('go', t('act.viewAll'), { cls: 'sm', icon: 'chevron-right', data: { p: 'alerts' } }) : '') +
      (al.length ? `<div class="tl">${al.map(a => `<div class="tli" data-act="go" data-p="${a.page}" style="--c:${expTone(a.days)}"><i></i><div><b>${esc(a.who)}</b><small>${esc(t(a.doc))} · ${esc(fmtDate(a.date))}</small></div>${expChip(a.date)}</div>`).join('')}</div>` : emptyState(t('radar.emptyT'), t('radar.emptyD'))))}
    ${card(chead(t('inbox.title'), t('inbox.sub'), canView('approvals') ? btn('go', t('act.open'), { cls: 'sm', icon: 'chevron-right', data: { p: 'approvals' } }) : '') +
      (pend.length ? `<div class="list">${pend.map(r => `<div class="kv" style="align-items:center"><div><b style="display:block">${esc(reqTitle(r))}</b><span class="sm">${esc(r.from)} · ${esc(t('rtype.' + r.type))}</span></div>${canAct(r) ? btn('quickApprove', '', { cls: 'ok sm', icon: 'check', data: { id: r.id }, title: t('act.approve') }) : btn('reqDetail', '', { cls: 'sm', icon: 'file', data: { id: r.id } })}</div>`).join('')}</div>` : emptyState(t('inbox.emptyT'), t('inbox.emptyD'))))}
  </div>
  ${DB.maint.length ? `<div class="mt">${card(chead(t('pipe.title'), t('pipe.sub'), canView('fleet') ? btn('goFleetMaint', t('act.open'), { cls: 'sm', icon: 'chevron-right' }) : '') + (() => { const st = ['requested', 'open', 'purchased', 'closed'], cs = ['var(--info)', 'var(--warn)', 'var(--cy)', 'var(--ok)'], n = st.map(k => DB.maint.filter(m => m.status === k).length), tot = n.reduce((a, b) => a + b, 0) || 1; return `<div class="stack">${n.map((x, i) => `<i style="--w:${x / tot * 100};--c:${cs[i]}"></i>`).join('')}</div><div class="legend">${st.map((k, i) => `<span><i style="--c:${cs[i]}"></i>${esc(t('mst.' + k))} · ${n[i]}</span>`).join('')}</div>`; })())}</div>` : ''}
  ${qa.length ? `<div class="mt">${card(chead(t('qa.title'), t('qa.sub')) + `<div class="qa">${qa.map(([p, a, i, tone, k]) => `<button class="${tone}" data-act="${a}" data-p="${p}"><span class="orb">${ic(i)}</span>${esc(t(k))}</button>`).join('')}</div>`)}</div>` : ''}
  </div>`;
}
function clockText() { return new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date()); }
A_.go = d => go(d.p);
A_.goOps = () => go('ops');
A_.goFleetMaint = () => { UI.tab.fleet = 'maint'; go('fleet'); };
