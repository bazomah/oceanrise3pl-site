/* Ocean Rise courier app · service worker (scope /app/courier/)
   Caches only the app's own static files (and the pinned public libraries/fonts).
   Never caches Supabase traffic: sessions, records and files always come from the network. */
const VERSION = 'c9d44b94e2';
const SHELL = 'or-courier-shell-' + VERSION;
const STATIC = 'or-courier-static-v1';
const BASE = '/app/courier/';
const SHELL_FILES = ["/app/courier/", "/app/courier/boot.js?v=b6d2921593", "/app/courier/app.js?v=8b9b425874", "/app/courier/manifest.webmanifest", "/app/courier/icons/apple-touch-icon.png", "/app/courier/icons/badge-96.png", "/app/courier/icons/favicon-32.png", "/app/courier/icons/icon-192.png", "/app/courier/icons/icon-512.png", "/app/courier/icons/maskable-192.png", "/app/courier/icons/maskable-512.png"];
const STATIC_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net', 'cdn.sheetjs.com'];
const NO_CACHE_HOST = /(^|\.)supabase\.(co|in)$/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES.map(u => new Request(u, { cache: 'reload' })))));
  /* the first install takes over right away; later versions wait until the courier taps "Update" */
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('or-courier-shell-') && k !== SHELL).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', e => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (NO_CACHE_HOST.test(url.hostname)) return;                       /* data, auth, storage: network only */
  if (url.origin === location.origin) {
    if (!url.pathname.startsWith(BASE)) return;                        /* the dashboard is not this app's business */
    if (req.mode === 'navigate') { e.respondWith(page(req)); return; }
    e.respondWith(cacheFirst(req, SHELL));
    return;
  }
  if (STATIC_HOSTS.includes(url.hostname)) e.respondWith(staleWhileRevalidate(req));
});
/* pages: always try the network first so a new release shows up; the cached copy is only for when there is no connection */
async function page(req) {
  try {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 6000);
    const res = await fetch(req, { signal: ctl.signal }); clearTimeout(tm);
    if (res.ok) { const c = await caches.open(SHELL); c.put(BASE, res.clone()); }
    return res;
  } catch (err) {
    const c = await caches.open(SHELL);
    return (await c.match(BASE)) || (await c.match(BASE + 'index.html')) || new Response('<h1 dir="rtl">لا يوجد اتصال بالإنترنت</h1>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}
async function cacheFirst(req, name) {
  const c = await caches.open(name);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') c.put(req, res.clone());
  return res;
}
async function staleWhileRevalidate(req) {
  const c = await caches.open(STATIC);
  const hit = await c.match(req);
  const net = fetch(req).then(res => { if (res.ok && (res.type === 'cors' || res.type === 'basic')) c.put(req, res.clone()); return res; }).catch(() => hit);
  return hit || net;
}

/* ---------- Web Push ---------- */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'Ocean Rise', body: e.data ? e.data.text() : '' }; }
  const nid = typeof d.nid === 'string' && /^[0-9a-f-]{36}$/i.test(d.nid) ? d.nid : '';
  const url = BASE + (nid ? '?n=' + nid : '');
  e.waitUntil((async () => {
    await self.registration.showNotification(String(d.title || 'Ocean Rise').slice(0, 120), {
      body: String(d.body || '').slice(0, 300),
      icon: BASE + 'icons/maskable-192.png',
      badge: BASE + 'icons/badge-96.png',
      tag: nid || undefined,
      lang: 'ar', dir: 'rtl',
      data: { url, nid },
      vibrate: [80, 40, 80]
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
/* the browser rotated the subscription: subscribe again and ask the open app to register it for the signed-in courier */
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
