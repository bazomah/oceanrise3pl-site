/* عارض صور الشفت: تكبير وتحريك ومقارنة البداية بالنهاية لنفس الجهة.
   - zoom: mouse wheel (at the cursor), pinch on touch screens, double-click / double-tap, + and − buttons, keys + − 0
   - pan: drag while zoomed (mouse or one finger)
   - compare: start and end of the same side side by side, zoomed and moved together, to check new damage
   - previous / next photo: arrows on screen or ← → keys; Esc closes
   The view is kept as zoom + the point of the photo at the centre, so both photos in compare mode stay aligned. */

const MAX_Z = 8;
let V = null;   // { items, i, cmp, z, cx, cy, root, T }

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* items: [{ url, side, kind, label, cap }]; T: texts */
export function openViewer(items, index, T) {
  closeViewer();
  const root = document.createElement('div');
  root.className = 'pv'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', T.title);
  document.body.appendChild(root);
  V = { items, i: index, cmp: false, z: 1, cx: 0.5, cy: 0.5, root, T };
  root.addEventListener('click', onClick);
  root.addEventListener('wheel', onWheel, { passive: false });
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('dblclick', onDbl);
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', layout);
  draw();
}
export function closeViewer() {
  if (!V) return false;
  document.removeEventListener('keydown', onKey, true);
  window.removeEventListener('resize', layout);
  V.root.remove(); V = null;
  return true;
}
export const viewerOpen = () => !!V;

const cur = () => V.items[V.i];
const partner = it => V.items.find(x => x.side === it.side && x.kind !== it.kind && x.url);

function draw() {
  const it = cur(), T = V.T, pair = partner(it);
  const shown = V.cmp && pair ? (it.kind === 'start' ? [it, pair] : [pair, it]) : [it];
  V.root.innerHTML = `<header class="pv-top">
      <div class="pv-title"><b>${esc(V.cmp && pair ? T.compareOf(it.side) : it.label)}</b><span>${V.i + 1} / ${V.items.length}</span></div>
      <div class="pv-tools">
        ${pair ? `<button type="button" class="pv-btn ${V.cmp ? 'on' : ''}" data-pv="cmp" aria-pressed="${V.cmp}">${esc(T.compare)}</button>` : ''}
        <button type="button" class="pv-btn" data-pv="out" aria-label="${esc(T.zoomOut)}" title="${esc(T.zoomOut)}">−</button>
        <span class="pv-z" aria-live="polite"></span>
        <button type="button" class="pv-btn" data-pv="in" aria-label="${esc(T.zoomIn)}" title="${esc(T.zoomIn)}">+</button>
        <button type="button" class="pv-btn" data-pv="fit" title="${esc(T.fit)}">${esc(T.fit)}</button>
        <a class="pv-btn" href="${esc(it.url)}" target="_blank" rel="noopener" title="${esc(T.original)}">${esc(T.original)}</a>
        <button type="button" class="pv-btn pv-x" data-pv="close" aria-label="${esc(T.close)}">✕</button>
      </div></header>
    <div class="pv-stage ${shown.length > 1 ? 'two' : ''}">
      ${shown.map(s => `<figure class="pv-pane"><img src="${esc(s.url)}" alt="${esc(s.label)}" draggable="false"><figcaption><b>${esc(s.label)}</b> ${esc(s.cap || '')}</figcaption></figure>`).join('')}
    </div>
    ${V.items.length > 1 ? `<button type="button" class="pv-nav prev" data-pv="prev" aria-label="${esc(T.prev)}">‹</button><button type="button" class="pv-nav next" data-pv="next" aria-label="${esc(T.next)}">›</button>` : ''}
    <p class="pv-hint">${esc(T.hint)}</p>`;
  V.root.querySelectorAll('.pv-pane img').forEach(img => { if (img.complete) layout(); else img.addEventListener('load', layout, { once: true }); });
  layout();
}

/* place every photo from the shared zoom / centre */
function layout() {
  if (!V) return;
  let fixedC = null;
  V.root.querySelectorAll('.pv-pane').forEach(pane => {
    const img = pane.querySelector('img'); if (!img || !img.naturalWidth) return;
    const pw = pane.clientWidth, ph = pane.clientHeight;
    const base = Math.min(pw / img.naturalWidth, ph / img.naturalHeight);
    const bw = img.naturalWidth * base, bh = img.naturalHeight * base, sw = bw * V.z, sh = bh * V.z;
    let tx = pw / 2 - V.cx * sw, ty = ph / 2 - V.cy * sh;
    tx = sw <= pw ? (pw - sw) / 2 : clamp(tx, pw - sw, 0);
    ty = sh <= ph ? (ph - sh) / 2 : clamp(ty, ph - sh, 0);
    if (!fixedC) fixedC = [sw <= pw ? 0.5 : (pw / 2 - tx) / sw, sh <= ph ? 0.5 : (ph / 2 - ty) / sh];
    img.style.width = bw + 'px'; img.style.height = bh + 'px';
    img.style.transform = `translate(${tx}px, ${ty}px) scale(${V.z})`;
    pane.classList.toggle('zoomed', V.z > 1.01);
  });
  if (fixedC) [V.cx, V.cy] = fixedC;
  const zl = V.root.querySelector('.pv-z'); if (zl) zl.textContent = Math.round(V.z * 100) + '%';
}

/* zoom keeping the photo point under (px, py) of this pane in place */
function zoomAt(pane, px, py, factor) {
  const img = pane.querySelector('img'); if (!img || !img.naturalWidth) return;
  const pw = pane.clientWidth, ph = pane.clientHeight;
  const base = Math.min(pw / img.naturalWidth, ph / img.naturalHeight);
  const bw = img.naturalWidth * base, bh = img.naturalHeight * base;
  const sw = bw * V.z, sh = bh * V.z;
  const tx = sw <= pw ? (pw - sw) / 2 : pw / 2 - V.cx * sw, ty = sh <= ph ? (ph - sh) / 2 : ph / 2 - V.cy * sh;
  const ix = (px - tx) / sw, iy = (py - ty) / sh;
  const z = clamp(V.z * factor, 1, MAX_Z);
  const sw2 = bw * z, sh2 = bh * z;
  V.z = z; V.cx = (pw / 2 - (px - ix * sw2)) / sw2; V.cy = (ph / 2 - (py - iy * sh2)) / sh2;
  layout();
}
function panBy(pane, dx, dy) {
  const img = pane.querySelector('img'); if (!img || !img.naturalWidth || V.z <= 1.001) return;
  const base = Math.min(pane.clientWidth / img.naturalWidth, pane.clientHeight / img.naturalHeight);
  V.cx -= dx / (img.naturalWidth * base * V.z); V.cy -= dy / (img.naturalHeight * base * V.z);
  layout();
}
const paneAt = e => e.target.closest && e.target.closest('.pv-pane');
const local = (pane, x, y) => { const r = pane.getBoundingClientRect(); return [x - r.left, y - r.top]; };
const centreZoom = f => { const pane = V.root.querySelector('.pv-pane'); if (pane) zoomAt(pane, pane.clientWidth / 2, pane.clientHeight / 2, f); };
function reset() { V.z = 1; V.cx = 0.5; V.cy = 0.5; layout(); }
function go(d) { V.i = (V.i + d + V.items.length) % V.items.length; reset(); draw(); }

function onClick(e) {
  const b = e.target.closest('[data-pv]'); if (!b) return;
  const k = b.dataset.pv;
  if (k === 'close') closeViewer();
  else if (k === 'in') centreZoom(1.5);
  else if (k === 'out') centreZoom(1 / 1.5);
  else if (k === 'fit') reset();
  else if (k === 'prev') go(-1);
  else if (k === 'next') go(1);
  else if (k === 'cmp') { V.cmp = !V.cmp; reset(); draw(); }
}
function onWheel(e) {
  const pane = paneAt(e); if (!pane) return;
  e.preventDefault();
  const [x, y] = local(pane, e.clientX, e.clientY);
  zoomAt(pane, x, y, Math.exp(-e.deltaY * 0.0018));
}
function onDbl(e) {
  const pane = paneAt(e); if (!pane) return;
  const [x, y] = local(pane, e.clientX, e.clientY);
  if (V.z > 1.05) reset(); else zoomAt(pane, x, y, 2.5);
}

/* drag to move, two fingers to zoom, double-tap on touch screens */
const P = new Map(); let pinch = null, lastTap = 0;
function onDown(e) {
  const pane = paneAt(e); if (!pane || e.target.closest('[data-pv]')) return;
  pane.setPointerCapture(e.pointerId);
  P.set(e.pointerId, { x: e.clientX, y: e.clientY, pane });
  if (e.pointerType === 'touch' && P.size === 1) {
    const now = Date.now();
    if (now - lastTap < 300) { const [x, y] = local(pane, e.clientX, e.clientY); if (V.z > 1.05) reset(); else zoomAt(pane, x, y, 2.5); lastTap = 0; }
    else lastTap = now;
  }
  if (P.size === 2) { const [a, b] = [...P.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; }
  pane.addEventListener('pointermove', onMove);
  pane.addEventListener('pointerup', onUp);
  pane.addEventListener('pointercancel', onUp);
}
function onMove(e) {
  const p = P.get(e.pointerId); if (!p || !V) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (P.size >= 2 && pinch) {
    const [a, b] = [...P.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const [mx, my] = local(p.pane, (a.x + b.x) / 2, (a.y + b.y) / 2);
    zoomAt(p.pane, mx, my, d / pinch.d); pinch.d = d;
  } else panBy(p.pane, dx, dy);
}
function onUp(e) {
  const p = P.get(e.pointerId); P.delete(e.pointerId);
  if (P.size < 2) pinch = null;
  if (p && !P.size) { p.pane.removeEventListener('pointermove', onMove); p.pane.removeEventListener('pointerup', onUp); p.pane.removeEventListener('pointercancel', onUp); }
}
function onKey(e) {
  if (!V) return;
  const rtl = document.documentElement.dir === 'rtl';
  if (e.key === 'Escape') { e.stopPropagation(); closeViewer(); }
  else if (e.key === '+' || e.key === '=') centreZoom(1.5);
  else if (e.key === '-') centreZoom(1 / 1.5);
  else if (e.key === '0') reset();
  else if (e.key === 'ArrowRight') go(rtl ? -1 : 1);
  else if (e.key === 'ArrowLeft') go(rtl ? 1 : -1);
  else return;
  e.preventDefault();
}
