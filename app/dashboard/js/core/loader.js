/* ================= lazy module loader (Batch D) =================
   Defers heavy feature modules (mod-corr.js 109 KB, mod-att.js 44 KB, print-pdf.js 23 KB)
   until after first paint or first user click, keeping initial boot fast on mobile & desktop. */
const OR_LAZY = (() => {
  const m = $('meta[name="or-lazy"]');
  const out = {};
  if (!m) return out;
  for (const part of String(m.getAttribute('content') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
})();
const LAZY_P = {};
function loadMod(key) {
  if (LAZY_P[key]) return LAZY_P[key];
  const url = OR_LAZY[key];
  if (!url) return Promise.resolve();
  LAZY_P[key] = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = url;
    s.onload = () => res();
    s.onerror = e => { delete LAZY_P[key]; rej(e); };
    document.head.appendChild(s);
  });
  return LAZY_P[key];
}
const LAZY_SCHED = {};
function scheduleLazy(key) {
  if (LAZY_P[key] || LAZY_SCHED[key]) return;
  LAZY_SCHED[key] = true;
  const run = () => { loadMod(key).then(() => { if (SRV.me && !SRV.me.must) applyShell(); }, () => { delete LAZY_SCHED[key]; }); };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 1500 });
  else setTimeout(run, 600);
}
const lazyView = key => () => {
  loadMod(key).then(() => { if (UI.page === (key === 'corr' ? 'corr' : 'attendance')) render(); });
  return `<div class="card glass" style="padding:40px;text-align:center"><p class="mut">${esc(t('upd.wait'))}</p></div>`;
};

/* Pre-load stubs (overwritten cleanly once each lazy module executes) */
var canCorr = function () { if (SRV.on && SRV.me && !SRV.me.must) scheduleLazy('corr'); return false; };
var coCount = function () { return 0; };
var zohoResult = function () {
  if (new URLSearchParams(location.search).has('zm')) loadMod('corr').then(() => { if (typeof zohoResult === 'function') zohoResult(); });
};
var canAtt = function () {
  if (SRV.on && SRV.me && !SRV.me.must) scheduleLazy('att');
  return SRV.on && RANK[lvl('attendance')] >= RANK.view;
};
VIEWS.corr = lazyView('corr');
VIEWS.attendance = lazyView('att');
PAGE_ICON.corr = 'letter';
for (const act of ['printReq', 'printMaint', 'pdfReport']) {
  const stub = d => { loadMod('print').then(() => { if (A_[act] && A_[act] !== stub) A_[act](d); }); };
  A_[act] = stub;
}
var printHTML = function _pStub(html) { return loadMod('print').then(() => { if (printHTML !== _pStub) return printHTML(html); }); };

/* ---------- boot ---------- */
(async function boot() {
  if (pref('mini', '0') === '1') $('#rail').classList.add('mini');
  document.body.classList.add('ready');
  if (await bootServer()) return;
  if (!canView(UI.page)) UI.page = firstPage();
  render(true);
})();

A_.closeRail=()=>document.getElementById('rail').classList.remove('open');
