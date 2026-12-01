/* service worker (offline shell + updates) and device notifications (Web Push) */
import { CONFIG } from '../config.js';
import { S } from './store.js';
import * as api from './api.js';
import { t } from './i18n.js';
import { esc } from './util.js';
import { ic, toast } from './ui.js';

const P = { supported: false, perm: 'default', sub: null, reg: null, waiting: null };
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };

export async function registerSW(onMessage) {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register(CONFIG.base + 'sw.js', { scope: CONFIG.base });
    const offer = w => { if (!w || !navigator.serviceWorker.controller) return; P.waiting = w; updateBar(); };
    if (reg.waiting) offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading || !P.waiting) return; reloading = true; location.reload(); });
    navigator.serviceWorker.addEventListener('message', ev => onMessage && onMessage(ev.data || {}));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  } catch (e) {}
}
function updateBar() {
  if (!P.waiting || document.getElementById('updbar')) return;
  const b = document.createElement('div'); b.id = 'updbar'; b.className = 'updbar';
  b.innerHTML = `<span>${esc(t('upd.ready'))}</span><button type="button" class="btn yellow sm" data-act="appUpdate">${ic('refresh')}${esc(t('upd.now'))}</button>`;
  document.body.appendChild(b);
}
export function applyUpdate() { if (!P.waiting) { location.reload(); return; } P.waiting.postMessage({ type: 'SKIP_WAITING' }); }

async function refresh() {
  P.supported = pushSupported() && !!CONFIG.vapidPublicKey;
  if (!P.supported) return;
  P.perm = Notification.permission;
  try { P.reg = await navigator.serviceWorker.ready; P.sub = await P.reg.pushManager.getSubscription(); } catch (e) { P.sub = null; }
}
/* keep this device registered for the signed-in courier */
export async function sync() {
  await refresh();
  if (!P.supported || P.perm !== 'granted' || !S.me) return;
  try {
    if (!P.sub) P.sub = await P.reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(CONFIG.vapidPublicKey) });
    await api.pushSubscribe(P.sub.toJSON());
  } catch (e) {}
}
export async function enable() {
  try {
    const p = await Notification.requestPermission(); P.perm = p;
    if (p !== 'granted') { toast(t('push.denied'), 'warn'); return; }
    await refresh();
    if (!P.sub) P.sub = await P.reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(CONFIG.vapidPublicKey) });
    await api.pushSubscribe(P.sub.toJSON());
    toast(t('push.done'));
  } catch (e) { toast(t('push.fail'), 'bad'); }
}
export function later() { try { localStorage.setItem('or_cv2_pushAsk', String(Date.now())); } catch (e) {} }
/* on sign-out: remove this device from the account and close shown notifications */
export async function detach() {
  try { await refresh(); } catch (e) {}
  if (P.sub) { await api.pushUnsubscribe(P.sub.endpoint); try { await P.sub.unsubscribe(); } catch (e) {} P.sub = null; }
  try { const reg = P.reg || (await navigator.serviceWorker.getRegistration(CONFIG.base)); if (reg) (await reg.getNotifications()).forEach(n => n.close()); } catch (e) {}
  try { if (navigator.clearAppBadge) navigator.clearAppBadge(); } catch (e) {}
}
export async function init() { await refresh(); }

/* the yellow banner on the home page: shown until notifications are on (asks again after 7 days) */
export function pushBanner() {
  if (!P.supported || (P.perm === 'granted' && P.sub)) return '';
  if (P.perm === 'denied') return '';
  let last = 0; try { last = Number(localStorage.getItem('or_cv2_pushAsk') || 0); } catch (e) {}
  if (Date.now() - last < 7 * 864e5) return '';
  return `<section class="banner">
    <div class="grow"><b class="t15">${esc(t('push.askT'))}</b><span class="t13">${esc(t('push.askD'))}</span></div>
    <div class="col"><button type="button" class="btn dark sm" data-act="pushEnable">${esc(t('push.enable'))}</button>
    <button type="button" class="btn ghost sm" data-act="pushLater">${esc(t('push.later'))}</button></div>
  </section>`;
}
