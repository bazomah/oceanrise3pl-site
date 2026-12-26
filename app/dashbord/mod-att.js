/* ======================================================================
   Attendance (الحضور والانصراف) — office staff
   The time of every check-in and check-out is taken by the server, never by the device.
   Original records are never changed: HR corrections are separate entries with a reason.
   ====================================================================== */

/* ---------- state and loading ---------- */
const ATT = { me: null, meBusy: false, meTry: 0, meAt: 0, who: null, skew: 0, L: {}, month: '', recEmp: '', recMonth: '', boardD: '', punching: false };
const ATT_TZ = 'Asia/Riyadh';
function attReset() { Object.assign(ATT, { me: null, meBusy: false, meTry: 0, meAt: 0, L: {}, month: '', recEmp: '', recMonth: '', boardD: '', punching: false }); ATT.who = CUR; delete UI.tab.attendance; }
const attLvl = l => RANK[lvl('attendance')] >= RANK[l];
const attMine = () => !!(ATT.me && ATT.me.tracked);
function canAtt() {
  if (!SRV.on) return false;
  if (ATT.who !== CUR) attReset();
  if (!ATT.me && SRV.me && !SRV.me.must && !ATT.meBusy && Date.now() - (ATT.meTry || 0) > 30000) { ATT.meTry = Date.now(); setTimeout(attMeLoad, 0); }
  return attLvl('view') || attMine();
}
async function attMeLoad() {
  if (!SRV.on || !sb || ATT.meBusy) return;
  ATT.meBusy = true;
  try {
    const r = await sb.rpc('att_me');
    if (!r.error && r.data) {
      const was = canView('attendance');
      ATT.me = r.data; ATT.meAt = Date.now();
      if (r.data.now) ATT.skew = Date.parse(r.data.now) - Date.now();
      ATT.meBusy = false;
      if (was !== canView('attendance')) applyShell();
      if (UI.page === 'attendance') render();
      return;
    }
  } catch (e) {}
  ATT.meBusy = false;
}
/* one loader per key: a key is fetched once, kept, and dropped when its data changes */
function attNeed(key, fn) {
  const s = ATT.L[key]; if (s) return s;
  const o = ATT.L[key] = { busy: true };
  fn().then(data => { if (ATT.L[key] === o) ATT.L[key] = { data, at: Date.now() }; if (UI.page === 'attendance') render(); },
    () => { if (ATT.L[key] === o) ATT.L[key] = { err: true, at: Date.now() }; if (UI.page === 'attendance') render(); });
  return o;
}
const attDrop = (...pre) => Object.keys(ATT.L).forEach(k => { if (pre.some(p => k.startsWith(p))) delete ATT.L[k]; });
async function attQ(fn, args) { const r = await sb.rpc(fn, args); if (r.error) throw r.error; return r.data; }
async function attSel(q) { const r = await q; if (r.error) throw r.error; return r.data || []; }
function attErr(e) {
  const m = String((e && e.message) || '');
  if (m === 'own record') return t('at.err.own');
  if (e && e.code === '42501') return t('err.noaccess');
  const k = { open: 'open', not_open: 'notOpen', too_soon: 'tooSoon', stale: 'stale', no_employee: 'noEmp', not_tracked: 'notTracked', reason: 'reason', time: 'time', date: 'date', status: 'status',
    past: 'past', days: 'days', dates: 'dates', name: 'name', schedule: 'schedule', employee: 'employee', already: 'already', value: 'value', kind: 'fail', 'not found': 'fail' }[m];
  return t('at.err.' + (k || 'fail'));
}
/* a call that changes something: a refused call shows its reason; a lost connection returns 'net' */
async function attDo(fn, args) {
  try { const r = await sb.rpc(fn, args); if (r.error) { toast(attErr(r.error), 'bad'); return null; } return { data: r.data }; }
  catch (e) { return 'net'; }
}

/* ---------- formatting (always Riyadh time) ---------- */
const attTime = ts => (ts ? new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ATT_TZ }).format(new Date(ts)) : '—');
const attStamp = ts => (ts ? new Intl.DateTimeFormat(locale(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ATT_TZ }).format(new Date(ts)) : '—');
const attMin = m => { m = Math.max(0, Math.round(Number(m) || 0)); const h = Math.floor(m / 60), r = m % 60; return LANG === 'ar' ? (h ? `${h}:${pad(r)} س` : `${r} د`) : (h ? `${h}h ${pad(r)}m` : `${r}m`); };
const attDow = d => new Intl.DateTimeFormat(locale(), { weekday: 'short' }).format(pdate(d));
const attWeekday = i => attDow(iso(new Date(2026, 10, 29 + i)));   /* 29 Nov 2026 is a Sunday */
const attMonthName = m => new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' }).format(pdate(m + '-01'));
const attMonthAdd = (m, k) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + k, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const attToday = () => (ATT.me && ATT.me.today) || new Intl.DateTimeFormat('en-CA', { timeZone: ATT_TZ }).format(new Date());
const attRiyadhHM = ts => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ATT_TZ }).format(new Date(ts));
const ATT_TONE = { present: 'ok', absent: 'bad', pending: 'warn', leave: 'info', holiday: 'info', excused: 'info', mission: 'info', rest: '', unscheduled: '' };
const attStChip = s => chip(t('at.s.' + s), ATT_TONE[s] || '');
function attSchedText(s) { if (!s) return t('at.s.unscheduled'); if (!s.work) return t('at.restDay'); return `${s.start}–${s.end}`; }
function attFlags(d) {
  if (!d) return '';
  return [d.late_min ? chip(t('at.f.late', { m: attMin(d.late_min) }), 'warn') : '', d.early_min ? chip(t('at.f.early', { m: attMin(d.early_min) }), 'warn') : '',
    d.missing_out ? chip(t('at.f.missing'), 'bad') : '', d.auto_out ? chip(t('at.f.auto'), 'warn') : '', d.open ? chip(t('at.f.open'), 'ok') : '', d.ot_min ? chip(t('at.f.ot', { m: attMin(d.ot_min) }), 'info') : '',
    d.adjusted ? chip(t('at.f.adjusted'), '') : ''].join('');
}
function attUA(ua) {
  if (!ua) return '—';
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '';
  return [br, os].filter(Boolean).join(' · ') || ua.slice(0, 40);
}
const attCanFix = empId => attLvl('edit') && (!(ATT.me && ATT.me.emp && ATT.me.emp.id === empId) || user().role === 'ceo');
const attLoading = () => card(`<p class="mut" style="padding:14px 4px">${esc(t('at.loading'))}</p>`);
const attFailed = key => `<div class="note warn">${ic('alert')}<div>${esc(t('at.loadFail'))} ${btn('attRetry', t('at.retry'), { cls: 'sm', icon: 'refresh', data: { k: key } })}</div></div>`;
A_.attRetry = d => { attDrop(d.k); render(); };

/* ---------- the page ---------- */
function attTabs() {
  const tabs = [];
  if (attMine()) tabs.push(['me', t('at.tab.me')]);
  if (attLvl('view')) tabs.push(['today', t('at.tab.today')], ['records', t('at.tab.records')]);
  if (attLvl('full')) tabs.push(['sched', t('at.tab.sched')]);
  if (attLvl('view')) tabs.push(['setup', t('at.tab.setup')]);
  return tabs;
}
function pgAttendance() {
  if (ATT.who !== CUR) attReset();
  if (!ATT.me) { if (!ATT.meBusy) setTimeout(attMeLoad, 0); return `<div class="pg">${phead(t('page.attendance'), t('at.desc'))}${attLoading()}</div>`; }
  const tabs = attTabs();
  if (!tabs.length) return `<div class="pg">${phead(t('page.attendance'), t('at.desc'))}<div class="note info">${ic('info')}<div>${esc(t('at.notLinked'))}</div></div></div>`;
  let tab = UI.tab.attendance; if (!tabs.some(x => x[0] === tab)) tab = UI.tab.attendance = tabs[0][0];
  const body = tab === 'me' ? attMeHTML() : tab === 'today' ? attBoardHTML() : tab === 'records' ? attRecHTML() : tab === 'sched' ? attSchedHTML() : attSetupHTML();
  return `<div class="pg">${phead(t('page.attendance'), t('at.desc'), btn('attRefresh', t('at.refresh'), { icon: 'refresh' }))}${tabs.length > 1 ? tabsBar('attendance', tabs) : ''}${body}</div>`;
}
VIEWS.attendance = pgAttendance;
A_.attRefresh = () => { ATT.L = {}; ATT.me = null; attMeLoad(); render(); };

/* ---------- my attendance ---------- */
function attMeHTML() {
  const m = ATT.me, d = m.day || {}, rule = m.rule, open = m.open;
  const now = Date.now() + ATT.skew;
  const sched = !rule ? `<span class="mut">${esc(t('at.noSched'))}</span>` : `<b class="attt">${esc(attSchedText(rule))}</b> <span class="mut sm">${esc(rule.name || '')}</span>`;
  const big = ATT.punching ? `<button type="button" class="btn pri attbig" disabled>${esc(t('at.wait'))}</button>`
    : open ? btn('attPunch', t('at.out'), { cls: 'bad attbig', icon: 'arrow-left', data: { k: 'out' } })
    /* checked out automatically at the end of the shift: still here? he records his real check-out */
    : m.auto ? `<div class="attauto"><p class="sm">${esc(t('at.autoNote', { t: attTime(m.auto.at) }))}</p>${btn('attPunch', t('at.outReal'), { cls: 'bad attbig', icon: 'arrow-left', data: { k: 'out' } })}<button type="button" class="btn sm" data-act="attPunch" data-k="in">${esc(t('at.in'))}</button></div>`
    : btn('attPunch', t('at.in'), { cls: 'pri attbig', icon: 'arrow-right', data: { k: 'in' } });
  const top = card(`<div class="attme">
    <div class="attclock"><b id="attClock" class="attt">${esc(attTime(now))}</b><span>${esc(new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(pdate(m.today)))}</span><small>${esc(t('at.serverTime'))}</small></div>
    <div class="attinfo">
      <div class="row"><span class="mut">${esc(t('at.todaySched'))}:</span> ${sched}</div>
      <div class="row">${d.status ? attStChip(d.status) : ''}${attFlags(Object.assign({}, d, { open: false }))}${open ? chip(t('at.openNow', { t: attTime(open.at) }), 'ok') : ''}</div>
      <div class="row attnums"><span>${esc(t('at.firstIn'))} <b class="attt">${esc(attTime(d.first_in))}</b></span><span>${esc(t('at.lastOut'))} <b class="attt">${esc(open ? '—' : attTime(d.last_out))}</b></span><span>${esc(t('at.worked'))} <b>${esc(attMin(d.worked_min))}</b></span></div>
    </div>
    <div class="attbtnw">${big}</div>
  </div>${m.location === 'ask' ? `<div class="note info" style="margin-top:14px">${ic('info')}<div>${esc(t('at.locAsk'))}</div></div>` : ''}`);
  if (!ATT.month) ATT.month = m.today.slice(0, 7);
  const key = 'my:' + ATT.month, s = attNeed(key, () => attQ('att_month', { p_emp: null, p_month: ATT.month + '-01' }));
  const head = chead(t('at.myMonth'), '', attMonthNav('my', ATT.month));
  const list = s.busy ? `<p class="mut">${esc(t('at.loading'))}</p>` : s.err ? attFailed(key) : attDaysTable(s.data, m.emp.id);
  return top + `<div class="mt">${card(head + list)}</div>`;
}
function attMonthNav(which, mo) {
  const max = attToday().slice(0, 7);
  return `<div class="attmonth">${btn('attMonth', '', { cls: 'sm', icon: LANG === 'ar' ? 'arrow-right' : 'arrow-left', data: { w: which, s: -1 }, title: '' })}<b>${esc(attMonthName(mo))}</b>${mo < max ? btn('attMonth', '', { cls: 'sm', icon: LANG === 'ar' ? 'arrow-left' : 'arrow-right', data: { w: which, s: 1 } }) : ''}</div>`;
}
A_.attMonth = d => { const k = d.w === 'my' ? 'month' : 'recMonth'; ATT[k] = attMonthAdd(ATT[k], Number(d.s)); render(); };
function attDaysTable(data, empId) {
  const days = ((data && data.days) || []).slice().reverse();
  if (!days.length) return `<p class="mut" style="padding:14px 4px">${esc(t('at.noDays'))}</p>`;
  return `<div class="tw"><table class="atttbl"><thead><tr><th>${esc(t('at.date'))}</th><th>${esc(t('at.sched'))}</th><th>${esc(t('at.status'))}</th><th>${esc(t('at.firstIn'))}</th><th>${esc(t('at.lastOut'))}</th><th>${esc(t('at.worked'))}</th><th>${esc(t('at.notes'))}</th></tr></thead><tbody>${days.map(d => `<tr class="attrow" data-act="attDay" data-e="${esc(empId)}" data-d="${esc(d.d)}"><td><b>${esc(attDow(d.d))}</b> <span class="mut">${esc(fmtDate(d.d))}</span></td><td class="attt">${esc(attSchedText(d.sched))}</td><td>${attStChip(d.status)}</td><td class="attt">${esc(attTime(d.first_in))}</td><td class="attt">${esc(d.open ? '—' : attTime(d.last_out))}</td><td>${esc(d.worked_min ? attMin(d.worked_min) : '—')}</td><td><div class="attchips">${attFlags(d)}</div></td></tr>`).join('')}</tbody></table></div>`;
}
function attKey() { try { return crypto.randomUUID(); } catch (e) { return Date.now().toString(36) + Math.random().toString(36).slice(2); } }
function attDev() { try { let v = localStorage.getItem('or_att_dev'); if (!v) { v = attKey(); localStorage.setItem('or_att_dev', v); } return v; } catch (e) { return ''; } }
function attGeo() {
  return new Promise(res => {
    if (!navigator.geolocation) { res({ loc: 'unsupported' }); return; }
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    setTimeout(() => fin({ loc: 'timeout' }), 10000);
    try { navigator.geolocation.getCurrentPosition(p => fin({ loc: 'ok', lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }),
      e => fin({ loc: e && e.code === 1 ? 'denied' : e && e.code === 3 ? 'timeout' : 'unavailable' }), { enableHighAccuracy: false, timeout: 9000, maximumAge: 60000 }); }
    catch (e) { fin({ loc: 'unavailable' }); }
  });
}
A_.attPunch = d => {
  if (d.k === 'out') { confirmBox({ title: t('at.outQ'), text: t('at.outQD'), ok: t('at.out'), danger: false, onOk: () => attPunch('out') }); return; }
  attPunch('in');
};
async function attPunch(kind) {
  if (ATT.punching) return;
  ATT.punching = true; render();
  const p = { idem: attKey(), client_at: new Date().toISOString(), device: attDev() };
  if (ATT.me && ATT.me.location === 'ask') Object.assign(p, await attGeo());
  let r = await attDo('att_punch', { p_kind: kind, p });
  if (r === 'net') { await new Promise(z => setTimeout(z, 1500)); r = await attDo('att_punch', { p_kind: kind, p }); }   /* same key: never recorded twice */
  ATT.punching = false;
  if (r === 'net') toast(t('at.err.net'), 'bad');
  else if (r) { toast(t(kind === 'in' ? 'at.inDone' : 'at.outDone', { t: attTime(r.data.punch.at) })); attDrop('my:', 'board:', 'rec:'); }
  ATT.me = null; await attMeLoad(); render();
}
setInterval(() => {
  const el = document.getElementById('attClock'); if (el) el.textContent = attTime(Date.now() + ATT.skew);
  if (UI.page === 'attendance' && SRV.on && ATT.me && !ATT.meBusy && !ATT.punching && !document.hidden && Date.now() - ATT.meAt > 120000) attMeLoad();
}, 10000);

/* ---------- the daily board ---------- */
function attBoardHTML() {
  if (!ATT.boardD) ATT.boardD = attToday();
  const key = 'board:' + ATT.boardD, s = attNeed(key, () => attQ('att_board', { p_d: ATT.boardD }));
  const pick = `<div class="attbar"><label class="attdate"><span class="mut">${esc(t('at.date'))}</span><input type="date" class="in" data-attf="boardD" value="${esc(ATT.boardD)}" max="${esc(attToday())}"></label></div>`;
  if (s.busy) return pick + attLoading();
  if (s.err) return pick + attFailed(key);
  const rows = s.data.rows || [];
  if (!rows.length) return pick + card(emptyState(t('page.attendance'), t('at.boardEmpty')));
  const st = r => (r.day || {}).status;
  const n = { present: rows.filter(r => st(r) === 'present').length, late: rows.filter(r => (r.day || {}).late_min > 0).length, absent: rows.filter(r => st(r) === 'absent').length,
    off: rows.filter(r => ['leave', 'holiday', 'excused', 'mission'].includes(st(r))).length, pending: rows.filter(r => st(r) === 'pending').length };
  const tiles = [['t-ok', 'circle-check', 'at.k.present', n.present], ['t-warn', 'clock', 'at.k.late', n.late], ['t-bad', 'alert', 'at.k.absent', n.absent], ['t-info', 'calendar', 'at.k.off', n.off]];
  const kpis = `<div class="grid g4 stag">${tiles.map(([tone, i, k, v]) => `<div class="card glass spot kpi ${tone}"><div class="top"><span>${esc(t(k))}</span><span class="orb">${ic(i)}</span></div><div class="num">${esc(String(v))}</div><div class="foot">${esc(t('at.k.of', { n: rows.length }))}</div></div>`).join('')}</div>`;
  const table = `<div class="tw"><table class="atttbl"><thead><tr><th>${esc(t('at.emp'))}</th><th>${esc(t('at.sched'))}</th><th>${esc(t('at.status'))}</th><th>${esc(t('at.firstIn'))}</th><th>${esc(t('at.lastOut'))}</th><th>${esc(t('at.worked'))}</th><th>${esc(t('at.notes'))}</th></tr></thead><tbody>${rows.map(r => { const d = r.day || {}; return `<tr class="attrow" data-act="attDay" data-e="${esc(r.emp_id)}" data-d="${esc(ATT.boardD)}"><td><div class="person">${avatar(r.name || r.emp_id)}<div><b>${esc(r.name || r.emp_id)}</b><small>${esc([r.job, r.dept].filter(Boolean).join(' · '))}</small></div></div></td><td class="attt">${esc(attSchedText(d.sched))}</td><td>${d.status ? attStChip(d.status) : '—'}</td><td class="attt">${esc(attTime(d.first_in))}</td><td class="attt">${esc(d.open ? '—' : attTime(d.last_out))}</td><td>${esc(d.worked_min ? attMin(d.worked_min) : '—')}</td><td><div class="attchips">${attFlags(d)}</div></td></tr>`; }).join('')}</tbody></table></div>`;
  return pick + kpis + (n.pending ? `<div class="note warn mt">${ic('clock')}<div>${esc(t('at.k.pending'))}: <b>${n.pending}</b></div></div>` : '') + `<div class="mt">${card(table)}</div>`;
}

/* ---------- records: one employee, one month ---------- */
function attPeople() { return attNeed('people', () => attQ('att_people')); }
function attRecHTML() {
  const ps = attPeople();
  if (ps.busy) return attLoading();
  if (ps.err) return attFailed('people');
  const list = (ps.data || []).filter(p => p.linked || p.assign);
  if (!ATT.recMonth) ATT.recMonth = attToday().slice(0, 7);
  if (!list.some(p => p.emp_id === ATT.recEmp)) ATT.recEmp = (list[0] || {}).emp_id || '';
  const sel = `<div class="attbar"><label class="attdate"><span class="mut">${esc(t('at.emp'))}</span><select class="in" data-attf="recEmp">${list.length ? list.map(p => `<option value="${esc(p.emp_id)}" ${p.emp_id === ATT.recEmp ? 'selected' : ''}>${esc(p.name || p.emp_id)}${p.dept ? ' — ' + esc(p.dept) : ''}</option>`).join('') : `<option value="">${esc(t('at.pickEmp'))}</option>`}</select></label>${attMonthNav('rec', ATT.recMonth)}</div>`;
  if (!ATT.recEmp) return sel + card(emptyState(t('page.attendance'), t('at.boardEmpty')));
  const key = 'rec:' + ATT.recEmp + ':' + ATT.recMonth, s = attNeed(key, () => attQ('att_month', { p_emp: ATT.recEmp, p_month: ATT.recMonth + '-01' }));
  if (s.busy) return sel + attLoading();
  if (s.err) return sel + attFailed(key);
  const days = s.data.days || [], sum = (f, k) => days.filter(f).reduce((a, d) => a + (k ? d[k] || 0 : 1), 0);
  const tiles = [['at.sum.days', sum(d => d.expected_min > 0 && !['leave', 'holiday'].includes(d.status))], ['at.sum.present', sum(d => d.status === 'present')], ['at.sum.absent', sum(d => d.status === 'absent')],
    ['at.sum.late', attMin(sum(() => true, 'late_min'))], ['at.sum.worked', attMin(sum(() => true, 'worked_min'))], ['at.sum.ot', attMin(sum(() => true, 'ot_min'))]];
  const sums = `<div class="attsums">${tiles.map(([k, v]) => `<div><span>${esc(t(k))}</span><b>${esc(String(v))}</b></div>`).join('')}</div>`;
  return sel + card(sums + attDaysTable(s.data, ATT.recEmp));
}
document.addEventListener('change', e => {
  const el = e.target.closest && e.target.closest('[data-attf]'); if (!el) return;
  const k = el.dataset.attf;
  if (k === 'boardD') { if (el.value && el.value <= attToday()) { ATT.boardD = el.value; render(); } }
  else if (k === 'recEmp') { ATT.recEmp = el.value; render(); }
});

/* ---------- one day in detail, with corrections ---------- */
A_.attDay = d => attDayOpen(d.e, d.d);
async function attDayOpen(empId, day) {
  let x; try { x = await attQ('att_day', { p_emp: empId, p_d: day }); } catch (e) { toast(attErr(e), 'bad'); return; }
  const dy = x.day || {}, emp = x.emp || {}, fix = attCanFix(empId);
  const voided = new Set((x.adjust || []).filter(a => a.kind === 'void').map(a => Number(a.value.id)));
  const punches = (x.punches || []).length ? `<div class="attlist">${x.punches.map(p => {
    const loc = p.loc === 'ok' ? t('at.loc.ok', { m: nf(p.acc || 0) }) : t('at.loc.' + (p.loc || 'off'));
    const skew = p.skew_s !== null && p.skew_s !== undefined && Math.abs(p.skew_s) >= 120 ? chip(t('at.skew', { m: attMin(Math.abs(p.skew_s) / 60) }), 'warn') : '';
    return `<div><div class="attli">${chip(t('at.pk.' + p.kind), p.kind === 'in' ? 'ok' : '')}<b class="attt">${esc(attStamp(p.at))}</b>${skew}</div><small class="mut">${esc(t('at.ip'))}: <span class="attt">${esc(p.ip || '—')}</span> · ${esc(t('at.device'))}: ${esc(attUA(p.ua))} · ${esc(t('at.loc'))}: ${esc(loc)}</small></div>`;
  }).join('')}</div>` : `<p class="mut">${esc(t('at.noPunches'))}</p>`;
  const adjText = a => a.kind === 'set_in' ? t('at.adj.set_in', { t: attStamp(a.value.at) }) : a.kind === 'set_out' ? t('at.adj.set_out', { t: attStamp(a.value.at) })
    : a.kind === 'status' ? (a.value.status === 'clear' ? t('at.adj.clear') : t('at.adj.status', { s: t('at.s.' + a.value.status) })) : t('at.adj.void', { n: a.value.id });
  const adjs = (x.adjust || []).length ? `<div class="attlist">${x.adjust.map(a => `<div><div class="attli"><span class="mut">#${esc(a.id)}</span><b>${esc(adjText(a))}</b>${voided.has(Number(a.id)) ? chip(t('at.adj.voided'), '') : ''}${fix && a.kind !== 'void' && !voided.has(Number(a.id)) ? btn('attVoid', t('at.voidBtn'), { cls: 'sm', data: { id: a.id, e: empId, d: day } }) : ''}</div><small class="mut">${esc(a.reason)} — ${esc(t('at.adj.by', { n: a.by_name || '—', t: attStamp(a.at) }))}</small></div>`).join('')}</div>` : `<p class="mut">${esc(t('at.noAdj'))}</p>`;
  const sumRow = `<div class="attsums">${[['at.status', null], ['at.firstIn', attTime(dy.first_in)], ['at.lastOut', dy.open ? '—' : attTime(dy.last_out)], ['at.worked', attMin(dy.worked_min)], ['at.expected', attMin(dy.expected_min)], ['at.sched', attSchedText(dy.sched)]]
    .map(([k, v]) => `<div><span>${esc(t(k))}</span>${v === null ? (dy.status ? attStChip(dy.status) : '—') : `<b class="attt">${esc(v)}</b>`}</div>`).join('')}</div><div class="attchips" style="margin:8px 0 4px">${attFlags(dy)}</div>`;
  const acts = fix ? `<div class="attacts">${btn('attFix', t('at.fixIn'), { cls: 'sm', icon: 'edit', data: { k: 'set_in', e: empId, d: day } })}${btn('attFix', t('at.fixOut'), { cls: 'sm', icon: 'edit', data: { k: 'set_out', e: empId, d: day } })}${btn('attFix', t('at.fixStatus'), { cls: 'sm', icon: 'edit', data: { k: 'status', e: empId, d: day } })}</div>`
    : attLvl('edit') && x.own ? `<div class="note info">${ic('info')}<div>${esc(t('at.ownNote'))}</div></div>` : '';
  openModal({ title: t('at.dayT', { n: emp.name || empId, d: `${attDow(day)} ${fmtDate(day)}` }), desc: [emp.job, emp.dept].filter(Boolean).join(' · '), size: 'lg', cancel: t('act.close'),
    body: `${sumRow}${acts}<h4 class="atth">${esc(t('at.punches'))}</h4>${punches}<h4 class="atth">${esc(t('at.adjT'))}</h4>${adjs}<p class="mut sm" style="margin-top:14px">${esc(t('at.origNote'))}</p>` });
  ATT.dayCtx = { empId, day, first: dy.first_in };
}
A_.attFix = d => {
  const ctx = ATT.dayCtx || {}, k = d.k;
  const fields = k === 'status'
    ? [{ id: 'st', label: t('at.newStatus'), type: 'select', req: true, wide: true, opts: [['absent', t('at.s.absent')], ['excused', t('at.s.excused')], ['mission', t('at.s.mission')], ['clear', t('at.st.clear')]] }]
    : [{ id: 'tm', label: t('at.time'), type: 'time', req: true, wide: true, value: k === 'set_in' && ctx.first ? attRiyadhHM(ctx.first) : '', hint: k === 'set_out' ? t('at.outNext') : '' }];
  fields.push({ id: 'reason', label: t('at.reason'), type: 'textarea', req: true, wide: true, max: 500, hint: t('at.reasonH') });
  openModal({ title: t(k === 'set_in' ? 'at.fixIn' : k === 'set_out' ? 'at.fixOut' : 'at.fixStatus'), desc: `${attDow(d.d)} ${fmtDate(d.d)}`, size: 'sm', fields,
    onSubmit: v => {
      if (v.reason.trim().length < 3) return t('at.err.reason');
      let value;
      if (k === 'status') value = { status: v.st };
      else {
        let day = d.d;
        if (k === 'set_out' && ctx.first && v.tm < attRiyadhHM(ctx.first)) { const n = pdate(d.d); n.setDate(n.getDate() + 1); day = iso(n); }
        value = { at: `${day}T${v.tm}:00+03:00` };
      }
      (async () => { const r = await attDo('att_adjust_add', { p_emp: d.e, p_d: d.d, p_kind: k, p_value: value, p_reason: v.reason.trim() }); if (r === 'net') toast(t('at.err.fail'), 'bad');
        if (r && r !== 'net') { toast(t('at.fixDone')); attDrop('board:', 'rec:', 'my:', 'audit'); render(); attDayOpen(d.e, d.d); } })();
      return true;
    } });
};
A_.attVoid = d => {
  openModal({ title: t('at.voidT'), desc: t('at.voidD'), size: 'sm', danger: true, submit: t('at.voidBtn'), fields: [{ id: 'reason', label: t('at.reason'), type: 'textarea', req: true, wide: true, max: 500, hint: t('at.reasonH') }],
    onSubmit: v => {
      if (v.reason.trim().length < 3) return t('at.err.reason');
      (async () => { const r = await attDo('att_adjust_void', { p_id: Number(d.id), p_reason: v.reason.trim() }); if (r === 'net') toast(t('at.err.fail'), 'bad');
        if (r && r !== 'net') { toast(t('at.fixDone')); attDrop('board:', 'rec:', 'my:', 'audit'); render(); attDayOpen(d.e, d.d); } })();
      return true;
    } });
};

/* ---------- schedules and who works on which ---------- */
function attSchedData() {
  return attNeed('sched', async () => {
    const [s, r] = await Promise.all([attSel(sb.from('att_schedules').select('*').order('id')), attSel(sb.from('att_rules').select('*').order('valid_from'))]);
    return { scheds: s, rules: r };
  });
}
function attRuleAt(rules, sid, d) { return rules.filter(r => r.schedule_id === sid && r.valid_from <= d).pop() || null; }
function attSchedHTML() {
  const s = attSchedData(), ps = attPeople();
  if (s.busy || ps.busy) return attLoading();
  if (s.err) return attFailed('sched');
  if (ps.err) return attFailed('people');
  const td = attToday(), { scheds, rules } = s.data;
  const cards = scheds.map(sc => {
    const r = attRuleAt(rules, sc.id, td), next = rules.find(x => x.schedule_id === sc.id && x.valid_from > td);
    const days = r ? `<div class="attweek">${r.days.map((x, i) => `<div class="${x.work ? '' : 'off'}"><small>${esc(attWeekday(i))}</small><b class="attt">${x.work ? esc(x.start) + '<br>' + esc(x.end) : esc(t('at.restDay'))}</b></div>`).join('')}</div>` : '';
    const meta = r ? [t('at.graceShort', { n: r.grace_min }), r.break_min ? t('at.breakShort', { n: r.break_min }) + (r.break_paid ? ' · ' + t('at.paid') : '') : ''].filter(Boolean).join(' · ') : '';
    return card(chead(sc.name, r ? t('at.ruleFrom', { d: fmtDate(r.valid_from) }) + (meta ? ' · ' + meta : '') : '', `<div class="attchips">${chip(t('at.kind.' + sc.kind), sc.kind === 'ramadan' ? 'info' : '')}${sc.active ? '' : chip(t('at.inactive'), '')}${next ? chip(t('at.ruleNext', { d: fmtDate(next.valid_from) }), 'warn') : ''}${btn('attSchedEdit', t('at.editSched'), { cls: 'sm', icon: 'edit', data: { id: sc.id } })}</div>`) + days);
  }).join('');
  const schName = id => (scheds.find(x => x.id === id) || {}).name || '—';
  const people = (ps.data || []);
  const ptable = people.length ? `<div class="tw"><table class="atttbl"><tbody>${people.map(p => `<tr><td><div class="person">${avatar(p.name || p.emp_id)}<div><b>${esc(p.name || p.emp_id)}</b><small>${esc([p.emp_id, p.dept].filter(Boolean).join(' · '))}</small></div></div></td>
    <td>${p.linked ? chip(t('at.linked'), 'ok') : chip(t('at.unlinked'), '')}${p.tracked ? '' : ' ' + chip(t('at.untracked'), 'warn')}</td>
    <td>${p.assign ? `<b>${esc(schName(p.assign.schedule_id))}</b> <small class="mut">${esc(t('at.since', { d: fmtDate(p.assign.valid_from) }))}</small>` : `<span class="mut">${esc(t('at.noAssign'))}</span>`}${p.next ? `<div class="sm mut">${esc(t('at.ruleNext', { d: fmtDate(p.next.valid_from) }))}: ${esc(schName(p.next.schedule_id))}</div>` : ''}</td>
    <td><div class="attchips">${btn('attAssign', t('at.assign'), { cls: 'sm pri', data: { e: p.emp_id } })}${btn('attFlag', p.ramadan ? t('at.ramadanOn') : t('at.ramadanOff'), { cls: 'sm', data: { e: p.emp_id, k: 'ramadan' } })}${btn('attFlag', p.tracked ? t('at.trackOff') : t('at.trackOn'), { cls: 'sm', data: { e: p.emp_id, k: 'tracked' } })}</div></td></tr>`).join('')}</tbody></table></div>` : `<p class="mut">${esc(t('at.boardEmpty'))}</p>`;
  return `<div class="attbar">${btn('attSchedEdit', t('at.newSched'), { cls: 'pri', icon: 'plus' })}</div><div class="grid g2 attsch">${cards}</div><div class="mt">${card(chead(t('at.peopleT'), t('at.peopleD')) + ptable)}</div>`;
}
A_.attSchedEdit = d => {
  const s = (ATT.L.sched || {}).data; if (!s) return;
  const sc = d.id ? s.scheds.find(x => String(x.id) === String(d.id)) : null, td = attToday();
  const r = sc ? attRuleAt(s.rules, sc.id, td) || s.rules.filter(x => x.schedule_id === sc.id).pop() : null;
  const days = r ? r.days : [0, 1, 2, 3, 4, 5, 6].map(i => (i < 5 ? { work: true, start: '09:00', end: '17:00' } : { work: false }));
  const rows = days.map((x, i) => `<div class="attdrow"><label class="attck"><input type="checkbox" data-attw="${i}" ${x.work ? 'checked' : ''}> <b>${esc(attWeekday(i))}</b></label><input type="time" class="in" data-atts="${i}" value="${esc(x.start || '09:00')}" aria-label="${esc(t('at.from'))}"><input type="time" class="in" data-atte="${i}" value="${esc(x.end || '17:00')}" aria-label="${esc(t('at.to'))}"></div>`).join('');
  const body = `<div class="fg">
    <div class="fld wide"><label for="f-asn">${esc(t('at.schedName'))}<i>*</i></label><input class="in" id="f-asn" maxlength="80" value="${esc(sc ? sc.name : '')}"></div>
    ${sc ? '' : `<div class="fld"><label for="f-ask">${esc(t('at.schedKind'))}</label><select class="in" id="f-ask"><option value="normal">${esc(t('at.kind.normal'))}</option><option value="ramadan">${esc(t('at.kind.ramadan'))}</option></select></div>`}
    <div class="fld"><label for="f-avf">${esc(t('at.validFrom'))}</label><input class="in" id="f-avf" type="date" value="${esc(td)}"><div class="hint">${esc(t('at.validFromH'))}</div></div>
    <div class="fld"><label for="f-agr">${esc(t('at.grace'))}</label><input class="in" id="f-agr" type="number" min="0" max="240" value="${esc(r ? r.grace_min : 15)}"></div>
    <div class="fld"><label for="f-aeg">${esc(t('at.earlyGrace'))}</label><input class="in" id="f-aeg" type="number" min="0" max="240" value="${esc(r ? r.early_min : 0)}"></div>
    <div class="fld"><label for="f-abr">${esc(t('at.break'))}</label><input class="in" id="f-abr" type="number" min="0" max="240" value="${esc(r ? r.break_min : 60)}"><div class="hint">${esc(t('at.breakH'))}</div></div>
    <div class="fld"><label class="attck" style="margin-top:30px"><input type="checkbox" id="f-abp" ${r && r.break_paid ? 'checked' : ''}> ${esc(t('at.breakPaid'))}</label></div>
    ${sc ? `<div class="fld"><label class="attck" style="margin-top:30px"><input type="checkbox" id="f-aac" ${sc.active ? 'checked' : ''}> ${esc(t('at.active'))}</label></div>` : ''}
    <div class="fld wide"><label>${esc(t('at.workDay'))}</label><div class="attdays">${rows}</div></div></div>`;
  openModal({ title: sc ? sc.name : t('at.newSched'), size: 'lg', body, onSubmit: () => {
    const v = id => ($('#' + id) || {}).value;
    const dd = [0, 1, 2, 3, 4, 5, 6].map(i => ($(`[data-attw="${i}"]`).checked ? { work: true, start: $(`[data-atts="${i}"]`).value, end: $(`[data-atte="${i}"]`).value } : { work: false }));
    const p = { name: (v('f-asn') || '').trim(), kind: v('f-ask') || (sc && sc.kind), valid_from: v('f-avf') || td, grace_min: Number(v('f-agr') || 0), early_min: Number(v('f-aeg') || 0), break_min: Number(v('f-abr') || 0), break_paid: $('#f-abp').checked, days: dd };
    if (sc) p.active = $('#f-aac').checked;
    if (p.name.length < 2) return t('at.err.name');
    if (dd.some(x => x.work && (!x.start || !x.end || x.start === x.end))) return t('at.err.days');
    (async () => { const r2 = await attDo('att_schedule_save', { p_id: sc ? sc.id : null, p }); if (r2 === 'net') toast(t('at.err.fail'), 'bad');
      if (r2 && r2 !== 'net') { toast(t('at.schedSaved')); attDrop('sched', 'people', 'board:', 'rec:', 'my:', 'audit'); render(); } })();
    return true;
  } });
};
A_.attAssign = d => {
  const s = (ATT.L.sched || {}).data, p = ((ATT.L.people || {}).data || []).find(x => x.emp_id === d.e); if (!s || !p) return;
  const act = s.scheds.filter(x => x.active);
  const fields = [{ id: 'sid', label: t('at.sched'), type: 'select', req: true, wide: true, value: p.assign ? p.assign.schedule_id : (act.find(x => x.kind === 'normal') || {}).id, opts: act.filter(x => x.kind === 'normal').concat(act.filter(x => x.kind !== 'normal')).map(x => [x.id, x.name]) },
    { id: 'rid', label: t('at.ramSched'), type: 'select', wide: true, value: p.assign && p.assign.ramadan_schedule_id || '', opts: [['', t('at.ramDefault')]].concat(s.scheds.filter(x => x.kind === 'ramadan').map(x => [x.id, x.name])) },
    { id: 'from', label: t('at.validFrom'), type: 'date', req: true, value: attToday(), hint: t('at.validFromH') },
    { id: 'reason', label: t('at.reason'), type: 'textarea', wide: true, max: 300 }];
  openModal({ title: t('at.assignT', { n: p.name || p.emp_id }), size: 'sm', fields, onSubmit: v => {
    (async () => { const r = await attDo('att_assign_set', { p_emp: p.emp_id, p_schedule: Number(v.sid), p_ramadan: v.rid ? Number(v.rid) : null, p_from: v.from, p_reason: v.reason || '' }); if (r === 'net') toast(t('at.err.fail'), 'bad');
      if (r && r !== 'net') { toast(t('at.assignDone')); attDrop('people', 'board:', 'rec:', 'my:', 'audit'); ATT.me = null; attMeLoad(); render(); } })();
    return true;
  } });
};
A_.attFlag = async d => {
  const p = ((ATT.L.people || {}).data || []).find(x => x.emp_id === d.e); if (!p) return;
  const r = await attDo('att_emp_set', { p_emp: p.emp_id, p_ramadan: d.k === 'ramadan' ? !p.ramadan : p.ramadan, p_tracked: d.k === 'tracked' ? !p.tracked : p.tracked });
  if (r === 'net') toast(t('at.err.fail'), 'bad');
  if (r && r !== 'net') { toast(t('at.flagsDone')); attDrop('people', 'board:', 'rec:', 'audit'); ATT.me = null; attMeLoad(); render(); }
};

/* ---------- calendar, settings and the audit log ---------- */
function attSetupHTML() {
  const full = attLvl('full'), out = [];
  if (full) {
    const c = attNeed('cal', () => attSel(sb.from('att_calendar').select('*').order('d_from', { ascending: false }).limit(200)));
    const s = attNeed('sets', () => attSel(sb.from('att_settings').select('key,value')));
    const sc = attSchedData();
    const cal = c.busy ? `<p class="mut">${esc(t('at.loading'))}</p>` : c.err ? attFailed('cal') : (c.data || []).length ? `<div class="tw"><table class="atttbl"><tbody>${c.data.map(x => `<tr class="${x.cancelled_at ? 'attgone' : ''}"><td>${chip(t('at.cal.' + x.kind), x.kind === 'holiday' ? 'info' : '')}</td><td><b>${esc(x.name || '—')}</b></td><td class="mut">${esc(fmtDate(x.d_from))}${x.d_to !== x.d_from ? ' – ' + esc(fmtDate(x.d_to)) : ''}</td><td>${x.cancelled_at ? `${chip(t('at.calCancelled'), '')} <small class="mut">${esc(x.cancel_reason || '')}</small>` : btn('attCalCancel', t('at.calCancel'), { cls: 'sm', data: { id: x.id } })}</td></tr>`).join('')}</tbody></table></div>` : `<p class="mut">${esc(t('at.calEmpty'))}</p>`;
    out.push(card(chead(t('at.calT'), t('at.calD'), btn('attCalAdd', t('at.calAdd'), { cls: 'sm pri', icon: 'plus' })) + cal));
    if (s.busy || sc.busy) out.push(attLoading());
    else if (s.err) out.push(attFailed('sets'));
    else {
      const val = k => { const r = (s.data || []).find(x => x.key === k); return r ? r.value : null; };
      const rams = sc.data ? sc.data.scheds.filter(x => x.kind === 'ramadan') : [];
      out.push(card(chead(t('at.setT')) + `<div class="fg">
        <div class="fld"><label for="as-loc">${esc(t('at.set.location'))}</label><select class="in" id="as-loc"><option value="off" ${val('location') !== 'ask' ? 'selected' : ''}>${esc(t('at.set.locOff'))}</option><option value="ask" ${val('location') === 'ask' ? 'selected' : ''}>${esc(t('at.set.locAsk'))}</option></select><div class="hint">${esc(t('at.set.locH'))}</div></div>
        <div class="fld"><label for="as-ram">${esc(t('at.set.ram'))}</label><select class="in" id="as-ram"><option value="">${esc(t('at.set.none'))}</option>${rams.map(x => `<option value="${x.id}" ${Number(val('ramadan_schedule')) === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
        <div class="fld"><label for="as-ot">${esc(t('at.set.ot'))}</label><input class="in" id="as-ot" type="number" min="0" max="600" value="${esc(val('ot_min') ?? 15)}"></div>
        <div class="fld"><label for="as-ab">${esc(t('at.set.absent'))}</label><input class="in" id="as-ab" type="number" min="0" max="600" value="${esc(val('absent_after_min') ?? 60)}"></div>
      </div><div class="attbar" style="margin-top:12px">${btn('attSetSave', t('at.save'), { cls: 'pri', icon: 'check' })}</div>`));
    }
  }
  const a = attNeed('audit', () => attQ('att_audit_list', { p_limit: 60 }));
  const aud = a.busy ? `<p class="mut">${esc(t('at.loading'))}</p>` : a.err ? attFailed('audit') : (a.data || []).length ? `<div class="attlist">${a.data.map(x => `<div><div class="attli"><b>${esc(t('at.ac.' + x.action) !== 'at.ac.' + x.action ? t('at.ac.' + x.action) : x.action)}</b>${x.emp_name || x.emp_id ? `<span>${esc(x.emp_name || x.emp_id)}</span>` : ''}${x.d ? `<span class="mut">${esc(fmtDate(x.d))}</span>` : ''}</div><small class="mut">${esc(x.actor_name || '—')} · ${esc(attStamp(x.at))}${x.reason ? ' — ' + esc(x.reason) : ''}</small></div>`).join('')}</div>` : `<p class="mut">${esc(t('at.auditEmpty'))}</p>`;
  out.push(card(chead(t('at.auditT'), t('at.auditD'), btn('attAuditCheck', t('at.auditCheck'), { cls: 'sm', icon: 'shield' })) + aud));
  return out.map((x, i) => (i ? `<div class="mt">${x}</div>` : x)).join('');
}
A_.attCalAdd = () => {
  openModal({ title: t('at.calAdd'), size: 'sm', fields: [{ id: 'kind', label: t('at.calKind'), type: 'select', req: true, wide: true, opts: [['holiday', t('at.cal.holiday')], ['ramadan', t('at.cal.ramadan')]] },
    { id: 'name', label: t('at.calName'), wide: true, max: 100 }, { id: 'from', label: t('at.from'), type: 'date', req: true }, { id: 'to', label: t('at.to'), type: 'date', req: true }],
    onSubmit: v => {
      if (v.to < v.from) return t('at.err.dates');
      (async () => { const r = await attDo('att_calendar_add', { p_kind: v.kind, p_name: v.name, p_from: v.from, p_to: v.to }); if (r === 'net') toast(t('at.err.fail'), 'bad');
        if (r && r !== 'net') { toast(t('at.calDone')); attDrop('cal', 'board:', 'rec:', 'my:', 'audit'); render(); } })();
      return true;
    } });
};
A_.attCalCancel = d => {
  openModal({ title: t('at.calCancelT'), size: 'sm', danger: true, submit: t('at.calCancel'), fields: [{ id: 'reason', label: t('at.reason'), type: 'textarea', req: true, wide: true, max: 300 }],
    onSubmit: v => {
      if (v.reason.trim().length < 3) return t('at.err.reason');
      (async () => { const r = await attDo('att_calendar_cancel', { p_id: Number(d.id), p_reason: v.reason.trim() }); if (r === 'net') toast(t('at.err.fail'), 'bad');
        if (r && r !== 'net') { toast(t('at.calDone')); attDrop('cal', 'board:', 'rec:', 'my:', 'audit'); render(); } })();
      return true;
    } });
};
A_.attSetSave = async () => {
  const s = (ATT.L.sets || {}).data || [], val = k => { const r = s.find(x => x.key === k); return r ? r.value : null; };
  const want = { location: $('#as-loc').value, ramadan_schedule: $('#as-ram').value ? Number($('#as-ram').value) : null, ot_min: Number($('#as-ot').value), absent_after_min: Number($('#as-ab').value) };
  let changed = 0;
  for (const k of Object.keys(want)) {
    if (JSON.stringify(want[k]) === JSON.stringify(val(k))) continue;
    const r = await attDo('att_setting_set', { p_key: k, p_value: want[k] });
    if (r === 'net') { toast(t('at.err.fail'), 'bad'); break; }
    if (!r) break;
    changed++;
  }
  if (changed) { toast(t('at.flagsDone')); attDrop('sets', 'board:', 'rec:', 'my:', 'audit'); ATT.me = null; attMeLoad(); render(); }
};
A_.attAuditCheck = async () => {
  try { const n = await attQ('att_audit_check'); toast(n === null ? t('at.auditOk') : t('at.auditBad', { n }), n === null ? 'ok' : 'bad'); }
  catch (e) { toast(attErr(e), 'bad'); }
};

(function () {
  const s = document.createElement('style'); s.id = 'attCss';
  s.textContent = `
.attme{display:grid;grid-template-columns:auto 1fr auto;gap:26px;align-items:center}
.attclock b{display:block;font:800 46px/1 var(--f-head,inherit);font-variant-numeric:tabular-nums}
.attclock span{display:block;margin-top:8px;font-weight:700}
.attclock small{color:var(--mut);font-size:12px}
.attinfo{display:grid;gap:10px}.attinfo .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.attnums{gap:18px!important}.attnums span{color:var(--mut)}.attnums b{color:var(--ink);margin-inline-start:4px}
.attbig{min-width:200px;height:64px;font-size:17px;justify-content:center;border-radius:18px}
.attt{direction:ltr;unicode-bidi:isolate;font-variant-numeric:tabular-nums}
.attbar{display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap;margin-bottom:14px}
.attdate{display:grid;gap:6px;font-size:13px}.attdate .in{min-width:200px}
.attmonth{display:flex;align-items:center;gap:10px}.attmonth b{min-width:130px;text-align:center}
.atttbl .attrow{cursor:pointer}
.attchips{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.attsums{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin-bottom:12px}
.attsums div{padding:12px;border-radius:14px;background:var(--row);display:grid;gap:6px}.attsums span{color:var(--mut);font-size:12px}.attsums b{font-size:17px}
.attlist{display:grid;gap:8px}.attlist>div{padding:10px 12px;border-radius:12px;background:var(--row);display:grid;gap:4px}
.attli{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.attli .btn{margin-inline-start:auto}
.atth{margin:18px 0 8px;font-size:14px}
.attacts{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 4px}
.attweek{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;margin-top:10px}
.attweek div{padding:8px 4px;border-radius:12px;background:var(--row);text-align:center;display:grid;gap:4px;font-size:12px}.attweek div.off{opacity:.5}
.attdays{display:grid;gap:8px}
.attdrow{display:grid;grid-template-columns:130px 1fr 1fr;gap:10px;align-items:center}
.attck{display:flex;gap:8px;align-items:center;cursor:pointer}
.attgone td{opacity:.55}
@media (max-width:900px){.attme{grid-template-columns:1fr}.attbig{width:100%}.attweek{grid-template-columns:repeat(4,minmax(0,1fr))}}
`;
  document.head.appendChild(s);
})();


/* ---------- date picker: one calendar for every date field, on every device ----------
   The phone and tablet pickers can open on a month far from the field's date. Every <input type="date">
   in the dashboard is made read-only and opens this calendar instead, on the field's date, or on today. */
const DP = { el: null, box: null, y: 0, m: 0, sel: '', min: '', max: '' };
const dpIso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const dpOk = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
function dpTag(root) {
  (root.querySelectorAll ? root : document).querySelectorAll('input[type="date"]:not([data-dp])').forEach(el => {
    el.dataset.dp = '1'; el.readOnly = true; el.setAttribute('inputmode', 'none'); el.setAttribute('aria-haspopup', 'dialog');
  });
}
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches && n.matches('input[type="date"]')) dpTag(n.parentNode || document); else if (n.querySelector && n.querySelector('input[type="date"]')) dpTag(n); } })
  .observe(document.documentElement, { childList: true, subtree: true });
dpTag(document);
function dpOpen(el) {
  if (el.disabled) return;
  dpClose();
  const v = dpOk(el.value) ? el.value : '';
  const base = v || (dpOk(el.max) && today() > el.max ? el.max : dpOk(el.min) && today() < el.min ? el.min : today());
  Object.assign(DP, { el, sel: v, min: dpOk(el.min) ? el.min : '', max: dpOk(el.max) ? el.max : '', y: +base.slice(0, 4), m: +base.slice(5, 7) - 1 });
  const box = DP.box = document.createElement('div');
  box.id = 'dp'; box.className = 'dp'; box.setAttribute('role', 'dialog'); box.dir = LANG === 'ar' ? 'rtl' : 'ltr';
  document.body.appendChild(box);
  dpPaint(); dpPlace();
  const f = box.querySelector('.dpd.sel') || box.querySelector('.dpd.today') || box.querySelector('.dpd:not([disabled])'); if (f) f.focus({ preventScroll: true });
}
function dpClose(back) {
  if (!DP.box) return;
  DP.box.remove(); DP.box = null;
  if (back && DP.el) try { DP.el.focus({ preventScroll: true }); } catch (e) {}
  DP.el = null;
}
function dpPaint() {
  const { y, m } = DP, box = DP.box; if (!box) return;
  const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate(), td = today();
  const wk = [0, 1, 2, 3, 4, 5, 6].map(i => new Intl.DateTimeFormat(locale(), { weekday: 'narrow' }).format(new Date(2026, 10, 29 + i)));
  const mo = [...Array(12).keys()].map(i => [i, new Intl.DateTimeFormat(locale(), { month: 'long' }).format(new Date(2026, i, 1))]);
  const y0 = DP.min ? +DP.min.slice(0, 4) : Math.min(y, +td.slice(0, 4)) - 80, y1 = DP.max ? +DP.max.slice(0, 4) : Math.max(y, +td.slice(0, 4)) + 30;
  const years = []; for (let i = y1; i >= y0; i--) years.push(i);
  const out = d => (DP.min && d < DP.min) || (DP.max && d > DP.max);
  let cells = ''; for (let i = 0; i < first; i++) cells += '<span></span>';
  for (let d = 1; d <= days; d++) { const iso = dpIso(y, m, d); cells += `<button type="button" class="dpd${iso === DP.sel ? ' sel' : ''}${iso === td ? ' today' : ''}" data-d="${iso}" ${out(iso) ? 'disabled' : ''} tabindex="-1">${new Intl.NumberFormat(locale()).format(d)}</button>`; }
  const prevOk = !DP.min || dpIso(y, m, 1) > DP.min, nextOk = !DP.max || dpIso(y, m, days) < DP.max;
  box.innerHTML = `<div class="dph"><button type="button" class="dpn" data-dpn="-1" aria-label="${esc(t('dp.prev'))}" ${prevOk ? '' : 'disabled'}><span class="${LANG === 'ar' ? '' : 'dpflip'}">${ic('chevron-right')}</span></button>
    <select class="dps" data-dps="m" aria-label="${esc(t('dp.month'))}">${mo.map(([i, n]) => `<option value="${i}" ${i === m ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
    <select class="dps" data-dps="y" aria-label="${esc(t('dp.year'))}">${years.map(i => `<option value="${i}" ${i === y ? 'selected' : ''}>${i}</option>`).join('')}</select>
    <button type="button" class="dpn" data-dpn="1" aria-label="${esc(t('dp.next'))}" ${nextOk ? '' : 'disabled'}><span class="${LANG === 'ar' ? 'dpflip' : ''}">${ic('chevron-right')}</span></button></div>
    <div class="dpw">${wk.map(x => `<span>${esc(x)}</span>`).join('')}</div><div class="dpg">${cells}</div>
    <div class="dpf"><button type="button" class="btn sm" data-dpx="clear">${esc(t('dp.clear'))}</button><button type="button" class="btn sm pri" data-dpx="today" ${out(td) ? 'disabled' : ''}>${esc(t('dp.today'))}</button></div>`;
}
function dpPlace() {
  const box = DP.box, el = DP.el; if (!box || !el) return;
  if (window.innerWidth < 560) { box.classList.add('sheet'); box.style.cssText = ''; return; }
  box.classList.remove('sheet');
  const r = el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, gap = 8;
  let top = r.bottom + gap; if (top + h > window.innerHeight - 8 && r.top - gap - h > 8) top = r.top - gap - h;
  top = Math.max(8, Math.min(top, window.innerHeight - h - 8));
  let left = LANG === 'ar' ? r.right - w : r.left; left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
  box.style.top = top + 'px'; box.style.left = left + 'px';
}
function dpPick(v) {
  const el = DP.el; if (!el) return;
  el.value = v;
  el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  dpClose(true);
}
function dpMove(k) { const d = new Date(DP.y, DP.m + k, 1); DP.y = d.getFullYear(); DP.m = d.getMonth(); dpPaint(); }
document.addEventListener('click', e => {
  const el = e.target.closest && e.target.closest('input[data-dp]');
  if (el) { e.preventDefault(); if (DP.el === el && DP.box) dpClose(); else dpOpen(el); return; }
  if (!DP.box) return;
  if (!DP.box.contains(e.target)) { dpClose(); return; }
  const n = e.target.closest('[data-dpn]'); if (n && !n.disabled) { dpMove(+n.dataset.dpn); return; }
  const d = e.target.closest('.dpd'); if (d && !d.disabled) { dpPick(d.dataset.d); return; }
  const x = e.target.closest('[data-dpx]'); if (x && !x.disabled) dpPick(x.dataset.dpx === 'today' ? today() : '');
}, true);
document.addEventListener('change', e => {
  const sl = e.target.closest && e.target.closest('[data-dps]'); if (!sl || !DP.box) return;
  if (sl.dataset.dps === 'm') DP.m = +sl.value; else DP.y = +sl.value;
  dpPaint();
});
document.addEventListener('keydown', e => {
  const el = e.target.closest && e.target.closest('input[data-dp]');
  if (el && !DP.box && ['Enter', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); dpOpen(el); return; }
  if (el && !DP.box && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); DP.el = el; dpPick(''); return; }
  if (!DP.box) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dpClose(true); return; }
  if (e.key === 'Tab' && !DP.box.contains(e.target)) { dpClose(); return; }
  const d = e.target.closest && e.target.closest('.dpd'); if (!d) return;
  const step = { ArrowLeft: LANG === 'ar' ? 1 : -1, ArrowRight: LANG === 'ar' ? -1 : 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
  if (step) {
    e.preventDefault();
    const nd = new Date(pdate(d.dataset.d).getTime() + step * 864e5), iso = dpIso(nd.getFullYear(), nd.getMonth(), nd.getDate());
    if (nd.getMonth() !== DP.m || nd.getFullYear() !== DP.y) { DP.y = nd.getFullYear(); DP.m = nd.getMonth(); dpPaint(); }
    const b = DP.box.querySelector(`.dpd[data-d="${iso}"]`); if (b) b.focus();
  } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!d.disabled) dpPick(d.dataset.d); }
}, true);
window.addEventListener('resize', () => DP.box && dpPlace());
document.addEventListener('scroll', e => { if (DP.box && !DP.box.contains(e.target)) dpPlace(); }, true);

/* ---------- boot ---------- */
(async function boot() {
  if (pref('mini', '0') === '1') $('#rail').classList.add('mini');
  document.body.classList.add('ready');
  if (await bootServer()) return;
  if (!canView(UI.page)) UI.page = firstPage();
  render(true);
})();

A_.closeRail=()=>document.getElementById('rail').classList.remove('open');

