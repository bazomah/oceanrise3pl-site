// Runs the dashboard notification worker (app/dashbord/sw.js) with a stand-in for the browser, and checks what it shows.
const fs = require('fs'), path = require('path'), vm = require('vm');
const code = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'dashbord', 'sw.js'), 'utf8');
let pass = 0, fail = 0; const check = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  [' + x + ']')); };
async function run(lang, payload) {
  const L = {}, shown = [], opened = [], focused = [];
  const self = { addEventListener: (k, f) => (L[k] = f), skipWaiting() {}, clients: { claim: async () => {}, matchAll: async () => [], openWindow: async u => opened.push(u) },
    registration: { showNotification: async (t, o) => shown.push({ t, o }) } };
  const caches = { open: async () => ({ match: async () => (lang ? { text: async () => lang } : null) }) };
  vm.runInNewContext(code, { self, caches, URL });
  let w; L.push({ data: { json: () => payload, text: () => '' }, waitUntil: p => (w = p) }); await w;
  let w2; L.notificationclick({ notification: { close() {}, data: {} }, waitUntil: p => (w2 = p) }); await w2;
  return { shown, opened };
}
(async () => {
  const P = { nid: 'n1', title: 'سُجّل انصرافك تلقائياً', body: 'أكملت 8 ساعات عمل، فسجّل النظام انصرافك تلقائياً الساعة 06:00 م.', title_en: 'You were checked out automatically', body_en: 'You completed 8 working hours, so the system checked you out at 06:00 PM.' };
  let r = await run('ar', P);
  check('Arabic dashboard: Arabic notice, right to left', r.shown.length === 1 && r.shown[0].t === P.title && r.shown[0].o.body === P.body && r.shown[0].o.dir === 'rtl', JSON.stringify(r.shown));
  check('tapping it opens the dashboard', r.opened[0] === '/app/dashbord/', JSON.stringify(r.opened));
  r = await run('en', P);
  check('English dashboard: English notice', r.shown[0].t === P.title_en && r.shown[0].o.dir === 'ltr', JSON.stringify(r.shown));
  r = await run(null, P);
  check('language not saved yet: Arabic', r.shown[0].t === P.title, JSON.stringify(r.shown));
  console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})();
