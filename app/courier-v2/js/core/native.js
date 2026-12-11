/* The Android app (android-app/): the same pages, plus location that keeps running when the
   courier leaves the app or locks the screen. In a browser every function here does nothing.
   The app shell injects window.Capacitor; we talk to our plugin OrDevice through the bridge directly:
     trackStart/trackStop/trackStatus  the phone's own tracking service (fixed notification): it reads the location
                                        and sends it every minute with the shift's tracking token, app screen open or not
     status / battery / notifications / settings / gpsSettings / autostart   readiness and the settings screens
     notify                             a phone notification for a new message */
import { CONFIG } from '../config.js';

const C = window.Capacitor;
export const isApp = !!(C && typeof C.nativePromise === 'function' && typeof C.nativeCallback === 'function'
  && (typeof C.getPlatform !== 'function' || C.getPlatform() === 'android') && /OceanRiseApp\//.test(navigator.userAgent));

const call = (plugin, method, opts) => C.nativePromise(plugin, method, opts || {});

/* ---------- shift tracking by the phone ---------- */
export async function trackStart(token, texts) {
  if (!isApp) return;
  await call('OrDevice', 'trackStart', { token, base: CONFIG.url, anon: CONFIG.anonKey, title: texts.title, text: texts.message });
}
export async function trackStop() { if (isApp) { try { await call('OrDevice', 'trackStop'); } catch (e) {} } }
export async function trackStatus() { if (!isApp) return null; try { return await call('OrDevice', 'trackStatus'); } catch (e) { return null; } }

/* ---------- is the phone ready to track a shift? ---------- */
export async function status() {
  if (!isApp) return null;
  try { return await call('OrDevice', 'status'); } catch (e) { return null; }
}
export const ready = st => !!(st && st.location && st.gps && st.notifications && st.battery);
export const fix = what => isApp && call('OrDevice', what).catch(() => {});   // battery | notifications | settings | gpsSettings | autostart
export function notify(id, title, body) { if (isApp) call('OrDevice', 'notify', { id, title, body }).catch(() => {}); }
