/* ================= main: shell · render · events ================= */
const MAIN_NAV = ['overview', 'people', 'fleet', 'ops', 'licenses', 'approvals', 'finance', 'reports', 'corr', 'attendance', 'alerts', 'portal'];
const SYS_NAV = ['users', 'settings'];
/* live tracking board (separate page in this folder, same sign-in): ops or fleet viewers only; the database checks again */
const canTrack = () => SRV.on && (canView('ops') || canView('fleet'));
const trackBtn = () => { const l = LANG === 'ar' ? 'التتبع المباشر' : 'Live tracking'; return `<button data-act="openTracking" title="${esc(l)}">${ic('radar')}<span class="lbl">${esc(l)}</span></button>`; };
A_.openTracking = () => { if (canTrack()) location.href = '/app/dashboard/tracking/'; };

function applyShell() {
  const root = document.documentElement;
  root.lang = LANG; root.dir = LANG === 'ar' ? 'rtl' : 'ltr'; root.setAttribute('data-theme', THEME);
  document.title = `oceanrise · ${t('app.title')}`;
  const logo = $('#brandLogo');
  if (logo && !logo.querySelector('img')) logo.innerHTML = `<img alt="oceanrise" src="${LOGO_SRC}">`;
  $('#navLabelMain').textContent = t('nav.main'); $('#navLabelSys').textContent = t('nav.system');
  $('#cmdText').textContent = t('cmd.search'); $('#crumbSmall').textContent = t('crumb.small');
  $('#crumbTitle').textContent = t('page.' + UI.page);
  $('#langSeg').dataset.v = LANG === 'ar' ? '1' : '0';
  $$('#langSeg button').forEach(b => b.classList.toggle('on', b.dataset.v === LANG));
  $('#themeBtn').innerHTML = ic(THEME === 'dark' ? 'sun' : 'moon');
  $('#menuBtn').innerHTML = ic('menu'); $('#minibtn').innerHTML = ic('collapse', 'flip'); $('#bell').innerHTML = ic('bell') + '<em class="dot" hidden></em>';
  $('#cmdIcon').innerHTML = ic('search');
  const meta = $('meta[name="theme-color"]'); if (meta) meta.content = THEME === 'dark' ? '#030b16' : '#e8f1f8';
  const s = stats();
  const mkNav = list => list.filter(canView).map(p => {
    const n = p === 'approvals' ? s.pending : p === 'alerts' ? s.alerts + s.notices : p === 'fleet' && canEdit('fleet') ? s.maintReq : p === 'finance' ? finBadge() : p === 'corr' ? (typeof coCount === 'function' ? coCount() : 0) : 0;
    return `<button class="${UI.page === p ? 'on' : ''}" data-act="go" data-p="${p}" title="${esc(t('page.' + p))}">${ic(PAGE_ICON[p])}<span class="lbl">${esc(t('page.' + p))}</span>${n ? `<span class="badge">${n}</span>` : ''}</button>`;
  }).join('');
  const nav = $('#nav'); $$('button', nav).forEach(b => b.remove()); nav.insertAdjacentHTML('beforeend', mkNav(MAIN_NAV) + (canTrack() ? trackBtn() : ''));
  const sys = $('#sysNav'); $$('button', sys).forEach(b => b.remove()); sys.insertAdjacentHTML('beforeend', mkNav(SYS_NAV));
  $('#sysWrap').hidden = !SYS_NAV.some(canView);
  const bell = $('#bell .dot'), bn = s.alerts + s.notices; if (bn) { bell.hidden = false; bell.textContent = bn > 9 ? '9+' : bn; }
  const u = user();
  $('#uAvatar').innerHTML = avatar(userName(u));
  $('#userSel').innerHTML = DB.users.filter(x => x.status === 'active').map(x => `<option value="${x.id}" ${x.id === u.id ? 'selected' : ''}>${esc(userName(x))}</option>`).join('');
  $('#userSel').title = t('usr.switch');
  if (SRV.on) { $('#uName').textContent = userName(u); $('#uName').title = u.username || ''; $('#pwBtn').innerHTML = ic('key'); $('#pwBtn').title = t('auth.changePw'); $('#outBtn').innerHTML = ic('logout'); $('#outBtn').title = t('auth.logout'); }
  requestAnimationFrame(movePill);
}
function movePill() {
  $$('.nav .pill').forEach(p => (p.style.opacity = 0));
  const b = $('.nav button.on'); if (!b) return;
  const p = b.parentElement.querySelector('.pill'); p.style.height = b.offsetHeight + 'px'; p.style.transform = `translateY(${b.offsetTop}px)`; p.style.opacity = 1;
}
/* actions that need more than edit access (permissions document) */
const GATE = { hsFollowClose: () => ['ops_manager', 'ceo'].includes(user().role), editRates: () => user().role === 'ceo', pickOps: () => canEdit('ops'), editTarget: () => canEdit('ops'), hsClearDay: () => canFull('ops'), hsLink: () => canEdit('people'), resetEmpPw: () => canFull('people'), addEmp: () => canFull('people'), delEmp: () => canFull('people'), adjBalance: () => canFull('people'), delVeh: () => canFull('fleet'), delLic: () => canFull('licenses'), maintAccept: () => canApprove('fleet'), maintDecline: () => canApprove('fleet') };
function gateActs(root) { for (const a in GATE) if (!GATE[a]()) $$(`[data-act="${a}"]`, root).forEach(b => b.remove()); }
for (const a in GATE) { const f = A_[a]; if (f) A_[a] = d => (GATE[a]() ? f(d) : toast(t('err.noaccess'), 'warn')); }
let _searchT = null;
function render(animate) {
  clearTimeout(_searchT); _searchT = null;
  if (typeof clearLookupCache === 'function') clearLookupCache();
  if (!canView(UI.page)) UI.page = firstPage();
  const act = document.activeElement; const keep = act && act.dataset && act.dataset.search ? { id: act.id, s: act.selectionStart, e: act.selectionEnd } : null;
  applyShell();
  const v = $('#view');
  v.innerHTML = VIEWS[UI.page]();
  gateActs(v);
  if (animate) { v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); clearTimeout(render.t); render.t = setTimeout(() => v.classList.remove('enter'), 1500); }
  countUp();
  if (keep) { const el = $('#' + keep.id); if (el) { el.focus(); try { el.setSelectionRange(keep.s, keep.e ?? keep.s); } catch (e) {} } }
}
function go(p) {
  if (!canView(p)) { toast(t('err.noaccess'), 'warn'); return; }
  UI.page = p; $('#rail').classList.remove('open'); render(true); window.scrollTo({ top: 0 });
}
function countUp() {
  $$('#view :is(div,span)[data-count]').forEach(el => {
    const target = Number(el.dataset.count); if (!isFinite(target) || target <= 0) return;
    el.textContent = nf(target);   /* light version: the number is shown at once, no counting up */
  });
}

/* ---------- events ---------- */
A_.tab = d => { UI.tab[d.page] = d.tab; render(true); };
A_.closeModal = () => { if (!MODAL || !MODAL.locked) closeModal(); };
A_.cmdk = () => openCmdk();
A_.bell = () => go('alerts');
A_.openRail = () => $('#rail').classList.add('open');
A_.mini = () => { $('#rail').classList.toggle('mini'); setPref('mini', $('#rail').classList.contains('mini') ? '1' : '0'); setTimeout(movePill, 480); setTimeout(movePill, 60); };
document.addEventListener('click', e => {
  const c = e.target.closest('[data-cmd]'); if (c) { runCmd(Number(c.dataset.cmd)); return; }
  if (e.target.id === 'cback') { closeCmdk(); return; }
  const el = e.target.closest('[data-act]');
  if (el && A_[el.dataset.act]) { e.preventDefault(); A_[el.dataset.act](el.dataset, e); }
});
document.addEventListener('change', e => {
  const el = e.target; if (!el.dataset || !el.dataset.drange) return;
  const pg = el.dataset.drange; UI.dr[pg] = { ...(UI.dr[pg] || {}), [el.dataset.k]: el.value }; render();
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset && el.dataset.search) { UI.q[el.dataset.search] = el.value; clearTimeout(_searchT); _searchT = setTimeout(() => { _searchT = null; render(); }, 120); return; }
  if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.dataset.count) {
    const c = $('#c-' + el.id.replace('f-', '')); if (c) { const m = Number(el.dataset.count); c.textContent = `${el.value.length} / ${m}`; c.classList.toggle('hot', el.value.length > m * .85); }
  }
});
const plateCells = el => $$('.pc', el.closest('.platebox'));
document.addEventListener('input', e => {
  const el = e.target; if (!el.classList || !el.classList.contains('pc')) return;
  const L = el.classList.contains('l');
  let v = L ? el.value.replace(/[^\p{L}]/gu, '') : el.value.replace(/[^0-9]/g, '');
  el.value = v.slice(-1).toUpperCase();
  if (el.value) { const c = plateCells(el); const nx = c[c.indexOf(el) + 1]; if (nx) nx.focus(); }
}, true);
document.addEventListener('keydown', e => {
  const el = e.target; if (!el.classList || !el.classList.contains('pc')) return;
  const c = plateCells(el), i = c.indexOf(el);
  if (e.key === 'Backspace' && !el.value && c[i - 1]) { c[i - 1].focus(); c[i - 1].value = ''; e.preventDefault(); }
  else if (e.key === 'ArrowLeft' && c[i - 1]) { c[i - 1].focus(); e.preventDefault(); }
  else if (e.key === 'ArrowRight' && c[i + 1]) { c[i + 1].focus(); e.preventDefault(); }
});
document.addEventListener('paste', e => {
  const el = e.target; if (!el.classList || !el.classList.contains('pc')) return;
  e.preventDefault(); const sp = splitPlate((e.clipboardData || window.clipboardData).getData('text'));
  const c = plateCells(el); const L = c.filter(x => x.classList.contains('l')), N = c.filter(x => x.classList.contains('n'));
  L.forEach((x, i) => (x.value = (sp.l[i] || '').toUpperCase())); N.forEach((x, i) => (x.value = sp.n[i] || ''));
  (N[Math.min(sp.n.length, 3)] || N[3]).focus();
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset && el.dataset.fp) { addFiles(el.dataset.fp, [...el.files]); el.value = ''; return; }
  if (el.id === 'userSel') { CUR = el.value; setPref('user', CUR); if (!canView(UI.page)) UI.page = firstPage(); render(true); return; }
  if (el.id === 'opsfile') { handleOpsFiles(el.files); el.value = ''; return; }
  if (el.id === 'jsonfile') {
    const f = el.files[0]; if (!f) return; const r = new FileReader();
    r.onload = () => { try { const o = JSON.parse(r.result); if (!Array.isArray(o.employees)) throw 0; DB = Object.assign(defaults(), o); save(); toast(t('set.imported')); render(true); } catch (x) { toast(t('set.badFile'), 'bad'); } };
    r.readAsText(f); el.value = ''; return;
  }
  const k = el.dataset && el.dataset.change; if (!k) return;
  if (k === 'urole') { const u = DB.users.find(x => x.id === el.dataset.id); u.role = el.value; }
  if (k === 'ulink') { const u = DB.users.find(x => x.id === el.dataset.id); u.empId = el.value; }
  if (k === 'perm') { (DB.perms[el.dataset.role] = DB.perms[el.dataset.role] || {})[el.dataset.page] = el.value; }
  if (k === 'limit') { DB.limits = DB.limits || {}; if (el.value === '') delete DB.limits[el.dataset.role]; else DB.limits[el.dataset.role] = Math.max(0, Number(el.value) || 0); }
  save(); toast(t('toast.saved')); render();
});
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#cmdRoot').innerHTML ? closeCmdk() : openCmdk(); return; }
  if (e.key === 'Escape') { if ($('#cmdRoot').innerHTML) closeCmdk(); else if (MODAL && !MODAL.locked) closeModal(); else $('#rail').classList.remove('open'); }
});
/* light version: no mouse-follow light on cards (it repainted the card on every mouse move) */
['dragover', 'dragleave', 'drop'].forEach(ev => document.addEventListener(ev, e => {
  const fp = e.target.closest && e.target.closest('.filepick');
  if (fp) { e.preventDefault(); fp.classList.toggle('over', ev === 'dragover'); if (ev === 'drop') addFiles(fp.id.replace('f-', ''), [...e.dataTransfer.files]); return; }
  const z = e.target.closest && e.target.closest('#dropzone'); if (!z) return;
  e.preventDefault();
  if (ev === 'dragover') z.classList.add('over'); else z.classList.remove('over');
  if (ev === 'drop' && e.dataTransfer.files.length) handleOpsFiles(e.dataTransfer.files);
}));
window.addEventListener('resize', () => requestAnimationFrame(movePill));
setInterval(() => { const c = $('#clock'); if (c) c.textContent = clockText(); }, 30000);


/* ---------- Web Push helpers (shared by office notifications & courier push composer) ---------- */
const KIND_LIST = ['circular', 'admin', 'general', 'task_new', 'task_update', 'schedule'];
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const vapidKey = () => (typeof OR_CONFIG !== 'undefined' && OR_CONFIG && OR_CONFIG.vapidPublicKey) || '';
A_.appUpdate = () => dashReload();

/* ---------- a new version of the dashboard: offered to everyone signed in, applied with one tap, no sign-out ----------
   Every publish changes index.html (the ?v= tags of boot.js and app.js, or the styles). The page compares the
   index.html on the server with the one it was opened from, and offers the update when they differ. */
const UPD = { mine: null, base: null, shown: false, at: 0, busy: false, going: false };
const updTags = html => [...new Set(String(html).match(/\/app\/dashboard\/(?:(?:css|js\/core|js\/pages)\/)?[a-z0-9-]+\.(?:js|css)\?v=[0-9a-z]+/g) || [])].sort().join('|');
const updHash = str => { let h = 0; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0; return h; };
const updMine = () => (UPD.mine ??= updTags([...document.querySelectorAll('script[src],link[rel="stylesheet"][href],meta[name="or-lazy"]')].map(x => x.getAttribute('src') || x.getAttribute('href') || x.getAttribute('content') || '').join(' ')));
async function updCheck(force) {
  if (document.readyState === 'loading') return;
  const mine = updMine();
  if (UPD.shown || UPD.busy || !mine || (!force && Date.now() - UPD.at < 60000)) return;
  UPD.busy = true; UPD.at = Date.now();
  try {
    const r = await fetch(location.pathname + '?_=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' });
    if (r.ok) {
      const html = await r.text(), tags = updTags(html);
      if (tags && tags !== mine) dashUpdBar();
      else if (tags) { const h = updHash(html); if (UPD.base === null) UPD.base = h; else if (h !== UPD.base) dashUpdBar(); }
    }
  } catch (e) {}
  UPD.busy = false;
}
function dashUpdBar() {
  if (UPD.shown || $('#updbar')) return;
  UPD.shown = true;
  const b = document.createElement('div'); b.id = 'updbar'; b.className = 'updbar dash glass'; b.setAttribute('role', 'status');
  b.innerHTML = `${ic('sparkles')}<span>${esc(t('upd.dash'))}</span>${btn('appUpdate', t('upd.now'), { cls: 'sm pri', icon: 'refresh' })}`;
  document.body.appendChild(b); gateActs(b);
}
async function dashReload() {
  if (UPD.going) return;
  if (typeof coDirty === 'function' && coDirty()) { toast(t('upd.saveFirst'), 'warn'); return; }
  if (MODAL) { toast(t('upd.closeFirst'), 'warn'); return; }
  UPD.going = true;
  const bt = $('#updbar [data-act="appUpdate"]'); if (bt) { bt.disabled = true; bt.lastElementChild.textContent = t('upd.wait'); }
  try { if (SRV.on && (SRV.dirty || SRV.inflight)) await Promise.race([flush(), new Promise(r => setTimeout(r, 8000))]); } catch (e) {}
  /* a fresh address so neither the browser nor the site's cache hands back the old page; the session lives in this tab and survives */
  try { const u = new URL(location.href); u.searchParams.set('u', Date.now().toString(36)); location.replace(u.toString()); } catch (e) { location.reload(); }
}
/* the ?u= used for the reload is removed from the address once the new page is open */
try { const u = new URL(location.href); if (u.searchParams.has('u')) { u.searchParams.delete('u'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } } catch (e) {}
{
  setTimeout(() => updCheck(true), 15000);
  setInterval(() => { if (!document.hidden) updCheck(); }, 300000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) updCheck(); });
  window.addEventListener('focus', () => updCheck());
  window.addEventListener('online', () => updCheck(true));
}
/* ---------- device notifications for office staff (v40) ----------
   Off until the employee turns them on himself in "بوابتي". Then notices addressed to him (for example: the system checked
   you out automatically) also reach this computer or phone, even with the dashboard closed. */
const DP_BASE = '/app/dashboard/';
const DVN = { ready: false, busy: false, supported: false, perm: 'default', reg: null, sub: null };
function dpLangSave() { try { if (window.caches) caches.open('or-dash-prefs').then(c => c.put('/__lang', new Response(LANG))).catch(() => {}); } catch (e) {} }
async function dpRefresh() {
  DVN.supported = pushSupported() && !!vapidKey();
  if (DVN.supported) {
    DVN.perm = Notification.permission;
    try { DVN.reg = await navigator.serviceWorker.getRegistration(DP_BASE); DVN.sub = DVN.reg ? await DVN.reg.pushManager.getSubscription() : null; } catch (e) { DVN.reg = null; DVN.sub = null; }
  }
  DVN.ready = true;
}
const dpSave = async sub => { const j = sub.toJSON(); const r = await sb.rpc('push_subscribe', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_ua: navigator.userAgent.slice(0, 300) }); return !r.error; };
/* after sign-in: a device that already has notifications on is moved to the account now signed in */
async function dpSync() {
  await dpRefresh(); dpLangSave();
  if (!DVN.supported || DVN.perm !== 'granted' || !DVN.sub || !SRV.on || !SRV.me || SRV.me.must) return;
  try { await dpSave(DVN.sub); } catch (e) {}
}
function dpCard() {
  if (!SRV.on || !sb) return '';
  if (!DVN.ready) { setTimeout(() => dpRefresh().then(() => { if (UI.page === 'portal') render(); }), 0); return ''; }
  const head = `<div style="flex:1"><b>${esc(t('dp.title'))}</b> `;
  if (!DVN.supported) return `<div class="note info">${ic('bell')}${head}${esc(t('dp.unsupported'))}</div></div>`;
  if (DVN.perm === 'granted' && DVN.sub) return `<div class="note" style="align-items:center">${ic('circle-check')}${head}${esc(t('dp.on'))}</div>${btn('dpOff', t('dp.turnOff'), { cls: 'sm ghost' })}</div>`;
  if (DVN.perm === 'denied') return `<div class="note warn" style="align-items:center">${ic('bell')}${head}${esc(t('dp.denied'))}</div></div>`;
  return `<div class="note info" style="align-items:center">${ic('bell')}${head}${esc(t('dp.off'))}</div>${btn('dpOn', t('dp.turnOn'), { cls: 'sm pri', icon: 'bell' })}</div>`;
}
A_.dpOn = async () => {
  if (DVN.busy) return; DVN.busy = true;
  try {
    const p = await Notification.requestPermission(); DVN.perm = p;
    if (p !== 'granted') { DVN.busy = false; render(); return; }
    const reg = await navigator.serviceWorker.register(DP_BASE + 'sw.js', { scope: DP_BASE });
    await navigator.serviceWorker.ready;
    DVN.reg = reg;
    DVN.sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(vapidKey()) }));
    dpLangSave();
    if (await dpSave(DVN.sub)) toast(t('dp.done')); else toast(t('dp.fail'), 'bad');
  } catch (e) { toast(t('dp.fail'), 'bad'); }
  DVN.busy = false; render();
};
A_.dpOff = () => confirmBox({ title: t('dp.turnOff'), text: t('dp.offD'), ok: t('dp.turnOff'), danger: false, onOk: async () => {
  try { await dpRefresh(); if (DVN.sub) { const ep = DVN.sub.endpoint; await sb.rpc('push_unsubscribe', { p_endpoint: ep }); await DVN.sub.unsubscribe(); DVN.sub = null; } toast(t('dp.offDone'), 'warn'); } catch (e) { toast(t('dp.fail'), 'bad'); }
  render();
} });

/* ================= dashboard: send notifications to couriers ================= */
/* who may send: the existing Operations permission at "edit" or above (checked again on the server) */
const canSendPush = () => SRV.on && canEdit('ops');
const pushPool = () => DB.users.filter(u => u.status === 'active' && isCourier(u));
A_.pushCompose = () => {
  const pool = pushPool();
  if (!pool.length) { toast(t('ps.noCouriers'), 'warn'); return; }
  const reqs = DB.requests.filter(r => !['rejected'].includes(r.status)).slice(-60).reverse();
  openModal({ title: t('ps.title'), desc: t('ps.desc'), size: 'lg', submit: t('ps.send'),
    fields: [
      { id: 'kind', label: t('ps.kind'), type: 'select', wide: true, opts: KIND_LIST.map(k => [k, t('nk.' + k)]) },
      { id: 'aud', label: t('ps.to'), type: 'select', wide: true, opts: [['all', t('ps.toAll', { n: pool.length })], ['pick', t('ps.toPick')]] },
      { id: 'title', label: t('ps.tTitle'), req: true, wide: true, max: 120 },
      { id: 'body', label: t('ps.tBody'), type: 'textarea', req: true, wide: true, max: 1000 },
      { id: 'ref', label: t('ps.ref'), type: 'select', wide: true, opts: [['', t('opt.none')], ...reqs.map(r => [r.id, `${r.id} · ${reqTitle(r)}`])] }
    ],
    body: `<div id="psPick" hidden style="margin-top:4px"><input class="in" id="psSearch" data-psfilter="1" placeholder="${esc(t('ps.search'))}" style="margin-bottom:8px"><div class="pslist">${pool.map(u => `<label class="pschk"><input type="checkbox" value="${esc(u.id)}" data-pspick="1"><span>${esc(userName(u))}</span><small class="mut">${esc(u.username || '')}${u.empId ? ' · ' + esc(u.empId) : ''}</small></label>`).join('')}</div><div class="sm mut" id="psCount" style="margin-top:6px"></div></div>
      <div class="note warn" style="margin-top:12px">${ic('alert')}<div>${esc(t('ps.private'))}</div></div>`,
    onSubmit: v => {
      const ids = v.aud === 'pick' ? $$('#modalRoot [data-pspick]:checked').map(x => x.value) : [];
      if (v.aud === 'pick' && !ids.length) return t('ps.pickOne');
      const payload = { audience: v.aud === 'all' ? 'all' : ids.length === 1 ? 'one' : 'group', user_ids: ids, title: v.title.trim(), body: v.body.trim(), kind: v.kind, ref_type: v.ref ? 'request' : null, ref_id: v.ref || null };
      const b = $('#modalRoot button[type="submit"]'); if (b) { b.disabled = true; b.textContent = t('ps.sending'); }
      (async () => {
        const r = await fn('push-send', payload);
        if (!r.ok) { if (b) { b.disabled = false; b.textContent = t('ps.send'); } toast(r.status === 403 ? t('err.noaccess') : t('ps.fail'), 'bad'); return; }
        closeModal(); pushResult(r.data);
      })();
      return false;
    } });
  const sel = $('#modalRoot [name="aud"], #modalRoot #f-aud');
  /* the courier list sits directly under the "recipients" field, so choosing "pick couriers" shows it right there */
  const box = $('#psPick'), fld = sel && sel.closest('.fld'); if (box && fld) fld.appendChild(box);
  const upd = () => { const pick = ($('#f-aud') || {}).value === 'pick'; $('#psPick').hidden = !pick; const n = $$('#modalRoot [data-pspick]:checked').length; $('#psCount').textContent = t('ps.selected', { n }); };
  if (sel) sel.addEventListener('change', () => { upd(); if (sel.value === 'pick') { try { $('#psPick').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} } });
  $('#modalRoot').addEventListener('change', e => { if (e.target.matches('[data-pspick]')) upd(); });
  $('#modalRoot').addEventListener('input', e => { if (e.target.matches('[data-psfilter]')) { const q = e.target.value.trim().toLowerCase(); $$('#modalRoot .pschk').forEach(l => { l.hidden = q && !l.textContent.toLowerCase().includes(q); }); } });
  upd();
};
function pushResult(d) {
  const rows = [[t('ps.rTargets'), d.targets], [t('ps.rDevices'), d.devices], [t('ps.rOk'), d.sent], [t('ps.rFail'), d.failed], [t('ps.rExpired'), d.expired], [t('ps.rNoDevice'), d.noDevice]];
  openModal({ title: t('ps.doneT'), size: 'sm', noSubmit: true, cancel: t('act.close'),
    body: `<div class="list">${rows.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${nf(v || 0)}</b></div>`).join('')}</div><div class="note info" style="margin-top:12px">${ic('info')}<div>${esc(t('ps.inboxNote'))}</div></div>` });
}
A_.pushLog = async () => {
  const r = await sb.from('notifications').select('id,title,kind,audience,created_at,sender_name,target_count,device_count,sent_ok,sent_fail,expired_count,notification_recipients(read_at)').order('created_at', { ascending: false }).limit(50);
  if (r.error) { toast(t('sync.denied'), 'bad'); return; }
  const rows = r.data || [];
  openModal({ title: t('ps.log'), size: 'lg', noSubmit: true, cancel: t('act.close'),
    body: rows.length ? `<div class="tw"><table><thead><tr>${[t('ps.tTitle'), t('ps.kind'), t('ps.to'), t('ps.rOk'), t('ps.rFail'), t('ps.read'), t('nt.from'), t('req.date')].map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(x => { const rc = x.notification_recipients || [], rd = rc.filter(y => y.read_at).length; return `<tr><td><b>${esc(x.title)}</b></td><td>${esc(t('nk.' + x.kind))}</td><td>${nf(x.target_count)}</td><td>${nf(x.sent_ok)}</td><td>${nf(x.sent_fail + x.expired_count)}</td><td>${nf(rd)} / ${nf(rc.length)}</td><td>${esc(x.sender_name || '')}</td><td dir="ltr" style="white-space:nowrap">${esc(String(x.created_at).slice(0, 16).replace('T', ' '))}</td></tr>`; }).join('')}</tbody></table></div>` : emptyState(t('ps.logEmptyT'), t('ps.logEmptyD')) });
};
const pushBtns = () => (canSendPush() ? btn('pushCompose', t('ps.btn'), { icon: 'send' }) + btn('pushLog', t('ps.log'), { icon: 'clipboard' }) : '');
