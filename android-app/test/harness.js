/* Runs inside the Android app on the emulator (test build only). Uses the real app/courier-v2/js/core/native.js
   and reports every step to the runner through the phone's own HTTP (CapacitorHttp), like the app does in the background. */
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
  let fixes = 0;
  await N.watch(p => { fixes++; report('fix', { ...p, fixes }); }, e => report('err', e), { title: 'Ocean Rise · المناوبة شغّالة', message: 'يُرسَل موقعك أثناء المناوبة فقط، ويتوقف عند إنهائها.' });
  report('watching', N.watching());
  N.notify(4242, 'اختبار رسالة', 'رسالة تجريبية من الإدارة');
  report('notified', true);
  /* a heartbeat: shows whether page timers keep running in the background */
  setInterval(() => report('beat', { fixes }), 30000);
})().catch(e => report('crash', String(e && e.stack || e)));
