/* shared interface pieces: icons, toast, bottom sheet */
import { $, esc } from './util.js';
import { t } from './i18n.js';

const P = {
  home: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  inbox: '<path d="M3 13h5l2 3h4l2-3h5"/><path d="M5 5h14l2 8v6H3v-6z"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  pin: '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  pinOff: '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 1-3.6M9 3.6A7 7 0 0 1 19 9c0 2-1 4.2-2.3 6.1M3 3l18 18"/>',
  crown: '<path d="M3 18 5 7l5 5 2-7 2 7 5-5 2 11z"/>',
  calendar: '<path d="M8 2v4M16 2v4M3 9h18"/><rect x="3" y="4" width="18" height="17" rx="2"/>',
  receipt: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2zM9 7h6M9 11h6M9 15h4"/>',
  briefcase: '<path d="M3 7h18v13H3zM8 7V4h8v3M3 12h18"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.4-.4-2.4z"/>',
  car: '<path d="M5 17h14M6 17l1.5-6h9l1.5 6M7 17v2M17 17v2"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  check: '<path d="M5 12l5 5L20 7"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  clip: '<path d="M21 12.5 12.5 21a5 5 0 0 1-7-7L14 5.5a3.3 3.3 0 0 1 4.7 4.7L10 19a1.7 1.7 0 0 1-2.3-2.3l7.8-7.8"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  wallet: '<path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 7V6a2 2 0 0 1 2-2h11v3M16 13h2"/>'
};
export const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.info}</svg>`;

/* ---------- toast ---------- */
let toastTimer;
export function toast(msg, tone = 'ok') {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
  el.className = 'toast ' + tone; el.textContent = msg; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 3600);
}

/* ---------- bottom sheet (one at a time) ---------- */
let SHEET = null;
export const sheetOpen = () => !!SHEET;
export function openSheet({ title, desc = '', body = '', foot = '', locked = false, onOpen, onClose }) {
  closeSheet(true);
  const root = document.createElement('div');
  root.className = 'sheet-wrap'; root.id = 'sheet';
  root.innerHTML = `<div class="sheet-dim" data-sheet-dim></div>
    <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-t">
      <span class="sheet-grip" aria-hidden="true"></span>
      <header class="sheet-head"><div><h2 id="sheet-t">${esc(title)}</h2>${desc ? `<p>${esc(desc)}</p>` : ''}</div>
      ${locked ? '' : `<button type="button" class="icon-btn" data-sheet-close aria-label="${esc(t('act.close'))}">${ic('x')}</button>`}</header>
      <div class="sheet-body">${body}</div>
      ${foot ? `<footer class="sheet-foot">${foot}</footer>` : ''}
    </section>`;
  document.body.appendChild(root);
  document.body.classList.add('noscroll');
  SHEET = { root, locked, onClose, prevFocus: document.activeElement };
  root.addEventListener('click', e => {
    if (!locked && (e.target.closest('[data-sheet-close]') || e.target.hasAttribute('data-sheet-dim'))) closeSheet();
  });
  const first = root.querySelector('input,select,textarea,button:not([data-sheet-close])');
  setTimeout(() => (first || root.querySelector('.sheet')).focus?.(), 40);
  if (onOpen) onOpen(root);
  return root;
}
export function closeSheet(silent) {
  if (!SHEET) return;
  const s = SHEET; SHEET = null;
  s.root.remove(); document.body.classList.remove('noscroll');
  try { s.prevFocus && s.prevFocus.focus && s.prevFocus.focus(); } catch (e) {}
  if (!silent && s.onClose) s.onClose();
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && SHEET && !SHEET.locked) closeSheet(); });

/* ---------- small building blocks ---------- */
export const chip = (text, tone = '') => `<span class="chip ${tone}">${esc(text)}</span>`;
export const empty = (title, desc = '', icon = 'info') => `<div class="empty">${ic(icon)}<b>${esc(title)}</b>${desc ? `<span>${esc(desc)}</span>` : ''}</div>`;
export function setBusy(btn, busy, label) {
  if (!btn) return;
  if (busy) { btn.dataset.label = btn.innerHTML; btn.disabled = true; if (label) btn.textContent = label; }
  else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
}
