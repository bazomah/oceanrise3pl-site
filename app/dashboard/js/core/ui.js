/* ================= ui: icons · components · modal · forms · toast · cmdk ================= */
Object.assign(ICONS, {
  'search': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  'anchor': '<path d="M12 22V8M5 12H2a10 10 0 0 0 20 0h-3"/><circle cx="12" cy="5" r="3"/>',
  'waves': '<path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
  'edit': '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  'trash': '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  'trophy': '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-1.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98 1.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  'send': '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  'reply': '<path d="M9 17 4 12l5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  'forward': '<path d="m15 17 5-5-5-5"/><path d="M4 18v-2a4 4 0 0 1 4-4h12"/>',
  'mail': '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'ship': '<path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 .6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.94 5.34 2.81 7.76"/><path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/><path d="M12 10v4M12 2v3"/>',
  'sparkles': '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>',
  'database': '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
  'palette': '<circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.67 1.5-1.5 0-.4-.15-.74-.39-1.04-.23-.29-.38-.63-.38-1.04 0-.83.67-1.5 1.5-1.5H16c3.31 0 6-2.69 6-6 0-4.96-4.48-9-10-9Z"/>',
  'inbox': '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  'link': '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  'check-lg': '<path pathLength="1" d="M20 6 9 17l-5-5"/>'
});
const ic = (n, c = '') => `<span class="ic ${c}" data-i="${n}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg></span>`;

const chip = (txt, tone = '') => `<span class="chip ${tone}">${esc(txt)}</span>`;
function expChip(date) {
  const d = daysUntil(date);
  if (d === null) return chip(t('exp.none'));
  if (d < 0) return chip(t('exp.expired', { n: -d }), 'bad');
  if (d <= 30) return chip(t('exp.left', { n: d }), 'warn');
  return chip(t('exp.valid', { n: d }), 'ok');
}
const expTone = d => (d === null ? 'var(--neu)' : d < 0 ? 'var(--bad)' : d <= 30 ? 'var(--warn)' : 'var(--ok)');
function btn(act, label, o = {}) {
  const data = Object.entries(o.data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ');
  return `<button type="button" class="btn ${o.cls || ''}" data-act="${act}" ${data} ${o.title ? `title="${esc(o.title)}"` : ''}>${o.icon ? ic(o.icon) : ''}${label ? `<span>${esc(label)}</span>` : ''}</button>`;
}
function phead(title, desc, actions = '') {
  return `<div class="phead"><div><h1>${title}</h1>${desc ? `<p>${esc(desc)}</p>` : ''}</div><div class="acts">${actions}</div></div>`;
}
function tabsBar(page, list) {
  const cur = UI.tab[page] || list[0][0];
  return `<div class="tabs">${list.map(([k, label, n]) => `<button class="${cur === k ? 'on' : ''}" data-act="tab" data-page="${page}" data-tab="${k}">${esc(label)}${n !== undefined ? `<span class="n">${n}</span>` : ''}</button>`).join('')}</div>`;
}
function searchBox(page, ph) {
  return `<div class="search">${ic('search')}<input class="in" id="q-${page}" data-search="${page}" placeholder="${esc(ph)}" value="${esc(UI.q[page] || '')}" autocomplete="off"></div>`;
}
/* a request matches by its number (REQ-0005 or just 5), the employee number, the name, the title or the date */
function reqMatch(r, raw) {
  const q = String(raw || '').trim().toLowerCase(); if (!q) return true;
  const e = r.empId ? emp(r.empId) : null, u = r.createdBy ? DB.users.find(z => z.id === r.createdBy) : null;
  if (/^\d+$/.test(q) && Number(String(r.id).replace(/\D/g, '')) === Number(q)) return true;
  return [r.id, r.empId, u && u.empId, r.from, e && e.name, reqTitle(r), r.date].filter(Boolean).join(' ').toLowerCase().includes(q);
}
function dateRange(page) {
  const d = UI.dr[page] || {};
  return `<div class="drange"><label><span>${esc(t('af.from'))}</span><input type="date" class="in" data-drange="${page}" data-k="from" value="${esc(d.from || '')}" max="${esc(d.to || '')}"></label><label><span>${esc(t('af.to'))}</span><input type="date" class="in" data-drange="${page}" data-k="to" value="${esc(d.to || '')}" min="${esc(d.from || '')}"></label>${d.from || d.to ? `<button class="iconbtn sm" data-act="clearRange" data-page="${page}" title="${esc(t('af.clearDates'))}" aria-label="${esc(t('af.clearDates'))}">${ic('x')}</button>` : ''}</div>`;
}
const matchQ = (page, ...fields) => { const q = (UI.q[page] || '').trim().toLowerCase(); return !q || fields.join(' ').toLowerCase().includes(q); };

function ring(p, label, color, dark = true) {
  const has = p !== null && p !== undefined;
  const pct = has ? clamp(p, 0, 1) : 0;
  return `<div class="gauge"><div class="ring"><svg viewBox="0 0 110 110"><circle class="tr" cx="55" cy="55" r="46"/>${has ? `<circle class="vl" cx="55" cy="55" r="46" style="--p:${pct};--c:${color}"/>` : `<circle class="empty" cx="55" cy="55" r="46"/>`}</svg><b>${has ? `<span data-count="${Math.round(p * 100)}">${Math.round(p * 100)}</span><small>%</small>` : '—'}</b></div><span>${esc(label)}</span></div>`;
}
function emptyState(title, text, action = '') {
  return `<div class="empty"><svg viewBox="0 0 260 150" aria-hidden="true">
    <defs><linearGradient id="eg${Math.random().toString(36).slice(2, 6)}" x1="0" x2="1"><stop offset="0" stop-color="#2ee6d6"/><stop offset="1" stop-color="#4d8dff"/></linearGradient></defs>
    <circle class="sun" cx="196" cy="38" r="20" fill="#ffc65c" opacity=".85"/>
    <g class="boat"><path d="M92 82h80l-12 24H106z" fill="#4d8dff"/><path d="M130 82V34l34 40h-34z" fill="#2ee6d6"/><path d="M126 82V46L98 82z" fill="#9b7bff" opacity=".9"/><path d="M130 34v-9" stroke="#8ba3bd" stroke-width="2.5" stroke-linecap="round"/><path d="M130 25l12 4-12 4z" fill="#ff7a6b"/></g>
    <g class="ew1"><path d="M0 112c20 0 20-9 40-9s20 9 40 9 20-9 40-9 20 9 40 9 20-9 40-9 20 9 40 9 20-9 40-9 20 9 40 9v38H0z" fill="#2ee6d6" opacity=".25"/></g>
    <g class="ew2"><path d="M0 124c20 0 20-8 40-8s20 8 40 8 20-8 40-8 20 8 40 8 20-8 40-8 20 8 40 8 20-8 40-8 20 8 40 8v26H0z" fill="#4d8dff" opacity=".35"/></g>
  </svg><h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`;
}
const card = (inner, cls = '') => `<section class="card glass spot ${cls}">${inner}</section>`;
const chead = (title, sub = '', right = '') => `<div class="chead"><div><h3>${esc(title)}</h3>${sub ? `<small>${esc(sub)}</small>` : ''}</div>${right}</div>`;

/* ---------- toast ---------- */
function toast(msg, tone = 'ok') {
  const root = $('#toasts'); if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast ' + tone;
  el.innerHTML = `${ic(tone === 'ok' ? 'circle-check' : tone === 'warn' ? 'alert' : 'alert')}<span>${esc(msg)}</span>`;
  root.appendChild(el);
  while (root.children.length > 3) root.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 420); }, 3600);
}

/* ---------- forms ---------- */
const isLetter = c => /\p{L}/u.test(c), isDigit = c => /[0-9]/.test(c);
function splitPlate(p) { const ch = [...String(p || '').replace(/\s/g, '')]; return { l: ch.filter(isLetter).slice(0, 3), n: ch.filter(isDigit).slice(0, 4) }; }
function plateHTML(p) { const s = splitPlate(p); const c = (a, k) => Array.from({ length: k }, (_, i) => `<b>${esc(a[i] || '·')}</b>`).join(''); return `<span class="plate7" dir="ltr">${c(s.l, 3)}<i></i>${c(s.n, 4)}</span>`; }
function formHTML(fields) {
  return `<div class="fg">${fields.map(f => {
    if (f.section) return `<div class="fsec" ${f.for ? `data-for="${f.for.join(',')}"` : ''}>${f.icon ? `<span class="orb ${f.tone || 't-cy'}">${ic(f.icon)}</span>` : ''}<div><b>${esc(f.section)}</b>${f.desc ? `<small>${esc(f.desc)}</small>` : ''}</div></div>`;
    const v = f.value ?? '';
    const lab = `<label for="f-${f.id}">${esc(f.label)}${f.req ? '<i>*</i>' : ''}</label>`;
    let inp;
    if (f.type === 'files') inp = `<div class="filepick" id="f-${f.id}"><button type="button" class="btn sm" data-act="fpPick" data-id="${f.id}">${ic('paperclip')}${esc(t('file.choose'))}</button><span class="hint">${esc(f.hint || t('file.hint', { n: fileMaxMB() }))}</span><input type="file" multiple hidden accept="${FILE_ACCEPT}" data-fp="${f.id}"><div class="fplist" id="fl-${f.id}"></div></div>`;
    else if (f.type === 'plate') { const sp = splitPlate(v); const cell = (k, i) => `<input class="pc ${k}" maxlength="1" autocomplete="off" autocapitalize="characters" value="${esc((sp[k][i]) || '')}" aria-label="${k === 'l' ? t('veh.plateLetters') : t('veh.plateDigits')} ${i + 1}">`; inp = `<div class="platebox" id="f-${f.id}" dir="ltr">${[0, 1, 2].map(i => cell('l', i)).join('')}<i class="pdiv"></i>${[0, 1, 2, 3].map(i => cell('n', i)).join('')}</div>`; }
    else if (f.type === 'select') inp = `<select class="in" id="f-${f.id}">${f.opts.map(([val, lb]) => `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(lb)}</option>`).join('')}</select>`;
    else if (f.type === 'textarea') inp = `<textarea class="in" id="f-${f.id}" ${f.max ? `maxlength="${f.max}" data-count="${f.max}"` : ''} placeholder="${esc(f.ph || '')}">${esc(v)}</textarea>`;
    else inp = `<input class="in" id="f-${f.id}" type="${f.type || 'text'}" value="${esc(v)}" placeholder="${esc(f.ph || '')}" ${f.max ? `maxlength="${f.max}" data-count="${f.max}"` : ''} ${f.min !== undefined ? `min="${f.min}"` : ''} autocomplete="off">`;
    const extra = f.type === 'files' ? '' : f.max ? `<div class="count" id="c-${f.id}">${String(v).length} / ${f.max}</div>` : f.hint ? `<div class="hint">${esc(f.hint)}</div>` : '';
    return `<div class="fld ${f.wide ? 'wide' : ''}" ${f.for ? `data-for="${f.for.join(',')}"` : ''}>${lab}${inp}${extra}</div>`;
  }).join('')}</div>`;
}
function readForm(fields) {
  const vals = {}; let ok = true;
  fields.forEach(f => {
    if (f.section) return;
    const el = $('#f-' + f.id); if (!el) return;
    const row = el.closest('[data-for]');
    if (row && row.hidden) { vals[f.id] = f.type === 'files' ? [] : ''; return; }
    if (f.type === 'files') {
      const items = (FILEBOX[f.id] || []).map(file => ({ file, kind: f.kind || 'attach' }));
      vals[f.id] = items; el.classList.remove('err'); if (f.req && !items.length) { el.classList.add('err'); ok = false; }
      return;
    }
    if (f.type === 'plate') {
      const l = $$('.pc.l', el).map(i => i.value.trim()), n = $$('.pc.n', el).map(i => i.value.trim());
      const full = l.every(Boolean) && n.every(Boolean);
      vals[f.id] = full ? l.join('') + ' ' + n.join('') : '';
      el.classList.remove('err'); if (f.req && !full) { el.classList.add('err'); ok = false; }
      return;
    }
    const v = el.value.trim();
    vals[f.id] = v;
    el.classList.remove('err');
    if (f.req && !v) { el.classList.add('err'); ok = false; }
  });
  return ok ? vals : null;
}

/* ---------- modal ---------- */
let MODAL = null;
function openModal(cfg) {
  MODAL = cfg; FILEBOX = {};
  const root = $('#modalRoot');
  const hasForm = cfg.fields || cfg.onSubmit;
  root.innerHTML = `<div class="mback" id="mback"><form class="modal ${cfg.size || ''}" id="mform" novalidate role="dialog" aria-modal="true">
    <div class="mhead"><div><h3>${esc(cfg.title)}</h3>${cfg.desc ? `<p>${esc(cfg.desc)}</p>` : ''}</div>${cfg.locked ? '' : `<button type="button" class="iconbtn" data-act="closeModal" aria-label="${esc(t('act.close'))}">${ic('x')}</button>`}</div>
    <div class="mbody">${cfg.pre || ''}${cfg.fields ? formHTML(cfg.fields) : ''}${cfg.body || ''}</div>
    <div class="mfoot">${cfg.extraFoot || ''}${cfg.noCancel ? '' : `<button type="button" class="btn" data-act="closeModal">${esc(cfg.cancel || t('act.cancel'))}</button>`}${hasForm && !cfg.noSubmit ? `<button type="submit" class="btn ${cfg.danger ? 'bad' : 'pri'}">${esc(cfg.submit || t('act.save'))}</button>` : ''}</div>
  </form></div>`;
  const form = $('#mform');
  gateActs(root);
  form.onsubmit = e => {
    e.preventDefault();
    let vals = {};
    if (cfg.fields) { vals = readForm(cfg.fields); if (!vals) { toast(t('err.required'), 'warn'); return; } }
    const res = cfg.onSubmit ? cfg.onSubmit(vals) : true;
    if (typeof res === 'string') { toast(res, 'warn'); return; }
    if (res !== false) closeModal();
  };
  $$('[data-count]', form).forEach(el => { if (el.tagName !== 'BUTTON') el.dispatchEvent(new Event('input')); });
  setTimeout(() => { const f = $('.in', form); if (f && cfg.fields) f.focus(); }, 80);
  cfg.onOpen?.(form);
}
function closeModal() { $('#modalRoot').innerHTML = ''; MODAL = null; FILEBOX = {}; }
/* deleting needs full access and a reason; the reason is saved first so the server can record it */
function delWithReason(text, pick, apply) {
  openModal({ title: t('act.delete'), desc: text, size: 'sm', submit: t('act.delete'), danger: true, fields: [{ id: 'reason', label: t('del.reason'), type: 'textarea', req: true, wide: true, max: 200 }],
    onSubmit: v => { const items = pick(); items.forEach(o => (o._delReason = v.reason)); (async () => { if (SRV.on) { save(); await flush(); if (items.some(o => !o._delReason)) return; } apply(); save(); toast(t('toast.deleted'), 'warn'); render(); })(); return true; } });
}
function confirmBox({ title, text, ok, danger = true, onOk }) {
  openModal({ title, size: 'sm', body: `<p style="margin:0;color:var(--ink2)">${esc(text)}</p>`, submit: ok || t('act.confirm'), danger, onSubmit: () => { onOk(); return true; } });
}

/* ---------- command palette ---------- */
let CMD = { items: [], sel: 0 };
function cmdItems() {
  const items = [];
  PAGES.filter(canView).forEach(p => items.push({ g: t('cmd.pages'), icon: PAGE_ICON[p], label: t('page.' + p), kw: DICT.en['page.' + p] + ' ' + DICT.ar['page.' + p], run: () => go(p) }));
  const A = [];
  if (canEdit('people')) A.push(['user', 'cmd.addEmp', () => A_.addEmp()]);
  if (canEdit('fleet')) A.push(['truck', 'cmd.addVeh', () => A_.addVeh()], ['wrench', 'cmd.newMaint', () => A_.newMaint()]);
  if (canEdit('licenses')) A.push(['shield', 'cmd.addLic', () => A_.addLic()]);
  if (canView('approvals') || canView('portal')) A.push(['send', 'cmd.newReq', () => A_.newReq()]);
  A.push([THEME === 'dark' ? 'sun' : 'moon', 'cmd.theme', () => A_.theme()], ['globe', 'cmd.lang', () => A_.lang()]);
  A.forEach(([i, k, run]) => items.push({ g: t('cmd.actions'), icon: i, label: t(k), kw: DICT.en[k] + ' ' + DICT.ar[k], run }));
  return items;
}
function openCmdk() {
  const root = $('#cmdRoot');
  root.innerHTML = `<div class="mback" id="cback"><div class="cmd glass"><div class="ci">${ic('search')}<input id="cin" placeholder="${esc(t('cmd.ph'))}" autocomplete="off"><kbd>ESC</kbd></div><div class="cl" id="clist"></div></div></div>`;
  CMD.all = cmdItems(); CMD.sel = 0; renderCmd('');
  const i = $('#cin'); i.focus();
  i.oninput = () => { CMD.sel = 0; renderCmd(i.value); };
  i.onkeydown = e => {
    if (e.key === 'ArrowDown') { CMD.sel = Math.min(CMD.items.length - 1, CMD.sel + 1); paintCmd(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { CMD.sel = Math.max(0, CMD.sel - 1); paintCmd(); e.preventDefault(); }
    else if (e.key === 'Enter') { runCmd(CMD.sel); e.preventDefault(); }
  };
}
function renderCmd(q) {
  q = q.trim().toLowerCase();
  CMD.items = CMD.all.filter(i => !q || (i.label + ' ' + i.kw).toLowerCase().includes(q));
  const list = $('#clist');
  if (!CMD.items.length) { list.innerHTML = `<div class="none">${esc(t('cmd.none'))}</div>`; return; }
  let g = '', html = '';
  CMD.items.forEach((it, idx) => {
    if (it.g !== g) { g = it.g; html += `<div class="grp">${esc(g)}</div>`; }
    html += `<button class="it" data-cmd="${idx}">${ic(it.icon)}<span>${esc(it.label)}</span>${idx === 0 ? '<kbd>↵</kbd>' : ''}</button>`;
  });
  list.innerHTML = html; paintCmd();
}
function paintCmd() { $$('#clist .it').forEach((b, i) => b.classList.toggle('sel', i === CMD.sel)); $('#clist .sel')?.scrollIntoView({ block: 'nearest' }); }
function runCmd(i) { const it = CMD.items[i]; if (!it) return; closeCmdk(); setTimeout(it.run, 50); }
function closeCmdk() { $('#cmdRoot').innerHTML = ''; }
