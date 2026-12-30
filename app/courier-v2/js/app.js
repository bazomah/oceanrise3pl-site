/* Ocean Rise courier app (v2) · start-up, pages and background refresh.
   Separate from the dashboard: it loads only the courier's own code and data. */
import { CONFIG } from './config.js';
import * as api from './core/api.js';
import { S, reset, loadAll, loadPerf, loadShift, loadTop3, inboxUnread, alertCount } from './core/store.js';
import { t, applyDir, setLang, lang, shareLang } from './core/i18n.js';
import { $, esc, online } from './core/util.js';
import { ic, toast, openSheet, closeSheet, sheetOpen } from './core/ui.js';
import * as push from './core/push.js';
import * as loc from './core/location.js';
import * as Login from './pages/login.js';
import * as Home from './pages/home.js';
import * as Shift from './pages/shift.js';
import * as Requests from './pages/requests.js';
import * as Inbox from './pages/inbox.js';
import * as Alerts from './pages/alerts.js';
import * as Top3 from './pages/top3.js';
import * as Hot from './pages/hot.js';
import * as Ready from './pages/ready.js';
import * as N from './core/native.js';
import * as Fault from './pages/fault.js';
import * as Tech from './pages/tech.js';
import * as Accident from './pages/accident.js';
import * as Hours from './pages/hours.js';

const COURIER_PAGES = { home: Home, shift: Shift, requests: Requests, inbox: Inbox, alerts: Alerts, top3: Top3, hot: Hot };
const COURIER_TABS = [['home', 'home', 'nav.home'], ['requests', 'file', 'nav.requests'], ['inbox', 'inbox', 'nav.inbox'], ['alerts', 'alert', 'nav.alerts']];
/* the maintenance technician (role technician, employee number M-…) gets the fleet pages instead */
const TECH_PAGES = { tasks: Tech.QueuePage, service: Tech.ServicePage, vehicles: Tech.VehiclesPage, requests: Requests, inbox: Inbox };
const TECH_TABS = [['tasks', 'wrench', 'nav.tasks'], ['service', 'file', 'nav.service'], ['vehicles', 'car', 'nav.vehicles'], ['requests', 'receipt', 'nav.requests'], ['inbox', 'inbox', 'nav.inbox']];
let PAGES = COURIER_PAGES, TABS = COURIER_TABS, HOME = 'home';
const isTech = () => !!S.me && S.me.role === 'technician';
const root = () => $('#app');
let mounted = null, authed = false, timers = [];
let pendingNid = (() => { try { const v = new URLSearchParams(location.search).get('n'); return v && /^[0-9a-f-]{36}$/i.test(v) ? v : null; } catch (e) { return null; } })();

/* ---------- routing ---------- */
function route() {
  const [p, q] = location.hash.replace(/^#\/?/, '').split('?');
  return { page: PAGES[p] ? p : HOME, params: new URLSearchParams(q || '') };
}
function renderShell() {
  root().innerHTML = `<div id="view"></div><nav id="tabs" class="tabs" aria-label="${esc(t('app.name'))}"></nav>`;
}
function renderNav() {
  const nav = $('#tabs'); if (!nav) return;
  const badge = isTech() ? { inbox: inboxUnread(), tasks: Tech.Q.items.filter(m => !m.tech || !m.tech.uid).length } : { inbox: inboxUnread(), alerts: alertCount() };
  nav.innerHTML = TABS.map(([p, i, l]) => {
    const on = S.page === p || (p === 'home' && (S.page === 'top3' || S.page === 'hot'));
    const n = badge[p] || 0;
    return `<a href="#/${p}" class="${on ? 'on' : ''}" ${on ? 'aria-current="page"' : ''}>${ic(i)}<span>${esc(t(l))}</span>${n ? `<em>${n > 9 ? '9+' : n}</em>` : ''}</a>`;
  }).join('');
}
function renderPage(scrollTop) {
  if (!authed) return;
  const { page, params } = route();
  if (mounted && (mounted !== page || scrollTop)) { PAGES[mounted].unmount?.(); mounted = null; }
  S.page = page;
  const view = $('#view'); if (!view) return;
  view.innerHTML = PAGES[page].render(params);
  document.body.classList.toggle('flow', page === 'shift');
  if (PAGES[page].mount) { mounted = page; PAGES[page].mount(view); }
  renderNav();
  if (scrollTop) window.scrollTo(0, 0);
  if (!isTech()) setTimeout(Hours.check, 0);   // the working-hours notice for a shift that is not acknowledged yet
}
/* background changes re-draw the current page only when nothing is being typed or shown on top */
function softRender() {
  renderNav();
  if (!authed || S.page === 'shift' || S.page === 'hot' || sheetOpen()) return;   // the hotspots page updates itself in place
  const a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
  renderPage(false);
}
window.addEventListener('hashchange', () => { closeSheet(true); renderPage(true); });
window.addEventListener('cv2:render', softRender);
window.addEventListener('cv2:loc', () => { if (S.page === 'home') softRender(); });
window.addEventListener('cv2:appready', () => { if (S.page === 'home') softRender(); });

/* ---------- sign-in ---------- */
function showLogin(msg = '', keepUser = '') {
  authed = false; stopTimers(); syncInFlight = null; lastSyncAt = 0; document.body.classList.remove('flow');
  if (mounted) { PAGES[mounted].unmount?.(); mounted = null; }
  root().innerHTML = Login.renderLogin(msg, keepUser);
  Login.bindLogin(root(), enter);
}
window.addEventListener('cv2:relogin', () => { if (!authed) showLogin('', $('#lu')?.value || ''); else softRender(); });

async function enter() {
  const s = await api.session(); if (!s) { showLogin(); return; }
  let p;
  try { p = await api.profile(s.user.id); } catch (e) { showLogin(t('auth.offline')); return; }
  if (p.status !== 'active') { await api.signOut(); showLogin(t('auth.inactive')); return; }
  if (p.role !== 'courier' && p.role !== 'technician') { authed = false; root().innerHTML = Login.renderStaff(p.name || p.role); return; }
  const tech = p.role === 'technician';
  PAGES = tech ? TECH_PAGES : COURIER_PAGES; TABS = tech ? TECH_TABS : COURIER_TABS; HOME = tech ? 'tasks' : 'home';
  S.me = { uid: p.id, name: p.name || '', role: p.role, empId: p.emp_id || '', mustChange: !!p.must_change };
  if (S.me.mustChange) {
    root().innerHTML = Login.renderPw();
    Login.bindPw(root(), async () => { toast(t('pw.done')); await enter(); });
    return;
  }
  root().innerHTML = `<div class="boot"><img src="${CONFIG.base}icons/icon-192.png" alt="" width="72" height="72"><span class="mut">${esc(t('common.loading'))}</span></div>`;
  try { await loadAll(); } catch (e) { showLogin(t('auth.offline')); return; }
  authed = true;
  if (tech) {
    await Tech.loadQueue();
    renderShell(); renderPage(true);
    api.stamp().then(v => { S.stamp = v; });
    Inbox.load().then(() => { softRender(); if (N.isApp) phoneNotify(); });
    push.init().then(() => push.sync()).then(softRender);
    startTimers();
    if (pendingNid) { const n = pendingNid; pendingNid = null; try { history.replaceState(null, '', CONFIG.base + '#/inbox'); } catch (e) {} openNotification(n); }
    return;
  }
  renderShell(); renderPage(true);
  /* the rest arrives in the background */
  api.stamp().then(v => { S.stamp = v; });
  Promise.all([loadPerf(), loadTop3(), Inbox.load()]).then(() => { softRender(); if (N.isApp) phoneNotify(); });
  loadShift().then(() => { loc.sync(); softRender(); if (S.shift.current) Hot.loadHot(true).then(c => c && softRender()); });
  push.init().then(() => push.sync()).then(softRender);
  Ready.check().then(softRender);
  startTimers();
  if (pendingNid) { const n = pendingNid; pendingNid = null; try { history.replaceState(null, '', CONFIG.base + '#/inbox'); } catch (e) {} openNotification(n); }
}

async function logout() {
  authed = false; stopTimers(); loc.stop();
  await push.detach();
  await api.signOut();
  reset(); Tech.Q.items = []; Tech.Q.loaded = false; Tech.Q.ready = null; showLogin();
}

/* ---------- background refresh: small and only when something changed ---------- */
function startTimers() {
  stopTimers();
  timers.push(setInterval(async () => {
    if (!authed || document.hidden || !online()) return;
    const st = await api.stamp(); if (st === null || st === S.stamp) return;
    S.stamp = st;
    try { const a = await loadAll(), b = isTech() ? await Tech.loadQueue() : false; if (a || b) softRender(); } catch (e) {}
  }, CONFIG.stampEveryMs));
  timers.push(setInterval(async () => {
    /* the Android app keeps running during a shift: new messages then show as a phone notification */
    const bg = N.isApp && (S.shift.current || isTech());
    if (!authed || (document.hidden && !bg) || !online()) return;
    if (await Inbox.load()) { softRender(); if (N.isApp) phoneNotify(); }
  }, CONFIG.inboxEveryMs));
  if (isTech()) return;   // no shift, location or hotspots for the technician
  timers.push(setInterval(async () => {
    if (!authed || document.hidden || !online()) return;
    await Promise.all([loadShift(), loadTop3()]); loc.sync(); softRender();
  }, 5 * 60000));
  /* the shift clock on the home page */
  timers.push(setInterval(() => { if (authed && !document.hidden && S.page === 'home' && S.shift.current) softRender(); }, 60000));
  /* hotspots for the home card during a shift (the server keeps them per time of day) */
  timers.push(setInterval(() => { if (authed && !document.hidden && online() && S.shift.current) Hot.loadHot(false).then(c => c && softRender()); }, 60000));
}
/* app only: a phone notification for each new unread message (the first look only remembers what is there) */
let shownN = null;
function phoneNotify() {
  const un = S.inbox.items.filter(i => !i.read_at);
  if (shownN === null) { shownN = new Set(un.map(i => i.id)); return; }
  if (!document.hidden) { un.forEach(i => shownN.add(i.id)); return; }
  un.filter(i => !shownN.has(i.id)).slice(0, 3).forEach(i => {
    shownN.add(i.id);
    const en = lang() === 'en' && i.meta && i.meta.title_en;
    N.notify(Math.abs([...String(i.id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)) % 100000, en ? i.meta.title_en : i.title, (en ? i.meta.body_en : '') || i.body || '');
  });
}
function stopTimers() { timers.forEach(clearInterval); timers = []; }

/* ---------- reconnect sync: coalesce rapid online + visibilitychange + push bursts ---------- */
const RECONNECT_COOLDOWN_MS = 1500;
let syncInFlight = null, lastSyncAt = 0;

function reconnectSync(reason) {
  if (!authed || !online()) return Promise.resolve(false);
  if (syncInFlight) return syncInFlight;
  const now = Date.now();
  if (now - lastSyncAt < RECONNECT_COOLDOWN_MS) return Promise.resolve(false);
  lastSyncAt = now;
  syncInFlight = (async () => {
    try {
      if (isTech()) {
        const [a, q, ib] = await Promise.all([
          loadAll().catch(() => false),
          Tech.loadQueue().catch(() => false),
          Inbox.load().catch(() => false)
        ]);
        if (a || q || ib) softRender();
        return !!(a || q || ib);
      }
      const [a, , ib] = await Promise.all([
        loadAll().catch(() => false),
        loadShift().catch(() => {}),
        Inbox.load().catch(() => false)
      ]);
      loc.sync();
      if (reason === 'visibility') loc.wake();
      if (a || ib || reason === 'visibility' || reason === 'push') softRender();
      if (S.shift.current) Hot.loadHot(false).then(c => c && softRender());
      return !!(a || ib);
    } finally {
      syncInFlight = null;
      lastSyncAt = Date.now();
    }
  })();
  return syncInFlight;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden || !authed) return;
  if (!isTech() && S.shift.current) loc.wake();
  reconnectSync('visibility');
});

/* ---------- connection bar ---------- */
function netBar() {
  let b = $('#netbar');
  if (online()) { if (b && b.dataset.s === 'off') { b.dataset.s = 'on'; b.className = 'netbar on'; b.textContent = t('net.back'); setTimeout(() => $('#netbar')?.remove(), 2500); } return; }
  if (!b) { b = document.createElement('div'); b.id = 'netbar'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
  b.dataset.s = 'off'; b.className = 'netbar off'; b.textContent = t('net.off');
}
window.addEventListener('offline', netBar);
window.addEventListener('online', () => {
  netBar();
  if (!authed) return;
  loc.flushPending?.();
  reconnectSync('online');
});

/* ---------- global actions ---------- */
function openNotification(nid) {
  if (location.hash !== '#/inbox') location.hash = '#/inbox';
  Inbox.load().then(() => { softRender(); if (S.inbox.items.some(i => i.id === nid)) Inbox.open(nid); });
}
const NEEDS_NET = new Set(['newReq', 'ackPay', 'ackSettle', 'ackReqSettle', 'clearOpen', 'sfConfirm', 'pushEnable', 'ntReadAll', 'tkEnroute', 'tkArrived', 'tkInspect', 'tkFinish', 'svNew', 'hrsAck']);
const ACTIONS = {
  ...Login.actions, ...Requests.actions, ...Inbox.actions, ...Shift.actions, ...Ready.actions, ...Fault.actions, ...Tech.actions, ...Accident.actions, ...Hours.actions,
  logout: () => { closeSheet(true); logout(); },
  toDash: async () => { await api.signOut(); location.href = CONFIG.dashboard; },
  pushEnable: async () => { await push.enable(); softRender(); },
  pushLater: () => { push.later(); softRender(); },
  appUpdate: () => push.applyUpdate(),
  profile: () => openSheet({
    title: (S.emp && S.emp.name) || S.me.name,
    desc: S.me.empId,
    body: `<div class="stack10">
      <button type="button" class="item" data-act="switchLang">${ic('globe')}<span class="grow t14 b6">${esc(t('lang.other'))}</span></button>
      <button type="button" class="item" data-act="logout">${ic('logout')}<span class="grow t14 b6">${esc(t('auth.logout'))}</span></button></div>`
  }),
  switchLang: () => { setLang(lang() === 'ar' ? 'en' : 'ar'); closeSheet(true); renderPage(false); }
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const f = ACTIONS[el.dataset.act]; if (!f) return;
  e.preventDefault();
  if (NEEDS_NET.has(el.dataset.act) && !online()) { toast(t('err.offline'), 'bad'); return; }
  f(el.dataset, e);
});

/* ---------- start ---------- */
(async function boot() {
  /* clickjacking guard (GitHub Pages cannot send frame-ancestors headers) */
  if (window.top !== window.self) { document.documentElement.style.display = 'none'; try { window.top.location.replace(window.self.location.href); } catch (e) {} return; }
  applyDir(); shareLang();
  /* the Android app loads the live pages itself: no service worker there (it could keep old pages and hide the app bridge) */
  if (N.isApp) { try { (await navigator.serviceWorker?.getRegistrations?.() || []).forEach(r => r.unregister()); } catch (e) {} }
  else push.registerSW(m => {
    if (m.type === 'push') reconnectSync('push');
    if (m.type === 'open' && m.nid) openNotification(m.nid);
    if (m.type === 'resubscribe') push.sync();
  });
  netBar();
  try { await api.init(); } catch (e) { showLogin(t('auth.offline')); return; }
  api.sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && authed) { stopTimers(); loc.stop(); reset(); showLogin(t('auth.expired')); } });
  if (await api.session()) { try { await enter(); return; } catch (e) {} }
  showLogin();
})();
