/* ================= OPERATIONS ================= */
function parseCSV(text) {
  const first = text.split(/\r?\n/)[0] || '';
  const delim = [',', ';', '\t'].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  row.push(cur); rows.push(row);
  return rows.filter(r => r.some(c => String(c).trim()));
}
function matrixToOps(m) {
  const isNum = v => v !== '' && v != null && !isNaN(Number(String(v).replace(/,/g, '')));
  const nameRe = /name|courier|rider|driver|employee|agent|اسم|مندوب|سائق|موظف/i, ordRe = /order|count|deliver|total|shipment|parcel|طلب|طرد|عدد|اجمال|إجمال/i;
  let hi = m.findIndex(r => r.some(c => c !== '' && c != null && !isNum(c)));
  const head = hi >= 0 ? m[hi].map(x => String(x ?? '')) : [];
  const data = m.slice(hi + 1);
  let nc = head.findIndex(h => nameRe.test(h)), oc = head.findIndex(h => ordRe.test(h));
  if (nc < 0) nc = 0;
  if (oc < 0 || oc === nc) { const w = Math.max(...m.map(r => r.length)); oc = -1; for (let c = w - 1; c >= 0; c--) if (c !== nc && data.some(r => isNum(r[c]))) { oc = c; break; } }
  if (oc < 0) return [];
  const map = new Map();
  data.forEach(r => { const n = String(r[nc] ?? '').trim(); const o = Number(String(r[oc] ?? '').replace(/,/g, '')); if (n && !isNaN(o)) map.set(n, (map.get(n) || 0) + o); });
  return [...map].map(([name, orders]) => ({ name, orders })).sort((a, b) => b.orders - a.orders);
}
/* SheetJS 0.20.3 from the vendor's CDN, pinned by hash (0.18.5 had CVE-2023-30533 and CVE-2024-22363) */
const XLSX_SRC = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
const XLSX_SRI = 'sha384-EnyY0/GSHQGSxSgMwaIPzSESbqoOLSexfnSMN2AP+39Ckmn92stwABZynq1JyzdT';
// read values only: no formulas, no HTML, no styles, at most 20,000 rows
const XLSX_OPTS = { cellFormula: false, cellHTML: false, cellStyles: false, cellNF: false, sheetRows: 20001 };
function loadXLSX() {
  return new Promise((res, rej) => {
    if (window.XLSX && window.XLSX.version === '0.20.3') return res(window.XLSX);
    const s = document.createElement('script'); s.src = XLSX_SRC; s.integrity = XLSX_SRI; s.crossOrigin = 'anonymous'; s.referrerPolicy = 'no-referrer';
    s.onload = () => res(window.XLSX); s.onerror = rej; document.head.appendChild(s);
  });
}
/* upload checks: extension, size, name, and the first bytes of the file must match its type */
const BAD_EXT = /\.(exe|bat|cmd|com|sh|ps1|psm1|dll|msi|scr|vbs|vbe|jse?|wsf|jar|apk|app|hta|html?|xhtml|svg|php|py|pl|rb|lnk|iso|reg)$/i;
const SIG = { zip: [0x50, 0x4b, 0x03, 0x04], ole: [0xd0, 0xcf, 0x11, 0xe0], pdf: [0x25, 0x50, 0x44, 0x46], png: [0x89, 0x50, 0x4e, 0x47], jpg: [0xff, 0xd8, 0xff], gif: [0x47, 0x49, 0x46, 0x38] };
const EXT_SIG = { xlsx: 'zip', docx: 'zip', xls: 'ole', doc: 'ole', pdf: 'pdf', png: 'png', jpg: 'jpg', jpeg: 'jpg', gif: 'gif', webp: 'webp', heic: 'ftyp', heif: 'ftyp', csv: 'text', txt: 'text' };
const EXT_MIME = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xls: 'application/vnd.ms-excel', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword', pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', csv: 'text/csv', txt: 'text/plain' };
const extOf = n => (String(n).toLowerCase().match(/\.([a-z0-9]{1,5})$/) || [])[1] || '';
async function checkFile(file, allowed, maxMB) {
  const name = String(file.name || ''), ext = extOf(name);
  if (!name || name.length > 200 || /[\u0000-\u001f<>:"|?*\\/]/.test(name)) return 'file.badName';
  if (BAD_EXT.test(name) || !allowed.includes(ext)) return 'file.badType';
  if (!file.size) return 'file.empty';
  if (file.size > maxMB * 1048576) return 'file.tooBigX';
  // a browser-reported type that clearly belongs to another kind of file
  if (file.type && /^(application\/(x-msdownload|x-sh|x-bat|javascript|x-javascript)|text\/(html|javascript)|image\/svg)/i.test(file.type)) return 'file.badType';
  const head = new Uint8Array(await file.slice(0, 512).arrayBuffer());
  const starts = sig => sig.every((b, i) => head[i] === b);
  const want = EXT_SIG[ext];
  const ok = want === 'text' ? !head.includes(0) && !(head[0] === 0x4d && head[1] === 0x5a) && !/^\s*<(!doctype|html|script|svg)/i.test(new TextDecoder().decode(head))
    : want === 'webp' ? starts([0x52, 0x49, 0x46, 0x46]) && String.fromCharCode(...head.slice(8, 12)) === 'WEBP'
    : want === 'ftyp' ? String.fromCharCode(...head.slice(4, 8)) === 'ftyp'
    : starts(SIG[want]);
  return ok ? null : 'file.badContent';
}
async function handleOpsFile(file) {
  if (!file) return;
  try {
    let matrix;
    if (/\.(xlsx|xls)$/i.test(file.name)) {
      const X = await loadXLSX(); const wb = X.read(await file.arrayBuffer(), XLSX_OPTS);
      matrix = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
    } else matrix = parseCSV(await file.text());
    const rows = matrixToOps(matrix);
    if (!rows.length) { toast(t('ops.parseFail'), 'warn'); return; }
    DB.ops = { file: file.name, at: today(), rows }; save(); toast(t('ops.loaded', { n: rows.length })); render();
  } catch (e) { toast(t('ops.readFail'), 'bad'); }
}
A_.pickOps = () => $('#opsfile')?.click();
A_.opsTemplate = () => downloadCSV('oceanrise-orders-template.csv', [[t('ops.colName'), t('ops.colOrders')]]);
A_.clearOps = () => confirmBox({ title: t('ops.clear'), text: t('ops.clearConfirm'), ok: t('ops.clear'), onOk: () => { DB.ops = null; save(); render(); } });
A_.editTarget = () => openModal({ title: t('ops.target'), desc: t('ops.targetDesc'), size: 'sm', submit: t('act.save'), fields: [{ id: 'n', label: t('ops.targetLabel'), type: 'number', min: 1, req: true, value: DB.target, wide: true }], onSubmit: v => { DB.target = Math.max(1, Number(v.n)); save(); toast(t('toast.saved')); render(); } });
function pgOps() {
  const ed = canEdit('ops'); const o = DB.ops; const tg = DB.target;
  const hidden = `<input type="file" id="opsfile" hidden accept=".csv,.txt,.xlsx,.xls">`;
  const act = (ed ? btn('pickOps', o ? t('ops.replace') : t('ops.upload'), { cls: 'pri', icon: 'upload' }) : '') + (ed ? btn('editTarget', `${t('ops.target')}: ${nf(tg)}`, { icon: 'target' }) : `<span class="chip info nodot">${ic('target')} ${esc(t('ops.target'))}: ${nf(tg)}</span>`) + hidden;
  if (!o && !ed) return `<div class="pg">${phead(t('page.ops'), t('ops.descView'), act)}${card(emptyState(t('ops.noneYetT'), t('ops.noneYetD')))}</div>`;
  if (!o) return `<div class="pg">${phead(t('page.ops'), t('ops.desc'), act)}<div class="drop" id="dropzone"><span class="orb t-gr">${ic('upload')}</span><h3>${esc(t('ops.dropT'))}</h3><p>${esc(t('ops.dropD'))}</p><div class="acts" style="justify-content:center">${ed ? btn('pickOps', t('ops.choose'), { cls: 'pri', icon: 'upload' }) : ''}${btn('opsTemplate', t('ops.template'), { icon: 'download' })}</div></div></div>`;
  const rows = o.rows; const total = rows.reduce((s, r) => s + r.orders, 0); const avg = total / (tg * rows.length);
  const top3 = rows.slice(0, 3);
  const order = [top3[1], top3[0], top3[2]].filter(Boolean);
  const pods = { 0: ['t-sa', 190, 1], 1: ['t-cy', 150, 2], 2: ['t-vi', 120, 3] };
  const rankOf = r => rows.indexOf(r);
  const podium = `<div class="podium">${order.map(r => { const k = rankOf(r); const [tone, h, n] = pods[k]; return `<div class="pod">${avatar(r.name)}<b title="${esc(r.name)}">${esc(r.name)}</b><small>${nf(r.orders)}</small><div class="col ${tone}" style="--h:${h}px">${n}</div></div>`; }).join('')}</div>`;
  return `<div class="pg">${phead(t('page.ops'), t('ops.desc'), act)}
    <div class="grid g4 stag">${[['t-cy', 'users', 'ops.couriers', rows.length, o.file], ['t-bl', 'package', 'ops.total', total, fmtDate(o.at)], ['t-vi', 'target', 'ops.avg', Math.round(avg * 100) + '%', t('ops.vsTarget', { n: nf(tg) })], ['t-sa', 'trophy', 'ops.top', rows[0].name, `${nf(rows[0].orders)} ${t('ops.orders')}`]].map(([tone, i, k, v, foot]) => `<div class="card glass spot kpi ${tone}"><div class="top"><span>${esc(t(k))}</span><span class="orb">${ic(i)}</span></div><div class="num" ${typeof v === 'number' ? `data-count="${v}"` : ''} style="${typeof v === 'string' && v.length > 6 && !/%$/.test(v) ? 'font-size:26px;margin:24px 0 10px' : ''}">${typeof v === 'number' ? nf(v) : esc(v)}</div><div class="foot">${esc(foot)}</div></div>`).join('')}</div>
    <div class="mt">${card(chead(t('ops.podium'), t('ops.podiumSub')) + podium)}</div>
    <div class="mt">${card(chead(t('ops.rank'), t('ops.rankSub'), ed ? btn('clearOps', t('ops.clear'), { cls: 'sm bad', icon: 'trash' }) : '') + `<div class="tw"><table><thead><tr><th>#</th><th>${esc(t('ops.courier'))}</th><th>${esc(t('ops.orders'))}</th><th style="width:34%">${esc(t('ops.achieve'))}</th><th>${esc(t('docs.status'))}</th></tr></thead><tbody>${rows.map((r, i) => { const p = r.orders / tg; return `<tr><td class="mut">${i + 1}</td><td><div class="person">${avatar(r.name)}<b>${esc(r.name)}</b></div></td><td><b>${nf(r.orders)}</b></td><td><div class="dbar" style="grid-template-columns:1fr 52px"><div class="bar"><i style="--w:${clamp(p * 100, 3, 100)};--bc:${p >= 1 ? 'var(--ok)' : p >= .7 ? 'var(--warn)' : 'var(--bad)'}"></i></div><b style="color:var(--ink)">${Math.round(p * 100)}%</b></div></td><td>${chip(t(p >= 1 ? 'ops.hit' : p >= .7 ? 'ops.near' : 'ops.low'), p >= 1 ? 'ok' : p >= .7 ? 'warn' : 'bad')}</td></tr>`; }).join('')}</tbody></table></div>`)}</div></div>`;
}

/* ================= REMAINING CUSTODY / PARTS FUNDS ================= */
const FUND_TYPES = ['custody_maint', 'parts'];
function fundReqs(m) { return linkedReqs(m).filter(r => FUND_TYPES.includes(r.type) && r.status === 'approved'); }
function fundIssued(m) { return fundReqs(m).reduce((s, r) => s + Number(r.amount || 0), 0); }
function fundHolder(m) {
  const r = fundReqs(m).filter(z => z.empId || z.holderName).pop();
  if (r) { const e = r.empId ? emp(r.empId) : null; return { empId: r.empId || '', name: e ? e.name : (r.holderName || '') }; }
  const u = m.assignedTo ? DB.users.find(z => z.id === m.assignedTo) : null;
  if (u) { const e = u.empId ? emp(u.empId) : null; return { empId: u.empId || '', userId: u.id, name: e ? e.name : userName(u) }; }
  return { empId: '', name: m.assignedName || '' };
}
function calcSettle(m, spent) {
  const issued = fundIssued(m), diff = Math.round((issued - spent) * 100) / 100;
  if (!issued || !diff) return null;
  const h = fundHolder(m);
  return { issued, spent, amount: Math.abs(diff), dir: diff > 0 ? 'return' : 'reimburse', empId: h.empId, userId: h.userId || '', holder: h.name, status: 'due', at: today() };
}
const dueSettles = () => DB.maint.filter(m => m.settle && m.settle.status === 'due');
const openSettles = () => DB.maint.filter(m => m.settle && ['due', 'sent'].includes(m.settle.status));
const heldBy = (e, u) => openSettles().filter(m => m.settle.dir === 'return' && ((e && m.settle.empId === e.id) || (u && m.settle.userId === u.id)));
const heldTotal = () => openSettles().filter(m => m.settle.dir === 'return').reduce((s, m) => s + m.settle.amount, 0);

function settleKV(m) {
  const s = m.settle; if (!s) return '';
  const rows = [[t('cs.issued'), SAR(s.issued)], [t('cs.spent'), SAR(s.spent)], [t(s.dir === 'return' ? 'cs.left' : 'cs.over'), SAR(s.amount)], [t('cs.holder'), s.holder || '—'], [t('req.status'), t('cs.st.' + s.status)]];
  if (s.status !== 'due') rows.push([t('cs.method'), mLabel(s.method)], [t('req.date'), fmtDate(s.settledAt || s.sentAt)]);
  if (s.voucher) rows.push([t('fin.voucherNo'), s.voucher.no]);
  if (s.note) rows.push([t('req.note'), s.note]);
  return `<h4 style="margin:22px 0 2px">${esc(t('cs.title'))}</h4>` + rows.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('') + (s.files && s.files.length ? filesHTML(s.files) : '');
}
const settleChip = m => m.settle ? chip(`${t(m.settle.dir === 'return' ? 'cs.left' : 'cs.over')}: ${SAR(m.settle.amount)}`, m.settle.status === 'settled' ? 'ok' : 'warn') : '';

/* close order: record any unspent funds on the holder */
A_.maintClose = d => {
  const m0 = DB.maint.find(z => z.id === d.id), issued = fundIssued(m0), h = fundHolder(m0);
  openModal({
    title: t('mnt.close'), desc: t('mnt.closeDesc'), submit: t('mnt.close'),
    pre: issued ? `<div class="note" style="margin:0 0 14px">${ic('wallet')}<div>${esc(t('cs.closeHint', { a: SAR(issued), h: h.name || t('cs.noHolder') }))}</div></div>` : '',
    fields: [{ id: 'note', label: t('mnt.note'), type: 'textarea', wide: true }, { id: 'invNo', label: t('mnt.invNo') }, { id: 'invAmount', label: `${t('mnt.invAmount')} (${t('sar')})`, type: 'number', min: 0, value: m0.cost || '' }, { id: 'files', label: t('mnt.invoice'), type: 'files', kind: 'invoice', wide: true, hint: t('mnt.invHint') }],
    onSubmit: x => withFiles(x.files, 'mnt', saved => {
      const m = DB.maint.find(z => z.id === d.id);
      Object.assign(m, { status: 'closed', closed: today(), note: x.note });
      if (x.invNo || x.invAmount || saved.length) { m.invoice = { no: x.invNo, amount: Number(x.invAmount) || 0, files: saved }; if (!m.cost && m.invoice.amount) m.cost = m.invoice.amount; }
      const spent = Number((m.invoice && m.invoice.amount) || m.cost || 0), st = calcSettle(m, spent);
      if (st) m.settle = st; else delete m.settle;
      const v = veh(m.vehicleId); if (v) { v.lastMaintenance = today(); if (!DB.maint.some(z => z.vehicleId === v.id && ['open', 'purchased'].includes(z.status))) v.status = 'ready'; (v.log = v.log || []).push({ date: today(), text: t('log.maint', { i: m.issue }) }); }
      save(); closeModal(); toast(st && st.dir === 'return' ? t('cs.toastLeft', { n: SAR(st.amount), h: st.holder || '' }) : t('toast.maintClosed')); render();
      if (finSrv()) flush().then(() => pull(true));   /* the database works out the settlement itself */
    })
  });
};
function heldCard(list) {
  return card(chead(t('cs.mine'), t('cs.mineSub')) + `<div class="list">${list.map(m => `<div class="kv"><span>${esc(m.id)} · ${esc(m.issue)}</span><b>${esc(SAR(m.settle.amount))} ${chip(t('cs.st.due'), 'warn')}</b></div>`).join('')}<div class="kv"><span>${esc(t('print.total'))}</span><b>${esc(SAR(list.reduce((s, m) => s + m.settle.amount, 0)))}</b></div></div>`);
}

/* ================= HUNGERSTATION DATA, RATES & ENTITLEMENT ================= */
const HS_COLS = [
  ['name', /name|courier|rider|driver|employee|agent|اسم|مندوب|سائق|موظف/i],
  ['empNo', /(courier|rider|employee|driver|staff)?\s*(id|no\.?|number)\b|رقم|معرف|كود/i],
  ['cancel', /cancel|reject|إلغاء|الغاء|ملغ|مرفوض/i],
  ['late', /late|delay|تأخر|متأخر/i],
  ['accept', /accept|قبول/i],
  ['rating', /rating|rate\b|score|stars?|تقييم|التقييم|تقيم/i],
  ['prod', /productiv|utili[sz]ation|per\s*hour|إنتاجي|انتاجي|إنتاجية|انتاجية/i],
  ['shifts', /shift|شفت|شفتات|وردي|ورديات|دوام/i],
  ['hours', /hours?|ساعات|ساعة|duration/i],
  ['km', /distance|\bkm\b|kilomet|مسافة|المسافة|كيلو|كم\b/i],
  ['notes', /note|remark|comment|feedback|ملاحظ|تعليق|ملحوظ/i],
  ['orders', /order|deliver|complet|count|total|طلب|طرد|توصيل|عدد|اجمال|إجمال/i]
];
const HS_NUM = ['orders', 'km', 'shifts', 'hours', 'rating', 'accept', 'cancel', 'late', 'prod'];
const hsNum = v => { const n = Number(String(v ?? '').replace(/[,%\s]/g, '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))); return isNaN(n) || v === '' || v == null ? null : n; };
const normName = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

function matrixToOps(m) {
  const isNum = v => hsNum(v) !== null;
  let hi = m.findIndex(r => r.filter(c => c !== '' && c != null).length >= 2 && r.some(c => c !== '' && c != null && !isNum(c)));
  if (hi < 0) return [];
  const head = m[hi].map(x => String(x ?? '').trim()), data = m.slice(hi + 1);
  const col = {}, used = new Set();
  HS_COLS.forEach(([k, re]) => { const i = head.findIndex((h, j) => !used.has(j) && h && re.test(h)); if (i >= 0) { col[k] = i; used.add(i); } });
  if (col.name === undefined) { col.name = 0; used.add(0); }
  if (col.orders === undefined) {
    const w = Math.max(...m.map(r => r.length));
    for (let c = w - 1; c >= 0; c--) if (!used.has(c) && data.some(r => isNum(r[c]))) { col.orders = c; break; }
  }
  if (col.orders === undefined) return [];
  const map = new Map();
  data.forEach(r => {
    const name = String(r[col.name] ?? '').trim(); if (!name) return;
    const o = hsNum(r[col.orders]); if (o === null) return;
    const row = { name }; if (col.empNo !== undefined) row.empNo = String(r[col.empNo] ?? '').trim();
    HS_NUM.forEach(k => { if (col[k] !== undefined) { const v = hsNum(r[col[k]]); if (v !== null) row[k] = v; } });
    if (col.notes !== undefined && String(r[col.notes] ?? '').trim()) row.notes = String(r[col.notes]).trim();
    const key = normName(row.empNo || name), prev = map.get(key);
    if (!prev) { row._n = 1; map.set(key, row); return; }
    HS_NUM.forEach(k => { if (row[k] === undefined) return; if (['rating', 'accept', 'prod'].includes(k)) prev[k] = ((prev[k] ?? row[k]) * prev._n + row[k]) / (prev._n + 1); else prev[k] = (prev[k] || 0) + row[k]; });
    prev._n++; if (row.notes) prev.notes = [prev.notes, row.notes].filter(Boolean).join(' · ');
  });
  const out = [...map.values()].map(r => {
    delete r._n;
    const e = DB.employees.find(z => (r.empNo && z.id === r.empNo) || normName(z.name) === normName(r.name)); if (e) r.empId = e.id;
    return r;
  }).sort((a, b) => b.orders - a.orders);
  out.cols = Object.keys(col);
  return out;
}
async function handleOpsFile(file) {
  if (!file) return;
  try {
    let matrix;
    if (/\.(xlsx|xls)$/i.test(file.name)) {
      const X = await loadXLSX(); const wb = X.read(await file.arrayBuffer(), XLSX_OPTS);
      matrix = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
    } else matrix = parseCSV(await file.text());
    const rows = matrixToOps(matrix);
    if (!rows.length) { toast(t('ops.parseFail'), 'warn'); return; }
    DB.ops = { file: file.name, at: today(), rows, cols: rows.cols }; save(); toast(t('ops.loaded', { n: rows.length })); render();
  } catch (e) { toast(t('ops.readFail'), 'bad'); }
}
A_.opsTemplate = () => downloadCSV('oceanrise-hungerstation-template.csv', [[t('hs.name'), t('hs.empNo'), t('hs.orders'), t('hs.km'), t('hs.shifts'), t('hs.hours'), t('hs.rating'), t('hs.notes')]]);

/* ---------- money ---------- */
const SEGS = ['A', 'B', 'C', 'D', 'F'];
const RATE_DEF = { order: 8, km: 1.15, vat: 15, segA: 2.75, segB: 2.25, segC: 1.75, segD: 1.25, segF: 0 };
const rates = () => Object.assign({}, RATE_DEF, DB.rates || {});
/* quality bonus for the company, per completed order, by the courier's HungerStation segment */
const segRate = s => (SEGS.includes(s) ? Number(rates()['seg' + s]) || 0 : 0);
const r2 = n => Math.round(n * 100) / 100;
function entOf(r) {
  const k = rates(), o = r2((r.orders || 0) * k.order), d = r2((r.km || 0) * k.km), b = r2((r.orders || 0) * segRate(r.segment)), sub = r2(o + d + b), vat = r2(sub * k.vat / 100);
  return { orders: o, km: d, bonus: b, sub, vat, total: r2(sub + vat) };
}
const entTotals = () => (OPS()?.rows || []).reduce((a, r) => { const e = entOf(r); ['orders', 'km', 'bonus', 'sub', 'vat', 'total'].forEach(k => a[k] = r2(a[k] + e[k])); return a; }, { orders: 0, km: 0, bonus: 0, sub: 0, vat: 0, total: 0 });
/* the entitlement from HungerStation is for the CEO only */
const MONEY_ROLES = ['ceo', 'finance_manager', 'accountant', 'cashier'];
const seesEntitlement = () => MONEY_ROLES.includes(user().role);
const money = n => nf(r2(n)).replace(/(\.\d)$/, '$10');
const fmtRating = v => (v === undefined ? '—' : v > 5 ? `${Math.round(v * 10) / 10}%` : (Math.round(v * 100) / 100).toFixed(2));
const ratingTone = v => (v === undefined ? 'info' : v > 5 ? (v >= 90 ? 'ok' : v >= 75 ? 'warn' : 'bad') : (v >= 4.5 ? 'ok' : v >= 4 ? 'warn' : 'bad'));
const hsRowOf = e => { const o = OPS(); return e && o ? o.rows.find(r => r.empId === e.id || (!r.rider && normName(r.name) === normName(e.name))) : null; };
const hsProd = r => (r.prod !== undefined ? r.prod : r.hours ? r.orders / r.hours : r.shifts ? r.orders / r.shifts : undefined);
const hsProdLabel = r => (r.prod !== undefined || r.hours ? t('hs.perHour') : t('hs.perShift'));

A_.editRates = () => openModal({
  title: t('fin.rates'), desc: t('fin.ratesDesc'), size: 'sm', submit: t('act.save'),
  fields: [{ id: 'order', label: `${t('fin.rateOrder')} (${t('sar')})`, type: 'number', min: 0, step: '0.01', req: true, value: rates().order, wide: true }, { id: 'km', label: `${t('fin.rateKm')} (${t('sar')})`, type: 'number', min: 0, step: '0.01', req: true, value: rates().km, wide: true }, { id: 'vat', label: `${t('fin.vat')} %`, type: 'number', min: 0, step: '0.01', req: true, value: rates().vat, wide: true },
    { section: t('fin.segSec'), desc: t('fin.segSecD'), icon: 'star', tone: 't-sa' },
    ...SEGS.map(g => ({ id: 'seg' + g, label: `${t('fin.rateSeg', { s: g })} (${t('sar')})`, type: 'number', min: 0, step: '0.01', req: true, value: rates()['seg' + g] }))],
  onSubmit: v => { DB.rates = { order: Number(v.order), km: Number(v.km), vat: Number(v.vat), ...Object.fromEntries(SEGS.map(g => ['seg' + g, Number(v['seg' + g])])) }; save(); closeModal(); toast(t('toast.saved')); render(); }
});

A_.courierDetail = d => {
  const r = (OPS()?.rows || [])[Number(d.i)]; if (!r) return;
  const p = hsProd(r), e = entOf(r), kv = [[t('hs.orders'), nf(r.orders)], [t('hs.km'), r.km !== undefined ? nf(r2(r.km)) : '—'], [t('hs.shifts'), r.shifts !== undefined ? nf(r.shifts) : '—'], [t('hs.hours'), r.hours !== undefined ? nf(r2(r.hours)) : '—'], [t('hs.rating'), fmtRating(r.rating)], [t('hs.productivity') + (p !== undefined ? ` (${hsProdLabel(r)})` : ''), p !== undefined ? nf(r2(p)) : '—']];
  ['accept', 'cancel', 'late'].forEach(k => { if (r[k] !== undefined) kv.push([t('hs.' + k), nf(r2(r[k]))]); });
  if (seesEntitlement()) kv.push([t('fin.entOrders'), SAR(money(e.orders))], [t('fin.entKm'), SAR(money(e.km))], [t('fin.entSub'), SAR(money(e.sub))], [t('fin.entTotal'), SAR(money(e.total))]);
  openModal({ title: r.name, desc: t('ops.hsDetail'), size: 'lg', body: kv.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('') + (r.notes ? `<h4 style="margin:20px 0 4px">${esc(t('hs.notes'))}</h4><div class="box" style="white-space:pre-line">${esc(r.notes)}</div>` : '') });
};

function hsKpis(rows, tg) {
  const sum = k => rows.reduce((s, r) => s + (r[k] || 0), 0), has = k => rows.some(r => r[k] !== undefined);
  const rr = rows.filter(r => r.rating !== undefined), avgRating = rr.length ? rr.reduce((s, r) => s + r.rating, 0) / rr.length : undefined;
  const total = sum('orders'), ach = Math.round(total / (tg * rows.length) * 100);
  const list = [['t-cy', 'users', t('ops.couriers'), nf(rows.length), OPS().file], ['t-bl', 'package', t('ops.total'), nf(total), fmtDate(OPS().at)]];
  if (has('km')) list.push(['t-vi', 'map-pin', t('hs.km'), nf(r2(sum('km'))), t('hs.kmFoot')]);
  if (has('shifts')) list.push(['t-co', 'clock', t('hs.shifts'), nf(sum('shifts')), t('hs.shiftsFoot', { n: r2(total / (sum('shifts') || 1)) })]);
  if (avgRating !== undefined) list.push(['t-sa', 'star', t('hs.avgRating'), fmtRating(avgRating), t('hs.ratedN', { n: rr.length })]);
  list.push(['t-gr', 'target', t('ops.avg'), ach + '%', t('ops.vsTarget', { n: nf(tg) })]);
  if (seesEntitlement()) { const x = entTotals(); list.push(['t-sa', 'wallet', t('fin.entTitle'), money(x.sub), `${t('fin.inclVat')}: ${money(x.total)}`]); }
  return `<div class="grid g4 stag">${list.map(([tone, i, k, v, foot]) => `<div class="card glass spot kpi ${tone}"><div class="top"><span>${esc(k)}</span><span class="orb">${ic(i)}</span></div><div class="num">${esc(v)}</div><div class="foot">${esc(foot)}</div></div>`).join('')}</div>`;
}

function pgOps() {
  const ed = canEdit('ops'); const o = OPS(); const tg = DB.target;
  if ((o && o.hs) || hsHas() || SRV.on) return pgOpsHS();
  const hidden = `<input type="file" id="opsfile" hidden multiple accept=".csv,.txt,.xlsx,.xls">`;
  const act = (ed ? btn('pickOps', o ? t('ops.replace') : t('ops.upload'), { cls: 'pri', icon: 'upload' }) : '') + (ed ? btn('editTarget', `${t('ops.target')}: ${nf(tg)}`, { icon: 'target' }) : `<span class="chip info nodot">${ic('target')} ${esc(t('ops.target'))}: ${nf(tg)}</span>`) + (seesEntitlement() ? btn('editRates', t('fin.rates'), { icon: 'receipt' }) : '') + pushBtns() + hidden;
  if (!o && !ed) return `<div class="pg">${phead(t('page.ops'), t('ops.descView'), act)}${card(emptyState(t('ops.noneYetT'), t('ops.noneYetD')))}</div>`;
  if (!o) return `<div class="pg">${phead(t('page.ops'), t('ops.desc'), act)}<div class="drop" id="dropzone"><span class="orb t-gr">${ic('upload')}</span><h3>${esc(t('ops.dropT'))}</h3><p>${esc(t('ops.dropD'))}</p><div class="acts" style="justify-content:center">${ed ? btn('pickOps', t('ops.choose'), { cls: 'pri', icon: 'upload' }) : ''}${btn('opsTemplate', t('ops.template'), { icon: 'download' })}</div></div></div>`;
  const rows = o.rows; const top3 = rows.slice(0, 3);
  const order = [top3[1], top3[0], top3[2]].filter(Boolean);
  const pods = { 0: ['t-sa', 190, 1], 1: ['t-cy', 150, 2], 2: ['t-vi', 120, 3] };
  const podium = `<div class="podium">${order.map(r => { const k = rows.indexOf(r); const [tone, h, n] = pods[k]; return `<div class="pod">${avatar(r.name)}<b title="${esc(r.name)}">${esc(r.name)}</b><small>${nf(r.orders)}</small><div class="col ${tone}" style="--h:${h}px">${n}</div></div>`; }).join('')}</div>`;
  const has = k => rows.some(r => r[k] !== undefined), ent = seesEntitlement();
  const list = rows.map((r, i) => [r, i]).filter(([r]) => matchQ('ops', r.name, r.empNo, r.notes));
  const detected = (o.cols || []).filter(k => k !== 'name').map(k => t('hs.' + k)).join(' · ');
  const th = k => `<th>${esc(k)}</th>`;
  return `<div class="pg">${phead(t('page.ops'), t('ops.desc'), act)}
    ${hsKpis(rows, tg)}
    <div class="mt">${card(chead(t('ops.podium'), t('ops.podiumSub')) + podium)}</div>
    <div class="mt">${card(chead(t('ops.rank'), t('ops.rankSub'), ed ? btn('clearOps', t('ops.clear'), { cls: 'sm bad', icon: 'trash' }) : '') + `<div class="toolbar" style="margin:0 0 12px">${searchBox('ops', t('ops.search'))}</div>${detected ? `<div class="mut sm" style="margin:0 0 10px">${esc(t('hs.detected'))}: ${esc(detected)}</div>` : ''}<div class="tw"><table><thead><tr><th>#</th>${th(t('ops.courier'))}${th(t('ops.orders'))}${has('km') ? th(t('hs.km')) : ''}${has('shifts') ? th(t('hs.shifts')) : ''}${has('rating') ? th(t('hs.rating')) : ''}${has('prod') || has('hours') || has('shifts') ? th(t('hs.productivity')) : ''}${ent ? th(t('fin.entSub')) : ''}<th style="min-width:150px">${esc(t('ops.achieve'))}</th>${has('notes') ? th(t('hs.notes')) : ''}</tr></thead><tbody>${list.map(([r, i]) => { const p = r.orders / tg, pr = hsProd(r); return `<tr class="clk" data-act="courierDetail" data-i="${i}" style="cursor:pointer"><td class="mut">${i + 1}</td><td><div class="person">${avatar(r.name)}<b>${esc(r.name)}</b></div></td><td><b>${nf(r.orders)}</b></td>${has('km') ? `<td>${r.km !== undefined ? nf(r2(r.km)) : '—'}</td>` : ''}${has('shifts') ? `<td>${r.shifts !== undefined ? nf(r.shifts) : '—'}</td>` : ''}${has('rating') ? `<td>${r.rating !== undefined ? chip(fmtRating(r.rating), ratingTone(r.rating)) : '—'}</td>` : ''}${has('prod') || has('hours') || has('shifts') ? `<td>${pr !== undefined ? nf(r2(pr)) : '—'}</td>` : ''}${ent ? `<td>${esc(money(entOf(r).sub))}</td>` : ''}<td><div class="dbar" style="grid-template-columns:1fr 52px"><div class="bar"><i style="--w:${clamp(p * 100, 3, 100)};--bc:${p >= 1 ? 'var(--ok)' : p >= .7 ? 'var(--warn)' : 'var(--bad)'}"></i></div><b style="color:var(--ink)">${Math.round(p * 100)}%</b></div></td>${has('notes') ? `<td class="sm" style="max-width:220px">${esc((r.notes || '—').slice(0, 70))}</td>` : ''}</tr>`; }).join('')}</tbody></table></div>`)}</div></div>`;
}

/* courier performance on the employee profile and in the portal */
function hsCard(e) {
  const r = hsRowOf(e); if (!r) return '';
  if (r.rider) {
    const kv = [[t('hsr.completed'), n2(r.completed)], [t('hsr.notified'), n2(r.notified)], [t('hsr.declined'), n2(r.declined)], [t('hs.accept'), r.accept !== undefined ? r.accept + '%' : '—'], [t('hsr.workH'), n2(r.actual_h)], [t('hsr.lostH'), n2(r.lost_h)], [t('hsr.breakH'), n2(r.break_h)], [t('hsr.kmTotal'), n2(r.km_total)], [t('hsr.wallet'), r.wallet !== undefined ? money(r.wallet) : '—'], [t('hsr.seg'), r.segment || '—'], [t('ops.achieve'), Math.round(r.orders / DB.target * 100) + '%']];
    return card(chead(t('hs.mine'), `${t('hs.brand')} · ${OPS().file}`, btn('hsRider', t('hsr.dailyBtn'), { cls: 'sm', icon: 'calendar', data: { r: r.rider } })) + `<div class="list">${kv.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}${r.notes ? `<div class="kv"><span>${esc(t('hs.notes'))}</span><b style="white-space:pre-line">${esc(r.notes)}</b></div>` : ''}</div>`);
  }
  const p = hsProd(r), kv = [[t('hs.orders'), nf(r.orders)]];
  if (r.km !== undefined) kv.push([t('hs.km'), nf(r2(r.km))]);
  if (r.shifts !== undefined) kv.push([t('hs.shifts'), nf(r.shifts)]);
  if (r.rating !== undefined) kv.push([t('hs.rating'), fmtRating(r.rating)]);
  if (p !== undefined) kv.push([t('hs.productivity'), nf(r2(p))]);
  return card(chead(t('hs.mine'), `${t('hs.mineSub')} · ${fmtDate(OPS().at)}`) + `<div class="list">${kv.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}${r.notes ? `<div class="kv"><span>${esc(t('hs.notes'))}</span><b style="white-space:pre-line">${esc(r.notes)}</b></div>` : ''}</div>`);
}

/* exports */
EXPORTS.ops = () => OPS()?.hs ? [[t('ops.courier'), t('hsr.riderNo'), t('hs.empNo'), t('hsr.notified'), t('hsr.completed'), t('hsr.declined'), t('hs.accept'), t('hsr.plannedH'), t('hsr.workH'), t('hsr.lostH'), t('hsr.breakH'), t('hsr.kmTotal'), ...(seesEntitlement() ? [t('hsr.kmPay')] : []), t('hsr.wallet'), t('hsr.seg'), t('ops.achieve'), t('hs.notes'), ...(seesEntitlement() ? [t('fin.entOrders'), t('fin.entKm'), t('fin.entBonus'), t('fin.entSub')] : [])], ...OPS().rows.map(r => { const e = entOf(r); return [r.name, r.rider, r.empNo, r.notified, r.completed, r.declined, r.accept, r2(r.planned_h || 0), r2(r.actual_h || 0), r2(r.lost_h || 0), r2(r.break_h || 0), r2(r.km_total || 0), ...(seesEntitlement() ? [r2(r.km_pay || 0)] : []), r.wallet, r.segment, `${r.dayPct !== undefined ? Math.round(r.dayPct * 100) + '%' : '—'} / ${r.monPct !== undefined ? Math.round(r.monPct * 100) + '%' : '—'}`, r.notes, ...(seesEntitlement() ? [e.orders, e.km, e.bonus, e.sub] : [])]; })] : [[t('ops.courier'), t('hs.empNo'), t('ops.orders'), t('hs.km'), t('hs.shifts'), t('hs.hours'), t('hs.rating'), t('ops.achieve'), t('hs.notes'), ...(seesEntitlement() ? [t('fin.entOrders'), t('fin.entKm'), t('fin.entSub')] : [])], ...(OPS()?.rows || []).map(r => { const e = entOf(r); return [r.name, r.empNo, r.orders, r.km, r.shifts, r.hours, r.rating, Math.round(r.orders / DB.target * 100) + '%', r.notes, ...(seesEntitlement() ? [e.orders, e.km, e.sub] : [])]; })];
EXPORTS.entitlement = () => seesEntitlement() ? [[t('ops.courier'), t('ops.orders'), t('hs.km'), t('hsr.seg'), t('fin.entOrders'), t('fin.entKm'), t('fin.entBonus'), t('fin.entSub'), t('fin.vat'), t('fin.entTotal')], ...(OPS()?.rows || []).map(r => { const e = entOf(r); return [r.name, r.orders, r2(r.km || 0), r.segment || '', e.orders, e.km, e.bonus, e.sub, e.vat, e.total]; })] : [[]];

function hsKV(e) {
  const r = hsRowOf(e); if (!r) return '';
  const kv = [[t('hs.orders'), nf(r.orders)]]; if (r.rating !== undefined) kv.push([t('hs.rating'), fmtRating(r.rating)]); if (r.km !== undefined) kv.push([t('hs.km'), nf(r2(r.km))]); if (r.shifts !== undefined) kv.push([t('hs.shifts'), nf(r.shifts)]);
  return kv.map(([k, v]) => `<div class="kv"><span>${esc(t('hs.brand') + ' · ' + k)}</span><b>${esc(v)}</b></div>`).join('');
}

/* ================= HungerStation daily reports, kept as history =================
   Each upload adds its days to the record; uploading a day again replaces only that day.
   The operations page adds everything up over the chosen date range. */
const HS = { key: '', data: null, meta: null, busy: false, rev: 0, view: null, vkey: '' };
const HS_LOCAL = 'oceanrise.hs';
const hsLocal = () => { try { return JSON.parse(localStorage.getItem(HS_LOCAL) || '[]'); } catch (e) { return []; } };
const HS_ALIAS = { riderid: 'rider_id', rider_number: 'rider_id', rider_no: 'rider_id', rider_code: 'rider_id' };
const hsKeyOf = h => { const k = String(h ?? '').replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''); return HS_ALIAS[k] || k; };
const HS_MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const yday = () => iso(new Date(Date.now() - 864e5));
function hsDate(v) {
  const mk = (y, mo, d) => (y > 2000 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${y}-${pad(mo)}-${pad(d)}` : null);
  if (typeof v === 'number' && v > 40000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5); return mk(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }
  const s = String(v ?? '').trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return mk(+m[1], +m[2], +m[3]);
  if ((m = s.match(/^([A-Za-z]{3})[A-Za-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/))) return mk(+m[3], HS_MON[m[1].toLowerCase()], +m[2]);
  if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[A-Za-z]*\.?,?\s+(\d{4})$/))) return mk(+m[3], HS_MON[m[2].toLowerCase()], +m[1]);
  if ((m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/))) return mk(+m[3], +m[2], +m[1]);
  return null;
}
/* which of the five portal reports a file is, from its column names */
const hsKindOf = keys => (keys.includes('current_wallet') ? 'wallet' : keys.includes('payable_km') ? 'distance'
  : keys.includes('required_action') || keys.includes('required_action_ar') ? 'actions'
  : keys.includes('final_delivery_quality_score') || keys.includes('segment') ? 'quality'
  : keys.includes('notified_deliveries') || keys.includes('lost_hours') ? 'perf' : null);
function hsParse(m) {
  const hi = m.findIndex(r => (r || []).some(c => hsKeyOf(c) === 'rider_id')); if (hi < 0) return null;
  const keys = m[hi].map(hsKeyOf), kind = hsKindOf(keys); if (!kind) return null;
  const ri = keys.indexOf('rider_id'), di = keys.findIndex(k => ['created_date', 'activity_date', 'date', 'report_date'].includes(k));
  const rows = [];
  m.slice(hi + 1).forEach(r => {
    if (!r) return;
    const rid = String(r[ri] ?? '').trim().replace(/\.0+$/, ''); if (!/^\d{1,15}$/.test(rid)) return;
    const data = {};
    keys.forEach((k, j) => {
      if (!k || j === ri || j === di) return; let v = r[j]; if (v === '' || v == null) return;
      if (typeof v === 'string') { v = v.trim(); if (!v) return; if (/^-?\d+(\.\d+)?(e-?\d+)?$/i.test(v)) v = Number(v); }
      if (typeof v === 'number') { if (!isFinite(v)) return; v = Math.round(v * 1e4) / 1e4; } else v = String(v).slice(0, 300);
      data[k] = v;
    });
    const k = kind === 'actions' ? String(data.issue || data.issue_ar || '').slice(0, 200) : kind === 'wallet' ? '' : String(data.contract_name || '').slice(0, 200);
    rows.push({ d: di >= 0 ? hsDate(r[di]) : null, r: rid, k, data });
  });
  return rows.length ? { kind, rows } : null;
}
async function readMatrix(file) {
  if (/\.(xlsx|xls)$/i.test(file.name)) { const X = await loadXLSX(); const wb = X.read(await file.arrayBuffer(), XLSX_OPTS); return X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' }); }
  return parseCSV(await file.text());
}
/* a date written in the file name, e.g. Riders_Performance_2026-11-15.csv, 15-11-2026, Nov 15 2026 */
function hsNameDate(name) {
  const n = String(name || '').replace(/\.[a-z0-9]+$/i, ''); let m;
  if ((m = n.match(/(20\d\d)[-_.](\d{1,2})[-_.](\d{1,2})/))) return hsDate(`${m[1]}-${m[2]}-${m[3]}`);
  if ((m = n.match(/(\d{1,2})[-_.](\d{1,2})[-_.](20\d\d)/))) return hsDate(`${m[1]}/${m[2]}/${m[3]}`);
  if ((m = n.match(/([A-Za-z]{3})[A-Za-z]*[\s_-]+(\d{1,2})[\s_,-]+(20\d\d)/))) return hsDate(`${m[1]} ${m[2]}, ${m[3]}`);
  if ((m = n.match(/(\d{1,2})[\s_-]+([A-Za-z]{3})[A-Za-z]*[\s_-]+(20\d\d)/))) return hsDate(`${m[1]} ${m[2]} ${m[3]}`);
  return null;
}
const HS_ORDER = ['perf', 'quality', 'wallet', 'distance', 'actions'];
async function handleOpsFiles(picked) {
  if (!canEdit('ops')) { toast(t('sync.denied'), 'bad'); return; }
  const files = [...(picked || [])]; if (!files.length) return;
  const got = [], other = [], refused = [];
  for (const f of files) {
    const bad = await checkFile(f, ['csv', 'txt', 'xlsx', 'xls'], 10);
    if (bad) { refused.push(`${String(f.name).slice(0, 60)}: ${t(bad, { n: 10 })}`); continue; }
    try { const p = hsParse(await readMatrix(f)); if (p) got.push({ name: f.name, fdate: hsNameDate(f.name), ...p }); else other.push(f); } catch (e) { other.push(f); }
  }
  if (refused.length) toast(t('file.refused', { f: refused.join(' · ') }), 'bad');
  if (!got.length) { if (other.length === 1 && files.length === 1) return handleOpsFile(other[0]); if (!refused.length) toast(t('hsr.none'), 'warn'); return; }
  got.sort((a, b) => HS_ORDER.indexOf(a.kind) - HS_ORDER.indexOf(b.kind) || String(a.fdate || '').localeCompare(String(b.fdate || '')) || a.name.localeCompare(b.name));
  const dated = got.flatMap(g => g.rows.map(r => r.d).filter(Boolean)).sort();
  const def = dated.length ? dated[dated.length - 1] : yday();
  const undated = got.map((g, i) => [g, i]).filter(([g]) => g.rows.some(r => !r.d));
  const have = new Set(got.map(g => g.kind));
  const check = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">${HS_ORDER.map(k => chip(`${have.has(k) ? '✓' : '—'} ${t('hsr.k.' + k)}`, have.has(k) ? 'ok' : 'warn')).join('')}</div>`;
  const info = got.map(g => {
    const ds = [...new Set(g.rows.map(r => r.d).filter(Boolean))].sort();
    const when = ds.length ? ' · ' + (ds.length > 1 ? `${fmtDate(ds[0])} – ${fmtDate(ds[ds.length - 1])}` : fmtDate(ds[0])) : '';
    return `<div class="kv"><span>${chip(t('hsr.k.' + g.kind), 'info')} <small class="mut">${esc(g.name)}</small></span><b>${esc(t('hsr.rowsN', { n: nf(g.rows.length) }) + when)}</b></div>`;
  }).join('') + (other.length ? `<div class="mut sm" style="margin-top:8px">${esc(t('hsr.skipped', { f: other.map(f => f.name).join(' · ') }))}</div>` : '');
  openModal({
    title: t('hsr.importT'), desc: t('hsr.importD'), size: 'md', submit: t('hsr.importGo'),
    pre: `${check}<div class="list" style="margin-bottom:14px">${info}</div>`,
    fields: undated.map(([g, i]) => ({ id: 'd' + i, label: `${t('hsr.repDateOf')} ${t('hsr.k.' + g.kind)} · ${g.name}`, type: 'date', req: true, value: g.fdate || def, wide: true, hint: g.fdate ? t('hsr.fromName') : t('hsr.repDateHint') })),
    onSubmit: v => {
      for (const [, i] of undated) { const d = v['d' + i]; if (!d) return t('err.required'); if (d > today()) return t('hsr.future'); got[i].date = d; }
      hsImport(got, def); return true;
    }
  });
}
async function hsImport(got, date) {
  const by = {};
  got.forEach(g => g.rows.forEach(r => (by[g.kind] = by[g.kind] || []).push({ d: r.d || g.date || date, r: r.r, k: r.k, data: r.data })));
  let n = 0, bad = 0;
  for (const [kind, rows] of Object.entries(by)) {
    if (SRV.on) {
      const x = await sb.rpc('hs_import', { p_kind: kind, p_rows: rows });
      if (x.error) { bad++; console.warn('hs_import', x.error); } else n += x.data || 0;
    } else {
      const ds = new Set(rows.map(r => r.d)), keep = hsLocal().filter(x => !(x.kind === kind && ds.has(x.d))), seen = new Map();
      rows.forEach(r => seen.set([r.d, r.r, r.k].join('|'), { kind, ...r }));
      try { localStorage.setItem(HS_LOCAL, JSON.stringify(keep.concat([...seen.values()]))); n += seen.size; } catch (e) { bad++; }
    }
  }
  if (bad) toast(t('hsr.fail'), 'bad');
  if (n) toast(t('hsr.done', { n: nf(n) }));
  const ds = Object.values(by).flat().map(r => r.d).sort(), last = ds[ds.length - 1], r = hsRange();
  if (last && (last < r.from || last > r.to)) UI.dr.ops = { from: last.slice(0, 8) + '01', to: last };
  HS.rev++; HS.key = ''; render();
}

/* ---------- date range ---------- */
function hsPresetRange(p) {
  const y = yday(), d = pdate(y);
  if (p === 'yday') return { from: y, to: y };
  if (p === '7') return { from: iso(new Date(d.getTime() - 6 * 864e5)), to: y };
  if (p === 'prev') { const a = new Date(d.getFullYear(), d.getMonth() - 1, 1), b = new Date(d.getFullYear(), d.getMonth(), 0); return { from: iso(a), to: iso(b) }; }
  return { from: y.slice(0, 8) + '01', to: today() };
}
function hsRange() { const d = UI.dr.ops || {}, m = hsPresetRange('month'); const from = d.from || m.from, to = d.to || m.to; return from <= to ? { from, to } : { from: to, to: from }; }
const hsPreset = () => { const r = hsRange(); return ['yday', '7', 'month', 'prev'].find(p => { const x = hsPresetRange(p); return x.from === r.from && x.to === r.to; }) || ''; };
A_.hsRange = d => { UI.dr.ops = hsPresetRange(d.p); render(); };

/* ---------- executive figures: always the current month to date, whatever range the operations page shows ---------- */
const EXEC = { key: '', sum: null, meta: null, busy: false };
/* executive figures run on Riyadh time, not the device clock. HungerStation reports come a day late,
   so the period is the month of yesterday up to yesterday: on the 1st it is the whole previous month. */
const riyadhDay = (back = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() - back * 864e5));
const execRange = () => { const yd = riyadhDay(1); return { from: yd.slice(0, 8) + '01', to: yd }; };
function execEnsure() {
  const r = execRange(), key = [SRV.on ? SRV.stamp : HS.rev, CUR, r.from, r.to, DB.target].join('|');
  if (key === EXEC.key || EXEC.busy) return;
  EXEC.key = key;
  if (!SRV.on) { const all = hsLocal(); EXEC.sum = hsSummaryLocal(all, r.from, r.to); EXEC.meta = hsMetaLocal(all, r.from, r.to, EXEC.sum); return; }
  if (!sb) return;
  EXEC.busy = true;
  const safe = q => q.then(x => (x.error ? null : x.data), () => null);
  Promise.all([safe(sb.rpc('hs_summary', { d1: r.from, d2: r.to })), safe(sb.rpc('hs_ops_meta', { d1: r.from, d2: r.to }))])
    .then(([a, m]) => { EXEC.busy = false; EXEC.sum = a; EXEC.meta = m; setTimeout(render, 0); }, () => { EXEC.busy = false; });
}
/* the same rules as the operations page: month = orders since the 1st ÷ target, day = orders per worked day ÷ (target ÷ 25), averaged over the couriers who worked */
function execPerf() {
  execEnsure();
  const r = execRange(), tg = DB.target, riders = ((EXEC.sum || {}).riders || []);
  const M = new Map((((EXEC.meta || {}).riders) || []).map(m => [m.rider, m]));
  const avg = l => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
  const worked = riders.filter(x => x.days);
  const orders = riders.reduce((a, x) => a + (x.completed ?? x.km_orders ?? 0), 0);
  const mon = avg(riders.map(x => (M.get(x.rider) || {}).mtd ?? x.completed ?? 0).filter(v => v > 0).map(v => (tg ? v / tg : 0)));
  const day = avg(worked.map(x => (x.completed || 0) / x.days).map(v => (tg ? v / (tg / DAY_DIV) : 0)));
  const last = ((EXEC.sum || {}).last || {}).perf || '';
  return { from: r.from, to: r.to, orders, riders: worked.length, monAch: tg ? mon : null, dayAch: tg ? day : null, last, loading: EXEC.busy && !EXEC.sum, has: riders.length > 0 };
}
/* the line under the home-page gauges: which days the performance covers and the newest HungerStation report in it */
const execNote = p => (p.loading ? t('hsr.loading') : !p.has ? t('exec.noHsMonth', { p: periodTxt(p.from, p.to) }) : t('exec.perfLine', { p: periodTxt(p.from, p.to), d: p.last ? fmtDate(p.last) : '—', n: p.riders }));
const periodTxt = (from, to) => t('exec.period', { a: fmtDate(from), b: fmtDate(to) });
const nowTxt = () => t('exec.asOf', { t: new Intl.DateTimeFormat(locale(), { timeZone: 'Asia/Riyadh', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date()) });

/* ---------- the numbers the operations notes asked for ---------- */
const DAY_DIV = 25;          /* the daily target is the monthly target over 25 working days (450 ÷ 25 = 18) */
const CASH_LIMIT = 500;      /* cash a courier may hold before he is told to hand it in (same limit in the database) */
const HDIFF_WARN = 1;        /* hours between the app shift and HungerStation that make a row stand out */
/* the offline copy of hs_ops_meta (no app hours there: shifts live on the server only) */
function hsMetaLocal(all, d1, d2, sum) {
  const ms = d2.slice(0, 8) + '01', R = new Map(), get = id => { let r = R.get(id); if (!r) R.set(id, (r = { rider: id })); return r; };
  const num = (o, k) => (typeof o[k] === 'number' ? o[k] : undefined), QM = new Map();
  all.forEach(x => {
    const g = x.data || {};
    if (x.kind === 'perf' && x.d >= ms && x.d <= d2) { const r = get(x.r); r.mtd = (r.mtd || 0) + (num(g, 'completed_deliveries') || 0); (r._d = r._d || new Set()).add(x.d); }
    if (x.kind === 'quality' && x.d <= d2) { const mon = g.month || x.d.slice(0, 7), key = x.r + '|' + mon, o = QM.get(key); if (!o || x.d > o.at) QM.set(key, { r: x.r, mon, at: x.d, segment: g.segment, dq: num(g, 'final_delivery_quality_score'), ontime: num(g, 'on_time_delivery_score'), gross: num(g, 'gross_orders'), done: num(g, 'completed_orders'), failed: num(g, 'failed_orders_by_rider') }); }
  });
  const byR = new Map(); [...QM.values()].forEach(q => { const l = byR.get(q.r) || []; l.push(q); byR.set(q.r, l); });
  byR.forEach((l, id) => { l.sort((a, b) => (a.at < b.at ? 1 : -1)); const clean = q => Object.fromEntries(Object.entries(q).filter(([k, v]) => v !== undefined && k !== 'r')); const r = get(id); r.q = clean(l[0]); if (l[1]) r.qp = clean(l[1]); });
  const revs = ((sum || {}).riders || []).map(x => [x.rider, entOf({ orders: x.completed ?? x.km_orders ?? 0, km: x.km_pay, segment: x.segment }).sub]).sort((a, b) => b[1] - a[1]);
  revs.forEach(([id, v], i) => { const r = get(id); r.rank = i && v === revs[i - 1][1] ? get(revs[i - 1][0]).rank : i + 1; if (seesEntitlement()) r.rev = v; });
  const riders = [...R.values()].map(r => { if (r._d) r.mdays = r._d.size; delete r._d; return r; });
  const fol = hsFollowLocal();
  const viol = all.filter(x => x.kind === 'actions' && x.d >= d1 && x.d <= d2).map(x => { const g = x.data || {}, f = fol[`${x.r}|${x.d}|${x.k || ''}`]; return Object.assign({ r: x.r, d: x.d, k: x.k || '', i: g.issue_ar || g.issue, a: g.required_action_ar || g.required_action }, f || {}); })
    .sort((a, b) => (!!a.closed - !!b.closed) || (a.d < b.d ? 1 : a.d > b.d ? -1 : a.r < b.r ? -1 : 1));
  return { riders, viol, month_from: ms, money: seesEntitlement() };
}
const HS_FOLLOW = 'oceanrise_hs_follow';
const hsFollowLocal = () => { try { return JSON.parse(localStorage.getItem(HS_FOLLOW) || '{}') || {}; } catch (e) { return {}; } };

/* ---------- loading the totals ---------- */
function hsEnsure() {
  const r = hsRange(), key = [r.from, r.to, SRV.on ? SRV.stamp : HS.rev, CUR].join('|');
  if (key === HS.key || HS.busy) return;
  HS.key = key;
  if (!SRV.on) { HS.data = hsSummaryLocal(hsLocal(), r.from, r.to); HS.meta = hsMetaLocal(hsLocal(), r.from, r.to, HS.data); return; }
  if (!sb) return;
  HS.busy = true;
  const done = (data, meta) => { HS.busy = false; HS.data = data; HS.meta = meta; setTimeout(render, 0); };
  /* the totals, plus the numbers the operations page adds to them (monthly target, revenue rank, quality trend, app hours, violations) */
  const safe = q => q.then(x => (x.error ? null : x.data), () => null);
  Promise.all([safe(sb.rpc('hs_summary', { d1: r.from, d2: r.to })), safe(sb.rpc('hs_ops_meta', { d1: r.from, d2: r.to }))]).then(([a, m]) => done(a, m), () => done(null, null));
}
/* the same totals as the server's hs_summary, for the offline copy */
function hsSummaryLocal(all, d1, d2) {
  const R = new Map(), D = new Map(), last = {};
  all.forEach(x => { if (!last[x.kind] || x.d > last[x.kind]) last[x.kind] = x.d; });
  const num = (o, k) => (typeof o[k] === 'number' ? o[k] : undefined);
  const add = (o, k, v) => { if (v !== undefined) o[k] = (o[k] || 0) + v; };
  const P = { shifts: 'shifts', notified: 'notified_deliveries', completed: 'completed_deliveries', accepted: 'accepted_deliveries', declined: 'declined_deliveries', cancelled: 'cancelled_deliveries', not_accepted: 'not_accepted_deliveries', stacked: 'stacked_deliveries', deduction: 'deduction_deliveries', no_shows: 'no_shows', planned_h: 'planned_working_hours', actual_h: 'actual_working_hours', break_h: 'break_hours', lost_h: 'lost_hours' };
  all.filter(x => x.d >= d1 && x.d <= d2).sort((a, c) => (a.d < c.d ? -1 : a.d > c.d ? 1 : 0)).forEach(x => {
    const r = R.get(x.r) || { rider: x.r, _days: new Set() }; R.set(x.r, r); const g = x.data || {};
    const day = D.get(x.d) || { d: x.d, _r: new Set(), n_actions: 0 }; D.set(x.d, day);
    if (x.kind === 'perf') {
      r._days.add(x.d); day._r.add(x.r);
      for (const [k, src] of Object.entries(P)) add(r, k, num(g, src));
      [['contract_name', 'contract'], ['vehicle_name', 'vehicle'], ['city_name', 'city'], ['tga_status', 'tga']].forEach(([s, k]) => { if (g[s] !== undefined) r[k] = String(g[s]); });
      ['notified', 'completed', 'declined', 'actual_h', 'lost_h', 'break_h'].forEach(k => add(day, k, num(g, P[k])));
    } else if (x.kind === 'distance') { add(r, 'km_total', num(g, 'total_km')); add(r, 'km_pay', num(g, 'payable_km')); add(r, 'km_orders', num(g, 'completed_deliveries')); add(day, 'km_pay', num(g, 'payable_km')); }
    else if (x.kind === 'wallet') { r.wallet = num(g, 'current_wallet'); r.wallet_at = x.d; }
    else if (x.kind === 'quality') Object.assign(r, { segment: g.segment, dq: num(g, 'final_delivery_quality_score'), dq_ontime: num(g, 'on_time_delivery_score'), q_gross: num(g, 'gross_orders'), q_completed: num(g, 'completed_orders'), q_failed: num(g, 'failed_orders_by_rider'), q_month: g.month, q_at: x.d });
    else if (x.kind === 'actions') { r.n_actions = (r.n_actions || 0) + 1; (r.actions = r.actions || []).unshift({ d: x.d, i: g.issue_ar || g.issue, ie: g.issue, a: g.required_action_ar || g.required_action }); day.n_actions++; }
  });
  const strip = o => Object.fromEntries(Object.entries(o).filter(([k, v]) => v !== undefined && v !== null && k[0] !== '_'));
  const riders = [...R.values()].map(r => { if (r._days.size) r.days = r._days.size; return strip(r); })
    .sort((a, c) => (c.completed ?? c.km_orders ?? 0) - (a.completed ?? a.km_orders ?? 0) || (a.rider < c.rider ? -1 : 1));
  const days = [...D.values()].map(d => { d.riders = d._r.size; return strip(d); }).sort((a, c) => (a.d < c.d ? 1 : -1));
  return { riders, days, last };
}
/* the operations view: the HungerStation history for the chosen range when there is one, otherwise the old single upload */
function OPS() {
  hsEnsure();
  const h = HS.data; if (!h || !h.riders || !h.riders.length) return DB.ops;
  const vk = DB.employees.map(e => `${e.id}:${e.rider || ''}:${e.name}`).join('|');
  if (HS.view && HS.view.src === h && HS.view.meta === HS.meta && HS.vkey === vk + DB.target) return HS.view;
  const byRider = new Map(DB.employees.filter(e => String(e.rider || '').trim()).map(e => [String(e.rider).trim(), e]));
  const M = new Map(((HS.meta || {}).riders || []).map(m => [m.rider, m])), tg = DB.target, dayTg = tg / DAY_DIV;
  const rows = h.riders.map(x => {
    const e = byRider.get(x.rider), m = M.get(x.rider) || {}, orders = x.completed ?? x.km_orders ?? 0;
    const row = { ...x, name: e ? e.name : '#' + x.rider, empId: e ? e.id : undefined, empNo: e ? e.id : '', orders, km: x.km_pay, shifts: x.shifts, hours: x.actual_h,
      accept: x.notified ? r2(x.accepted / x.notified * 100) : undefined, rating: x.dq !== undefined ? r2(x.dq * 100) : undefined,
      notes: x.actions ? [...new Set(x.actions.map(a => a.i))].join(' · ') : undefined,
      /* error 1: the day against 450 ÷ 25 = 18 orders, the month (from the 1st up to the end of the range) against 450 */
      dayAvg: x.days ? orders / x.days : undefined, mtd: m.mtd, rank: m.rank, rev: m.rev, app_h: m.app_h, app_days: m.app_days, q: m.q, qp: m.qp,
      /* UTR: completed orders per HungerStation actual hour */
      utr: x.actual_h ? (x.completed || 0) / x.actual_h : undefined };
    row.dayPct = row.dayAvg !== undefined && dayTg ? row.dayAvg / dayTg : undefined;
    row.monPct = row.mtd !== undefined && tg ? row.mtd / tg : undefined;
    row.hdiff = row.app_h !== undefined && x.actual_h !== undefined ? r2(row.app_h - x.actual_h) : undefined;
    return row;
  });
  /* error 3: ranked by the revenue each courier brought from HungerStation (the server ranks it; the amounts stay with the money roles) */
  rows.sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9) || b.orders - a.orders || (a.rider < b.rider ? -1 : 1));
  const ut = rows.filter(x => x.utr !== undefined);
  const utrAvg = ut.length ? ut.reduce((s2, x) => s2 + x.utr, 0) / ut.length : undefined;
  rows.forEach(x => { x.utrLow = utrAvg !== undefined && x.utr !== undefined && x.utr < utrAvg; });
  const r = hsRange();
  HS.view = { src: h, meta: HS.meta, hs: true, file: `${fmtDate(r.from)} – ${fmtDate(r.to)}`, at: r.to, from: r.from, to: r.to, rows, cols: [], utrAvg, monthFrom: (HS.meta || {}).month_from || r.to.slice(0, 8) + '01' }; HS.vkey = vk + DB.target;
  return HS.view;
}
const hsHas = () => !!(HS.data && HS.data.last && Object.keys(HS.data.last).length);
const n2 = v => (v === undefined || v === null ? '—' : nf(r2(v)));
const segTone = s => ({ A: 'ok', B: 'ok', C: 'warn', D: 'bad', F: 'bad' }[s] || 'info');

/* ---------- the operations page ---------- */
const pct = v => (v === undefined ? '—' : Math.round(v * 100) + '%');
const pctTone = v => (v === undefined ? 'var(--neu)' : v >= 1 ? 'var(--ok)' : v >= .7 ? 'var(--warn)' : 'var(--bad)');
const pbar = v => (v === undefined ? '<span class="mut">—</span>' : `<div class="dbar" style="grid-template-columns:1fr 46px"><div class="bar"><i style="--w:${clamp(v * 100, 3, 100)};--bc:${pctTone(v)}"></i></div><b style="color:var(--ink)">${Math.round(v * 100)}%</b></div>`);
const kpiTiles = tiles => `<div class="grid g4 stag mt">${tiles.map(([tone, i, k, v, foot]) => `<div class="card glass spot kpi ${tone}"><div class="top"><span>${esc(k)}</span><span class="orb">${ic(i)}</span></div><div class="num">${esc(v)}</div><div class="foot">${esc(foot)}</div></div>`).join('')}</div>`;
const riderName = id => { const e = DB.employees.find(x => String(x.rider || '').trim() === id); return e ? e.name : '#' + id; };
const hm = s => { try { return new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Riyadh' }).format(new Date(s)); } catch (e) { return '—'; } };
/* the wallet total counts only the newest wallet day, so balances of different days are never added together (error 6) */
function walletNow(rows) {
  const w = rows.filter(x => x.wallet !== undefined && x.wallet_at), at = w.reduce((a, x) => (x.wallet_at > a ? x.wallet_at : a), '');
  const cur = w.filter(x => x.wallet_at === at);
  return { at, sum: cur.reduce((a, x) => a + x.wallet, 0), n: cur.length, old: w.length - cur.length, over: cur.filter(x => x.wallet > CASH_LIMIT).length };
}
function pgOpsHS() {
  const ed = canEdit('ops'), tg = DB.target, o = OPS(), h = HS.data || { riders: [], days: [], last: {} }, r = hsRange(), ent = seesEntitlement();
  const rows = o && o.hs ? o.rows : [];
  const hidden = `<input type="file" id="opsfile" hidden multiple accept=".csv,.txt,.xlsx,.xls">`;
  const act = (ed ? btn('pickOps', t('hsr.upload'), { cls: 'pri', icon: 'upload' }) : '') + (ed ? btn('editTarget', `${t('ops.target')}: ${nf(tg)}`, { icon: 'target' }) : `<span class="chip info nodot">${ic('target')} ${esc(t('ops.target'))}: ${nf(tg)}</span>`) + pushBtns()
    + (user().role === 'ceo' ? btn('editRates', t('fin.rates'), { icon: 'receipt' }) : '') + btn('hsClearDay', t('hsr.clearDay'), { icon: 'trash' }) + hidden;
  const fresh = iso(new Date(Date.now() - 2 * 864e5));
  const last = ['perf', 'distance', 'quality', 'wallet', 'actions'].filter(k => h.last && h.last[k]).map(k => chip(`${t('hsr.k.' + k)}: ${fmtDate(h.last[k])}`, h.last[k] >= fresh ? 'ok' : 'warn')).join(' ');
  const pre = [['yday', t('hsr.pYday')], ['7', t('hsr.p7')], ['month', t('hsr.pMonth')], ['prev', t('hsr.pPrev')]], cur = hsPreset();
  const period = card(chead(t('hsr.period'), `${fmtDate(r.from)} – ${fmtDate(r.to)}`) + `<div class="toolbar" style="margin:0;flex-wrap:wrap;gap:10px"><div class="acts" style="flex-wrap:wrap">${pre.map(([k, l]) => btn('hsRange', l, { cls: 'sm' + (cur === k ? ' pri' : ''), data: { p: k } })).join('')}</div>${dateRange('ops')}</div>${last ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px"><span class="mut sm" style="align-self:center">${esc(t('hsr.lastUp'))}</span>${last}</div>` : ''}`);
  const meta = HS.meta || {}, viol = meta.viol || [], openViol = viol.filter(v => !v.closed).length;
  const risk = hsAtRisk();
  const tabs = tabsBar('ops', [['today', t('opt.tab.today')], ['perf', t('opt.tab.perf')], ['quality', t('opt.tab.quality'), risk.length || undefined], ['viol', t('opt.tab.viol'), openViol || undefined]]);
  const tab = UI.tab.ops || 'today';
  const head = `<div class="pg">${phead(t('page.ops'), t('hsr.desc'), act)}${tabs}`;
  if (tab === 'today') return `${head}${opsTodayHTML()}</div>`;
  if (tab === 'quality') return `${head}${period}<div class="mt">${hsQualityHTML(risk)}</div></div>`;
  if (tab === 'viol') return `${head}${period}<div class="mt">${hsViolHTML(viol)}</div></div>`;
  if (!rows.length) return `${head}${period}<div class="mt">${card(emptyState(t('hsr.emptyT'), t(HS.busy ? 'hsr.loading' : 'hsr.emptyD')))}</div></div>`;
  const S = k => rows.reduce((s2, x) => s2 + (x[k] || 0), 0), avg = l => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : undefined);
  const notified = S('notified'), accepted = S('accepted');
  /* error 2: the averages count only the couriers who actually worked in the period */
  const worked = rows.filter(x => x.days), dayAvg = avg(worked.filter(x => x.dayPct !== undefined).map(x => x.dayPct)), monAvg = avg(rows.filter(x => x.mtd).map(x => x.monPct));
  const w = walletNow(rows), low = rows.filter(x => x.utrLow).length;
  const tiles = [
    ['t-cy', 'users', t('hsr.active'), nf(worked.length), t('hsr.ofRiders', { n: nf(rows.length) })],
    ['t-bl', 'package', t('hsr.completed'), nf(S('completed')), t('hsr.ofNotified', { n: nf(notified) })],
    ['t-co', 'x', t('hsr.declined'), nf(S('declined')), t('hsr.acceptRate', { n: notified ? Math.round(accepted / notified * 100) : 0 })],
    ['t-gr', 'target', t('opt.dayAch'), pct(dayAvg), t('opt.dayAchFoot', { d: r2(tg / DAY_DIV), m: nf(tg), n: DAY_DIV })],
    ['t-sa', 'calendar', t('opt.monAch'), pct(monAvg), t('opt.monAchFoot', { from: fmtDate(o.monthFrom), to: fmtDate(r.to), m: nf(tg) })],
    ['t-vi', 'activity', t('opt.utr'), o.utrAvg !== undefined ? nf(r2(o.utrAvg)) : '—', t('opt.utrFoot', { n: low })],
    ['t-co', 'alert', t('opt.dedTile'), nf(S('deduction')), t('opt.dedFoot', { s: nf(S('stacked')), n: nf(S('no_shows')) })],
    ['t-gr', 'clock', t('hsr.workH'), n2(S('actual_h')), t('hsr.ofPlanned', { n: n2(S('planned_h')) })],
    ['t-sa', 'alert', t('hsr.lostH'), n2(S('lost_h')), t('hsr.breakFoot', { n: n2(S('break_h')) })],
    ent ? ['t-vi', 'map-pin', t('hsr.kmPay'), n2(S('km_pay')), t('hsr.ofKm', { n: n2(S('km_total')) })] : ['t-vi', 'map-pin', t('hsr.kmTotal'), n2(S('km_total')), t('hsr.kmFoot')],
    ['t-bl', 'wallet', t('hsr.wallet'), money(w.sum), w.at ? t('opt.walletFoot', { d: fmtDate(w.at), n: w.n, o: w.over, l: CASH_LIMIT }) + (w.old ? ' · ' + t('opt.walletOld', { n: w.old }) : '') : t('hsr.walletFoot')]
  ];
  if (ent) { const x = entTotals(); tiles.push(['t-sa', 'receipt', t('fin.entTitle'), money(x.sub), `${t('fin.inclVat')}: ${money(x.total)}`], ['t-co', 'star', t('fin.entBonus'), money(x.bonus), t('fin.bonusFoot')]); }
  const th = k => `<th>${esc(k)}</th>`;
  const dayRows = (h.days || []).map(d => `<tr><td><b>${esc(fmtDate(d.d))}</b></td><td>${nf(d.riders || 0)}</td><td>${n2(d.notified)}</td><td><b>${n2(d.completed)}</b></td><td>${n2(d.declined)}</td><td>${n2(d.actual_h)}</td><td>${n2(d.lost_h)}</td><td>${n2(d.break_h)}</td><td>${n2(ent ? d.km_pay : d.km_total)}</td><td>${d.n_actions ? chip(nf(d.n_actions), 'warn') : '—'}</td></tr>`).join('');
  const daily = card(chead(t('hsr.daily'), t('hsr.dailySub')) + `<div class="tw"><table><thead><tr>${[t('req.date'), t('ops.couriers'), t('hsr.notified'), t('hsr.completed'), t('hsr.declined'), t('hsr.workH'), t('hsr.lostH'), t('hsr.breakH'), ent ? t('hsr.kmPay') : t('hsr.kmTotal'), t('hs.notes')].map(th).join('')}</tr></thead><tbody>${dayRows}</tbody></table></div>`);
  const top3 = rows.slice(0, 3), order = [top3[1], top3[0], top3[2]].filter(Boolean), pods = { 0: ['t-sa', 190, 1], 1: ['t-cy', 150, 2], 2: ['t-vi', 120, 3] };
  const podium = `<div class="podium">${order.map(x => { const [tone, ht, n] = pods[rows.indexOf(x)]; return `<div class="pod">${avatar(x.name)}<b title="${esc(x.name)}">${esc(x.name)}</b><small>${ent && x.rev !== undefined ? esc(money(x.rev)) : nf(x.orders) + ' ' + esc(t('ops.orders'))}</small><div class="col ${tone}" style="--h:${ht}px">${n}</div></div>`; }).join('')}</div>`;
  const list = rows.map((x, i) => [x, i]).filter(([x]) => matchQ('ops', x.name, x.rider, x.empNo, x.notes, x.segment));
  const cols = [t('ops.courier'), t('hsr.completed'), t('opt.dayAvg'), t('opt.utr'), t('hsr.declined'), t('opt.ded'), t('opt.stacked'), t('hsr.noShows'), t('hsr.workH'), t('opt.appH'), t('opt.hdiff'), t('hsr.lostH'), ent ? t('hsr.kmPay') : t('hsr.kmTotal'), t('hsr.wallet'), t('hsr.seg'), t('hs.notes'), ...(ent ? [t('fin.entBonus'), t('fin.entSub')] : [])];
  const diffCell = x => (x.hdiff !== undefined ? `<b dir="ltr" style="color:${Math.abs(x.hdiff) >= HDIFF_WARN ? 'var(--bad)' : 'var(--ok)'}">${x.hdiff > 0 ? '+' : ''}${nf(x.hdiff)}</b>` : x.actual_h && x.empId ? chip(t('opt.noApp'), 'warn') : '—');
  const body = list.map(([x, i]) => `<tr class="clk" data-act="hsRider" data-r="${esc(x.rider)}" style="cursor:pointer"><td class="mut">${x.rank ?? i + 1}</td><td><div class="person">${avatar(x.name)}<div><b>${esc(x.name)}</b><small class="mut" style="display:block">#${esc(x.rider)}${x.empId ? '' : ' · ' + esc(t('hsr.unlinked'))}</small></div></div></td><td><b>${n2(x.completed)}</b></td><td>${x.dayAvg !== undefined ? nf(r2(x.dayAvg)) : '—'}</td><td>${x.utr !== undefined ? (x.utrLow ? chip(nf(r2(x.utr)), 'bad') : `<b>${nf(r2(x.utr))}</b>`) : '—'}</td><td>${n2(x.declined)}</td><td>${x.deduction ? chip(nf(x.deduction), 'bad') : n2(x.deduction)}</td><td>${n2(x.stacked)}</td><td>${x.no_shows ? chip(nf(x.no_shows), 'bad') : n2(x.no_shows)}</td><td>${n2(x.actual_h)}</td><td>${n2(x.app_h)}</td><td>${diffCell(x)}</td><td>${n2(x.lost_h)}</td><td>${n2(ent ? x.km_pay : x.km_total)}</td><td>${x.wallet !== undefined ? `${x.wallet > CASH_LIMIT ? chip(money(x.wallet), 'bad') : esc(money(x.wallet))}<small class="mut" style="display:block">${esc(fmtDate(x.wallet_at))}</small>` : '—'}</td><td>${x.segment ? chip(x.segment, segTone(x.segment)) : '—'}</td><td>${x.n_actions ? chip(nf(x.n_actions), 'warn') : '—'}</td>${ent ? `<td>${esc(money(entOf(x).bonus))}</td><td>${esc(money(entOf(x).sub))}</td>` : ''}<td>${pbar(x.dayPct)}</td><td>${pbar(x.monPct)}</td></tr>`).join('');
  return `${head}${period}${kpiTiles(tiles)}
    <div class="mt">${daily}</div>
    <div class="mt">${card(chead(t('ops.podium'), t('opt.podiumSub')) + podium)}</div>
    <div class="mt">${card(chead(t('ops.rank'), t('opt.rankSub', { n: o.utrAvg !== undefined ? nf(r2(o.utrAvg)) : '—' })) + `<div class="toolbar" style="margin:0 0 12px">${searchBox('ops', t('ops.search'))}</div><div class="tw"><table><thead><tr><th>${esc(t('opt.rankCol'))}</th>${cols.map(th).join('')}<th style="min-width:130px">${esc(t('opt.dayAch'))}</th><th style="min-width:130px">${esc(t('opt.monAch'))}</th></tr></thead><tbody>${body}</tbody></table></div>`)}</div></div>`;
}

/* ---------- quality: this month against last month, and who dropped (weakness 7) ---------- */
const qRatio = q => (q && q.gross ? q.done / q.gross : undefined);
function hsAtRisk() {
  const out = [];
  ((HS.meta || {}).riders || []).forEach(m => {
    if (!m.q || !m.qp) return;
    const drops = [];
    if (m.q.dq !== undefined && m.qp.dq !== undefined && m.q.dq < m.qp.dq) drops.push('dq');
    const a = qRatio(m.q), b = qRatio(m.qp); if (a !== undefined && b !== undefined && a < b) drops.push('done');
    if (m.q.ontime !== undefined && m.qp.ontime !== undefined && m.q.ontime < m.qp.ontime) drops.push('ontime');
    if (drops.length) out.push({ rider: m.rider, name: riderName(m.rider), q: m.q, qp: m.qp, drops });
  });
  return out.sort((a, b) => b.drops.length - a.drops.length || (a.name < b.name ? -1 : 1));
}
function hsQualityHTML(risk) {
  const ms = ((HS.meta || {}).riders || []).filter(m => m.q);
  if (!ms.length) return card(emptyState(t('opt.qNoneT'), t(HS.busy ? 'hsr.loading' : 'opt.qNoneD')));
  const cnt = (k, g) => ms.filter(m => m[k] && m[k].segment === g).length;
  const pv = v => (v === undefined ? '—' : r2(v * 100) + '%');
  const segs = `<div class="tw"><table><thead><tr><th>${esc(t('hsr.seg'))}</th>${SEGS.map(g => `<th>${chip(g, segTone(g))}</th>`).join('')}</tr></thead><tbody>
    <tr><td>${esc(t('opt.lastMonth'))}</td>${SEGS.map(g => `<td>${nf(cnt('qp', g))}</td>`).join('')}</tr>
    <tr><td><b>${esc(t('opt.thisMonth'))}</b></td>${SEGS.map(g => { const a = cnt('q', g), b = cnt('qp', g), up = ['A', 'B'].includes(g) ? a > b : a < b, dn = ['A', 'B'].includes(g) ? a < b : a > b; return `<td><b>${nf(a)}</b> ${a !== b ? `<small style="color:${up ? 'var(--ok)' : dn ? 'var(--bad)' : 'inherit'}">(${a > b ? '+' : ''}${a - b})</small>` : ''}</td>`; }).join('')}</tr></tbody></table></div>`;
  const cell = (r, k, f) => { const a = f(r.q), b = f(r.qp), drop = r.drops.includes(k); return `<td><span class="mut">${pv(b)}</span> → <b style="color:${drop ? 'var(--bad)' : 'inherit'}">${pv(a)}</b></td>`; };
  const tbl = risk.length ? `<div class="tw"><table><thead><tr>${[t('ops.courier'), t('hsr.seg'), t('opt.qScore'), t('opt.qDone'), t('opt.qOntime'), t('hsr.failed')].map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${risk.map(r => `<tr class="clk" data-act="hsRider" data-r="${esc(r.rider)}" style="cursor:pointer"><td><div class="person">${avatar(r.name)}<div><b>${esc(r.name)}</b><small class="mut" style="display:block">#${esc(r.rider)} · ${esc(r.qp.mon || '')} → ${esc(r.q.mon || '')}</small></div></div></td><td>${r.qp.segment ? chip(r.qp.segment, segTone(r.qp.segment)) : '—'} → ${r.q.segment ? chip(r.q.segment, segTone(r.q.segment)) : '—'}</td>${cell(r, 'dq', q => q.dq)}${cell(r, 'done', qRatio)}${cell(r, 'ontime', q => q.ontime)}<td>${nf(r.q.failed ?? 0)}</td></tr>`).join('')}</tbody></table></div>` : `<div class="mut">${esc(t('opt.riskNone'))}</div>`;
  return card(chead(t('opt.segTrend'), t('opt.segTrendSub')) + segs) + `<div class="mt">${card(chead(t('opt.risk'), t('opt.riskSub', { n: risk.length })) + tbl)}</div>`;
}

/* ---------- violations: each one stays open until the operations manager closes it with a note (weakness 5) ---------- */
function hsViolHTML(viol) {
  if (!viol.length) return card(emptyState(t('opt.vNoneT'), t(HS.busy ? 'hsr.loading' : 'opt.vNoneD')));
  const mgr = user().role === 'ops_manager', open = viol.filter(v => !v.closed);
  const row = v => `<tr><td><b>${esc(fmtDate(v.d))}</b></td><td><div class="person">${avatar(riderName(v.r))}<div><b>${esc(riderName(v.r))}</b><small class="mut" style="display:block">#${esc(v.r)}</small></div></div></td><td>${esc(v.i || '—')}</td><td class="sm">${esc(v.a || '—')}</td><td>${v.closed ? `${chip(t('opt.vClosed'), 'ok')}<small class="mut" style="display:block">${esc(v.by || '')} · ${esc(stampFmt(v.closed))}</small><small style="display:block">${esc(v.note || '')}</small>` : chip(t('opt.vOpen'), 'warn')}</td><td style="text-align:end">${!v.closed && mgr ? btn('hsFollowClose', t('opt.vClose'), { cls: 'sm pri', icon: 'check', data: { r: v.r, d: v.d, k: v.k || '' } }) : ''}</td></tr>`;
  return card(chead(t('opt.viol'), t(mgr ? 'opt.violSubMgr' : 'opt.violSub', { n: open.length, all: viol.length })) + `<div class="tw"><table><thead><tr>${[t('req.date'), t('ops.courier'), t('opt.vIssue'), t('opt.vAction'), t('docs.status'), ''].map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${viol.map(row).join('')}</tbody></table></div>`);
}
A_.hsFollowClose = d => openModal({
  title: t('opt.vClose'), desc: `${riderName(d.r)} · ${fmtDate(d.d)}`, size: 'sm', submit: t('opt.vClose'),
  fields: [{ id: 'note', label: t('opt.vNote'), type: 'textarea', req: true, wide: true, max: 500 }],
  onSubmit: v => {
    if (!String(v.note || '').trim()) return t('err.required');
    (async () => {
      if (SRV.on) { const x = await sb.rpc('hs_follow_close', { p_rider: d.r, p_date: d.d, p_k: d.k || '', p_note: v.note }); if (x.error) { toast(t(/already closed/.test(x.error.message || '') ? 'fin.err.stale' : 'sync.denied'), 'bad'); HS.key = ''; render(); return; } }
      else { const f = hsFollowLocal(); f[`${d.r}|${d.d}|${d.k || ''}`] = { closed: new Date().toISOString(), by: userName(user()), note: String(v.note).trim() }; localStorage.setItem(HS_FOLLOW, JSON.stringify(f)); }
      toast(t('opt.vClosedOk')); HS.key = ''; render();
    })();
    return true;
  }
});

/* ---------- today: the app now, and HungerStation's latest day (weakness 1) ---------- */
const OPT = { key: '', data: null, busy: false };
function optEnsure(force) {
  const key = [SRV.on ? SRV.stamp : 'local', CUR, Math.floor(Date.now() / 60000)].join('|');
  if (!force && (key === OPT.key || OPT.busy)) return;
  OPT.key = key;
  if (!SRV.on || !sb) { OPT.data = null; return; }
  OPT.busy = true;
  sb.rpc('ops_today').then(x => { OPT.busy = false; OPT.data = x.error ? null : x.data; setTimeout(render, 0); }, () => { OPT.busy = false; });
}
A_.optRefresh = () => { optEnsure(true); CASH.key = ''; };
/* starting or ending a shift does not change the data stamp, so the open "today" screen asks again every minute */
setInterval(() => { if (SRV.on && UI.page === 'ops' && (UI.tab.ops || 'today') === 'today' && !document.hidden) optEnsure(); }, 60000);
function opsTodayHTML() {
  optEnsure(); cashEnsure();
  const d = OPT.data;
  if (!SRV.on) return `<div class="mt">${card(emptyState(t('opt.offT'), t('opt.offD')))}</div>`;
  if (!d) return `<div class="mt">${card(emptyState(t('opt.title'), t('hsr.loading')))}</div>`;
  const cs = d.couriers || [], inShift = cs.filter(c => c.shift === 'active'), leave = cs.filter(c => c.leave && c.shift !== 'active');
  const none = cs.filter(c => !c.shift && !c.leave), silent = inShift.filter(c => c.silent >= 30), ended = cs.filter(c => c.shift === 'ended');
  const yd = iso(new Date(pdate(d.today).getTime() - 864e5));
  const st = c => (c.shift === 'active' ? chip(t('opt.inShift', { t: hm(c.started) }), 'ok') : c.shift === 'ended' ? chip(t('opt.ended', { a: hm(c.started), b: hm(c.ended) }), 'info') : c.leave ? chip(t('opt.onLeave'), 'info') : chip(t('opt.notStarted'), 'bad'));
  const nowRows = cs.slice().sort((a, b) => ((a.shift ? 2 : a.leave ? 1 : 0) - (b.shift ? 2 : b.leave ? 1 : 0)) || (a.name < b.name ? -1 : 1)).map(c => `<tr><td><div class="person">${avatar(c.name || '')}<div><b>${esc(c.name || '—')}</b>${c.test ? ' ' + chip(t('opt.test'), 'info') : ''}<small class="mut" style="display:block">${esc(c.emp || '')}${c.rider ? ' · #' + esc(c.rider) : ''}</small></div></div></td><td>${st(c)}</td><td>${c.shift === 'active' ? (c.silent >= 30 ? chip(t('opt.silent', { n: c.silent }), 'bad') : `<span class="mut">${esc(c.loc_at && c.loc_at >= c.started ? hm(c.loc_at) : '—')}</span>`) : '—'}</td></tr>`).join('');
  const byR = new Map((d.hs || []).map(x => [x.rider, x])), late = (d.hs || []).filter(x => x.no_shows || x.lost_h || x.app_h === undefined || Math.abs((x.app_h || 0) - (x.actual_h || 0)) >= HDIFF_WARN);
  const hsRows = late.map(x => { const df = x.app_h !== undefined ? r2(x.app_h - (x.actual_h || 0)) : undefined; return `<tr class="clk" data-act="hsRider" data-r="${esc(x.rider)}" style="cursor:pointer"><td><b>${esc(riderName(x.rider))}</b><small class="mut" style="display:block">#${esc(x.rider)}</small></td><td>${x.no_shows ? chip(nf(x.no_shows), 'bad') : '0'}</td><td>${x.lost_h ? chip(n2(x.lost_h), 'warn') : '0'}</td><td>${n2(x.planned_h)}</td><td>${n2(x.actual_h)}</td><td>${n2(x.app_h)}</td><td>${df !== undefined ? `<b dir="ltr" style="color:${Math.abs(df) >= HDIFF_WARN ? 'var(--bad)' : 'var(--ok)'}">${df > 0 ? '+' : ''}${nf(df)}</b>` : chip(t('opt.noApp'), 'warn')}</td><td>${n2(x.completed)}</td></tr>`; }).join('');
  const hsCardHTML = card(chead(d.hs_date ? t('opt.hsDay', { d: fmtDate(d.hs_date) }) : t('opt.hsNone'), t('opt.hsDaySub', { n: late.length, all: (d.hs || []).length, h: HDIFF_WARN }), d.hs_date && d.hs_date !== yd ? chip(t('opt.notYday'), 'warn') : '')
    + (late.length ? `<div class="tw"><table><thead><tr>${[t('ops.courier'), t('hsr.noShows'), t('hsr.lostH'), t('hsr.plannedH'), t('opt.hsH'), t('opt.appH'), t('opt.hdiff'), t('hsr.completed')].map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${hsRows}</tbody></table></div>` : `<div class="mut">${esc(t(d.hs_date ? 'opt.hsClean' : 'opt.hsNoneD'))}</div>`));
  const cash = (CASH.data || []);
  const cashCard = card(chead(t('opt.cash', { l: CASH_LIMIT }), t('opt.cashSub', { n: cash.length })) + (cash.length ? `<div class="tw"><table><thead><tr>${[t('ops.courier'), t('hsr.wallet'), t('req.date')].map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${cash.map(c => `<tr><td><b>${esc(riderName(c.rider))}</b><small class="mut" style="display:block">#${esc(c.rider)}</small></td><td>${chip(money(c.wallet), 'bad')}</td><td>${esc(fmtDate(c.d))}</td></tr>`).join('')}</tbody></table></div>` : `<div class="mut">${esc(t('opt.cashNone'))}</div>`));
  const tiles = [['t-cy', 'users', t('opt.couriers'), nf(cs.length), t('opt.asOf', { t: hm(d.now) })], ['t-gr', 'truck', t('opt.nowIn'), nf(inShift.length), t('opt.endedN', { n: ended.length })], ['t-co', 'alert', t('opt.notStarted'), nf(none.length), t('opt.notStartedFoot')], ['t-bl', 'calendar', t('opt.onLeave'), nf(leave.length), t('opt.leaveFoot')], ['t-sa', 'map-pin', t('opt.silentT'), nf(silent.length), t('opt.silentFoot')]];
  return `<div class="toolbar" style="margin:14px 0 0;justify-content:space-between"><span class="mut sm">${esc(t('opt.todayIs', { d: fmtDate(d.today) }))}</span>${btn('optRefresh', t('opt.refresh'), { cls: 'sm', icon: 'refresh' })}</div>${kpiTiles(tiles)}
    <div class="mt">${card(chead(t('opt.nowT'), t('opt.nowSub')) + (cs.length ? `<div class="tw"><table><thead><tr>${[t('ops.courier'), t('docs.status'), t('opt.lastLoc')].map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${nowRows}</tbody></table></div>` : `<div class="mut">${esc(t('opt.noCouriers'))}</div>`))}</div>
    <div class="mt">${hsCardHTML}</div><div class="mt">${cashCard}</div>`;
}

/* ---------- cash above the limit, for the operations manager and finance (weakness 6) ---------- */
const CASH = { key: '', data: null, busy: false };
const CASH_ROLES = ['ops_manager', 'finance_manager', 'accountant', 'cashier'];
function cashEnsure() {
  const key = [SRV.on ? SRV.stamp : HS.rev, CUR].join('|');
  if (key === CASH.key || CASH.busy) return;
  CASH.key = key;
  if (!SRV.on) {
    const last = new Map(); hsLocal().filter(x => x.kind === 'wallet').forEach(x => { const o = last.get(x.r); if (!o || x.d > o.d) last.set(x.r, { rider: x.r, d: x.d, wallet: (x.data || {}).current_wallet }); });
    CASH.data = [...last.values()].filter(x => typeof x.wallet === 'number' && x.wallet > CASH_LIMIT).sort((a, b) => b.wallet - a.wallet); return;
  }
  if (!sb) return;
  CASH.busy = true;
  sb.rpc('hs_cash_over').then(x => { CASH.busy = false; const before = JSON.stringify(CASH.data); CASH.data = x.error ? null : x.data; if (JSON.stringify(CASH.data) !== before) setTimeout(render, 0); }, () => { CASH.busy = false; });
}
function cashNotices(out) {
  if (!CASH_ROLES.includes(user().role)) return;
  cashEnsure();
  (CASH.data || []).forEach(c => out.push({ kind: 'cash', id: 'cash-' + c.rider, icon: 'wallet', tone: 'bad', title: t('opt.cashNotice', { n: riderName(c.rider) }), sub: `${money(c.wallet)} ${t('sar')} · ${t('opt.cashLimit', { l: CASH_LIMIT })}`, date: c.d, chip: chip(money(c.wallet), 'bad') }));
}


/* one courier: totals for the range and every day */
A_.hsRider = async d => {
  const rid = String(d.r || ''), o = OPS(), x = (o && o.hs ? o.rows : []).find(z => z.rider === rid); if (!x) return;
  const r = hsRange(); let raw = [];
  if (SRV.on) {
    const q = await sb.rpc('hs_rider', { p_rider: rid, d1: r.from, d2: r.to });
    raw = q.error ? [] : (q.data || []).map(z => ({ kind: z.kind, d: z.d, k: z.k, data: z.data }));
  } else raw = hsLocal().filter(z => z.r === rid && z.d >= r.from && z.d <= r.to);
  const byDay = new Map();
  raw.forEach(z => {
    const day = byDay.get(z.d) || {}; byDay.set(z.d, day);
    if (z.kind === 'perf' || z.kind === 'distance') for (const [k, v] of Object.entries(z.data || {})) if (typeof v === 'number') day[z.kind + '.' + k] = (day[z.kind + '.' + k] || 0) + v;
    if (z.kind === 'actions') (day.actions = day.actions || []).push((z.data || {}).issue_ar || (z.data || {}).issue);
    if (z.kind === 'wallet') day.wallet = (z.data || {}).current_wallet;
  });
  const g = (day, k) => n2(day[k]);
  const kv = [[t('hsr.notified'), n2(x.notified)], [t('hsr.completed'), n2(x.completed)], [t('hsr.accepted'), n2(x.accepted)], [t('hsr.declined'), n2(x.declined)], [t('hsr.cancelled'), n2(x.cancelled)], [t('hsr.notAccepted'), n2(x.not_accepted)],
    [t('hs.accept'), x.accept !== undefined ? x.accept + '%' : '—'], [t('hs.shifts'), n2(x.shifts)], [t('hsr.days'), n2(x.days)], [t('hsr.plannedH'), n2(x.planned_h)], [t('hsr.workH'), n2(x.actual_h)], [t('hsr.lostH'), n2(x.lost_h)], [t('hsr.breakH'), n2(x.break_h)], [t('hsr.noShows'), n2(x.no_shows)], [t('opt.ded'), n2(x.deduction)], [t('opt.stacked'), n2(x.stacked)],
    [t('opt.utr'), x.utr !== undefined ? `${nf(r2(x.utr))}${o.utrAvg !== undefined ? ' · ' + t('opt.teamAvg', { n: nf(r2(o.utrAvg)) }) : ''}` : '—'], [t('opt.appH'), n2(x.app_h)], [t('opt.hdiff'), x.hdiff !== undefined ? (x.hdiff > 0 ? '+' : '') + nf(x.hdiff) : '—'],
    [t('opt.dayAch'), x.dayAvg !== undefined ? `${pct(x.dayPct)} · ${nf(r2(x.dayAvg))} / ${nf(r2(DB.target / DAY_DIV))}` : '—'], [t('opt.monAch'), x.mtd !== undefined ? `${pct(x.monPct)} · ${nf(x.mtd)} / ${nf(DB.target)}` : '—'],
    [t('hsr.kmTotal'), n2(x.km_total)], ...(seesEntitlement() ? [[t('hsr.kmPay'), n2(x.km_pay)]] : []), [t('hsr.wallet'), x.wallet !== undefined ? `${money(x.wallet)}${x.wallet_at ? ' · ' + fmtDate(x.wallet_at) : ''}` : '—'],
    [t('hsr.seg'), x.segment ? `${x.segment}${x.dq !== undefined ? ' · ' + r2(x.dq * 100) + '%' : ''}` : '—'], [t('hsr.qMonth'), x.q_gross !== undefined ? `${nf(x.q_completed ?? 0)} / ${nf(x.q_gross)} · ${t('hsr.failed')} ${nf(x.q_failed ?? 0)}` : '—'],
    [t('hsr.contract'), [x.contract, x.vehicle, x.city].filter(Boolean).join(' · ') || '—']];
  if (seesEntitlement()) { const e = entOf(x); kv.push([t('fin.entBonus'), `${SAR(money(e.bonus))} · ${x.segment || '—'} × ${segRate(x.segment)}`], [t('fin.entSub'), SAR(money(e.sub))], [t('fin.entTotal'), SAR(money(e.total))]); }
  Object.keys(x.app_days || {}).forEach(dd => { if (!byDay.has(dd)) byDay.set(dd, {}); });
  const days = [...byDay.keys()].sort().reverse();
  const table = days.length ? `<div class="tw"><table><thead><tr>${[t('req.date'), t('hsr.notified'), t('hsr.completed'), t('hsr.declined'), t('hsr.workH'), t('opt.appH'), t('hsr.lostH'), t('hsr.breakH'), seesEntitlement() ? t('hsr.kmPay') : t('hsr.kmTotal'), t('hsr.wallet'), t('hs.notes')].map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${days.map(dd => { const day = byDay.get(dd); return `<tr><td><b>${esc(fmtDate(dd))}</b></td><td>${g(day, 'perf.notified_deliveries')}</td><td><b>${g(day, 'perf.completed_deliveries')}</b></td><td>${g(day, 'perf.declined_deliveries')}</td><td>${g(day, 'perf.actual_working_hours')}</td><td>${n2((x.app_days || {})[dd])}</td><td>${g(day, 'perf.lost_hours')}</td><td>${g(day, 'perf.break_hours')}</td><td>${g(day, seesEntitlement() ? 'distance.payable_km' : 'distance.total_km')}</td><td>${day.wallet !== undefined ? esc(money(day.wallet)) : '—'}</td><td class="sm" style="max-width:240px">${esc((day.actions || []).join(' · ') || '—')}</td></tr>`; }).join('')}</tbody></table></div>` : `<div class="mut">${esc(t('hsr.noDays'))}</div>`;
  const acts = (x.actions || []).length ? `<h4 style="margin:20px 0 6px">${esc(t('hsr.actions'))}</h4><div class="list">${x.actions.map(a => `<div class="kv"><span>${esc(fmtDate(a.d))} · ${esc(a.i || a.ie || '')}</span><b style="font-weight:500">${esc(a.a || '')}</b></div>`).join('')}</div>` : '';
  openModal({
    title: x.name, desc: `${t('hsr.riderNo')} ${rid} · ${fmtDate(r.from)} – ${fmtDate(r.to)}`, size: 'xl',
    body: `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:0 22px">${kv.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div><h4 style="margin:20px 0 6px">${esc(t('hsr.daily'))}</h4>${table}${acts}`,
    extraFoot: !x.empId && canEdit('people') && !isField(user()) ? btn('hsLink', t('hsr.link'), { icon: 'link', data: { r: rid } }) : ''
  });
};
/* link a HungerStation rider number to an employee file */
A_.hsLink = d => {
  const rid = String(d.r || ''); if (!/^\d{1,15}$/.test(rid)) return;
  const free = DB.employees.filter(e => !String(e.rider || '').trim()).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  if (!free.length) { toast(t('hsr.noFree'), 'warn'); return; }
  openModal({ title: t('hsr.link'), desc: `${t('hsr.riderNo')} ${rid}`, size: 'sm', submit: t('act.save'),
    fields: [{ id: 'emp', label: t('emp.name'), type: 'select', req: true, wide: true, opts: [['', '—'], ...free.map(e => [e.id, `${e.name} · ${e.id}`])] }],
    onSubmit: v => { const e = emp(v.emp); if (!e) return t('err.required'); e.rider = rid; save(); toast(t('toast.saved')); render(); return true; } });
};
/* remove one day that was uploaded by mistake (all five reports of that day) */
A_.hsClearDay = () => openModal({
  title: t('hsr.clearDay'), desc: t('hsr.clearDayD'), size: 'sm', submit: t('act.delete'), danger: true,
  fields: [{ id: 'date', label: t('req.date'), type: 'date', req: true, value: (HS.data && HS.data.last && HS.data.last.perf) || yday(), wide: true }],
  onSubmit: v => {
    (async () => {
      if (SRV.on) { const x = await sb.rpc('hs_clear_day', { p_date: v.date }); if (x.error) { toast(t('sync.denied'), 'bad'); return; } }
      else localStorage.setItem(HS_LOCAL, JSON.stringify(hsLocal().filter(z => z.d !== v.date)));
      toast(t('toast.deleted'), 'warn'); HS.rev++; HS.key = ''; render();
    })();
    return true;
  }
});
