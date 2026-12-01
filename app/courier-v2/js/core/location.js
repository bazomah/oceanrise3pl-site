/* الموقع المباشر: يشتغل مع الشفت فقط، بدون أي مفتاح يتحكم فيه المندوب.
   Browsers stop location when the app is closed or the screen is locked; the dashboard then shows the last known point and its time. */
import { CONFIG } from '../config.js';
import { S } from './store.js';
import * as api from './api.js';
import { distM } from './util.js';

const supported = () => 'geolocation' in navigator;
let watchId = null, lastSent = null, lastSentAt = 0, reported = '';

export async function permission() {
  if (!supported()) return 'unsupported';
  try { const p = await navigator.permissions.query({ name: 'geolocation' }); return p.state; } catch (e) { return 'prompt'; }
}

/* one fresh position (asks for permission the first time) */
export function position(timeout = 15000) {
  return new Promise((res, rej) => {
    if (!supported()) { rej({ code: 'unsupported' }); return; }
    navigator.geolocation.getCurrentPosition(
      p => res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0), at: Date.now() }),
      e => rej({ code: e.code === 1 ? 'denied' : e.code === 3 ? 'timeout' : 'unavailable' }),
      { enableHighAccuracy: true, timeout, maximumAge: 30000 }
    );
  });
}

function setState(st) {
  if (S.loc.state === st) return;
  S.loc.state = st;
  if (st === 'denied' || st === 'on') {
    if (reported !== st) { reported = st; api.locationState(st).catch(() => {}); }
  }
  window.dispatchEvent(new Event('cv2:loc'));
}

async function send(pos) {
  const due = Date.now() - lastSentAt >= CONFIG.locationEveryMs;
  const moved = distM(lastSent, pos) >= CONFIG.locationMinMoveM;
  if (!due && !moved) return;
  lastSentAt = Date.now(); lastSent = pos;
  try { await api.locationPing(pos); } catch (e) {}
}

export function start() {
  if (!supported()) { setState('unsupported'); return; }
  if (watchId !== null) return;
  watchId = navigator.geolocation.watchPosition(
    p => { const pos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0), at: Date.now() }; S.loc.last = pos; setState('on'); send(pos); },
    e => { if (e.code === 1) setState('denied'); },
    { enableHighAccuracy: true, maximumAge: 30000, timeout: 60000 }
  );
}
export function stop() {
  if (watchId !== null) { navigator.geolocation.clearWatch(watchId); watchId = null; }
  lastSent = null; lastSentAt = 0; reported = '';
  S.loc.state = 'idle';
}
/* follow the shift: on while it runs, off otherwise */
export function sync() { if (S.shift.current) start(); else stop(); }

/* the courier switched location back on (or off) in the phone settings */
(async () => {
  try {
    const p = await navigator.permissions.query({ name: 'geolocation' });
    p.onchange = () => {
      if (!S.shift.current) return;
      if (p.state === 'denied') setState('denied');
      else { stop(); start(); }
    };
  } catch (e) {}
})();
