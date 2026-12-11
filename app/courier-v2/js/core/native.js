/* The Android app (android-app/): the same pages, plus location that keeps running when the
   courier leaves the app or locks the screen. In a browser every function here does nothing.
   The app shell injects window.Capacitor; we talk to its plugins through the bridge directly:
     BackgroundGeolocation  location while the shift runs (a fixed notification keeps it alive)
     OrDevice               our plugin: readiness (location, notifications, battery) and the settings screens
     CapacitorHttp          requests from the phone itself (the WebView slows its own requests in the background) */
import { CONFIG } from '../config.js';

const C = window.Capacitor;
export const isApp = !!(C && typeof C.nativePromise === 'function' && typeof C.nativeCallback === 'function'
  && (typeof C.getPlatform !== 'function' || C.getPlatform() === 'android') && /OceanRiseApp\//.test(navigator.userAgent));

const call = (plugin, method, opts) => C.nativePromise(plugin, method, opts || {});

/* ---------- background location ---------- */
let watcher = null;
export async function watch(onFix, onErr, texts) {
  if (!isApp || watcher) return;
  const id = C.nativeCallback('BackgroundGeolocation', 'addWatcher', {
    backgroundTitle: texts.title, backgroundMessage: texts.message,
    requestPermissions: true, stale: false, distanceFilter: 10
  }, (loc, err) => {
    if (err) { onErr(err); return; }
    if (loc && typeof loc.latitude === 'number') onFix({ lat: loc.latitude, lng: loc.longitude, acc: Math.round(loc.accuracy || 0), at: loc.time || Date.now() });
  });
  watcher = await Promise.resolve(id);
}
export async function unwatch() {
  if (!isApp || !watcher) return;
  const id = watcher; watcher = null;
  try { await call('BackgroundGeolocation', 'removeWatcher', { id }); } catch (e) {}
}
export const watching = () => !!watcher;

/* ---------- requests from the phone (keep working in the background) ---------- */
export async function rpc(sb, name, args) {
  const { data } = await sb.auth.getSession();
  const token = data && data.session && data.session.access_token;
  if (!token) throw new Error('no session');
  const r = await call('CapacitorHttp', 'request', {
    url: `${CONFIG.url}/rest/v1/rpc/${name}`, method: 'POST',
    headers: { apikey: CONFIG.anonKey, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    data: args || {}
  });
  if (r.status >= 200 && r.status < 300) return { ready: true, data: r.data };
  const msg = r.data && (r.data.message || r.data.error) || `HTTP ${r.status}`;
  throw new Error(msg);
}

/* ---------- is the phone ready to track a shift? ---------- */
export async function status() {
  if (!isApp) return null;
  try { return await call('OrDevice', 'status'); } catch (e) { return null; }
}
export const ready = st => !!(st && st.location && st.gps && st.notifications && st.battery);
export const fix = what => isApp && call('OrDevice', what).catch(() => {});   // battery | notifications | settings | gpsSettings | autostart
export function notify(id, title, body) { if (isApp) call('OrDevice', 'notify', { id, title, body }).catch(() => {}); }
