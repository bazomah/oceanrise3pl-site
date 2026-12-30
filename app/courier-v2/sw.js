/* Ocean Rise courier app (v2) · service worker (scope /app/courier-v2/)
   HTML navigation: network first with 2.5s timeout (new releases show up promptly without stalling on flaky cellular).
   Static shell assets: stale-while-revalidate from SHELL (instant cache hits; pre-cached fresh on each new version).
   Supabase (sessions, records, files) is never cached. */
const VERSION = 'v2-24';
const SHELL = 'or-cv2-shell-' + VERSION;
const STATIC = 'or-cv2-static-v1';
const BASE = '/app/courier-v2/';
const NAV_TIMEOUT_MS = 2500;
const SHELL_FILES = [
  BASE, BASE + 'manifest.webmanifest',
  BASE + 'css/base.css?v=24', BASE + 'css/components.css?v=24', BASE + 'css/pages.css?v=24',
  BASE + 'js/app.js?v=24', BASE + 'js/config.js',
  BASE + 'js/core/api.js', BASE + 'js/core/i18n.js', BASE + 'js/core/i18n-fleet.js', BASE + 'js/core/photo.js', BASE + 'js/core/location.js', BASE + 'js/core/native.js', BASE + 'js/core/print.js', BASE + 'js/core/push.js', BASE + 'js/core/store.js', BASE + 'js/core/ui.js', BASE + 'js/core/util.js',
  BASE + 'js/pages/alerts.js', BASE + 'js/pages/home.js', BASE + 'js/pages/inbox.js', BASE + 'js/pages/login.js', BASE + 'js/pages/requests.js', BASE + 'js/pages/shift.js', BASE + 'js/pages/top3.js', BASE + 'js/pages/hot.js', BASE + 'js/pages/ready.js', BASE + 'js/pages/fault.js', BASE + 'js/pages/tech.js', BASE + 'js/pages/accident.js', BASE + 'js/pages/hours.js',
  BASE + 'icons/icon-192.png', BASE + 'icons/maskable-192.png', BASE + 'icons/badge-96.png', BASE + 'icons/favicon-32.png', BASE + 'icons/apple-touch-icon.png'
];
const STATIC_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'];
const NO_CACHE_HOST = /(^|\.)supabase\.(co|in)$/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES.map(u => new Request(u, { cache: 'reload' })))).catch(() => {}));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('or-cv2-shell-') && k !== SHELL).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', e => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (NO_CACHE_HOST.test(url.hostname)) return;
  if (url.origin === location.origin) {
    if (!url.pathname.startsWith(BASE)) return;          /* other apps on the site are not this worker's business */
    e.respondWith(req.mode === 'navigate' ? networkFirst(req, true) : staleWhileRevalidate(req, SHELL, e));
    return;
  }
  if (STATIC_HOSTS.includes(url.hostname)) e.respondWith(staleWhileRevalidate(req, STATIC, e));
});
async function networkFirst(req, isPage) {
  const c = await caches.open(SHELL);
  const ctl = new AbortController();
  const tm = setTimeout(() => ctl.abort(), NAV_TIMEOUT_MS);
  try {
    const res = await fetch(req, { signal: ctl.signal });
    clearTimeout(tm);
    if (res.ok && res.type === 'basic') c.put(isPage ? BASE : req, res.clone());
    return res;
  } catch (err) {
    clearTimeout(tm);
    const hit = await c.match(isPage ? BASE : req);
    if (hit) return hit;
    if (isPage) return new Response('<h1 dir="rtl" style="font-family:sans-serif;text-align:center;margin-top:30vh">لا يوجد اتصال بالإنترنت</h1>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    throw err;
  }
}
async function staleWhileRevalidate(req, cacheName = STATIC, evt = null) {
  const c = await caches.open(cacheName);
  const hit = await c.match(req);
  const net = fetch(req).then(res => {
    if (res.ok && (res.type === 'cors' || res.type === 'basic')) c.put(req, res.clone());
    return res;
  }).catch(err => {
    if (hit) return hit;
    throw err;
  });
  if (hit && evt) evt.waitUntil(net);
  return hit || net;
}

/* ---------- Web Push (same payload as the current app) ---------- */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'Ocean Rise', body: e.data ? e.data.text() : '' }; }
  const nid = typeof d.nid === 'string' && /^[0-9a-f-]{36}$/i.test(d.nid) ? d.nid : '';
  const url = BASE + (nid ? '?n=' + nid : '');
  e.waitUntil((async () => {
    /* the app's language (kept in Cache Storage by the app): English notices when the app is in English */
    let lg = 'ar';
    try { const c = await caches.open('or-cv2-prefs'); const r = await c.match('/__lang'); if (r && (await r.text()) === 'en') lg = 'en'; } catch (err) { /* Arabic */ }
    const en = lg === 'en' && d.title_en;
    await self.registration.showNotification(String((en ? d.title_en : d.title) || 'Ocean Rise').slice(0, 120), {
      body: String((en ? d.body_en : d.body) || '').slice(0, 300), icon: BASE + 'icons/maskable-192.png', badge: BASE + 'icons/badge-96.png',
      tag: nid || undefined, lang: en ? 'en' : 'ar', dir: en ? 'ltr' : 'rtl', data: { url, nid }, vibrate: [80, 40, 80]
    });
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    list.forEach(c => c.postMessage({ type: 'push', nid }));
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const d = e.notification.data || {};
  const url = typeof d.url === 'string' && d.url.startsWith(BASE) ? d.url : BASE;
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = list.find(c => new URL(c.url).pathname.startsWith(BASE));
    if (open) { await open.focus(); if (d.nid) open.postMessage({ type: 'open', nid: d.nid }); return; }
    await self.clients.openWindow(url);
  })());
});
self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil((async () => {
    try {
      const key = e.oldSubscription && e.oldSubscription.options && e.oldSubscription.options.applicationServerKey;
      if (key) await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    } catch (err) {}
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    list.forEach(c => c.postMessage({ type: 'resubscribe' }));
  })());
});
