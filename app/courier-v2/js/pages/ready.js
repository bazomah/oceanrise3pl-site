/* Android app only: is the phone ready to keep sending location with the app closed?
   Three things, once: location allowed (and GPS on), notifications allowed (the fixed "shift on" notice),
   battery saving off for the app. Shown on the home page while something is missing, and it blocks
   starting a shift. Management sees the same answer on the tracking page. */
import { S } from '../core/store.js';
import * as api from '../core/api.js';
import * as N from '../core/native.js';
import * as loc from '../core/location.js';
import { t } from '../core/i18n.js';
import { esc } from '../core/util.js';
import { ic } from '../core/ui.js';

const AUTOSTART = /xiaomi|redmi|poco|oppo|realme|vivo|huawei|honor|oneplus/;
let lastReport = '';

/* ask the phone; tell management when the answer changed (or once an hour) */
export async function check() {
  if (!N.isApp) return null;
  const st = await N.status();
  S.app = st;
  if (st && S.me) {
    const key = JSON.stringify([st.location, st.gps, st.notifications, st.battery, st.version]) + '|' + Math.floor(Date.now() / 3600e3);
    if (key !== lastReport) {
      lastReport = key;
      const info = { location: !!st.location, gps: !!st.gps, notifications: !!st.notifications, battery: !!st.battery, maker: String(st.maker || '').slice(0, 20), android: st.android, version: String(st.version || '') };
      api.sb.rpc('courier_app_report', { p_app: 'android', p_ready: N.ready(st), p_info: info }).then(() => {}, () => {});
    }
  }
  return st;
}

const item = (ok, label, act, btnKey) => `<li class="ap-i ${ok ? 'ok' : ''}">
  <span class="ap-dot">${ic(ok ? 'check' : 'alert')}</span><span class="grow t14 b6">${esc(t(label))}</span>
  ${ok ? `<span class="t12 mut">${esc(t('ap.done'))}</span>` : `<button type="button" class="btn yellow sm" data-act="apFix" data-w="${act}">${esc(t(btnKey))}</button>`}</li>`;

/* the card (home page and the shift start screen) */
export function readyHTML(st) {
  if (!N.isApp || !st || N.ready(st)) return '';
  return `<section class="card appready" aria-live="polite">
    <div class="row"><span class="badge-ic y">${ic('pin')}</span>
      <div class="grow"><b class="t16">${esc(t('ap.title'))}</b><span class="mut t13">${esc(t('ap.desc'))}</span></div></div>
    <ul class="ap-list">
      ${item(st.location && st.gps, 'ap.loc', st.gps ? 'location' : 'gpsSettings', st.gps ? 'ap.locFix' : 'ap.gpsFix')}
      ${item(st.notifications, 'ap.notif', 'notifications', 'ap.notifFix')}
      ${item(st.battery, 'ap.bat', 'battery', 'ap.batFix')}
    </ul>
    ${AUTOSTART.test(st.maker || '') ? `<p class="loc-note t12">${ic('info')}<span>${esc(t('ap.auto'))} <button type="button" class="linkbtn" data-act="apFix" data-w="autostart">${esc(t('ap.autoFix'))}</button></span></p>` : ''}
    <button type="button" class="btn ghost" data-act="apCheck">${ic('refresh')}${esc(t('ap.check'))}</button>
  </section>`;
}

const again = () => check().then(() => window.dispatchEvent(new Event('cv2:appready')));
export const actions = {
  apFix: async d => {
    if (d.w === 'location') {
      /* first ask through the app; if the courier refused before, open the app settings */
      try { await loc.position(15000, 0); } catch (e) { if (e && e.code === 'denied') await N.fix('settings'); }
      again(); return;
    }
    await N.fix(d.w);
    again();
  },
  apCheck: () => again()
};
/* back from a settings screen */
if (N.isApp) document.addEventListener('visibilitychange', () => { if (!document.hidden && S.me) again(); });
