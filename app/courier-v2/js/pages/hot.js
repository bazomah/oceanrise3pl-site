/* وين أروح؟ النقاط الساخنة: أماكن يتوقف فيها المناديب عند المطاعم كثيرًا في هذا الوقت من اليوم.
   - تأتي من الخادم (courier_hotspots): مواقع ودرجة فقط، بدون أسماء ولا مواقع زملاء
   - الخريطة Leaflet + OpenStreetMap تُحمَّل عند فتح الصفحة فقط */
import { S } from '../core/store.js';
import { t, fmtTime, lang } from '../core/i18n.js';
import { esc, distM } from '../core/util.js';
import { ic, empty } from '../core/ui.js';
import * as api from '../core/api.js';

const LEAFLET_JS = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js';
const LEAFLET_JS_SRI = 'sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH';
const LEAFLET_CSS = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css';
const LEAFLET_CSS_SRI = 'sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H';
const COLOR = { high: '#22c55e', mid: '#f5b301' };
const MAX_AGE = 10 * 60000;

/* data: one call every 10 minutes at most (the server rebuilds the spots every hour) */
export async function loadHot(force) {
  const h = S.hot || (S.hot = { at: 0, spots: [], band: null, test: false, err: false, busy: false });
  if (h.busy || (!force && Date.now() - h.at < MAX_AGE)) return false;
  h.busy = true;
  try { const d = await api.hotspots(); Object.assign(h, { spots: d.spots || [], band: d.band, test: !!d.test, at: Date.now(), err: false }); return true; }
  catch (e) { h.err = true; return false; }
  finally { h.busy = false; }
}

const fmtKm = m => (m < 1000 ? t('hot.m', { n: Math.round(m / 10) * 10 }) : t('hot.km', { n: (m / 1000).toFixed(1) }));
const dirUrl = s => `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}&travelmode=driving`;
/* nearest first; strong before medium when the distance is close */
export function ranked() {
  const me = S.loc.last, list = (S.hot && S.hot.spots) || [];
  return list.map(s => ({ ...s, d: me ? distM(me, s) : null }))
    .sort((a, b) => (a.d == null || b.d == null) ? (a.level === b.level ? 0 : a.level === 'high' ? -1 : 1)
      : (a.d * (a.level === 'high' ? 1 : 1.6)) - (b.d * (b.level === 'high' ? 1 : 1.6)));
}

/* home card: shown during a shift */
export function hotCard() {
  if (!S.shift.current) return '';
  const h = S.hot;
  if (!h || (!h.at && !h.busy && !h.err)) loadHot(false).then(c => c && window.dispatchEvent(new Event('cv2:render')));   // first look after the shift starts
  const best = ranked()[0];
  let body;
  if (!h || (!h.at && !h.err)) body = `<span class="mut t13">${esc(t('common.loading'))}</span>`;
  else if (!best) body = `<span class="mut t13">${esc(t('hot.noneShort'))}</span>`;
  else body = `<span class="t14"><b>${esc(t(best.level === 'high' ? 'hot.strong' : 'hot.medium'))}</b>${best.d != null ? ' · ' + esc(t('hot.away', { d: fmtKm(best.d) })) : ''}</span>`;
  return `<a class="card pad16 stack10 link hotcard" href="#/hot" aria-label="${esc(t('hot.title'))}">
    <div class="row"><span class="badge-ic g">${ic('pin')}</span>
      <div class="grow"><b class="t16">${esc(t('hot.title'))}</b><span class="mut t12">${esc(t('hot.band.' + (h && h.band || 'now')))}</span></div>
      ${ic('chevron', 'flip')}</div>
    ${body}
  </a>`;
}

let map = null, layer = null, timer = null, circles = [], fitted = false;

function listHTML() {
  const h = S.hot, list = ranked();
  if (!h || (!h.at && !h.err)) return `<p class="mut t13 center">${esc(t('common.loading'))}</p>`;
  if (h.err && !h.at) return empty(t('hot.errT'), t('hot.errD'), 'info');
  if (!list.length) return empty(t('hot.noneT'), t('hot.noneD'), 'pin');
  return `<ul class="hotlist">${list.slice(0, 6).map((s, i) => `<li class="card row">
      <span class="hotn" style="background:${COLOR[s.level]}">${i + 1}</span>
      <div class="grow"><b class="t14">${esc(t(s.level === 'high' ? 'hot.strong' : 'hot.medium'))}</b>${s.test ? ` <span class="chip">${esc(t('hot.test'))}</span>` : ''}
        <span class="mut t12">${s.d != null ? esc(t('hot.away', { d: fmtKm(s.d) })) : esc(t('hot.noPos'))}</span></div>
      <button type="button" class="btn sm ghost" data-act="hotShow" data-i="${i}">${esc(t('hot.show'))}</button>
      <a class="btn sm yellow" href="${esc(dirUrl(s))}" target="_blank" rel="noopener">${esc(t('hot.go'))}</a>
    </li>`).join('')}</ul>`;
}
const subHTML = () => { const h = S.hot; return esc(t('hot.band.' + (h && h.band || 'now'))) + (h && h.at ? ' · ' + esc(t('hot.updated', { t: fmtTime(new Date(h.at)) })) : ''); };

export function render() {
  return `<div class="page">
    <header class="top"><a class="icon-btn" href="#/home" aria-label="${esc(t('act.back'))}">${ic('back')}</a>
      <div class="grow"><h1 class="t22">${esc(t('hot.title'))}</h1><span class="mut t13" id="hotsub">${subHTML()}</span></div></header>
    <main class="stack16">
      <section class="card hotmap-wrap"><div id="hotmap" class="hotmap" dir="ltr" role="region" aria-label="${esc(t('hot.title'))}"></div>
        <div class="row between t11 mut hotlegend"><span><i style="background:${COLOR.high}"></i>${esc(t('hot.strong'))} <i style="background:${COLOR.mid}"></i>${esc(t('hot.medium'))}</span><span>© OpenStreetMap</span></div></section>
      <div id="hotbox">${listHTML()}</div>
      <p class="mut t12 center">${esc(t('hot.how'))}</p>
    </main>
  </div>`;
}

/* new data or a new position: redraw the list and the map in place (the map is not rebuilt) */
function update() {
  const box = document.getElementById('hotbox'); if (box) box.innerHTML = listHTML();
  const sub = document.getElementById('hotsub'); if (sub) sub.innerHTML = subHTML();
  paintMap();
}

function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!document.querySelector('link[data-leaflet]')) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = LEAFLET_CSS; l.integrity = LEAFLET_CSS_SRI; l.crossOrigin = 'anonymous'; l.dataset.leaflet = '1';
    document.head.appendChild(l);
  }
  return new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = LEAFLET_JS; s.integrity = LEAFLET_JS_SRI; s.crossOrigin = 'anonymous';
    s.onload = () => (window.L ? res(window.L) : rej(new Error('leaflet'))); s.onerror = rej;
    document.head.appendChild(s);
  });
}

function paintMap() {
  if (!map || !layer) return;
  const L = window.L, list = ranked(), pts = [];
  layer.clearLayers(); circles = [];
  list.forEach((s, i) => {
    const c = L.circle([s.lat, s.lng], { radius: s.r || 150, color: COLOR[s.level], weight: 2, fillColor: COLOR[s.level], fillOpacity: s.level === 'high' ? 0.35 : 0.22 }).addTo(layer);
    c.bindTooltip(`${i + 1} · ${t(s.level === 'high' ? 'hot.strong' : 'hot.medium')}`);
    circles[i] = c; pts.push([s.lat, s.lng]);
  });
  const me = S.loc.last;
  if (me) { L.circleMarker([me.lat, me.lng], { radius: 8, color: '#0b5cff', weight: 3, fillColor: '#5aa0ff', fillOpacity: 1 }).bindTooltip(t('hot.me')).addTo(layer); pts.push([me.lat, me.lng]); }
  map.invalidateSize();
  if (fitted) return;   // keep the courier's own zoom after the first view
  fitted = pts.length > 0;
  if (me && list[0]) map.fitBounds(L.latLngBounds([[me.lat, me.lng], [list[0].lat, list[0].lng]]), { padding: [40, 40], maxZoom: 15 });
  else if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 15 });
  else if (pts.length) map.setView(pts[0], 14);
  else map.setView([21.5433, 39.1728], 11);   // Jeddah
}

let viewEl = null;
const onData = () => update();
export function mount(view) {
  if (viewEl) unmount();
  viewEl = view;
  loadLeaflet().then(L => {
    const el = view.querySelector('#hotmap'); if (!el || map || viewEl !== view) return;
    map = L.map(el, { zoomControl: true, attributionControl: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
    layer = L.layerGroup().addTo(map);
    paintMap();
  }).catch(() => { const el = view.querySelector('#hotmap'); if (el) el.innerHTML = `<p class="mut t13 center pad16">${esc(t('hot.mapErr'))}</p>`; });
  view.addEventListener('click', onClick);
  window.addEventListener('hot:changed', onData);
  window.addEventListener('cv2:loc', onData);
  const pull = () => loadHot(false).then(c => c && window.dispatchEvent(new Event('hot:changed')));
  pull(); timer = setInterval(pull, 60000);
}
function onClick(e) {
  const b = e.target.closest('[data-act="hotShow"]'); if (!b || !map) return;
  const s = ranked()[Number(b.dataset.i)]; if (!s) return;
  map.setView([s.lat, s.lng], 16); const c = circles[Number(b.dataset.i)]; if (c) c.openTooltip();
  document.getElementById('hotmap')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
export function unmount() {
  if (timer) { clearInterval(timer); timer = null; }
  if (map) { map.remove(); map = null; layer = null; }
  circles = []; fitted = false;
  if (viewEl) viewEl.removeEventListener('click', onClick);
  window.removeEventListener('hot:changed', onData); window.removeEventListener('cv2:loc', onData);
  viewEl = null;
}
