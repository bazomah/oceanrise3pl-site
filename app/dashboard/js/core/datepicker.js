/* ---------- date picker: one calendar for every date field, on every device ----------
   The phone and tablet pickers can open on a month far from the field's date. Every <input type="date">
   in the dashboard is made read-only and opens this calendar instead, on the field's date, or on today. */
const DP = { el: null, box: null, y: 0, m: 0, sel: '', min: '', max: '' };
const dpIso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const dpOk = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
function dpTag(root) {
  (root.querySelectorAll ? root : document).querySelectorAll('input[type="date"]:not([data-dp])').forEach(el => {
    el.dataset.dp = '1'; el.readOnly = true; el.setAttribute('inputmode', 'none'); el.setAttribute('aria-haspopup', 'dialog');
  });
}
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches && n.matches('input[type="date"]')) dpTag(n.parentNode || document); else if (n.querySelector && n.querySelector('input[type="date"]')) dpTag(n); } })
  .observe(document.documentElement, { childList: true, subtree: true });
dpTag(document);
function dpOpen(el) {
  if (el.disabled) return;
  dpClose();
  const v = dpOk(el.value) ? el.value : '';
  const base = v || (dpOk(el.max) && today() > el.max ? el.max : dpOk(el.min) && today() < el.min ? el.min : today());
  Object.assign(DP, { el, sel: v, min: dpOk(el.min) ? el.min : '', max: dpOk(el.max) ? el.max : '', y: +base.slice(0, 4), m: +base.slice(5, 7) - 1 });
  const box = DP.box = document.createElement('div');
  box.id = 'dp'; box.className = 'dp'; box.setAttribute('role', 'dialog'); box.dir = LANG === 'ar' ? 'rtl' : 'ltr';
  document.body.appendChild(box);
  dpPaint(); dpPlace();
  const f = box.querySelector('.dpd.sel') || box.querySelector('.dpd.today') || box.querySelector('.dpd:not([disabled])'); if (f) f.focus({ preventScroll: true });
}
function dpClose(back) {
  if (!DP.box) return;
  DP.box.remove(); DP.box = null;
  if (back && DP.el) try { DP.el.focus({ preventScroll: true }); } catch (e) {}
  DP.el = null;
}
function dpPaint() {
  const { y, m } = DP, box = DP.box; if (!box) return;
  const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate(), td = today();
  const wk = [0, 1, 2, 3, 4, 5, 6].map(i => new Intl.DateTimeFormat(locale(), { weekday: 'narrow' }).format(new Date(2026, 10, 29 + i)));
  const mo = [...Array(12).keys()].map(i => [i, new Intl.DateTimeFormat(locale(), { month: 'long' }).format(new Date(2026, i, 1))]);
  const y0 = DP.min ? +DP.min.slice(0, 4) : Math.min(y, +td.slice(0, 4)) - 80, y1 = DP.max ? +DP.max.slice(0, 4) : Math.max(y, +td.slice(0, 4)) + 30;
  const years = []; for (let i = y1; i >= y0; i--) years.push(i);
  const out = d => (DP.min && d < DP.min) || (DP.max && d > DP.max);
  let cells = ''; for (let i = 0; i < first; i++) cells += '<span></span>';
  for (let d = 1; d <= days; d++) { const iso = dpIso(y, m, d); cells += `<button type="button" class="dpd${iso === DP.sel ? ' sel' : ''}${iso === td ? ' today' : ''}" data-d="${iso}" ${out(iso) ? 'disabled' : ''} tabindex="-1">${new Intl.NumberFormat(locale()).format(d)}</button>`; }
  const prevOk = !DP.min || dpIso(y, m, 1) > DP.min, nextOk = !DP.max || dpIso(y, m, days) < DP.max;
  box.innerHTML = `<div class="dph"><button type="button" class="dpn" data-dpn="-1" aria-label="${esc(t('dp.prev'))}" ${prevOk ? '' : 'disabled'}><span class="${LANG === 'ar' ? '' : 'dpflip'}">${ic('chevron-right')}</span></button>
    <select class="dps" data-dps="m" aria-label="${esc(t('dp.month'))}">${mo.map(([i, n]) => `<option value="${i}" ${i === m ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
    <select class="dps" data-dps="y" aria-label="${esc(t('dp.year'))}">${years.map(i => `<option value="${i}" ${i === y ? 'selected' : ''}>${i}</option>`).join('')}</select>
    <button type="button" class="dpn" data-dpn="1" aria-label="${esc(t('dp.next'))}" ${nextOk ? '' : 'disabled'}><span class="${LANG === 'ar' ? 'dpflip' : ''}">${ic('chevron-right')}</span></button></div>
    <div class="dpw">${wk.map(x => `<span>${esc(x)}</span>`).join('')}</div><div class="dpg">${cells}</div>
    <div class="dpf"><button type="button" class="btn sm" data-dpx="clear">${esc(t('dp.clear'))}</button><button type="button" class="btn sm pri" data-dpx="today" ${out(td) ? 'disabled' : ''}>${esc(t('dp.today'))}</button></div>`;
}
function dpPlace() {
  const box = DP.box, el = DP.el; if (!box || !el) return;
  if (window.innerWidth < 560) { box.classList.add('sheet'); box.style.cssText = ''; return; }
  box.classList.remove('sheet');
  const r = el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, gap = 8;
  let top = r.bottom + gap; if (top + h > window.innerHeight - 8 && r.top - gap - h > 8) top = r.top - gap - h;
  top = Math.max(8, Math.min(top, window.innerHeight - h - 8));
  let left = LANG === 'ar' ? r.right - w : r.left; left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
  box.style.top = top + 'px'; box.style.left = left + 'px';
}
function dpPick(v) {
  const el = DP.el; if (!el) return;
  el.value = v;
  el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  dpClose(true);
}
function dpMove(k) { const d = new Date(DP.y, DP.m + k, 1); DP.y = d.getFullYear(); DP.m = d.getMonth(); dpPaint(); }
document.addEventListener('click', e => {
  const el = e.target.closest && e.target.closest('input[data-dp]');
  if (el) { e.preventDefault(); if (DP.el === el && DP.box) dpClose(); else dpOpen(el); return; }
  if (!DP.box) return;
  if (!DP.box.contains(e.target)) { dpClose(); return; }
  const n = e.target.closest('[data-dpn]'); if (n && !n.disabled) { dpMove(+n.dataset.dpn); return; }
  const d = e.target.closest('.dpd'); if (d && !d.disabled) { dpPick(d.dataset.d); return; }
  const x = e.target.closest('[data-dpx]'); if (x && !x.disabled) dpPick(x.dataset.dpx === 'today' ? today() : '');
}, true);
document.addEventListener('change', e => {
  const sl = e.target.closest && e.target.closest('[data-dps]'); if (!sl || !DP.box) return;
  if (sl.dataset.dps === 'm') DP.m = +sl.value; else DP.y = +sl.value;
  dpPaint();
});
document.addEventListener('keydown', e => {
  const el = e.target.closest && e.target.closest('input[data-dp]');
  if (el && !DP.box && ['Enter', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); dpOpen(el); return; }
  if (el && !DP.box && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); DP.el = el; dpPick(''); return; }
  if (!DP.box) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dpClose(true); return; }
  if (e.key === 'Tab' && !DP.box.contains(e.target)) { dpClose(); return; }
  const d = e.target.closest && e.target.closest('.dpd'); if (!d) return;
  const step = { ArrowLeft: LANG === 'ar' ? 1 : -1, ArrowRight: LANG === 'ar' ? -1 : 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
  if (step) {
    e.preventDefault();
    const nd = new Date(pdate(d.dataset.d).getTime() + step * 864e5), iso = dpIso(nd.getFullYear(), nd.getMonth(), nd.getDate());
    if (nd.getMonth() !== DP.m || nd.getFullYear() !== DP.y) { DP.y = nd.getFullYear(); DP.m = nd.getMonth(); dpPaint(); }
    const b = DP.box.querySelector(`.dpd[data-d="${iso}"]`); if (b) b.focus();
  } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!d.disabled) dpPick(d.dataset.d); }
}, true);
window.addEventListener('resize', () => DP.box && dpPlace());
document.addEventListener('scroll', e => { if (DP.box && !DP.box.contains(e.target)) dpPlace(); }, true);
