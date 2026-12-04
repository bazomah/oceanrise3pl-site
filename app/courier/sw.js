/* The old courier app (/app/courier/) was removed. This worker replaces the old one on phones that still have it:
   it deletes the old app's saved files, removes itself, and sends any open page to the new app (/app/courier-v2/). */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('or-courier-')).map(k => caches.delete(k)));
    await self.registration.unregister();
    const list = await self.clients.matchAll({ type: 'window' });
    list.forEach(c => { try { c.navigate('/app/courier-v2/'); } catch (err) {} });
  })());
});
