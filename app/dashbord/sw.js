/* Dashboard device notifications (v40). This worker only shows the notices the employee turned on himself from
   "بوابتي" (for example: you were checked out automatically). It keeps no files and does not change how the page loads. */
const BASE = '/app/dashboard/';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'Ocean Rise', body: e.data ? e.data.text() : '' }; }
  e.waitUntil((async () => {
    /* the dashboard's language, kept in Cache Storage by the page: English notices when the dashboard is in English */
    let lg = 'ar';
    try { const c = await caches.open('or-dash-prefs'); const r = await c.match('/__lang'); if (r && (await r.text()) === 'en') lg = 'en'; } catch (err) { /* Arabic */ }
    const en = lg === 'en' && d.title_en;
    await self.registration.showNotification(String((en ? d.title_en : d.title) || 'Ocean Rise').slice(0, 120), {
      body: String((en ? d.body_en : d.body) || '').slice(0, 300), tag: typeof d.nid === 'string' ? d.nid : undefined,
      lang: en ? 'en' : 'ar', dir: en ? 'ltr' : 'rtl', data: { url: BASE }
    });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = list.find(c => new URL(c.url).pathname.startsWith(BASE));
    if (open) { await open.focus(); return; }
    await self.clients.openWindow(BASE);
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
