/* الموقع المباشر: يشتغل مع الشفت فقط، بدون أي مفتاح يتحكم فيه المندوب.
   - one point about every minute while a shift runs (a timer, so a parked phone still reports)
   - the browser stops location when the app is closed or the screen is locked (Android and iPhone);
     the app then says so, and sends again the moment it is opened
   - in the Android app (core/native.js) location keeps running with the app closed or the screen locked:
     the phone gives the points, a fixed notification says tracking is on, and they are sent from the phone itself
   - states shown on the home page: off | searching | on | weak | denied | unsupported */
import { CONFIG } from '../config.js';
import { S } from './store.js';
import * as api from './api.js';
import * as N from './native.js';
import { t } from './i18n.js';

const supported = () => 'geolocation' in navigator;
let watchId = null, tick = null, reported = '', sending = false;
const OPTS = { enableHighAccuracy: true, maximumAge: 15000, timeout: 45000 };

export async function permission() {
  if (!supported()) return 'unsupported';
  try { const p = await navigator.permissions.query({ name: 'geolocation' }); return p.state; } catch (e) { return 'prompt'; }
}

const toPos = p => ({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0), at: Date.now() });

/* one fresh position (asks for permission the first time) */
export function position(timeout = 20000, maxAge = 30000) {
  return new Promise((res, rej) => {
    if (!supported()) { rej({ code: 'unsupported' }); return; }
    navigator.geolocation.getCurrentPosition(p => res(toPos(p)),
      e => rej({ code: e.code === 1 ? 'denied' : e.code === 3 ? 'timeout' : 'unavailable' }),
      { enableHighAccuracy: true, timeout, maximumAge: maxAge });
  });
}

function setState(st) {
  if (S.loc.state === st) return;
  S.loc.state = st;
  /* management sees when location was switched off during a shift, and when it came back */
  if ((st === 'denied' || st === 'on') && reported !== st) { reported = st; api.locationState(st).catch(() => {}); }
  window.dispatchEvent(new Event('cv2:loc'));
}
const changed = () => window.dispatchEvent(new Event('cv2:loc'));

async function send(force) {
  const p = S.loc.last;
  if (!p || sending || !S.shift.current) return;
  if (!force && Date.now() - (S.loc.sentAt || 0) < CONFIG.locationEveryMs - 5000) return;
  sending = true;
  try {
    const args = { p_lat: p.lat, p_lng: p.lng, p_acc: p.acc ?? null };
    const r = N.isApp ? await N.rpc(api.sb, 'courier_location_ping', args) : await api.locationPing(p);
    if (r.ready) { S.loc.sentAt = Date.now(); S.loc.failed = false; changed(); }
  } catch (e) { S.loc.failed = true; changed(); }
  finally { sending = false; }
}

function onFix(p) {
  S.loc.last = toPos(p);
  setState('on');
}
function onErr(e) {
  if (e.code === 1) setState('denied');
  else if (S.loc.state !== 'on' || Date.now() - (S.loc.last?.at || 0) > 120000) setState('weak');   // no GPS signal right now
}

/* every minute: send the newest point; if the phone has not given one lately, ask for a fresh one first */
async function minute() {
  if (!S.shift.current) return;
  /* the app: the phone gives a point when the courier moves 10 m; standing still, the last point is still where he is */
  if (N.isApp) { if (S.loc.last) { S.loc.last = { ...S.loc.last, at: Date.now() }; send(false); } return; }
  if (document.hidden) return;
  if (!S.loc.last || Date.now() - S.loc.last.at > 75000) {
    try { S.loc.last = await position(30000, 20000); setState('on'); } catch (e) { onErr({ code: e.code === 'denied' ? 1 : 2 }); }
  }
  send(false);
}

export function start() {
  if (N.isApp) {
    if (N.watching() || tick) return;
    if (S.loc.state === 'idle' || S.loc.state === 'off') setState('searching');
    N.watch(p => { const first = !S.loc.sentAt; S.loc.last = p; setState('on'); if (first) send(true); },
      e => { if (e && e.code === 'NOT_AUTHORIZED') setState('denied'); else onErr({ code: 2 }); },
      { title: t('app.trackT'), message: t('app.trackD') }).catch(() => setState('weak'));
    tick = setInterval(minute, CONFIG.locationEveryMs);
    return;
  }
  if (!supported()) { setState('unsupported'); return; }
  if (watchId !== null) return;
  if (S.loc.state === 'idle' || S.loc.state === 'off') setState('searching');
  watchId = navigator.geolocation.watchPosition(p => { const first = !S.loc.sentAt; onFix(p); if (first) send(true); }, onErr, OPTS);
  tick = setInterval(minute, CONFIG.locationEveryMs);
}
export function stop() {
  N.unwatch();
  if (watchId !== null) { navigator.geolocation.clearWatch(watchId); watchId = null; }
  if (tick) { clearInterval(tick); tick = null; }
  reported = '';
  S.loc.state = 'idle'; S.loc.sentAt = 0; S.loc.failed = false;
}
/* follow the shift: on while it runs, off otherwise */
export function sync() { if (S.shift.current) start(); else stop(); }
/* the app came back to the screen: send straight away (nothing was sent while it was closed) */
export function wake() { if (S.shift.current && (watchId !== null || N.watching())) minute().then(() => send(true)); }

/* the courier switched location back on (or off) in the phone settings */
(async () => {
  if (N.isApp) return;
  try {
    const p = await navigator.permissions.query({ name: 'geolocation' });
    p.onchange = () => {
      if (!S.shift.current) return;
      if (p.state === 'denied') setState('denied');
      else { stop(); start(); }
    };
  } catch (e) {}
})();
