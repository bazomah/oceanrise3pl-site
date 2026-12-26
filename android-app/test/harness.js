/* Runs inside the Android app on the emulator (test build only). Uses the real app/courier-v2/js/core/native.js
   and our native plugin; the tracking service sends its points to the runner (instead of Supabase). */
import * as N from '/app/courier-v2/js/core/native.js';
const out = document.getElementById('out');
const C = window.Capacitor;
let n = 0;
function report(k, v) {
  out.textContent += `${k}: ${JSON.stringify(v)}\n`;
  const body = { k, v, i: n++, hidden: document.hidden, at: Date.now() };
  if (C && C.nativePromise) C.nativePromise('CapacitorHttp', 'request', { url: 'http://10.0.2.2:8080/log', method: 'POST', headers: { 'Content-Type': 'application/json' }, data: body }).catch(e => { out.textContent += 'report failed ' + e + '\n'; });
}
(async () => {
  report('boot', { isApp: N.isApp, ua: navigator.userAgent, bridge: !!(C && C.nativePromise && C.nativeCallback), platform: C && C.getPlatform && C.getPlatform() });
  report('status', await N.status());
  /* same call as N.trackStart, pointed at the runner */
  await C.nativePromise('OrDevice', 'trackStart', { token: 'e'.repeat(48), base: 'http://10.0.2.2:8080', anon: 'test-anon', title: 'Ocean Rise · المناوبة شغّالة', text: 'يُرسَل موقعك أثناء المناوبة فقط، ويتوقف عند إنهائها.' });
  report('trackStarted', true);
  N.notify(4242, 'اختبار رسالة', 'رسالة تجريبية من الإدارة');
  report('notified', true);
  setInterval(async () => report('beat', await N.trackStatus()), 30000);
})().catch(e => report('crash', String(e && e.stack || e)));
