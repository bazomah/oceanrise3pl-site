/* الموقع المباشر: يشتغل مع الشفت فقط، بدون أي مفتاح يتحكم فيه المندوب.
   - one point about every minute while a shift runs (a timer, so a parked phone still reports)
   - the browser stops location when the app is closed or the screen is locked (Android and iPhone);
     the app then says so, and sends again the moment it is opened
   - in the Android app (core/native.js) the phone's own tracking service does the work, app screen open or not:
     it gets a tracking token for this shift, reads the location and sends it every minute (fixed notification);
     the page only shows what the service reports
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
    const r = await api.locationPing(p);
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
  if (document.hidden) return;
  if (!S.loc.last || Date.now() - S.loc.last.at > 75000) {
    try { S.loc.last = await position(30000, 20000); setState('on'); } catch (e) { onErr({ code: e.code === 'denied' ? 1 : 2 }); }
  }
  send(false);
}

/* ---------- the Android app: the phone's tracking service ---------- */
let appTick = null, appTried = 0;
async function appStart() {
  appTried = Date.now();
  try {
    const r = await api.trackToken();
    if (!r.ready || !r.data) return;   // no running shift on the server
    await N.trackStart(r.data, { title: t('app.trackT'), message: t('app.trackD') });
  } catch (e) { setState('weak'); }
}
async function appPoll() {
  if (!S.shift.current) return;
  const st = await N.trackStatus(); if (!st) return;
  if (!st.location) { setState('denied'); return; }
  if (!st.running) { if (Date.now() - appTried > 60000) appStart(); if (S.loc.state !== 'denied') setState('searching'); return; }
  if (st.fixAt && Date.now() - st.fixAt < 180000) {
    S.loc.last = { lat: st.lat, lng: st.lng, acc: st.acc, at: st.fixAt };
    if (st.sentAt) { S.loc.sentAt = st.sentAt; S.loc.failed = false; }
    else if (st.result && st.result !== 'ok') S.loc.failed = true;
    setState('on'); changed();
  } else setState(st.gps ? 'weak' : 'denied');
}

export function start() {
  if (N.isApp) {
    if (appTick) return;
    if (S.loc.state === 'idle' || S.loc.state === 'off') setState('searching');
    appStart().then(() => setTimeout(appPoll, 4000));
    appTick = setInterval(appPoll, 15000);
    return;
  }
  if (!supported()) { setState('unsupported'); return; }
  if (watchId !== null) return;
  if (S.loc.state === 'idle' || S.loc.state === 'off') setState('searching');
  watchId = navigator.geolocation.watchPosition(p => { const first = !S.loc.sentAt; onFix(p); if (first) send(true); }, onErr, OPTS);
  tick = setInterval(minute, CONFIG.locationEveryMs);
}
export function stop() {
  if (appTick) { clearInterval(appTick); appTick = null; }
  N.trackStop();
  if (watchId !== null) { navigator.geolocation.clearWatch(watchId); watchId = null; }
  if (tick) { clearInterval(tick); tick = null; }
  reported = '';
  S.loc.state = 'idle'; S.loc.sentAt = 0; S.loc.failed = false;
}
/* follow the shift: on while it runs, off otherwise */
export function sync() { if (S.shift.current) start(); else stop(); }
/* the app came back to the screen: send straight away (nothing was sent while it was closed) */
export function wake() { if (N.isApp) { if (S.shift.current && appTick) appPoll(); return; } if (S.shift.current && watchId !== null) minute().then(() => send(true)); }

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
