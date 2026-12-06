/* the service worker shows the phone notification in the app's language (node, fake service-worker globals) */
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../../app/courier-v2/sw.js'), 'utf8');
async function run(lang) {
  const handlers = {}, shown = [];
  const store = new Map(lang ? [['/__lang', lang]] : []);
  const self = { addEventListener: (k, f) => (handlers[k] = f), registration: { showNotification: async (t, o) => shown.push({ t, o }) }, clients: { matchAll: async () => [] }, location: { origin: 'https://x' }, skipWaiting() {} };
  const caches = { open: async () => ({ match: async k => (store.has(k) ? { text: async () => store.get(k) } : undefined), addAll: async () => {}, put: async () => {} }), keys: async () => [], match: async () => undefined };
  new Function('self', 'caches', 'fetch', src)(self, caches, async () => ({}));
  let wait;
  handlers.push({ data: { json: () => ({ nid: '33333333-3333-3333-3333-333333333333', kind: 'notice', title: 'صدر بحقك إشعار خصم', body: 'السبب: غياب', title_en: 'A deduction notice was issued to you', body_en: 'Reason: Absence' }) }, waitUntil: p => (wait = p) });
  await wait; return shown[0];
}
(async () => {
  let ok = 0, n = 0; const check = (name, c) => { n++; if (c) ok++; console.log((c ? 'PASS ' : 'FAIL ') + name); };
  const en = await run('en'), ar = await run('ar'), none = await run(null);
  check('English app: English phone notification, left to right', en.t === 'A deduction notice was issued to you' && en.o.body === 'Reason: Absence' && en.o.dir === 'ltr');
  check('Arabic app: Arabic phone notification, right to left', ar.t === 'صدر بحقك إشعار خصم' && ar.o.body === 'السبب: غياب' && ar.o.dir === 'rtl');
  check('language not known yet: Arabic', none.t === 'صدر بحقك إشعار خصم');
  console.log(`\n${ok}/${n} passed`); process.exit(ok === n ? 0 : 1);
})();
