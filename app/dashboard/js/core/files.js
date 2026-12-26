/* ================= attachments (quotes, invoices, documents) ================= */
Object.assign(ICONS, {
  paperclip: '<path d="m21.4 11.6-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  package: '<path d="m7.5 4.3 9 5.2M21 8v8a2 2 0 0 1-1 1.7l-7 4a2 2 0 0 1-2 0l-7-4A2 2 0 0 1 3 16V8a2 2 0 0 1 1-1.7l7-4a2 2 0 0 1 2 0l7 4A2 2 0 0 1 21 8z"/><path d="M3.3 7 12 12l8.7-5M12 22V12"/>',
  wallet: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5"/><path d="M16 13h2"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  'user-check': '<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 11l2 2 4-4"/>',
  'calendar-plus': '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M12 14v4M10 16h4"/>'
});
let FILEBOX = {};
const FILE_EXT = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv'];
const FILE_ACCEPT = FILE_EXT.map(e => '.' + e).join(',');
const fileMaxMB = () => (SRV.on ? 10 : 1.5);
const fmtSize = n => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

function renderFP(id) {
  const el = $('#fl-' + id); if (!el) return;
  el.innerHTML = (FILEBOX[id] || []).map((f, i) => `<span class="fchip"><i>${ic('file')}</i><b>${esc(f.name)}</b><small>${fmtSize(f.size)}</small><button type="button" data-act="fpRemove" data-id="${id}" data-i="${i}" aria-label="${esc(t('act.delete'))}">${ic('x')}</button></span>`).join('');
}
async function addFiles(id, list) {
  const box = (FILEBOX[id] = FILEBOX[id] || []);
  for (const f of list) {
    if (box.length >= 6) { toast(t('file.max'), 'warn'); break; }
    if (f.size > fileMaxMB() * 1048576) { toast(t('file.tooBig', { n: fileMaxMB() }), 'warn'); continue; }
    const bad = await checkFile(f, FILE_EXT, fileMaxMB());
    if (bad) { toast(`${String(f.name).slice(0, 60)}: ${t(bad, { n: fileMaxMB() })}`, 'warn'); continue; }
    box.push(f);
  }
  renderFP(id);
  const c = $('#f-' + id); if (c) c.classList.remove('err');
}
A_.fpPick = d => $('#f-' + d.id + ' input[type=file]')?.click();
A_.fpRemove = d => { (FILEBOX[d.id] || []).splice(Number(d.i), 1); renderFP(d.id); };

const readDataURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
const uid12 = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '' + Math.random().toString(16).slice(2)).replace(/-/g, '').slice(0, 12);
async function storeFiles(items, scope) {
  const out = [];
  for (const { file, kind } of items) {
    const base = { id: 'F-' + uid12(), name: file.name, type: EXT_MIME[extOf(file.name)] || file.type || 'application/octet-stream', size: file.size, kind, at: today(), by: userName(user()) };
    if (SRV.on && typeof sb !== 'undefined' && sb) {
      const u = user(), folder = isField(u) ? (u.empId || 'unlinked') : 'staff';
      const path = `${folder}/${scope}/${base.id}-${file.name.replace(/[^A-Za-z0-9._-]/g, '_')}`;
      const r = await sb.storage.from('attachments').upload(path, file, { contentType: base.type, upsert: false });
      if (r.error) throw r.error;
      out.push({ ...base, path });
    } else out.push({ ...base, data: await readDataURL(file) });
  }
  return out;
}
// Runs cb(savedFiles). Returns true when there is nothing to upload (modal closes), false while uploading.
function withFiles(items, scope, cb) {
  if (!items || !items.length) { cb([]); return true; }
  toast(t('file.uploading'));
  storeFiles(items, scope).then(cb).catch(e => { console.warn(e); toast(t('file.fail'), 'bad'); });
  return false;
}
function filesHTML(files) {
  if (!files || !files.length) return '';
  return `<div class="fchips2">${files.map(f => `<span class="fchip ${esc(f.kind || '')}"><i>${ic('file')}</i><b title="${esc(f.name)}">${esc(f.name)}</b>${f.kind && f.kind !== 'attach' ? `<em>${esc(t('fk.' + f.kind))}</em>` : ''}<small>${fmtSize(f.size)}</small><button type="button" data-act="openFile" data-id="${esc(f.id)}" title="${esc(t('file.view'))}">${ic('eye')}</button><button type="button" data-act="dlFile" data-id="${esc(f.id)}" title="${esc(t('file.download'))}">${ic('download')}</button></span>`).join('')}</div>`;
}
/* every file attached anywhere inside a request or maintenance record: the request itself, the payment
   receipt, the custody clearance, the settlement, the invoice. Finance opens most of these. */
function allFiles() {
  const out = [], seen = new Set();
  const walk = (v, d) => {
    if (!v || typeof v !== 'object' || d > 6 || seen.has(v)) return; seen.add(v);
    if (Array.isArray(v)) { v.forEach(x => walk(x, d + 1)); return; }
    if (typeof v.id === 'string' && v.id.startsWith('F-') && (v.path || v.data)) { out.push(v); return; }
    for (const k in v) walk(v[k], d + 1);
  };
  walk(DB.requests, 0); walk(DB.maint, 0); walk(ACC.rows || [], 0);
  return out;
}
async function fileUrl(f, dl) {
  if (f.path) { const r = await sb.storage.from('attachments').createSignedUrl(f.path, 300, dl ? { download: f.name } : undefined); if (r.error) throw r.error; return r.data.signedUrl; }
  // local copy kept as a data: address; build the file here (the page does not let fetch read data: addresses)
  const [head, body = ''] = String(f.data || '').split(','), bin = atob(body), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([u8], { type: (head.match(/^data:([^;]+)/) || [])[1] || f.type || 'application/octet-stream' }));
}
async function openFileAct(id, dl) {
  const f = allFiles().find(x => x.id === id); if (!f) { toast(t('file.fail'), 'bad'); return; }
  // open the tab while the click is still fresh: browsers (Safari above all) block a tab opened after waiting for the link
  let w = null;
  if (!dl && f.path) { try { w = window.open('', '_blank'); if (w) { w.opener = null; w.document.title = f.name; } } catch (e) { w = null; } }
  try {
    const url = await fileUrl(f, dl);
    if (w && !w.closed) { w.location.href = url; return; }
    const a = document.createElement('a'); a.href = url;
    if (dl) a.download = f.name; else { a.target = '_blank'; a.rel = 'noopener'; }
    document.body.appendChild(a); a.click(); a.remove();
  } catch (e) { console.warn(e); if (w && !w.closed) w.close(); toast(t('file.fail'), 'bad'); }
}
A_.openFile = d => openFileAct(d.id, false);
A_.dlFile = d => openFileAct(d.id, true);

// show/hide form rows depending on a select (rows carry data-for="a,b")
function bindFor(form, selId) {
  const sel = $('#f-' + selId, form); if (!sel) return;
  const apply = () => $$('[data-for]', form).forEach(el => { el.hidden = !el.dataset.for.split(',').includes(sel.value); });
  sel.addEventListener('change', apply); apply();
}
