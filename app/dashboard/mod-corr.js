/* ================= correspondence (المراسلات): outgoing letters and internal memos =================
   Its own permission layer (database v18): one person per department chosen by the CEO, delegation for a period,
   the receiving department of an internal memo, people a memo was referred to, and the CEO who sees everything.
   Every write goes through the database functions corr_*; this page only shows what the database lets this account read.
   The white letter page, the letterhead and the text tools are shared with the letter editor below. */
const CR_NO = '7055157536';
PAGE_ICON.corr = 'letter';


/* departments (same list and letters as the database) */
const CO_DEPTS = [
  { code: 'exec', letter: 'ت', ar: 'الإدارة التنفيذية', en: 'Executive office' },
  { code: 'hr', letter: 'م', ar: 'الموارد البشرية', en: 'Human resources' },
  { code: 'ops', letter: 'ع', ar: 'العمليات', en: 'Operations' },
  { code: 'fleet', letter: 'أ', ar: 'الأسطول', en: 'Fleet' },
  { code: 'fin', letter: 'ل', ar: 'المالية', en: 'Finance' }
];
const coDept = (c, l) => { const d = CO_DEPTS.find(x => x.code === c); return d ? (l || LANG) === 'ar' ? d.ar : d.en : c || '—'; };

/* the words printed on the letter follow the letter's own language, not the screen language */
const LTP = {
  ar: { no: 'الرقم', date: 'التاريخ', hijri: 'الموافق', to: 'إلى', from: 'من', subject: 'الموضوع', ref: 'إشارة إلى خطاب رقم', toPh: 'السادة / ............................ المحترمين', subjPh: 'موضوع الخطاب', bodyPh: 'اكتب نص الخطاب هنا…', cr: 'السجل التجاري', by: 'حرّرها', approver: 'المعتمد', sign: 'التوقيع', stamp: 'ختم الشركة', ceo: 'المدير التنفيذي', ceoStamp: 'ختم وتوقيع المدير التنفيذي', pending: 'يُعطى عند الاعتماد', memo: 'مذكرة داخلية', circ: 'تعميم', all: 'جميع الإدارات', urgent: 'عاجل', att: 'المرفقات', version: 'نسخة', draft: 'مسودة' },
  en: { no: 'Ref. No.', date: 'Date', hijri: '', to: 'To', from: 'From', subject: 'Subject', ref: 'With reference to letter no.', toPh: 'Messrs. ............................', subjPh: 'Subject of the letter', bodyPh: 'Write the letter here…', cr: 'C.R. No.', by: 'Prepared by', approver: 'Approved by', sign: 'Signature', stamp: 'Company stamp', ceo: 'Chief Executive Officer', ceoStamp: 'CEO signature and stamp', pending: 'given on approval', memo: 'Internal memo', circ: 'Circular', all: 'All departments', urgent: 'Urgent', att: 'Attachments', version: 'version', draft: 'DRAFT' }
};
const LT_TPL = {
  out: { ar: '<p>السلام عليكم ورحمة الله وبركاته، وبعد:</p><p><br></p><p><br></p><p>وتفضلوا بقبول فائق الاحترام والتقدير،،،</p>', en: '<p>Dear Sir/Madam,</p><p><br></p><p><br></p><p>Yours faithfully,</p>' },
  int: { ar: '<p>السلام عليكم ورحمة الله وبركاته، وبعد:</p><p><br></p><p><br></p><p>وتقبلوا تحياتي،،،</p>', en: '<p>Dear colleagues,</p><p><br></p><p><br></p><p>Best regards,</p>' }
};
const ltTplText = (k, l) => { const d = document.createElement('div'); d.innerHTML = LT_TPL[k][l]; return d.textContent.trim(); };
function ltrDates(s, l) {
  const p = String(s || today()).split('-').map(Number), d = new Date(p[0], (p[1] || 1) - 1, p[2] || 1, 12);
  try {
    const g = new Intl.DateTimeFormat(l === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(d) + (l === 'ar' ? ' م' : '');
    const h = new Intl.DateTimeFormat(l === 'ar' ? 'ar-SA-u-ca-islamic-umalqura-nu-latn' : 'en-GB-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
    return { g, h };
  } catch (e) { return { g: s, h: '' }; }
}
const ltRole = (r, l) => (r ? withLang(l, () => t('role.' + r)) : '');

/* ---------- the letter's text: only plain formatting is kept (no scripts, links, pictures or styles) ---------- */
const LT_KEEP = new Set(['P', 'DIV', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'H2', 'H3', 'SPAN', 'FONT', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'HR']);
const LT_DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'FRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'TITLE', 'HEAD', 'SVG', 'MATH', 'TEMPLATE', 'NOSCRIPT', 'IMG', 'PICTURE', 'VIDEO', 'AUDIO', 'SOURCE', 'CANVAS', 'INPUT', 'BUTTON', 'SELECT', 'TEXTAREA', 'FORM', 'BASE', 'XML']);
function ltrClean(html) {
  const doc = new DOMParser().parseFromString('<!doctype html><html><body>' + String(html || '') + '</body></html>', 'text/html');
  const walk = node => {
    for (const ch of [...node.childNodes]) {
      if (ch.nodeType === 3) continue;
      if (ch.nodeType !== 1) { ch.remove(); continue; }
      const tag = ch.tagName.toUpperCase();
      if (LT_DROP.has(tag)) { ch.remove(); continue; }
      walk(ch);
      const align = String((ch.style && ch.style.textAlign) || ch.getAttribute('align') || '').toLowerCase();
      const dir = String(ch.getAttribute('dir') || '').toLowerCase(), size = tag === 'FONT' ? String(ch.getAttribute('size') || '') : '';
      const bold = tag === 'SPAN' && ch.style && (ch.style.fontWeight === 'bold' || Number(ch.style.fontWeight) >= 600);
      const keep = LT_KEEP.has(tag) && !((tag === 'SPAN' && !bold && !/^(rtl|ltr)$/.test(dir)) || (tag === 'FONT' && !/^[1-7]$/.test(size)));
      if (!keep) { ch.replaceWith(...ch.childNodes); continue; }
      for (const a of [...ch.attributes]) ch.removeAttribute(a.name);
      if (/^(left|right|center|justify|start|end)$/.test(align) && !['BR', 'HR', 'SPAN', 'FONT', 'B', 'STRONG', 'I', 'EM', 'U'].includes(tag)) ch.setAttribute('style', 'text-align:' + align);
      if (/^(rtl|ltr)$/.test(dir)) ch.setAttribute('dir', dir);
      if (size) ch.setAttribute('size', size);
      if (bold) ch.setAttribute('style', 'font-weight:700');
    }
  };
  walk(doc.body);
  return doc.body.innerHTML;
}

/* ---------- the shared paper ---------- */
const ltHead = l => `<div class="plh"><img alt="oceanrise" src="${LOGO_SRC}"><div class="pwm"><b>ocean<em>rise</em></b><small>3PL LOGISTICS</small></div><div class="pcr"><span>${esc(LTP[l].cr)}</span><b>${CR_NO}</b></div></div>`;
const ltDateLine = (date, l) => { const x = ltrDates(date, l); return l === 'ar' ? `${esc(x.g)}${x.h ? ` <span class="ph">${esc(LTP.ar.hijri)} ${esc(x.h)}</span>` : ''}` : `${esc(x.g)}${x.h ? ` <span class="ph">(${esc(x.h)})</span>` : ''}`; };
const LT_PAPER_CSS = `
.lp{color:#0a2038;font:12pt/1.75 "Readex Pro","Segoe UI",Tahoma,Arial,sans-serif}
.lp[lang="en"]{font-family:"Plus Jakarta Sans","Segoe UI",Arial,sans-serif;line-height:1.6}
.lp .plh{display:flex;align-items:center;gap:14px;padding-bottom:10px;border-bottom:3px solid #1c8fd8;position:relative}
.lp .plh::after{content:"";position:absolute;inset-inline:0;bottom:-7px;height:1px;background:#9ed0f0}
.lp .plh img{width:72px;height:72px;object-fit:contain}
.lp .pwm b{display:block;font:800 25px/1 "Sora","Plus Jakarta Sans",Arial,sans-serif;letter-spacing:-.01em;direction:ltr;text-align:start;color:#0a2038}
.lp .pwm b em{font-style:normal;color:#1c8fd8}
.lp .pwm small{display:block;margin-top:4px;font:600 8.5px/1 "Plus Jakarta Sans",Arial,sans-serif;letter-spacing:.28em;color:#6b7c93;direction:ltr;text-align:start}
.lp .pcr{margin-inline-start:auto;text-align:end;font-size:9.5pt;line-height:1.35;color:#516479}
.lp .pcr span,.lp .pcr b{display:block}.lp .pcr b{font:700 13pt/1.3 "Sora","Plus Jakarta Sans",Arial,sans-serif;color:#0a2038;direction:ltr;letter-spacing:.04em}
.lp .ptitle{text-align:center;margin:16px 0 0;font-weight:800;font-size:14pt;letter-spacing:.02em}
.lp .ptitle span{display:inline-block;border-bottom:2px solid #1c8fd8;padding:0 14px 2px}
.lp .purg{display:inline-block;margin-inline-start:10px;padding:0 10px;border:1.5px solid #c0392b;color:#c0392b;border-radius:6px;font-size:10pt;font-weight:800;vertical-align:middle}
.lp .pmeta{display:flex;justify-content:space-between;align-items:flex-start;gap:10px 18px;flex-wrap:wrap;margin:16px 0 18px;font-size:10.5pt;color:#334a63}
.lp .pmeta b{color:#0a2038}.lp .pmeta .ph{color:#516479;white-space:nowrap}
.lp .pmeta .num{direction:ltr;unicode-bidi:isolate;font-family:"Sora","Plus Jakarta Sans",Arial,sans-serif;font-weight:700;color:#0d5c94}
.lp .pmeta .pend{color:#9aaec2;font-weight:400;font-size:9pt}
.lp .pfld{display:flex;gap:8px;align-items:baseline;margin-bottom:6px}
.lp .pfld .lb{font-weight:700;min-width:62px;flex-shrink:0}
.lp .pfld .v{flex:1;white-space:pre-line}
.lp .psubj .v{font-weight:700;text-decoration:underline;text-underline-offset:4px}
.lp .pref{font-size:10.5pt;color:#334a63}
.lp .pbody{margin-top:16px;overflow-wrap:anywhere}
.lp .pbody p,.lp .pbody div{margin:0}
.lp .pbody h2{font-size:1.25em;margin:.4em 0}.lp .pbody h3{font-size:1.1em;margin:.4em 0}
.lp .pbody ul,.lp .pbody ol{margin:.3em 0;padding-inline-start:1.6em}
.lp .pbody table{width:100%;border-collapse:collapse;border-spacing:0;margin:8px 0;white-space:normal;font-size:.95em}
.lp .pbody td,.lp .pbody th{border:1px solid #9fb6cc;padding:4px 8px;vertical-align:top;background:transparent;border-radius:0;text-transform:none;letter-spacing:0;color:inherit;font-weight:inherit;min-width:24px}
.lp .pbody th{background:#eef5fb;font-weight:700}
.lp .pbody font[size="1"]{font-size:.7em}.lp .pbody font[size="2"]{font-size:.85em}.lp .pbody font[size="3"]{font-size:1em}.lp .pbody font[size="4"]{font-size:1.2em}.lp .pbody font[size="5"]{font-size:1.45em}.lp .pbody font[size="6"]{font-size:1.8em}.lp .pbody font[size="7"]{font-size:2.2em}
.lp .patt{margin-top:14px;font-size:10pt;color:#334a63}
.lp .psig{display:flex;justify-content:space-between;align-items:flex-end;gap:18px;margin-top:26px;break-inside:avoid}
.lp .psig small{display:block;color:#6b7c93;font-size:9pt}
.lp .pby b{display:block;font-size:11pt}.lp .pby span{display:block;color:#516479;font-size:9.5pt}
.lp .psg{flex:1;max-width:66mm;text-align:center}.lp .psg i{display:block;border-top:1px solid #8aa0b5;margin-top:4px}
.lp .psg .simg{height:28mm;display:flex;align-items:flex-end;justify-content:center}.lp .psg .simg img{max-height:28mm;max-width:66mm;object-fit:contain;mix-blend-mode:multiply}
.lp .psg b{display:block;font-size:11pt;margin-top:4px}.lp .psg span{display:block;color:#516479;font-size:9.5pt}
.lp .pst{width:30mm;height:30mm;border:1.5px dashed #b9cde0;border-radius:50%;display:grid;place-items:center;text-align:center;color:#9aaec2;font-size:8.5pt;flex-shrink:0}
.lp .pst.has{border:0}.lp .pst img{width:30mm;height:30mm;object-fit:contain}
.lp .pceo{width:54mm;text-align:center;flex-shrink:0}.lp .pceo i{display:block;border-top:1px solid #8aa0b5;margin-top:2px}
.lp .pceo .pci{position:relative;height:31mm}.lp .pceo .pci .st{position:absolute;inset:0;margin:auto;width:31mm;height:31mm;object-fit:contain;opacity:.9}
.lp .pceo .pci .cs{position:absolute;inset-inline:0;bottom:1mm;margin:auto;max-height:27mm;max-width:54mm;object-fit:contain;z-index:1;mix-blend-mode:multiply}
.lp .pceo b{display:block;font-size:11pt;margin-top:4px}.lp .pceo span{display:block;color:#516479;font-size:9.5pt}
.lp .pfoot{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-top:6px;border-top:1px solid #d6e4f0;font-size:8pt;line-height:1.5;color:#6b7c93}
.lp .pwmk{position:fixed;inset:0;display:grid;place-items:center;pointer-events:none;font:900 90pt/1 "Sora",Arial,sans-serif;color:rgba(192,57,43,.08);transform:rotate(-24deg)}
`;

/* ---------- state ---------- */
const CO = { me: null, meBusy: false, meAt: 0, who: null, items: [], refs: [], rcpts: [], loaded: false, busy: false, err: false, at: 0, people: null, admin: null, dele: null, sign: null, report: null, repMonth: '', f: { kind: '', dept: '', status: '', from: '', to: '', late: false }, lastIn: null };
const coMyDepts = () => { const m = CO.me || {}; return [...new Set([...(m.depts || []), ...(m.dele || []).map(d => d.dept)])]; };
function canCorr() {
  if (!SRV.on) return false;
  if (CO.who !== CUR) coReset();
  if (!CO.me && SRV.me && !SRV.me.must && !CO.meBusy && Date.now() - (CO.meTry || 0) > 30000) { CO.meTry = Date.now(); setTimeout(() => corrMeLoad(true), 0); }
  const m = CO.me; return !!m && m.ok && (m.ceo || coMyDepts().length > 0 || m.refs);
}
const coCount = () => { const c = (CO.me || {}).counts || {}; return (c.inbox || 0) + (c.refs || 0) + (c.pending || 0) + (c.overdue || 0) + ibUnseen(); };
function coReset() { Object.assign(IB, { items: [], loaded: false, busy: false, err: false, at: 0, f: 'todo', open: null, last: null, lastN: null }); Object.assign(CO, { me: null, meAt: 0, meTry: 0, items: [], refs: [], rcpts: [], loaded: false, err: false, at: 0, people: null, admin: null, dele: null, sign: null, report: null, lastIn: null }); CO.who = CUR; delete UI.tab.corr; UI.flt.coMine = ''; }
async function corrMeLoad(force) {
  if (!SRV.on || !sb || CO.meBusy) return;
  if (!force && CO.meAt && Date.now() - CO.meAt < 20000) return;
  if (CO.who !== CUR) coReset();
  CO.meBusy = true;
  try {
    const r = await sb.rpc('corr_me');
    if (!r.error && r.data) {
      const was = canCorr(), before = coCount(), inBefore = CO.lastIn;
      CO.me = r.data; CO.meAt = Date.now();
      const c = CO.me.counts || {}, nin = (c.inbox || 0) + (c.refs || 0);
      if (inBefore !== null && nin > inBefore) toast(t('co.newInToast'), 'warn');
      CO.lastIn = nin;
      ibNewMail(CO.me.mail);
      if (was !== canCorr() || before !== coCount()) applyShell();
    }
  } catch (e) {}
  CO.meBusy = false;
}
setInterval(() => { if (SRV.on && SRV.me && !SRV.me.must && !document.hidden) corrMeLoad(true); }, 60000);

async function corrLoad() {
  if (CO.busy || !SRV.on) return;
  CO.busy = true; CO.err = false;
  try {
    const cols = 'id,kind,dept,status,priority,lang,subject,to_external,to_depts,circular,letter_date,due_date,replied_at,reply_to,number,version,root_id,prev_id,superseded_by,writer,writer_name,writer_role,approved_name,approved_at,sent_at,stamped_at,created_at,updated_at';
    const [a, b, c] = await Promise.all([
      sb.from('correspondence').select(cols).order('created_at', { ascending: false }).limit(1000),
      sb.from('corr_referrals').select('id,corr_id,dept,to_user,to_name,instruction,note,by_name,at,response,responded_at').order('at', { ascending: false }).limit(1000),
      sb.from('corr_receipts').select('corr_id,dept,received_at,received_name').limit(5000)
    ]);
    if (a.error) throw a.error;
    CO.items = a.data || []; CO.refs = b.error ? [] : b.data || []; CO.rcpts = c.error ? [] : c.data || [];
    CO.loaded = true; CO.at = Date.now();
  } catch (e) { CO.err = true; CO.loaded = true; CO.at = Date.now(); }
  CO.busy = false;
  if (UI.page === 'corr') render();
}
const coRefresh = async () => { await Promise.all([corrLoad(), corrMeLoad(true)]); };
const coRow = id => CO.items.find(x => x.id === id);
const coTargets = r => (r.kind !== 'int' ? [] : r.circular ? CO_DEPTS.map(d => d.code).filter(c => c !== r.dept) : (r.to_depts || []).filter(c => c !== r.dept));
const coToText = (r, l) => (r.kind === 'out' ? String(r.to_external || '').split('\n')[0] || '—' : r.circular ? (l === 'ar' || (!l && LANG === 'ar') ? LTP.ar.all : LTP.en.all) : coTargets(r).map(c => coDept(c, l)).join('، ') || '—');
const coLate = r => !!r.due_date && ['sent', 'archived'].includes(r.status) && !r.replied_at && !r.superseded_by && r.due_date < today();
const coHidden = r => !!r.superseded_by && CO.items.some(x => x.id === r.superseded_by);
const coRcvd = (r, dept) => CO.rcpts.some(x => x.corr_id === r.id && x.dept === dept);
const coStTone = s => ({ draft: '', pending: 'warn', approved: 'info', sent: 'ok', archived: '' }[s] || '');
function coErr(e) {
  const m = String((e && e.message) || '');
  if (e && e.code === '42501') return t('err.noaccess');
  const k = { 'no stamp': 'noStamp', 'not approved': 'notApproved', 'already sent': 'alreadySent', subject: 'subject', recipient: 'recipient', 'too long': 'tooLong', dates: 'dates', person: 'person', 'open version': 'openVersion', reply_to: 'reply_to', response: 'response' }[m];
  return k ? t('co.err.' + k) : t('co.err.fail');
}
async function coRpc(fn, args) {
  try { const r = await sb.rpc(fn, args); if (r.error) { toast(coErr(r.error), 'bad'); return null; } return { data: r.data }; }
  catch (e) { toast(t('co.err.fail'), 'bad'); return null; }
}

/* ---------- the page ---------- */
function coTable(rows, opts = {}) {
  if (!rows.length) return `<p class="mut" style="padding:14px 4px">${esc(t(opts.emptyKey || 'co.noMatch'))}</p>`;
  return `<div class="tw"><table class="colist"><thead><tr><th>${esc(t('co.no'))}</th><th>${esc(t('co.kind'))}</th><th>${esc(t('co.subject'))}</th><th>${esc(t('co.fromTo'))}</th><th>${esc(t('co.date'))}</th><th>${esc(t('co.status'))}</th></tr></thead><tbody>${rows.map(r => {
    const chips = [r.priority === 'urgent' ? chip(t('co.p.urgent'), 'bad') : '', coLate(r) ? chip(t('co.overdue'), 'bad') : r.due_date && !r.replied_at && ['sent', 'archived'].includes(r.status) ? chip(t('co.dueOn', { d: fmtDate(r.due_date) }), 'warn') : '', r.replied_at && r.due_date ? chip(t('co.replied'), 'ok') : '',
      r.stamped_at ? chip(t('co.stamped'), 'ok') : '', r.superseded_by ? chip(t('co.older'), '') : '', r.version > 1 ? chip(t('co.version', { n: r.version }), 'info') : '', opts.inbox && opts.inbox(r) ? chip(t('co.newIn'), 'warn') : ''].join('');
    return `<tr class="corow" data-act="coOpen" data-id="${esc(r.id)}"><td><b class="coid">${esc(r.number || t('co.s.draft'))}</b></td><td>${chip(r.kind === 'out' ? t('co.k.out') : r.circular ? t('co.k.circ') : t('co.k.int'), r.kind === 'out' ? 'info' : '')}</td><td class="cocut"><b>${esc(r.subject || '—')}</b><div class="cochips">${chips}</div></td><td class="cocut mut">${esc(coDept(r.dept))} ← ${esc(coToText(r))}</td><td>${esc(fmtDate(r.letter_date))}</td><td>${chip(t('co.s.' + r.status), coStTone(r.status))}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}
function coTabs() {
  const m = CO.me || {}, my = coMyDepts(), c = m.counts || {}, tabs = [];
  if (my.length || m.refs) tabs.push(['inbox', t('co.tab.inbox'), (c.inbox || 0) + (c.refs || 0) || undefined]);
  if (my.length) tabs.push(['mine', t('co.tab.mine'), c.pending || undefined]);
  tabs.push(['all', t('co.tab.all')]);
  // email is split in two: the general mailbox (info@, routed by the Executive office) and the departments' own mailboxes
  if (ibRouter()) tabs.push(['mailg', t('ib.tab.gen'), ibCount('gen') || undefined]);
  if (m.ceo || my.length) tabs.push(['maild', t('ib.tab.dept'), ibCount('dept') || undefined]);
  if (m.ceo) tabs.push(['report', t('co.tab.report')]);
  if (m.ceo || (m.depts || []).length) tabs.push(['settings', t('co.tab.settings')]);
  return tabs;
}
function pgCorr() {
  if (CO.who !== CUR) coReset();
  if (!CO.me) { setTimeout(() => corrMeLoad(true), 0); return `<div class="pg">${phead(t('page.corr'), t('co.desc'))}<p class="mut">${esc(t('co.loading'))}</p></div>`; }
  if ((!CO.loaded || (!CO.err && Date.now() - CO.at > 60000)) && !CO.busy && !CED) setTimeout(corrLoad, 0);
  if ((!IB.loaded || Date.now() - IB.at > 60000) && !IB.busy) setTimeout(ibLoad, 0);
  const m = CO.me, my = coMyDepts(), tabs = coTabs();
  let tab = UI.tab.corr; if (tab === 'mail') tab = ibRouter() ? 'mailg' : 'maild';
  if (!tabs.some(x => x[0] === tab)) tab = tabs[0][0];
  UI.tab.corr = tab;
  const acts = my.length ? btn('coNew', t('co.newInt'), { icon: 'plus', data: { k: 'int' } }) + btn('coNew', t('co.newOut'), { cls: 'pri', icon: 'plus', data: { k: 'out' } }) : '';
  const notes = [
    ...(m.dele || []).map(d => `<div class="note info">${ic('users')}<div>${esc(t('co.dele', { d: coDept(d.dept), e: fmtDate(d.ends) }))}</div></div>`),
    (m.counts || {}).overdue ? `<div class="note warn" style="align-items:center">${ic('clock')}<div style="flex:1"><b>${esc(t('co.overdueNote', { n: m.counts.overdue }))}</b></div>${btn('coShowLate', t('co.showOverdue'), { cls: 'sm' })}</div>` : ''
  ].join('');
  let body = '';
  if (['inbox', 'mine', 'all'].includes(tab) && !CO.loaded) body = card(`<p class="mut" style="padding:14px 4px">${esc(t('co.loading'))}</p>`);
  else if (['inbox', 'mine', 'all'].includes(tab) && CO.err) body = `<div class="note warn">${ic('alert')}<div>${esc(t('co.loadFail'))} ${btn('coReload', t('co.retry'), { cls: 'sm', icon: 'refresh' })}</div></div>`;
  else if (tab === 'inbox') body = coInboxHTML();
  else if (tab === 'mine') body = coMineHTML();
  else if (tab === 'all') body = coAllHTML();
  else if (tab === 'mailg') body = ibHTML('gen');
  else if (tab === 'maild') body = ibHTML('dept');
  else if (tab === 'report') body = coReportHTML();
  else if (tab === 'settings') body = coSettingsHTML();
  return `<div class="pg">${phead(t('page.corr'), t('co.desc'), acts)}${notes}${tabsBar('corr', tabs)}${body}</div>`;
}
VIEWS.corr = pgCorr;
function coInboxHTML() {
  const my = coMyDepts(), uid = (CO.me || {}).uid;
  const refs = CO.refs.filter(f => f.to_user === uid).sort((a, b) => (!a.response) - (!b.response) || (a.at < b.at ? 1 : -1));
  const memos = CO.items.filter(r => r.kind === 'int' && ['sent', 'archived'].includes(r.status) && !my.includes(r.dept) && coTargets(r).some(d => my.includes(d)) && !coHidden(r));
  const unread = r => coTargets(r).some(d => my.includes(d) && !coRcvd(r, d));
  memos.sort((a, b) => unread(b) - unread(a) || (a.sent_at < b.sent_at ? 1 : -1));
  const refsHTML = refs.length ? card(chead(t('co.refsT')) + `<div class="tw"><table class="colist"><tbody>${refs.map(f => { const r = coRow(f.corr_id) || {}; return `<tr class="corow" data-act="coOpen" data-id="${esc(f.corr_id)}"><td><b class="coid">${esc(r.number || '—')}</b></td><td class="cocut"><b>${esc(r.subject || '—')}</b><div class="cochips">${chip(t('co.ins.' + f.instruction), 'info')}${f.note ? `<span class="mut sm">${esc(f.note)}</span>` : ''}</div></td><td class="mut">${esc(t('co.refBy', { n: f.by_name }))}</td><td>${esc(fmtDate(String(f.at).slice(0, 10)))}</td><td>${f.response ? chip(t('co.refDone'), 'ok') : chip(t('co.refWait'), 'warn')}</td></tr>`; }).join('')}</tbody></table></div>`) : '';
  const memosHTML = my.length ? card(chead(t('co.memosT')) + coTable(memos, { inbox: unread, emptyKey: 'co.none' })) : '';
  return (refsHTML + memosHTML) || card(emptyState(t('co.none'), t('co.noneD')));
}
function coMineHTML() {
  const my = coMyDepts(), st = UI.flt.coMine || '';
  const rows = CO.items.filter(r => my.includes(r.dept) && !coHidden(r) && (!st || r.status === st));
  const seg = `<div class="cofilt">${['', 'draft', 'pending', 'approved', 'sent', 'archived'].map(s => `<button type="button" class="${st === s ? 'on' : ''}" data-act="coMineF" data-s="${s}">${esc(s ? t('co.s.' + s) : t('co.fStatus'))}<span class="n">${CO.items.filter(r => my.includes(r.dept) && !coHidden(r) && (!s || r.status === s)).length}</span></button>`).join('')}</div>`;
  return card(seg + coTable(rows, { emptyKey: 'co.none' }));
}
function coAllHTML() {
  const f = CO.f, q = String(UI.q.corr || '').trim().toLowerCase();
  const rows = CO.items.filter(r => (!f.kind || r.kind === f.kind) && (!f.dept || r.dept === f.dept || coTargets(r).includes(f.dept)) && (!f.status || r.status === f.status)
    && (!f.from || r.letter_date >= f.from) && (!f.to || r.letter_date <= f.to) && (!f.late || coLate(r))
    && (!q || [r.number, r.subject, r.to_external, r.writer_name, r.approved_name, coDept(r.dept, 'ar'), coDept(r.dept, 'en'), coToText(r, 'ar'), coToText(r, 'en')].join(' ').toLowerCase().includes(q)));
  const sel = (k, opts) => `<select class="in" data-cof="${k}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${f[k] === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const filters = `<div class="cofilters">${searchBox('corr', t('co.search'))}
    ${sel('kind', [['', t('co.fKind')], ['out', t('co.k.out')], ['int', t('co.k.int')]])}
    ${sel('dept', [['', t('co.fDept')], ...CO_DEPTS.map(d => [d.code, coDept(d.code)])])}
    ${sel('status', [['', t('co.fStatus')], ...['draft', 'pending', 'approved', 'sent', 'archived'].map(s => [s, t('co.s.' + s)])])}
    <label class="codt"><span>${esc(t('co.from'))}</span><input type="date" class="in" data-cof="from" value="${esc(f.from)}"></label>
    <label class="codt"><span>${esc(t('co.until'))}</span><input type="date" class="in" data-cof="to" value="${esc(f.to)}"></label>
    <label class="cochk"><input type="checkbox" data-cof="late" ${f.late ? 'checked' : ''}> ${esc(t('co.fOverdue'))}</label></div>`;
  return card(filters + coTable(rows));
}
A_.coNew = d => coEdit(null, { kind: d.k === 'int' ? 'int' : 'out' });
A_.coOpen = d => coView(d.id);
A_.coReload = () => { CO.loaded = false; render(); coRefresh(); };
A_.coMineF = d => { UI.flt.coMine = d.s; render(); };
A_.coShowLate = () => { UI.tab.corr = 'all'; CO.f = { kind: '', dept: '', status: '', from: '', to: '', late: true }; UI.q.corr = ''; render(true); };
document.addEventListener('change', e => {
  const el = e.target; if (!el.dataset || !el.dataset.cof) return;
  CO.f[el.dataset.cof] = el.type === 'checkbox' ? el.checked : el.value; render();
});

/* ---------- settings: department person and stamp (CEO), my signature, delegation ---------- */
async function coSettingsLoad() {
  const m = CO.me || {};
  const jobs = [sb.rpc('corr_people'), sb.rpc('corr_dele_list'), sb.rpc('mail_boxes')];
  if (m.ceo) jobs.push(sb.rpc('corr_admin'));
  const [p, d, mb, a] = await Promise.all(jobs);
  CO.boxes = mb.error ? [] : mb.data || [];
  CO.people = p.error ? [] : p.data || []; CO.dele = d.error ? [] : d.data || [];
  if (a) CO.admin = a.error ? null : a.data;
  if ((m.depts || []).length || m.ceo) { const s = await sb.from('corr_signs').select('path').eq('user_id', m.uid).maybeSingle(); CO.sign = s.error || !s.data ? '' : s.data.path; }
  if (UI.page === 'corr') render();
}
const coImgCache = {};
async function coSignedUrl(bucket, path) {
  if (!path) return '';
  const k = bucket + ':' + path; if (coImgCache[k] && coImgCache[k].t > Date.now() - 240000) return coImgCache[k].u;
  try { const r = await sb.storage.from(bucket).createSignedUrl(path, 300); if (r.error) return ''; coImgCache[k] = { u: r.data.signedUrl, t: Date.now() }; return r.data.signedUrl; } catch (e) { return ''; }
}
async function coDataUrl(bucket, path) {
  if (!path) return '';
  try { const r = await sb.storage.from(bucket).download(path); if (r.error || !r.data) return ''; return await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result || '')); fr.onerror = () => res(''); fr.readAsDataURL(r.data); }); } catch (e) { return ''; }
}
function coSettingsHTML() {
  const m = CO.me || {};
  if (CO.people === null) { setTimeout(coSettingsLoad, 0); CO.people = undefined; }
  if (!CO.people) return card(`<p class="mut">${esc(t('co.loading'))}</p>`);
  const people = CO.people.filter(p => p.role !== 'courier');
  const pOpts = (sel, skip) => people.filter(p => p.id !== skip).map(p => `<option value="${esc(p.id)}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)} · ${esc(t('role.' + p.role))}</option>`).join('');
  let out = '';
  if (m.ceo && CO.admin) {
    out += card(chead(t('co.set.depts'), t('co.set.deptsD')) + `<div class="tw"><table class="colist"><tbody>${CO.admin.depts.map(d => { const cur = (d.members[0] || {}).id || ''; return `<tr><td><b>${esc(coDept(d.code))}</b></td><td><span class="coletter">${esc(d.letter)}</span></td><td style="min-width:260px"><select class="in" data-coset="${esc(d.code)}"><option value="">${esc(t('co.set.nobody'))}</option>${pOpts(cur)}</select></td></tr>`; }).join('')}</tbody></table></div>`);
    out += card(chead(t('co.set.stamp'), t('co.set.stampD')) + `<div class="coimg"><span id="coStampPrev" class="coprev">${esc(t('co.set.none'))}</span>${btn('coUpStamp', t('co.set.upload'), { cls: 'sm', icon: 'upload' })}${CO.admin.stamp ? btn('coRmStamp', t('co.set.remove'), { cls: 'sm bad', icon: 'trash' }) : ''}</div>`);
    if (CO.admin.stamp) coSignedUrl('corr-sign', CO.admin.stamp).then(u => { const el = $('#coStampPrev'); if (el && u) el.innerHTML = `<img alt="" src="${esc(u)}">`; });
  }
  if ((m.depts || []).length || m.ceo) {
    out += card(chead(t(m.ceo ? 'co.set.ceoSign' : 'co.set.sign'), t(m.ceo ? 'co.set.ceoSignD' : 'co.set.signD')) + `<div class="coimg"><span id="coSignPrev" class="coprev">${esc(t('co.set.none'))}</span>${btn('coUpSign', t('co.set.upload'), { cls: 'sm', icon: 'upload' })}${CO.sign ? btn('coRmSign', t('co.set.remove'), { cls: 'sm bad', icon: 'trash' }) : ''}</div>`);
    if (CO.sign) coSignedUrl('corr-sign', CO.sign).then(u => { const el = $('#coSignPrev'); if (el && u) el.innerHTML = `<img alt="" src="${esc(u)}">`; });
  }
  if ((m.ceo || (m.depts || []).length) && (CO.boxes || []).length) {
    out += card(chead(t('ml.boxes'), t('ml.boxesD')) + `<div class="tw"><table class="colist"><tbody>${CO.boxes.map(b => `<tr>
      <td><b>${esc(b.dept === 'general' ? t('ml.general') : coDept(b.dept))}</b><br><small class="mut" dir="ltr">${esc(b.email)}</small></td>
      <td>${b.connected ? chip(t('ml.linked'), 'ok') + `<br><small class="mut">${esc(t('ml.linkedBy', { n: b.connected_name || '—', d: b.connected_at ? fmtDate(String(b.connected_at).slice(0, 10)) : '—' }))}</small>` : chip(t('ml.unlinked'), 'warn')}</td>
      <td style="text-align:end">${b.can_link ? btn('coMailLink', t(b.connected ? 'ml.relink' : 'ml.link'), { cls: 'sm' + (b.connected ? '' : ' pri'), icon: 'link', data: { dept: b.dept } }) : ''}</td></tr>`).join('')}</tbody></table></div>
      <p class="mut sm">${esc(t('ml.howLink'))}</p>`);
  }
  if (m.ceo || (m.depts || []).length) {
    const deptOpts = (m.ceo ? CO_DEPTS.map(d => d.code) : m.depts).map(c => `<option value="${esc(c)}">${esc(coDept(c))}</option>`).join('');
    const list = (CO.dele || []).length ? `<div class="tw"><table class="colist"><tbody>${CO.dele.map(x => `<tr><td>${esc(t('co.set.deleRow', { from: x.from || '—', to: x.to || '—', d: coDept(x.dept), s: fmtDate(x.starts), e: fmtDate(x.ends) }))}</td><td style="text-align:end">${btn('coDeleEnd', t('co.set.deleEnd'), { cls: 'sm bad', data: { id: x.id } })}</td></tr>`).join('')}</tbody></table></div>` : `<p class="mut">${esc(t('co.set.deleNone'))}</p>`;
    out += card(chead(t('co.set.dele'), t('co.set.deleD')) + `<div class="codele"><label class="fld"><span>${esc(t('co.dept'))}</span><select class="in" id="coDeleDept">${deptOpts}</select></label><label class="fld"><span>${esc(t('co.set.deleTo'))}</span><select class="in" id="coDeleTo"><option value=""></option>${pOpts('', m.uid)}</select></label><label class="fld"><span>${esc(t('co.set.deleFrom'))}</span><input type="date" class="in" id="coDeleS" value="${esc(today())}"></label><label class="fld"><span>${esc(t('co.set.deleUntil'))}</span><input type="date" class="in" id="coDeleE"></label>${btn('coDeleAdd', t('co.set.deleAdd'), { cls: 'pri', icon: 'plus' })}</div>${list}`);
  }
  return out;
}
document.addEventListener('change', async e => {
  const el = e.target; if (!el.dataset || !el.dataset.coset) return;
  const r = await coRpc('corr_set_member', { p_dept: el.dataset.coset, p_user: el.value || null });
  if (r) { CO.admin = r.data; toast(t('co.set.saved')); corrMeLoad(true); render(); }
});
function coPickImage(cb) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/png,image/jpeg,image/webp';
  i.onchange = () => { const f = i.files && i.files[0]; if (!f) return; if (f.size > 1048576) { toast(t('co.attachTooBig').replace('10', '1'), 'warn'); return; } cb(f); };
  i.click();
}
const coExt = f => ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[f.type] || 'png');
A_.coUpSign = () => coPickImage(async f => {
  const path = `user/${CO.me.uid}/${Date.now()}.${coExt(f)}`;
  const up = await sb.storage.from('corr-sign').upload(path, f, { contentType: f.type, upsert: false });
  if (up.error) { toast(t('co.attachFail'), 'bad'); return; }
  if (await coRpc('corr_set_sign', { p_path: path })) { CO.sign = path; toast(t('co.set.saved')); render(); }
});
/* before Zoho opens: which email to sign in with (the most common failure is being signed in to Zoho with another email) */
A_.coMailLink = d => {
  const b = (CO.boxes || []).find(x => x.dept === d.dept) || {};
  const name = d.dept === 'general' ? t('ml.general') : coDept(d.dept);
  openModal({ title: t('ml.preT', { d: name }), size: 'sm', noCancel: false,
    body: `<p>${esc(t('ml.pre1'))}</p><p class="mlmail" dir="ltr">${esc(b.email || '')}</p><ol class="mlsteps"><li>${esc(t('ml.pre2'))}</li><li>${esc(t('ml.pre3'))}</li><li>${esc(t('ml.pre4'))}</li></ol>`,
    extraFoot: btn('coMailGo', t('ml.preGo'), { cls: 'pri', icon: 'link', data: { dept: d.dept } }) });
};
A_.coMailGo = async d => {
  const w = window.open('', '_blank');   // opened on the click, so the browser lets it through
  closeModal();
  try {
    const { data, error } = await sb.functions.invoke('zoho-mail', { body: { action: 'link_url', dept: d.dept } });
    if (error || !data || !data.url) throw error || new Error('url');
    if (w && !w.closed) w.location.href = data.url; else window.location.href = data.url;
    toast(t('ml.linkOpened', { e: data.email }));
  } catch (e) { if (w && !w.closed) w.close(); toast(t('ml.linkErr'), 'bad'); }
};
/* back from Zoho: the result comes in the address (?zm=...), shown once, then taken out of the address */
async function zohoResult() {
  const q = new URLSearchParams(location.search), r = q.get('zm');
  if (!r) return;
  history.replaceState(null, '', location.pathname + location.hash);
  if (!(CO.boxes || []).length) { try { const mb = await sb.rpc('mail_boxes'); CO.boxes = mb.error ? [] : mb.data || []; } catch (e) {} }
  const dept = q.get('zd') || '', b = (CO.boxes || []).find(x => x.dept === dept) || {};
  const name = dept === 'general' ? t('ml.general') : (dept ? coDept(dept) : '');
  const ok = r === 'linked';
  const known = ['linked', 'mismatch', 'expired', 'cancelled', 'token', 'unknown'].includes(r) ? r : 'token';
  const text = t('ml.r.' + known + 'D', { d: name, e: b.email || '', g: q.get('zg') || '-', x: q.get('ze') || '' });
  openModal({ title: t('ml.r.' + known, { d: name }), size: 'sm', noCancel: true,
    body: `<div class="mlres ${ok ? 'ok' : 'bad'}">${ic(ok ? 'check' : 'alert')}</div><p>${esc(text)}</p>`,
    extraFoot: `<button type="button" class="btn pri" data-act="closeModal">${esc(t('act.close'))}</button>` });
  if (canView('corr')) { UI.page = 'corr'; corrMeLoad(true); render(); }
}
A_.coRmSign = async () => { if (await coRpc('corr_set_sign', { p_path: null })) { CO.sign = ''; render(); } };
A_.coUpStamp = () => coPickImage(async f => {
  const path = `stamp/${Date.now()}.${coExt(f)}`;
  const up = await sb.storage.from('corr-sign').upload(path, f, { contentType: f.type, upsert: false });
  if (up.error) { toast(t('co.attachFail'), 'bad'); return; }
  if (await coRpc('corr_set_stamp', { p_path: path })) { CO.admin.stamp = path; toast(t('co.set.saved')); render(); }
});
A_.coRmStamp = async () => { if (await coRpc('corr_set_stamp', { p_path: null })) { CO.admin.stamp = null; render(); } };
A_.coDeleAdd = async () => {
  const to = $('#coDeleTo').value, s = $('#coDeleS').value, e = $('#coDeleE').value;
  if (!to) { toast(t('co.err.person'), 'warn'); return; }
  if (!s || !e || e < s) { toast(t('co.err.dates'), 'warn'); return; }
  if (await coRpc('corr_delegate', { p_dept: $('#coDeleDept').value, p_to: to, p_starts: s, p_ends: e })) { toast(t('co.set.saved')); coSettingsLoad(); corrMeLoad(true); }
};
A_.coDeleEnd = async d => { if (await coRpc('corr_delegate_end', { p_id: Number(d.id) })) { coSettingsLoad(); corrMeLoad(true); } };

/* ---------- monthly report (CEO) ---------- */
function coReportHTML() {
  const mo = CO.repMonth || today().slice(0, 7);
  if (!CO.report || CO.report.mo !== mo) { if (!CO.report || !CO.report.busy) { CO.report = { mo, busy: true }; coRpc('corr_report', { p_month: mo + '-01' }).then(r => { CO.report = { mo, data: r ? r.data : null }; if (UI.page === 'corr') render(); }); } return card(`<p class="mut">${esc(t('co.loading'))}</p>`); }
  const d = CO.report.data; if (!d) return `<div class="note warn">${ic('alert')}<div>${esc(t('co.err.fail'))}</div></div>`;
  const avg = h => (h === null || h === undefined ? '—' : h >= 48 ? t('co.rep.days', { n: Math.round(h / 24 * 10) / 10 }) : t('co.rep.hours', { n: h }));
  const rows = d.depts.map(x => `<tr><td><b>${esc(coDept(x.dept))}</b></td><td>${nf(x.out)}</td><td>${nf(x.int)}</td><td>${nf(x.received)}</td><td>${nf(x.replies)}</td><td>${esc(avg(x.avg_hours))}</td><td>${x.owes ? chip(nf(x.owes), 'bad') : '0'}</td><td>${x.waiting ? chip(nf(x.waiting), 'warn') : '0'}</td></tr>`).join('');
  const late = d.overdue.length ? `<div class="tw"><table class="colist"><tbody>${d.overdue.map(x => `<tr class="corow" data-act="coOpen" data-id="${esc(x.id)}"><td><b class="coid">${esc(x.number || '—')}</b></td><td class="cocut"><b>${esc(x.subject)}</b></td><td>${esc(coDept(x.dept))} ← ${esc(x.kind === 'out' ? x.to : String(x.to || '').split(',').map(c => coDept(c)).join('، '))}</td><td>${chip(t('co.dueOn', { d: fmtDate(x.due) }), 'bad')}</td></tr>`).join('')}</tbody></table></div>` : `<p class="mut">—</p>`;
  return card(`<div class="cofilters"><label class="codt"><span>${esc(t('co.rep.month'))}</span><input type="month" class="in" id="coRepMonth" value="${esc(mo)}"></label>${btn('coRepPrint', t('co.rep.print'), { cls: 'sm', icon: 'printer' })}</div>
    <div class="tw"><table class="colist"><thead><tr><th>${esc(t('co.dept'))}</th><th>${esc(t('co.rep.out'))}</th><th>${esc(t('co.rep.int'))}</th><th>${esc(t('co.rep.recv'))}</th><th>${esc(t('co.rep.replies'))}</th><th>${esc(t('co.rep.avg'))}</th><th>${esc(t('co.rep.owes'))}</th><th>${esc(t('co.rep.waiting'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`)
    + card(chead(t('co.rep.overdueT')) + late);
}
document.addEventListener('change', e => { if (e.target.id === 'coRepMonth' && e.target.value) { CO.repMonth = e.target.value; render(); } });
A_.coRepPrint = () => {
  const d = CO.report && CO.report.data; if (!d) return;
  const head = [t('co.dept'), t('co.rep.out'), t('co.rep.int'), t('co.rep.recv'), t('co.rep.replies'), t('co.rep.avg'), t('co.rep.owes'), t('co.rep.waiting')];
  const avg = h => (h === null || h === undefined ? '—' : t('co.rep.hours', { n: h }));
  const body = `<table class="list"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${d.depts.map(x => `<tr><td>${esc(coDept(x.dept))}</td><td>${x.out}</td><td>${x.int}</td><td>${x.received}</td><td>${x.replies}</td><td>${esc(avg(x.avg_hours))}</td><td>${x.owes}</td><td>${x.waiting}</td></tr>`).join('')}</tbody></table>
    <h2>${esc(t('co.rep.overdueT'))}</h2>${d.overdue.length ? `<table class="list"><tbody>${d.overdue.map(x => `<tr><td>${esc(x.number || '')}</td><td>${esc(x.subject)}</td><td>${esc(coDept(x.dept))}</td><td>${esc(fmtDate(x.due))}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">—</p>'}`;
  printHTML(docHTML({ title: t('co.tab.report'), sub: CO.report.mo, body }));
};

/* ---------- the paper for one letter (on screen and printed) ---------- */
function coPaper(r, x = {}) {
  const l = r.lang === 'en' ? 'en' : 'ar', P = LTP[l], isInt = r.kind === 'int';
  const num = r.number ? `<span class="num">${esc(r.number)}</span>${r.version > 1 ? ` <span class="ph">(${esc(P.version)} ${r.version})</span>` : ''}` : `<span class="pend">— ${esc(P.pending)}</span>`;
  const title = isInt ? `<div class="ptitle"><span>${esc(r.circular ? P.circ : P.memo)}</span>${r.priority === 'urgent' ? `<span class="purg">${esc(P.urgent)}</span>` : ''}</div>` : r.priority === 'urgent' ? `<div class="ptitle"><span class="purg">${esc(P.urgent)}</span></div>` : '';
  const toVal = isInt ? (r.circular ? P.all : coTargets(r).map(c => coDept(c, l)).join('، ')) : r.to_external;
  const to = x.edit ? x.toField : `<div class="pfld"><span class="lb">${esc(P.to)}:</span><div class="v">${esc(toVal || '—')}</div></div>`;
  const from = isInt ? `<div class="pfld"><span class="lb">${esc(P.from)}:</span><div class="v">${esc(coDept(r.dept, l))}</div></div>` : '';
  const subj = x.edit ? x.subjField : `<div class="pfld psubj"><span class="lb">${esc(P.subject)}:</span><div class="v">${esc(r.subject || '—')}</div></div>`;
  const ref = x.parentNo ? `<div class="pfld pref"><span class="lb">${esc(P.ref)}:</span><div class="v" dir="auto">${esc(x.parentNo)}</div></div>` : '';
  const body = x.edit ? x.bodyField : `<div class="pbody">${ltrClean(r.body || '')}</div>`;
  const att = !x.edit && x.attCount ? `<div class="patt">${esc(P.att)}: ${x.attCount}</div>` : '';
  const approved = !!r.approved_name;
  const sig = `<div class="psig"><div class="pby"><small>${esc(P.by)}</small><b>${esc(r.writer_name || '—')}</b><span>${esc(ltRole(r.writer_role, l))}</span></div>
    <div class="psg"><small>${esc(approved ? P.approver : P.sign)}</small><div class="simg">${x.signImg ? `<img alt="" src="${esc(x.signImg)}">` : ''}</div><i></i>${approved ? `<b>${esc(r.approved_name)}</b><span>${esc(ltRole(r.approved_role, l))}</span>` : ''}</div>
    ${r.stamped_at ? `<div class="pceo"><small>${esc(P.ceoStamp)}</small><div class="pci">${x.stampImg ? `<img class="st" alt="" src="${esc(x.stampImg)}">` : ''}${x.ceoSignImg ? `<img class="cs" alt="" src="${esc(x.ceoSignImg)}">` : ''}</div><i></i><b>${esc(r.stamped_name || '')}</b><span>${esc(P.ceo)}</span></div>` : `<div class="pst">${esc(P.stamp)}</div>`}</div>`;
  const foot = `<div class="pfoot ${x.print ? 'pfx' : ''}"><span>oceanrise · 3PL Logistics · ${esc(P.cr)} <b dir="ltr">${CR_NO}</b></span><span>${r.number ? `<b dir="ltr">${esc(r.number)}</b> · ` : ''}${esc(P.by)}: ${esc(r.writer_name || '—')}</span></div>`;
  const dateLine = x.edit ? x.dateField : ltDateLine(r.letter_date, l);
  const main = `${title}<div class="pmeta"><div>${esc(P.no)}: ${num}</div><div>${esc(P.date)}: <b>${dateLine}</b></div></div>${from}${to}${subj}${ref}${body}${att}${sig}`;
  return { l, main, foot };
}
function coPrintHTML(r, x = {}) {
  const p = coPaper(r, { ...x, print: true });
  const draft = !r.number;
  return `<!doctype html><html lang="${p.l}" dir="${p.l === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${esc(r.number || LTP[p.l].draft)} ${esc(r.subject || '')}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sora:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;600;700&family=Readex+Pro:wght@400;600;700&display=swap"><style>
@page{size:A4 portrait;margin:11mm 16mm 9mm}
*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff}
body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
${LT_PAPER_CSS}
.pgt{width:100%;border-collapse:collapse}.pgt>thead>tr>td,.pgt>tfoot>tr>td,.pgt>tbody>tr>td{padding:0}
.pgt>thead .plh{margin-bottom:6px}
.fsp{height:13mm}
.pfx{position:fixed;bottom:0;inset-inline:0;background:#fff}
@media screen{body{padding:12mm 16mm;max-width:210mm;margin:0 auto}.fsp{display:none}.pfx{position:static;margin-top:16px}}
</style></head><body class="lp" lang="${p.l}">${draft ? `<div class="pwmk">${esc(LTP[p.l].draft)}</div>` : ''}
<table class="pgt"><thead><tr><td>${ltHead(p.l)}</td></tr></thead><tfoot><tr><td><div class="fsp"></div></td></tr></tfoot><tbody><tr><td>${p.main}</td></tr></tbody></table>
${p.foot}</body></html>`;
}

/* ---------- full-screen letter: viewer and editor (above the dashboard, which keeps refreshing underneath) ---------- */
let CED = null;
const LT_ED_CSS = `
#ltrov{position:fixed;inset:0;z-index:90;display:flex;flex-direction:column;background:var(--bg0)}
#ltrov .ltbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 16px;border-bottom:1px solid var(--gb);background:var(--glass);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
#ltrov .ltbar h3{margin:0;font:800 16px/1.2 var(--f-head);direction:ltr;unicode-bidi:isolate}
html[lang="ar"] #ltrov .ltbar h3.dr{direction:rtl;font-family:var(--f-ar)}
#ltrov .ltbar .sp{flex:1}
#ltrov .ltst{font-size:12.5px;font-weight:700;color:var(--mut);display:inline-flex;align-items:center;gap:6px}
#ltrov .ltst::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--ok)}
#ltrov .ltst.dirty::before{background:var(--warn)}#ltrov .ltst.busy::before{background:var(--info);animation:ltpulse 1s infinite}
@keyframes ltpulse{50%{opacity:.3}}
#ltrov .ltlang{display:inline-flex;border:1px solid var(--gb2);border-radius:12px;overflow:hidden}
#ltrov .ltlang button{border:0;background:transparent;color:var(--ink2);font-weight:700;font-size:12.5px;padding:0 12px;height:34px;cursor:pointer}
#ltrov .ltlang button.on{background:var(--grad-btn);color:#fff}
#ltrov .lttools{display:flex;gap:5px;flex-wrap:wrap;align-items:center;padding:8px 16px;border-bottom:1px solid var(--gb);background:var(--glass2)}
#ltrov .ltb{width:34px;height:34px;border-radius:10px;border:1px solid var(--gb);background:var(--field);color:var(--ink);display:inline-grid;place-items:center;cursor:pointer;padding:0}
#ltrov .ltb:hover{border-color:var(--gb2);background:var(--rowh)}#ltrov .ltb.on{border-color:var(--cy);color:var(--cy)}
#ltrov .ltb .ic{font-size:17px}
#ltrov .ltsel{height:34px;border-radius:10px;border:1px solid var(--gb);background:var(--field);color:var(--ink);padding:0 8px;font:inherit;font-size:12.5px}
#ltrov .ltsel option{color:#0a2038}
#ltrov .ltsep{width:1px;height:22px;background:var(--gb2);margin:0 3px}
#ltrov .lttb{position:relative}
#ltrov .lttbp{position:absolute;top:40px;inset-inline-start:0;z-index:5;display:flex;gap:8px;align-items:end;padding:10px;border-radius:12px;background:var(--bg1);border:1px solid var(--gb2);box-shadow:var(--sh)}
#ltrov .lttbp label{display:grid;gap:4px;font-size:11.5px;color:var(--mut);font-weight:700}
#ltrov .lttbp input{width:64px;height:34px;border-radius:9px;border:1px solid var(--gb2);background:var(--field);color:var(--ink);padding:0 8px;font:inherit}
#ltrov .ltscroll{flex:1;overflow:auto;padding:22px 12px 70px}
#ltrov .ltwrap{display:flex;gap:18px;align-items:flex-start;justify-content:center;max-width:1280px;margin:0 auto}
#ltrov .ltside{width:320px;flex-shrink:0;display:grid;gap:12px;position:sticky;top:0}
#ltrov .ltbox{border:1px solid var(--gb);background:var(--glass);border-radius:16px;padding:14px}
#ltrov .ltbox h4{margin:0 0 10px;font:800 13px/1.2 var(--f-head);color:var(--ink2);display:flex;align-items:center;gap:8px}
#ltrov .ltbox .fld{margin-bottom:10px}#ltrov .ltbox .fld>span{font-size:12px;color:var(--mut);font-weight:700}
#ltrov .ltbox .in{height:40px;font-size:13.5px}
#ltrov .ltkv{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;font-size:13px}#ltrov .ltkv span{color:var(--mut)}#ltrov .ltkv b{font-weight:600;overflow-wrap:anywhere}
#ltrov .ltacts{display:grid;gap:8px}#ltrov .ltacts .btn{width:100%;justify-content:flex-start}
#ltrov .ltlist{display:grid;gap:6px;font-size:13px}
#ltrov .ltli{display:flex;gap:8px;align-items:center;padding:8px 10px;border-radius:11px;background:var(--row)}
#ltrov .ltli .grow{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
#ltrov .ltli a,#ltrov .ltlink{color:var(--cy);cursor:pointer;text-decoration:none;font-weight:700}
#ltrov .ltdeps{display:grid;gap:6px;margin-top:4px}#ltrov .ltdeps label{display:flex;gap:8px;align-items:center;font-size:13.5px}
#ltrov .ltlog{max-height:260px;overflow:auto;font-size:12.5px;display:grid;gap:4px}#ltrov .ltlog div{color:var(--ink2)}#ltrov .ltlog small{color:var(--mut)}
#ltrov .ltref{padding:10px;border-radius:12px;background:var(--row);display:grid;gap:6px;font-size:13px}
#ltrov .ltref textarea{min-height:80px;height:auto;padding:10px}
#ltrov .ltpage{width:210mm;max-width:100%;min-height:297mm;background:#fff;box-shadow:0 24px 70px -18px rgba(0,0,0,.55);border-radius:3px;padding:12mm 16mm 10mm;display:flex;flex-direction:column;flex-shrink:1;min-width:0}
${LT_PAPER_CSS.replace(/\.lp/g, '#ltrov .lp')}
#ltrov .lp textarea,#ltrov .lp input{flex:1;min-width:0;border:0;border-bottom:1px dashed #b9cde0;background:transparent;font:inherit;color:inherit;padding:2px 4px;resize:none;outline:0;border-radius:4px 4px 0 0}
#ltrov .lp textarea{overflow:hidden;line-height:1.6;min-height:1.9em}
#ltrov .lp textarea:focus,#ltrov .lp input:focus{border-bottom-color:#1c8fd8;background:#f3f9fe}
#ltrov .lp textarea::placeholder,#ltrov .lp input::placeholder{color:#a8b9ca;font-weight:400;text-decoration:none}
#ltrov .lp .psubj input{font-weight:700}
#ltrov .lp .pmeta input[type=date]{flex:none;width:auto;font-weight:700;font-size:10.5pt;color:#0a2038;border-bottom:1px dashed #b9cde0}
#ltrov .lp .pbody{flex:1;min-height:100mm}
#ltrov .lp .pbody[contenteditable]{outline:0;padding:6px 4px;border-radius:6px;transition:background .2s}
#ltrov .lp .pbody[contenteditable]:focus{background:#fbfdff;box-shadow:inset 0 0 0 1px #e2eef8}
#ltrov .lp .pfoot{margin-top:16px}
@media (max-width:1100px){#ltrov .ltwrap{flex-direction:column;align-items:stretch}#ltrov .ltside{width:auto;position:static}#ltrov .ltpage{margin:0 auto}}
@media (max-width:820px){#ltrov .ltpage{padding:8mm 6mm;min-height:0}#ltrov .lp .plh img{width:52px;height:52px}#ltrov .lp .pwm b{font-size:19px}#ltrov .ltbar h3{font-size:14px}}
.colist .corow{cursor:pointer}
.ibchips{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:4px 0 12px}
.chipbtn{border:1px solid var(--gb);background:transparent;color:inherit;border-radius:999px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer}
.chipbtn.on{background:var(--cy);border-color:var(--cy);color:#04121f;font-weight:700}.chipbtn.on .mut{color:inherit;opacity:.75}
.ibl tr.unseen td:first-child b{position:relative}.ibl tr.unseen td:first-child b::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--cy);margin-inline-end:6px;vertical-align:middle}
.ibmeta{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px 18px;margin-bottom:12px}.ibmeta>div{display:flex;flex-direction:column;gap:2px}.ibmeta span.mut{font-size:12px}
iframe.ibbody{width:100%;height:46vh;min-height:260px;border:1px solid var(--gb);border-radius:12px;background:#fff}iframe.ibbody.dk{background:#141414}.attauto{display:flex;flex-direction:column;gap:8px;align-items:stretch;max-width:320px}.attauto p{margin:0;color:var(--muted,#888)}.mlmail{font-weight:700;font-size:16px;text-align:center;padding:10px;border-radius:10px;background:var(--soft,#f3f3f1);margin:6px 0 10px}.mlsteps{margin:0;padding-inline-start:20px;line-height:1.8}.mlres{width:52px;height:52px;border-radius:50%;display:grid;place-items:center;margin:4px auto 12px;color:#fff}.mlres.ok{background:#16a34a}.mlres.bad{background:#dc2626}.mlres svg{width:26px;height:26px}.ibview{display:flex;gap:6px;justify-content:flex-end;margin:0 0 8px}.ibview .chipbtn{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;font-size:12px}.ibview .chipbtn svg{width:14px;height:14px}
.ibroute{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-top:12px}.ibroute .fld{min-width:200px}
.colist .coid{color:var(--cy);direction:ltr;unicode-bidi:isolate;font-family:var(--f-head);white-space:nowrap}
.colist .cocut{max-width:300px;overflow:hidden;text-overflow:ellipsis}
.colist .cochips{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}.colist .cochips:empty{display:none}
.cofilters{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:12px}.cofilters .search{flex:1 1 260px}.cofilters select.in{width:auto;min-width:150px}
.codt{display:grid;gap:4px;font-size:12px;color:var(--mut);font-weight:700}.codt .in{width:auto}
.cochk{display:flex;gap:8px;align-items:center;font-size:13.5px;height:46px}
.cofilt{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.cofilt button{border:1px solid var(--gb);background:var(--glass2);color:var(--ink2);border-radius:12px;height:34px;padding:0 12px;font-weight:700;font-size:12.5px;cursor:pointer;display:flex;gap:6px;align-items:center}
.cofilt button.on{background:var(--grad-btn);color:#fff;border-color:transparent}.cofilt .n{font-size:11px;opacity:.8}
.coletter{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:9px;background:var(--glass2);border:1px solid var(--gb);font-weight:800}
.coimg{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.coprev{min-width:160px;height:70px;border:1px dashed var(--gb2);border-radius:12px;display:grid;place-items:center;color:var(--mut);font-size:12.5px;background:#fff}.coprev img{max-height:64px;max-width:200px;object-fit:contain}
.codele{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:12px}.codele .fld{min-width:160px}.codele .fld>span{font-size:12px;color:var(--mut);font-weight:700}
`;
(function () { const s = document.createElement('style'); s.id = 'ltrCss'; s.textContent = LT_ED_CSS; document.head.appendChild(s); })();

const TOOLS = () => [
  ['bold', 'bold', 'ltr.t.bold'], ['italic', 'italic', 'ltr.t.italic'], ['underline', 'underline', 'ltr.t.underline'], '|',
  ['justifyRight', 'al-right', 'ltr.t.right'], ['justifyCenter', 'al-center', 'ltr.t.center'], ['justifyLeft', 'al-left', 'ltr.t.left'], ['justifyFull', 'al-justify', 'ltr.t.justify'], '|',
  ['insertUnorderedList', 'ul', 'ltr.t.ul'], ['insertOrderedList', 'ol', 'ltr.t.ol'], 'size', '|',
  ['table', 'table', 'ltr.t.table'], ['rowAdd', 'row-add', 'ltr.t.rowAdd'], ['rowDel', 'row-del', 'ltr.t.rowDel'], '|',
  ['removeFormat', 'eraser', 'ltr.t.clear'], ['undo', 'undo', 'ltr.t.undo'], ['redo', 'redo', 'ltr.t.redo']
];
const toolsHTML = () => `<div class="lttools">${TOOLS().map(x => x === '|' ? '<span class="ltsep"></span>' : x === 'size'
  ? `<select class="ltsel" id="ltSize" title="${esc(t('ltr.t.size'))}"><option value="">${esc(t('ltr.t.size'))}</option>${[2, 3, 4, 5].map(n => `<option value="${n}">${esc(t('ltr.t.s' + n))}</option>`).join('')}</select>`
  : x[0] === 'table' ? `<span class="lttb"><button type="button" class="ltb" data-lt="tablePop" title="${esc(t(x[2]))}" aria-label="${esc(t(x[2]))}">${ic(x[1])}</button><span class="lttbp" id="ltTbp" hidden><label>${esc(t('ltr.tbRows'))}<input type="number" id="ltTbR" min="1" max="40" value="3"></label><label>${esc(t('ltr.tbCols'))}<input type="number" id="ltTbC" min="1" max="8" value="3"></label><button type="button" class="btn sm pri" data-lt="table">${esc(t('ltr.tbInsert'))}</button></span></span>`
  : `<button type="button" class="ltb" data-lt="cmd" data-c="${x[0]}" title="${esc(t(x[2]))}" aria-label="${esc(t(x[2]))}">${ic(x[1])}</button>`).join('')}</div>`;
function ltOverlay() {
  const old = document.getElementById('ltrov'); if (old) old.remove();
  const ov = document.createElement('div'); ov.id = 'ltrov'; ov.setAttribute('dir', LANG === 'ar' ? 'rtl' : 'ltr');
  document.body.appendChild(ov); coWire(ov); return ov;
}
function coCloseOv() { const ov = $('#ltrov'); if (ov) ov.remove(); CED = null; if (UI.page !== 'corr' && canView('corr')) UI.page = 'corr'; render(); }
const coBack = () => (LANG === 'ar' ? 'arrow-right' : 'arrow-left');
const coBtn = (k, label, icon, cls = '') => `<button type="button" class="btn sm ${cls}" data-lt="${k}">${ic(icon)}<span>${esc(label)}</span></button>`;

/* viewer */
async function coView(id) {
  const r = await coRpc('corr_open', { p_id: id }); if (!r) return;
  const o = r.data; if (!o || !o.row) return;
  if (o.can && o.can.edit && ['draft', 'pending'].includes(o.row.status) && o.row.status === 'draft') { coEdit(o); return; }
  CED = { mode: 'view', o, mails: [] };
  const ov = ltOverlay(); coViewPaint(ov);
  if (o.row.kind === 'out') sb.rpc('corr_mails', { p_id: o.row.id }).then(x => { if (CED && CED.o === o && !x.error && (x.data || []).length) { CED.mails = x.data; coViewPaint(ov); } });
  const [sg, st, cs] = await Promise.all([o.sign ? coSignedUrl('corr-sign', o.sign) : '', o.stamp ? coSignedUrl('corr-sign', o.stamp) : '', o.ceo_sign ? coSignedUrl('corr-sign', o.ceo_sign) : '']);
  if (CED && CED.o === o && (sg || st || cs)) { CED.signUrl = sg; CED.stampUrl = st; CED.ceoSignUrl = cs; coViewPaint(ov); }
  corrMeLoad(true);
}
function coViewPaint(ov) {
  const o = CED.o, r = o.row, can = o.can || {}, uid = (CO.me || {}).uid;
  const p = coPaper(r, { parentNo: o.parent ? o.parent.number : '', attCount: (o.atts || []).length, signImg: CED.signUrl, stampImg: CED.stampUrl, ceoSignImg: CED.ceoSignUrl });
  const acts = [
    can.approve && r.status === 'pending' ? coBtn('approve', t('co.approve'), 'circle-check', 'pri') + coBtn('return', t('co.return'), 'reply') : '',
    can.edit && r.status === 'pending' ? coBtn('edit', t('co.edit'), 'edit') : '',
    can.send ? coBtn('send', r.kind === 'int' ? t('co.send') : t('co.sendOut'), 'send', 'pri') : '',
    can.receive ? coBtn('receive', t('co.receive'), 'inbox', 'pri') : '',
    can.refer ? coBtn('refer', t('co.refer'), 'forward') : '',
    can.reply ? coBtn('reply', t('co.reply'), 'reply') : '',
    can.replied ? coBtn('replied', t('co.markReplied'), 'check') : '',
    can.version ? coBtn('version', t('co.newVersion'), 'layers') : '',
    can.archive ? coBtn('archive', t('co.archive'), 'archive') : '',
    r.kind === 'out' && ['approved', 'sent', 'archived'].includes(r.status) && coMyDepts().includes(r.dept) ? coBtn('mail', t('ml.send'), 'mail', r.status === 'approved' ? 'pri' : '') : '',
    can.stamp ? coBtn('stamp', t('co.stamp'), 'shield', 'pri') : '',
    can.unstamp ? coBtn('unstamp', t('co.unstamp'), 'x') : '',
    coBtn('print', t('co.print'), 'printer')
  ].join('');
  const kv = (k, v) => (v ? `<span>${esc(k)}</span><b>${v}</b>` : '');
  const details = `<div class="ltkv">${kv(t('co.kind'), esc(r.kind === 'out' ? t('co.k.out') : r.circular ? t('co.k.circ') : t('co.k.int')))}${kv(t('co.dept'), esc(coDept(r.dept)))}${kv(t('co.to'), esc(coToText(r)))}${kv(t('co.priority'), esc(t('co.p.' + r.priority)))}${kv(t('co.status'), chip(t('co.s.' + r.status), coStTone(r.status)))}${kv(t('co.due'), r.due_date ? esc(fmtDate(r.due_date)) + (r.replied_at ? ' · ' + chip(t('co.replied'), 'ok') : coLate(r) ? ' · ' + chip(t('co.overdue'), 'bad') : '') : '')}${kv(t('co.writer'), esc(r.writer_name))}${kv(t('co.approver'), r.approved_name ? esc(r.approved_name) : '')}${kv(t('co.stampCol'), r.stamped_at ? chip(t('co.stamped'), 'ok') + ' ' + esc(t('co.stampedBy', { n: r.stamped_name || '', d: fmtDate(String(r.stamped_at).slice(0, 10)) })) : '')}</div>`;
  const atts = (o.atts || []).length ? `<div class="ltlist">${o.atts.map(a => `<div class="ltli">${ic('paperclip')}<span class="grow">${esc(a.name)}</span><a data-lt="dl" data-p="${esc(a.path)}">${ic('download')}</a></div>`).join('')}</div>` : `<p class="mut sm">—</p>`;
  const mails = (CED.mails || []).length ? `<div class="ltbox"><h4>${ic('mail')}${esc(t('ml.history'))}</h4><div class="ltlog">${CED.mails.map(m => `<div><b>${esc(m.by || '—')}</b> ${esc(t('ml.sentTo', { to: m.to }))}${m.cc ? ` <span class="mut">(${esc(t('ml.cc'))}: ${esc(m.cc)})</span>` : ''}<br><small class="mut">${esc(fmtDate(String(m.at).slice(0, 10)))} · <span dir="ltr">${esc(m.from)}</span> · ${esc(t(m.mode === 'pdf' ? 'ml.asPdf' : 'ml.asHtml'))}${m.files ? ' · ' + esc(t('ml.files', { n: m.files })) : ''}</small></div>`).join('')}</div></div>` : '';
  const tg = o.targets || [];
  const rcpt = r.kind === 'int' && ['sent', 'archived'].includes(r.status) ? `<div class="ltbox"><h4>${ic('inbox')}${esc(t('co.receipts'))}</h4><div class="ltlist">${tg.map(d => { const x = (o.receipts || []).find(z => z.dept === d); return `<div class="ltli"><span class="grow">${esc(coDept(d))}</span>${x ? chip(t('co.received'), 'ok') + `<small class="mut">${esc(fmtDate(String(x.received_at).slice(0, 10)))}</small>` : chip(t('co.waitingReceipt'), 'warn')}</div>`; }).join('')}</div></div>` : '';
  const refs = (o.refs || []).length ? `<div class="ltbox"><h4>${ic('forward')}${esc(t('co.referrals'))}</h4><div class="ltlist">${o.refs.map(f => `<div class="ltref"><div><b>${esc(f.to_name)}</b> · ${chip(t('co.ins.' + f.instruction), 'info')}</div><small class="mut">${esc(t('co.refBy', { n: f.by_name }))} · ${esc(fmtDate(String(f.at).slice(0, 10)))}</small>${f.note ? `<div>${esc(f.note)}</div>` : ''}${f.response ? `<div class="note" style="margin:0;padding:8px 10px">${esc(f.response)}</div>` : f.to_user === uid ? `<textarea class="in" id="coResp${f.id}" maxlength="5000" placeholder="${esc(t('co.respond'))}"></textarea><button type="button" class="btn sm pri" data-lt="respond" data-id="${f.id}">${esc(t('co.respondSend'))}</button>` : chip(t('co.refWait'), 'warn')}</div>`).join('')}</div></div>` : '';
  const chain = o.parent || (o.replies || []).length ? `<div class="ltbox"><h4>${ic('reply')}${esc(t('co.chain'))}</h4><div class="ltlist">${o.parent ? `<div class="ltli"><span class="mut sm">${esc(t('co.inReplyTo'))}</span><a data-lt="open" data-id="${esc(o.parent.id)}">${esc(o.parent.number || '—')}</a><span class="grow">${esc(o.parent.subject)}</span></div>` : ''}${(o.replies || []).map(x => `<div class="ltli"><span class="mut sm">${esc(t('co.replies'))}</span><a data-lt="open" data-id="${esc(x.id)}">${esc(x.number || t('co.s.' + x.status))}</a><span class="grow">${esc(x.subject)}</span></div>`).join('')}</div></div>` : '';
  const vers = (o.versions || []).length > 1 ? `<div class="ltbox"><h4>${ic('layers')}${esc(t('co.versions'))}</h4><div class="ltlist">${o.versions.map(v => `<div class="ltli"><a data-lt="open" data-id="${esc(v.id)}">${esc(t('co.version', { n: v.version }))}</a><span class="grow"></span>${chip(t('co.s.' + v.status), coStTone(v.status))}${v.superseded ? chip(t('co.older'), '') : ''}${v.id === r.id ? chip('●', 'info') : ''}</div>`).join('')}</div></div>` : '';
  const log = o.log ? `<div class="ltbox"><h4>${ic('history')}${esc(t('co.log'))}</h4><div class="ltlog">${o.log.map(l => `<div><b>${esc(l.user_name || '—')}</b> ${esc(t('co.lg.' + l.action))}${l.detail && l.detail !== 'manual' && !['view', 'edit', 'create', 'submit', 'send', 'archive'].includes(l.action) ? ` <span>(${esc(l.action === 'receive' ? coDept(l.detail) : l.action === 'refer' ? l.detail.replace(/ · (info|action|reply)$/, (m, k) => ' · ' + t('co.ins.' + k)) : l.detail)})</span>` : ''} <small>${esc(new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(l.at)))}</small></div>`).join('')}</div></div>` : '';
  ov.innerHTML = `<div class="ltbar">${coBtn('back', t('co.back'), coBack())}<h3 class="${r.number ? '' : 'dr'}">${esc(r.number || t('co.s.draft'))}</h3>${chip(t('co.s.' + r.status), coStTone(r.status))}${r.superseded_by ? chip(t('co.older'), '') : ''}<span class="sp"></span></div>
    <div class="ltscroll"><div class="ltwrap"><aside class="ltside"><div class="ltbox"><div class="ltacts">${acts}</div></div><div class="ltbox"><h4>${ic('info')}${esc(t('co.details'))}</h4>${details}</div><div class="ltbox"><h4>${ic('paperclip')}${esc(t('co.attachments'))}</h4>${atts}</div>${mails}${rcpt}${refs}${chain}${vers}${log}</aside>
    <div class="ltpage lp" lang="${p.l}" dir="${p.l === 'ar' ? 'rtl' : 'ltr'}">${ltHead(p.l)}${p.main}${p.foot}</div></div></div>`;
}
async function coPrintRow(o) {
  const [sg, st, cs] = await Promise.all([o.sign ? coDataUrl('corr-sign', o.sign) : '', o.stamp ? coDataUrl('corr-sign', o.stamp) : '', o.ceo_sign ? coDataUrl('corr-sign', o.ceo_sign) : '']);
  printHTML(coPrintHTML(o.row, { parentNo: o.parent ? o.parent.number : '', attCount: (o.atts || []).length, signImg: sg, stampImg: st, ceoSignImg: cs }));
}
/* ---------- incoming email (البريد الوارد): pulled from the department mailboxes every 5 minutes ---------- */
const IB = { items: [], loaded: false, busy: false, err: false, at: 0, f: 'todo', last: null };
// new email: corr_me gives the newest email id this user can see; when it grows, say so and refresh the list
function ibNewMail(ml) {
  if (!ml) return;
  const was = IB.last, prev = IB.lastN || { gen: 0, dept: 0 };
  IB.last = ml.last || 0; IB.lastN = { gen: ibRouter() ? ml.gen || 0 : 0, dept: ml.dept || 0 };
  if (was === null || !(IB.last > was)) return;
  const gen = IB.lastN.gen > prev.gen, dept = IB.lastN.dept > prev.dept;
  if (!gen && !dept) return;   // newer email that is already handled or opened: nothing to tell
  const msg = t(gen && !dept ? 'ib.newGen' : dept && !gen ? 'ib.newDept' : 'ib.new');
  toast(msg, 'warn');
  try { if (window.Notification && Notification.permission === 'granted' && document.hidden) new Notification(t('ib.newT'), { body: msg, tag: 'or-mail' }); } catch (e) {}
  if (IB.loaded) ibLoad();
}
async function ibLoad() {
  IB.busy = true;
  try { const r = await sb.rpc('corr_inbox_list'); if (r.error) throw r.error; IB.items = r.data || []; IB.err = false; }
  catch (e) { IB.err = true; }
  IB.busy = false; IB.loaded = true; IB.at = Date.now();
  if (UI.page === 'corr') render();
}
const ibRouter = () => { const m = CO.me || {}; return !!m.ceo || coMyDepts().includes('exec'); };
const ibTodo = x => x.status === 'new' && (x.dept ? true : ibRouter());
const ibIn = (x, scope) => !scope || (scope === 'gen' ? !x.dept : !!x.dept);
const ibCount = scope => IB.items.filter(x => ibIn(x, scope) && ibTodo(x) && !x.seen).length;
// unopened new email for the badge, from corr_me (v40) so it is known before the mail tab is opened
const ibUnseen = () => { const ml = (CO.me || {}).mail; if (!ml) return IB.loaded ? ibCount() : 0; return (ibRouter() ? ml.gen || 0 : 0) + (ml.dept || 0); };
const ibWho = x => x.from_name && x.from_name !== x.from_email ? x.from_name : x.from_email;
function ibHTML(scope) {
  if (!IB.loaded) return card(`<p class="mut" style="padding:14px 4px">${esc(t('co.loading'))}</p>`);
  if (IB.err) return `<div class="note warn">${ic('alert')}<div>${esc(t('co.loadFail'))} ${btn('ibReload', t('co.retry'), { cls: 'sm', icon: 'refresh' })}</div></div>`;
  const F = { todo: ibTodo, route: x => !x.dept, done: x => x.status === 'done', all: () => true };
  const mine = IB.items.filter(x => ibIn(x, scope));
  const counts = Object.fromEntries(Object.keys(F).map(k => [k, mine.filter(F[k]).length]));
  const f = IB.f === 'route' && scope ? 'todo' : IB.f;
  const rows = mine.filter(F[f] || F.todo);
  const chips = ['todo', ...(ibRouter() && !scope ? ['route'] : []), 'done', 'all'].map(k => `<button type="button" class="chipbtn ${f === k ? 'on' : ''}" data-act="ibF" data-f="${k}">${esc(t('ib.f.' + k))} <span class="mut">${counts[k]}</span></button>`).join('');
  const list = rows.length ? `<div class="tw"><table class="colist ibl"><thead><tr><th>${esc(t('ib.from'))}</th><th>${esc(t('ib.subject'))}</th><th>${esc(t('ib.to'))}</th><th>${esc(t('ib.date'))}</th><th>${esc(t('co.status'))}</th></tr></thead><tbody>${rows.map(x => `<tr class="corow ${x.seen ? '' : 'unseen'}" data-act="ibOpen" data-id="${x.id}">
      <td><b>${esc(ibWho(x))}</b><br><small class="mut" dir="ltr">${esc(x.from_email || '')}</small></td>
      <td><b>${esc(x.subject || t('ib.noSubject'))}</b>${x.files ? ` ${ic('paperclip')}` : ''}<br><small class="mut">${esc(String(x.summary || '').slice(0, 110))}</small></td>
      <td>${chip(x.dept ? coDept(x.dept) : t('ib.general'), x.dept ? 'info nodot' : 'warn nodot')}<br><small class="mut" dir="ltr">${esc(x.box_email)}</small></td>
      <td><small>${esc(fmtDate(String(x.received_at).slice(0, 10)))} ${esc(new Date(x.received_at).toLocaleTimeString(LANG === 'ar' ? 'ar-SA' : 'en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Riyadh' }))}</small></td>
      <td>${x.status === 'done' ? chip(t('ib.st.done'), 'ok') : !x.dept ? chip(t('ib.st.route'), 'warn') : chip(t('ib.st.new'), 'info')}</td></tr>`).join('')}</tbody></table></div>`
    : `<p class="mut empty" style="padding:18px 4px">${esc(t('ib.empty'))}</p>`;
  const head = scope === 'gen' ? chead(t('ib.gen.title'), t('ib.gen.desc')) : scope === 'dept' ? chead(t('ib.dept.title'), t('ib.dept.desc')) : chead(t('ib.title'), t('ib.desc'));
  return card(head + `<div class="ibchips">${chips}${btn('ibReload', '', { cls: 'sm', icon: 'refresh', title: t('co.retry') })}</div>${list}`);
}
A_.ibReload = () => { IB.loaded = false; render(); ibLoad(); };
A_.ibF = d => { IB.f = d.f; render(); };
// Email body in a light (white) or dark (black) version. The dark one flips the email's own colours and flips pictures back, so any email reads on a dark background.
function ibDoc(x, dark) {
  const base = 'body{font-family:Tahoma,Arial,sans-serif;font-size:14px;line-height:1.7;color:#111;background:#fff;margin:12px;word-wrap:break-word}img{max-width:100%;height:auto}';
  const dk = dark ? 'html{background:#fff;filter:invert(.92) hue-rotate(180deg)}img,picture,video,svg,canvas,iframe,[style*="background-image"]{filter:invert(1) hue-rotate(180deg)}' : '';
  return `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>${base}${dk}</style></head><body>${x.body_html || esc(x.summary || '')}</body></html>`;
}
const ibViewBtns = () => ['light', 'dark'].map(v => `<button type="button" class="chipbtn ${IB.view === v ? 'on' : ''}" data-act="ibView" data-v="${v}">${ic(v === 'dark' ? 'moon' : 'sun')} ${esc(t('ib.v.' + v))}</button>`).join('');
A_.ibView = d => {
  if (!IB.open) return;
  IB.view = d.v === 'dark' ? 'dark' : 'light';
  const f = document.querySelector('iframe.ibbody'); if (f) { f.srcdoc = ibDoc(IB.open, IB.view === 'dark'); f.classList.toggle('dk', IB.view === 'dark'); }
  const bar = document.querySelector('.ibview'); if (bar) bar.innerHTML = ibViewBtns();
};
A_.ibOpen = async d => {
  const r = await coRpc('corr_inbox_open', { p_id: Number(d.id) }); if (!r) return;
  const x = r.data;
  const it = IB.items.find(y => y.id === x.id);
  if (it && !it.seen && it.status === 'new') { const ml = (CO.me || {}).mail; if (ml) { const k = it.dept ? 'dept' : 'gen'; ml[k] = Math.max(0, (ml[k] || 0) - 1); } applyShell(); }
  if (it) it.seen = true;
  const kv = (k, v) => (v ? `<div><span class="mut">${esc(k)}</span><b>${v}</b></div>` : '');
  IB.view = THEME === 'dark' ? 'dark' : 'light';
  const doc = ibDoc(x, IB.view === 'dark');
  const atts = (x.atts || []).length ? `<div class="ltlist">${x.atts.map((a, i) => `<div class="ltli">${ic('paperclip')}<span class="grow">${esc(a.name)} <small class="mut">${esc(fmtSize(a.size))}</small></span>${a.path ? `<a data-act="ibFile" data-p="${esc(a.path)}" data-n="${esc(a.name || '')}">${ic('download')}</a>` : `<small class="mut">${esc(t('ib.tooBig'))}</small>`}</div>`).join('')}</div>` : '';
  const routeSel = x.can_route ? `<div class="ibroute"><label class="fld"><span>${esc(t(x.dept ? 'ib.reroute' : 'ib.routeTo'))}</span><select class="in" id="ibDept">${CO_DEPTS.map(dd => `<option value="${dd.code}" ${dd.code === x.dept ? 'selected' : ''}>${esc(coDept(dd.code))}</option>`).join('')}</select></label>${btn('ibRoute', t('ib.route'), { cls: 'sm pri', icon: 'forward', data: { id: x.id } })}</div>` : '';
  const myDept = x.dept && coMyDepts().includes(x.dept);
  openModal({ title: x.subject || t('ib.noSubject'), desc: `${ibWho(x)} · ${x.from_email}`, size: 'lg', noSubmit: true, cancel: t('act.close'),
    body: `<div class="ibmeta">${kv(t('ib.from'), `${esc(ibWho(x))} <span dir="ltr" class="mut">&lt;${esc(x.from_email)}&gt;</span>`)}${kv(t('ib.toBox'), `<span dir="ltr">${esc(x.box_email)}</span>`)}${kv(t('ib.dept'), esc(x.dept ? coDept(x.dept) : t('ib.general')))}${kv(t('ib.date'), esc(new Date(x.received_at).toLocaleString(LANG === 'ar' ? 'ar-SA' : 'en-GB', { timeZone: 'Asia/Riyadh', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })))}${kv(t('ib.cc'), x.cc_emails ? `<span dir="ltr">${esc(x.cc_emails)}</span>` : '')}${x.routed_name ? kv(t('ib.routedBy'), esc(x.routed_name)) : ''}${x.status === 'done' ? kv(t('ib.doneBy'), esc(x.done_name || '—') + (x.done_note ? ' · ' + esc(x.done_note) : '')) : ''}</div>
      <div class="ibview">${ibViewBtns()}</div><iframe class="ibbody ${IB.view === 'dark' ? 'dk' : ''}" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" title="${esc(t('ib.body'))}" srcdoc="${esc(doc)}"></iframe>${atts}${routeSel}`,
    extraFoot: (myDept ? btn('ibReply', t('ib.reply'), { icon: 'reply', data: { id: x.id } }) : '') + (x.can_done ? btn('ibDone', t('ib.markDone'), { cls: 'pri', icon: 'check', data: { id: x.id } }) : '') });
  IB.open = x;
};
A_.ibFile = async d => {
  try {
    const r = await sb.storage.from('corr-inbox').createSignedUrl(d.p, 300, { download: d.n || true });
    if (r.error) throw r.error;
    const a = document.createElement('a');
    a.href = r.data.signedUrl;
    a.rel = 'noopener noreferrer';
    a.download = d.n || '';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch (e) { toast(t('err.noaccess'), 'bad'); }
};
A_.ibRoute = async d => {
  const dept = ($('#ibDept') || {}).value; if (!dept) return;
  if (await coRpc('corr_inbox_route', { p_id: Number(d.id), p_dept: dept })) { closeModal(); toast(t('ib.routedToast', { d: coDept(dept) })); ibLoad(); }
};
A_.ibDone = d => openModal({ title: t('ib.markDone'), size: 'sm', submit: t('ib.markDone'), fields: [{ id: 'note', label: t('ib.doneNote'), type: 'textarea', wide: true, max: 1000 }],
  onSubmit: v => { coRpc('corr_inbox_done', { p_id: Number(d.id), p_note: v.note || '' }).then(x => { if (x) { toast(t('co.doneToast')); ibLoad(); } }); return true; } });
A_.ibReply = () => {
  const x = IB.open; if (!x) return; closeModal();
  const ar = /[\u0600-\u06FF]/.test((x.subject || '') + (x.summary || ''));
  coEdit(null, { kind: 'out', dept: x.dept, to_external: `${ibWho(x)}\n${x.from_email}`, subject: (ar ? 'رد: ' : 'Re: ') + (x.subject || ''), lang: ar ? 'ar' : 'en' });
};

/* ---------- outgoing letter by email (from the department's own Zoho mailbox) ---------- */
const PDF_W = 794, PDF_H = 1123;   // A4 at 96 dpi
let FONT_CSS = null;
const blobToDataUrl = b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result || '')); fr.onerror = () => res(''); fr.readAsDataURL(b); });
/* the letter fonts, embedded (an image of HTML cannot load fonts by itself): Arabic + Latin only */
async function letterFonts(href) {
  if (FONT_CSS !== null) return FONT_CSS;
  try {
    const css = await (await fetch(href)).text();
    const blocks = css.split('/*').slice(1).map(x => ({ sub: x.slice(0, x.indexOf('*/')).trim(), body: x.slice(x.indexOf('*/') + 2) })).filter(b => b.sub === 'arabic' || b.sub === 'latin');
    const out = await Promise.all(blocks.map(async b => {
      const m = b.body.match(/url\((https:[^)]+)\)/); if (!m) return '';
      const du = await blobToDataUrl(await (await fetch(m[1])).blob());
      return du ? b.body.replace(m[1], du) : '';
    }));
    FONT_CSS = out.join('\n');
  } catch (e) { FONT_CSS = ''; }
  return FONT_CSS;
}
/* a PDF made of page images (JPEG), written by hand: no library needed */
function pdfFromJpegs(pages) {
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  push('%PDF-1.4\n%\u00e2\u00e3\n');
  const n = pages.length, obj = (i, body) => { offs[i] = len; push(`${i} 0 obj\n`); body(); push('\nendobj\n'); };
  obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => push(`<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${n} >>`));
  pages.forEach((pg, i) => {
    const po = 3 + i * 3, co = po + 1, io = po + 2, cs = `q 595.28 0 0 841.89 0 0 cm /Im${i} Do Q`;
    obj(po, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im${i} ${io} 0 R >> >> /Contents ${co} 0 R >>`));
    obj(co, () => push(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
    obj(io, () => { push(`<< /Type /XObject /Subtype /Image /Width ${pg.w} /Height ${pg.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.bytes.length} >>\nstream\n`); push(pg.bytes); push('\nendstream'); });
  });
  const total = 3 + n * 3, xref = len;
  push(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let i = 1; i < total; i++) push(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(len); let p = 0; parts.forEach(b => { out.set(b, p); p += b.length; });
  return out;
}
const u8b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
/* the printed letter, drawn into A4 page images. Returns { pdf: base64, pages } or null when this browser cannot draw it */
async function letterPdf(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const link = doc.querySelector('link[rel=stylesheet]');
  const fonts = link ? await letterFonts(link.href) : '';
  const css = [...doc.querySelectorAll('style')].map(x => x.textContent).join('\n')
    .replace(/@page\s*\{[^}]*\}/g, '').replace(/@media\s+screen\s*\{/g, '@media all{').replace(/(^|[{},\s])html\s*,\s*body\s*\{/g, '$1.pdfroot{').replace(/(^|[{},\s])body(\s*[{.:\[ >])/g, '$1.pdfroot$2');
  const body = doc.body;
  // measure in a hidden frame laid out exactly like the image will be
  const fr = document.createElement('iframe');
  fr.setAttribute('aria-hidden', 'true'); fr.style.cssText = `position:fixed;left:-10000px;top:0;width:${PDF_W}px;height:${PDF_H}px;border:0;visibility:hidden`;
  const inner = `<div class="pdfroot ${esc(body.className)}" lang="${esc(body.getAttribute('lang') || '')}" dir="${esc(doc.documentElement.getAttribute('dir') || 'rtl')}">${body.innerHTML}</div>`;
  fr.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><style>${fonts}\n${css}\nhtml,body{margin:0;padding:0;background:#fff}.pdfroot{width:${PDF_W}px;box-sizing:border-box;margin:0;max-width:none;background:#fff}</style></head><body>${inner}</body></html>`;
  document.body.appendChild(fr);
  try {
    await new Promise(res => { fr.onload = res; setTimeout(res, 4000); });
    const fd = fr.contentDocument;
    if (fd.fonts) await Promise.race([fd.fonts.ready, new Promise(r => setTimeout(r, 3000))]);
    const root = fd.querySelector('.pdfroot');
    const H = Math.max(PDF_H, Math.ceil(root.scrollHeight));
    const xhtml = new XMLSerializer().serializeToString(root);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PDF_W}" height="${H}"><foreignObject x="0" y="0" width="${PDF_W}" height="${H}"><div xmlns="http://www.w3.org/1999/xhtml"><style>${fonts.replace(/[<>]/g, '')}\n${css.replace(/</g, '&lt;')}\n.pdfroot{width:${PDF_W}px;box-sizing:border-box;margin:0;max-width:none;background:#fff}</style>${xhtml}</div></foreignObject></svg>`;
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);   // a data: address keeps the canvas exportable (a blob: one does not in Chrome)
    await img.decode();
    await new Promise(r => setTimeout(r, 120));   // let the embedded fonts settle
    const S = 2, pages = [], n = Math.ceil(H / PDF_H);
    for (let i = 0; i < n; i++) {
      const c = document.createElement('canvas'); c.width = PDF_W * S; c.height = PDF_H * S;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, i * PDF_H, PDF_W, Math.min(PDF_H, H - i * PDF_H), 0, 0, PDF_W * S, Math.min(PDF_H, H - i * PDF_H) * S);
      const du = c.toDataURL('image/jpeg', 0.9);   // throws on browsers that refuse drawn HTML
      const bin = atob(du.slice(du.indexOf(',') + 1)), u8 = new Uint8Array(bin.length);
      for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
      pages.push({ w: c.width, h: c.height, bytes: u8 });
    }
    return { pdf: u8b64(pdfFromJpegs(pages)), pages: n };
  } catch (e) { console.warn('letter pdf', e); return null; }
  finally { fr.remove(); }
}
/* fallback: the letter itself in the email body */
function letterMailHtml(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const css = [...doc.querySelectorAll('style')].map(x => x.textContent).join('\n').replace(/@page\s*\{[^}]*\}/g, '').replace(/@media\s+screen\s*\{/g, '@media all{');
  return `<style>${css.replace(/</g, '')}</style><div class="lp" lang="${esc(doc.body.getAttribute('lang') || '')}" dir="${esc(doc.documentElement.getAttribute('dir') || 'rtl')}" style="max-width:794px;margin:12px auto;border:1px solid #e5e7eb;padding:24px">${doc.body.innerHTML}</div>`;
}
const ML_EMAIL = /^[^\s@<>(),;:"\[\]]+@[^\s@<>(),;:"\[\]]+\.[a-z]{2,}$/i;
const mlList = v => String(v || '').split(/[,;\s]+/).map(x => x.trim()).filter(Boolean);
async function coMailOpen(o) {
  const r = o.row;
  const c = await coRpc('corr_mail_check', { p_id: r.id }); if (!c) return;
  const k = c.data || {};
  if (!k.ok) { toast(t(k.why === 'unlinked' ? 'ml.err.unlinked' : 'ml.err.' + (k.why || 'denied'), { e: k.from || '' }), 'warn'); return; }
  const l = r.lang === 'en' ? 'en' : 'ar';
  const msg = l === 'en' ? `Dear Sir/Madam,\n\nPlease find attached our letter No. ${r.number || ''} regarding: ${r.subject || ''}.\n\nKind regards,\n${coDept(r.dept, 'en')}\nOcean Rise 3PL`
    : `السادة المحترمين،\n\nتجدون مرفقاً خطابنا رقم ${r.number || ''} بخصوص: ${r.subject || ''}.\n\nوتقبلوا خالص التحية،\n${coDept(r.dept, 'ar')}\nأوشن رايز`;
  openModal({ title: t('ml.send'), desc: t('ml.from', { e: k.from }), submit: t('ml.sendBtn'), fields: [
    { id: 'to', label: t('ml.to'), wide: true, req: true, value: k.last_to || ((String(r.to_external || '').match(/[^\s<>(),;:"]+@[^\s<>(),;:"]+\.[a-z]{2,}/i) || [])[0] || ''), ph: 'name@company.com', hint: t('ml.toHint') },
    { id: 'cc', label: t('ml.cc'), wide: true, value: k.last_cc || '' },
    { id: 'subject', label: t('ml.subject'), wide: true, req: true, max: 250, value: `${r.number || ''} ${r.subject || ''}`.trim() },
    { id: 'message', label: t('ml.message'), type: 'textarea', wide: true, max: 4000, value: msg }],
    pre: `<div class="note info">${ic('paperclip')}<div>${esc(t('ml.attachNote', { n: k.files || 0 }))}</div></div>`,
    onSubmit: v => {
      const to = mlList(v.to), cc = mlList(v.cc);
      if (!to.length) return t('ml.err.to');
      if ([...to, ...cc].some(x => !ML_EMAIL.test(x))) return t('ml.err.email');
      if (to.length + cc.length > 15) return t('ml.err.many');
      coMailSend(o, { to: to.join(','), cc: cc.join(','), subject: v.subject, message: v.message });
      return true;
    } });
}
async function coMailSend(o, v) {
  const r = o.row;
  toast(t('ml.preparing'));
  const [sg, st, cs] = await Promise.all([o.sign ? coDataUrl('corr-sign', o.sign) : '', o.stamp ? coDataUrl('corr-sign', o.stamp) : '', o.ceo_sign ? coDataUrl('corr-sign', o.ceo_sign) : '']);
  const html = coPrintHTML(r, { parentNo: o.parent ? o.parent.number : '', attCount: (o.atts || []).length, signImg: sg, stampImg: st, ceoSignImg: cs });
  const pdf = await letterPdf(html);
  const go = async body => {
    toast(t('ml.sending'));
    let res;
    try { res = await sb.functions.invoke('zoho-mail', { body: { action: 'send_letter', id: r.id, ...v, ...body } }); } catch (e) { res = { error: e }; }
    const d = res && res.data;
    if (res.error || !d || !d.ok) {
      let why = '';
      try { const ctx = res.error && res.error.context; if (ctx && ctx.json) { const j = await ctx.json(); why = j.why || j.error || ''; } } catch (e) {}
      toast(t(why === 'unlinked' ? 'ml.err.unlinked' : why === 'email' ? 'ml.err.email' : 'ml.err.send', { e: '' }), 'bad');
      return;
    }
    toast(t('ml.sentToast', { to: (d.to || []).join('، ') }));
    await coRefresh(); if (CED) coView(r.id);
  };
  if (pdf) return go({ pdf: pdf.pdf, pdfName: `${(r.number || 'letter').replace(/[\\/:*?"<>|]+/g, '-')}.pdf` });
  confirmBox({ title: t('ml.noPdfQ'), text: t('ml.noPdfD'), ok: t('ml.sendAnyway'), danger: false, onOk: () => go({ html: letterMailHtml(html) }) });
}

async function coAct(k, d) {
  const o = CED && CED.o; if (!o) return;
  const r = o.row, id = r.id;
  const after = async (msg, openId) => { if (msg) toast(msg); await coRefresh(); if (CED) coView(openId || id); };
  if (k === 'back') return coCloseOv();
  if (k === 'print') return coPrintRow(o);
  if (k === 'mail') return coMailOpen(o);
  if (k === 'open') return coView(d.id);
  if (k === 'dl') { const u = await coSignedUrl('corr-files', d.p); if (u) window.open(u, '_blank', 'noopener'); else toast(t('err.noaccess'), 'bad'); return; }
  if (k === 'edit') return coEdit(o);
  if (k === 'approve') return confirmBox({ title: t('co.approveQ'), text: t('co.approveD'), ok: t('co.approve'), danger: false, onOk: async () => { const x = await coRpc('corr_approve', { p_id: id }); if (x) after(t('co.approvedToast', { n: x.data.number })); } });
  if (k === 'return') return openModal({ title: t('co.return'), size: 'sm', submit: t('co.return'), fields: [{ id: 'note', label: t('co.returnNote'), type: 'textarea', wide: true, max: 300 }], onSubmit: v => { coRpc('corr_return', { p_id: id, p_note: v.note || '' }).then(x => { if (x) after(t('co.doneToast')); }); return true; } });
  if (k === 'send') return confirmBox({ title: t('co.sendQ'), text: r.kind === 'int' ? t('co.sendIntD') : t('co.sendOutD', { to: coToText(r) }), ok: r.kind === 'int' ? t('co.send') : t('co.sendOut'), danger: false, onOk: async () => { if (await coRpc('corr_send', { p_id: id })) after(t('co.sentToast')); } });
  if (k === 'archive') return confirmBox({ title: t('co.archiveQ'), text: r.subject, ok: t('co.archive'), danger: false, onOk: async () => { if (await coRpc('corr_archive', { p_id: id })) after(t('co.doneToast')); } });
  if (k === 'receive') { if (await coRpc('corr_receive', { p_id: id })) after(t('co.doneToast')); return; }
  if (k === 'stamp') { if (!(o.can || {}).has_stamp) { toast(t('co.err.noStamp'), 'warn'); return; } return confirmBox({ title: t('co.stampQ'), text: t('co.stampD'), ok: t('co.stamp'), danger: false, onOk: async () => { if (await coRpc('corr_stamp', { p_id: id, p_on: true })) after(t('co.stampedToast')); } }); }
  if (k === 'unstamp') return confirmBox({ title: t('co.unstampQ'), text: t('co.unstampD'), ok: t('co.unstamp'), onOk: async () => { if (await coRpc('corr_stamp', { p_id: id, p_on: false })) after(t('co.unstampedToast')); } });
  if (k === 'replied') return confirmBox({ title: t('co.repliedQ'), text: t('co.repliedD'), ok: t('co.markReplied'), danger: false, onOk: async () => { if (await coRpc('corr_mark_replied', { p_id: id })) after(t('co.doneToast')); } });
  if (k === 'version') return confirmBox({ title: t('co.versionQ'), text: t('co.versionD'), ok: t('co.newVersion'), danger: false, onOk: async () => { const x = await coRpc('corr_new_version', { p_id: id }); if (x) { await coRefresh(); coView(x.data.id); } } });
  if (k === 'reply') { const my = coMyDepts(); const dept = my.includes(r.dept) ? r.dept : (o.targets || []).find(x => my.includes(x)) || my[0]; const mine = dept === r.dept; return coEdit(null, { kind: r.kind, dept, reply: { id: r.id, number: r.number }, to_depts: r.kind === 'int' ? (mine ? r.to_depts || [] : [r.dept]) : [], circular: r.kind === 'int' && mine && r.circular, to_external: r.kind === 'out' ? r.to_external : '', subject: (r.lang === 'en' ? 'Re: ' : 'رد: ') + r.subject, lang: r.lang }); }
  if (k === 'respond') { const ta = $('#coResp' + d.id); const v = ta ? ta.value.trim() : ''; if (!v) { toast(t('co.err.response'), 'warn'); return; } if (await coRpc('corr_respond', { p_ref: Number(d.id), p_text: v })) after(t('co.doneToast')); return; }
  if (k === 'refer') {
    if (!CO.people) { const p = await sb.rpc('corr_people'); CO.people = p.error ? [] : p.data || []; }
    const ppl = (CO.people || []).filter(p => p.id !== (CO.me || {}).uid);
    return openModal({ title: t('co.referT'), desc: r.subject, submit: t('co.refer'), fields: [
      { id: 'to', label: t('co.referTo'), type: 'select', wide: true, req: true, opts: [['', ''], ...ppl.map(p => [p.id, `${p.name} · ${t('role.' + p.role)}`])] },
      { id: 'ins', label: t('co.referIns'), type: 'select', wide: true, opts: [['info', t('co.ins.info')], ['action', t('co.ins.action')], ['reply', t('co.ins.reply')]] },
      { id: 'note', label: t('co.referNote'), type: 'textarea', wide: true, max: 2000 }],
      onSubmit: v => { if (!v.to) return t('co.err.person'); coRpc('corr_refer', { p_id: id, p_to: v.to, p_instruction: v.ins, p_note: v.note || '' }).then(x => { if (x) after(t('co.doneToast')); }); return true; } });
  }
}

/* editor (new letter, draft, or a returned/pending letter of my department) */
function coEdit(o, init = {}) {
  const my = coMyDepts();
  if (!o && !my.length) { toast(t('err.noaccess'), 'warn'); return; }
  const r = o ? JSON.parse(JSON.stringify(o.row)) : null, kind = r ? r.kind : init.kind || 'out', l = r ? r.lang : init.lang || (LANG === 'en' ? 'en' : 'ar');
  CED = { mode: 'edit', o: o || null, id: r ? r.id : null, row: r || {
      kind, dept: init.dept && my.includes(init.dept) ? init.dept : my[0], lang: l, priority: 'normal', subject: init.subject || '', body: LT_TPL[kind][l],
      to_external: init.to_external || '', to_depts: init.to_depts || [], circular: !!init.circular, letter_date: today(), due_date: null, reply_to: init.reply ? init.reply.id : null,
      status: 'draft', version: 1, writer_name: (CO.me || {}).name || userName(user()), writer_role: (CO.me || {}).role || user().role },
    replyNo: o ? (o.parent ? o.parent.number : '') : init.reply ? init.reply.number || '' : '', atts: o ? o.atts || [] : [],
    ver: 0, savedVer: 0, saving: null, range: null };
  if (r) CED.row.body = ltrClean(r.body || '');
  const ov = ltOverlay(); coEditMount(ov);
  setTimeout(() => { const f = r ? $('#ltBody') : $(kind === 'out' ? '#ltTo' : '#ltSubj'); if (f) f.focus(); }, 60);
}
function coSideEdit() {
  const e = CED, r = e.row, my = coMyDepts(), isInt = r.kind === 'int', fresh = !e.id || (e.o && e.o.row.version === 1 && !e.o.row.prev_id);
  const tg = CO_DEPTS.filter(d => d.code !== r.dept);
  const issuer = my.includes(r.dept);
  return `<aside class="ltside">
    <div class="ltbox"><div class="ltacts">${coBtn('save', t('co.save'), 'save')}${issuer ? coBtn('approve', t('co.approve'), 'circle-check', 'pri') : r.status === 'draft' ? coBtn('submit', t('co.submit'), 'send', 'pri') : ''}${coBtn('print', t('co.print'), 'printer')}${e.id && r.status === 'draft' ? coBtn('delete', t('co.delete'), 'trash', 'bad') : ''}</div></div>
    <div class="ltbox"><h4>${ic('info')}${esc(t('co.details'))}</h4>
      ${fresh && !r.prev_id ? `<label class="fld"><span>${esc(t('co.kind'))}</span><select class="in" id="coKind"><option value="out" ${!isInt ? 'selected' : ''}>${esc(t('co.k.out'))}</option><option value="int" ${isInt ? 'selected' : ''}>${esc(t('co.k.int'))}</option></select></label>` : ''}
      ${my.length > 1 && !r.prev_id ? `<label class="fld"><span>${esc(t('co.dept'))}</span><select class="in" id="coDept">${my.map(c => `<option value="${esc(c)}" ${c === r.dept ? 'selected' : ''}>${esc(coDept(c))}</option>`).join('')}</select></label>` : `<div class="ltkv" style="margin-bottom:10px"><span>${esc(t('co.dept'))}</span><b>${esc(coDept(r.dept))}</b></div>`}
      ${isInt ? `<div class="fld"><span>${esc(t('co.toDepts'))}</span><div class="ltdeps"><label><input type="checkbox" id="coCirc" ${r.circular ? 'checked' : ''}> <b>${esc(t('co.circular'))}</b></label>${tg.map(d => `<label><input type="checkbox" data-codep="${esc(d.code)}" ${r.circular || (r.to_depts || []).includes(d.code) ? 'checked' : ''} ${r.circular ? 'disabled' : ''}> ${esc(coDept(d.code))}</label>`).join('')}</div></div>` : ''}
      <label class="fld"><span>${esc(t('co.priority'))}</span><select class="in" id="coPrio"><option value="normal" ${r.priority !== 'urgent' ? 'selected' : ''}>${esc(t('co.p.normal'))}</option><option value="urgent" ${r.priority === 'urgent' ? 'selected' : ''}>${esc(t('co.p.urgent'))}</option></select></label>
      <label class="fld"><span>${esc(t('co.due'))}</span><input type="date" class="in" id="coDue" value="${esc(r.due_date || '')}"></label>
      <label class="fld"><span>${esc(t('co.replyTo'))}</span><input class="in" id="coReplyNo" dir="auto" placeholder="${esc(t('co.replyToPh'))}" value="${esc(e.replyNo || '')}"><small class="mut" id="coReplyHint"></small></label>
      <div class="fld"><span>${esc(t('co.lang'))}</span><span class="ltlang"><button type="button" data-lt="lang" data-l="ar" class="${r.lang === 'ar' ? 'on' : ''}">عربي</button><button type="button" data-lt="lang" data-l="en" class="${r.lang === 'en' ? 'on' : ''}">English</button></span></div>
    </div>
    <div class="ltbox"><h4>${ic('paperclip')}${esc(t('co.attachments'))}</h4><div class="ltlist" id="coAtts">${coAttsHTML()}</div><div style="margin-top:8px">${coBtn('attach', t('co.attach'), 'upload')}</div><small class="mut">${esc(t('co.attachHint'))}</small></div>
  </aside>`;
}
const coAttsHTML = () => (CED.atts || []).map(a => `<div class="ltli">${ic('paperclip')}<span class="grow">${esc(a.name)}</span><a data-lt="dl" data-p="${esc(a.path)}">${ic('download')}</a><a data-lt="detach" data-id="${a.id}" title="${esc(t('act.delete'))}">${ic('x')}</a></div>`).join('');
function coEditPaperHTML() {
  const e = CED, r = e.row, l = r.lang, P = LTP[l];
  const p = coPaper(r, { edit: true, parentNo: e.replyNo,
    toField: r.kind === 'out' ? `<div class="pfld"><span class="lb">${esc(P.to)}:</span><textarea id="ltTo" rows="1" maxlength="1000" placeholder="${esc(P.toPh)}">${esc(r.to_external)}</textarea></div>` : `<div class="pfld"><span class="lb">${esc(P.to)}:</span><div class="v" id="coToShow">${esc(r.circular ? P.all : coTargets(r).map(c => coDept(c, l)).join('، ') || '—')}</div></div>`,
    subjField: `<div class="pfld psubj"><span class="lb">${esc(P.subject)}:</span><input id="ltSubj" maxlength="500" placeholder="${esc(P.subjPh)}" value="${esc(r.subject)}"></div>`,
    bodyField: `<div class="pbody" id="ltBody" contenteditable="true" spellcheck="true">${ltrClean(r.body || '')}</div>`,
    dateField: `<input type="date" id="ltDate" value="${esc(r.letter_date || today())}" required> <span id="ltDates">${ltDateLine(r.letter_date, l)}</span>` });
  return `<div class="ltpage lp" id="ltPage" lang="${l}" dir="${l === 'ar' ? 'rtl' : 'ltr'}">${ltHead(l)}${p.main}${p.foot}</div>`;
}
function coEditMount(ov) {
  const e = CED, r = e.row;
  ov.innerHTML = `<div class="ltbar">${coBtn('back', t('co.back'), coBack())}<h3 id="ltTitle" class="${r.number ? '' : 'dr'}">${esc(r.number || (r.kind === 'int' ? t('co.newInt') : t('co.newOut')))}</h3><span class="ltst" id="ltSt"></span><span class="sp"></span></div>
    ${toolsHTML()}<div class="ltscroll"><div class="ltwrap" id="ltWrap">${coSideEdit()}${coEditPaperHTML()}</div></div>`;
  ltrGrow(); coStatus(); coReplyHint();
}
function coRepaint() { coCollect(); const w = $('#ltWrap'); if (!w) return; const k = ltrKeepSel(); w.innerHTML = coSideEdit() + coEditPaperHTML(); ltrGrow(); coStatus(); coReplyHint(); ltrRestoreSel(k); }
function ltrGrow() { const a = $('#ltTo'); if (a) { a.style.height = 'auto'; a.style.height = a.scrollHeight + 'px'; } }
function coCollect() {
  if (!CED || CED.mode !== 'edit') return;
  const r = CED.row, g = id => document.getElementById(id);
  if (g('ltTo')) r.to_external = g('ltTo').value; if (g('ltSubj')) r.subject = g('ltSubj').value; if (g('ltDate')) r.letter_date = g('ltDate').value || today(); if (g('ltBody')) r.body = g('ltBody').innerHTML;
  if (g('coPrio')) r.priority = g('coPrio').value; if (g('coDue')) r.due_date = g('coDue').value || null;
  if (g('coCirc')) { r.circular = g('coCirc').checked; r.to_depts = $$('[data-codep]').filter(x => x.checked && !x.disabled).map(x => x.dataset.codep); }
  if (g('coReplyNo')) CED.replyNo = g('coReplyNo').value.trim();
}
function coReplyFind(no) { const n = String(no || '').trim(); if (!n) return null; return CO.items.find(x => x.number === n && !coHidden(x)) || null; }
function coReplyHint() { const h = $('#coReplyHint'); if (!h || !CED) return; const n = CED.replyNo; if (!n) { h.textContent = ''; return; } const x = coReplyFind(n) || (CED.row.reply_to && CED.o && CED.o.parent && CED.o.parent.number === n ? CED.o.parent : null); h.textContent = x ? x.subject : t('co.replyToNone'); }
const coDirty = () => !!CED && CED.mode === 'edit' && (CED.ver !== CED.savedVer || !CED.id);
function coStatus() {
  const s = $('#ltSt'); if (!s || !CED) return;
  const k = CED.saving ? 'busy' : coDirty() ? 'dirty' : '';
  s.className = 'ltst ' + k; s.textContent = CED.saving ? t('co.saving') : coDirty() ? t('co.unsaved') : t('co.saved');
}
const ltrTouch = () => { if (!CED) return; CED.ver++; coStatus(); };
function ltrKeepSel() { const a = document.activeElement; return a && a.id ? { id: a.id, s: a.selectionStart, e: a.selectionEnd } : null; }
function ltrRestoreSel(k) { if (!k) return; const el = document.getElementById(k.id); if (!el) return; el.focus(); if (k.s !== undefined && k.s !== null) { try { el.setSelectionRange(k.s, k.e); } catch (e) {} } }
async function coSave(quiet) {
  if (!CED || CED.mode !== 'edit') return false;
  if (CED.saving) return CED.saving;
  coCollect();
  const e = CED, r = e.row, body = ltrClean(r.body);
  let reply = r.reply_to;
  if (e.replyNo) { const x = coReplyFind(e.replyNo); if (x) reply = x.id; else if (!(e.o && e.o.parent && e.o.parent.number === e.replyNo)) { toast(t('co.err.reply_to'), 'warn'); return false; } }
  else reply = null;
  const p = { kind: r.kind, dept: r.dept, lang: r.lang, priority: r.priority, subject: r.subject.trim(), body, to_external: (r.to_external || '').trim(), to_depts: r.to_depts || [], circular: !!r.circular, letter_date: r.letter_date || today(), due_date: r.due_date || '', reply_to: reply || '' };
  if (p.subject.length > 500 || p.to_external.length > 1000 || body.length > 300000) { toast(t('co.err.tooLong'), 'bad'); return false; }
  const ver = e.ver;
  e.saving = (async () => {
    let res; try { res = await sb.rpc('corr_save', { p_id: e.id, p }); } catch (er) { res = { error: { message: 'net' } }; }
    e.saving = null;
    if (res.error) { if (CED === e) coStatus(); toast(coErr(res.error), 'bad'); return false; }
    const wasNew = !e.id; e.id = res.data.id; e.row = { ...e.row, ...res.data, body: e.row.body }; e.savedVer = ver;
    if (CED === e) { if (wasNew) { const h = $('#ltTitle'); if (h) h.textContent = e.row.number || (e.row.kind === 'int' ? t('co.newInt') : t('co.newOut')); } coStatus(); }
    if (!quiet) toast(t('co.savedToast'));
    corrLoad();
    return true;
  })();
  coStatus();
  return e.saving;
}
async function coEditAct(k, d) {
  const e = CED; if (!e) return;
  if (k === 'back') { if (coDirty() && (e.ver > 0 || e.id)) { confirmBox({ title: t('co.leaveQ'), text: t('co.leaveD'), ok: t('co.leave'), onOk: () => coCloseOv() }); return; } return coCloseOv(); }
  if (k === 'save') return coSave();
  if (k === 'print') { coCollect(); const r = { ...e.row, body: ltrClean(e.row.body) }; printHTML(coPrintHTML(r, { parentNo: e.replyNo, attCount: (e.atts || []).length })); return; }
  if (k === 'submit' || k === 'approve') {
    if (!(await coSave(true))) return;
    const go = async () => { const x = await coRpc(k === 'approve' ? 'corr_approve' : 'corr_submit', { p_id: e.id }); if (x) { toast(k === 'approve' ? t('co.approvedToast', { n: x.data.number }) : t('co.doneToast')); await coRefresh(); coView(e.id); } };
    if (k === 'approve') confirmBox({ title: t('co.approveQ'), text: t('co.approveD'), ok: t('co.approve'), danger: false, onOk: go }); else go();
    return;
  }
  if (k === 'delete') return confirmBox({ title: t('co.deleteQ'), text: t('co.deleteD'), ok: t('co.delete'), onOk: async () => {
    const paths = (e.atts || []).map(a => a.path); if (paths.length && !(e.o && e.o.row.prev_id)) { try { await sb.storage.from('corr-files').remove(paths); } catch (er) {} }
    if (await coRpc('corr_delete', { p_id: e.id })) { e.ver = e.savedVer; toast(t('co.doneToast')); await coRefresh(); coCloseOv(); } } });
  if (k === 'dl') { const u = await coSignedUrl('corr-files', d.p); if (u) window.open(u, '_blank', 'noopener'); return; }
  if (k === 'attach') {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx';
    i.onchange = async () => {
      const f = i.files && i.files[0]; if (!f) return;
      if (f.size > 10485760) { toast(t('co.attachTooBig'), 'warn'); return; }
      const ext = (f.name.split('.').pop() || '').toLowerCase(); if (!['pdf', 'png', 'jpg', 'jpeg', 'webp', 'doc', 'docx', 'xls', 'xlsx'].includes(ext)) { toast(t('co.attachType'), 'warn'); return; }
      if (!e.id && !(await coSave(true))) return;
      const path = `${e.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const up = await sb.storage.from('corr-files').upload(path, f, { contentType: f.type || 'application/octet-stream', upsert: false });
      if (up.error) { toast(t('co.attachFail'), 'bad'); return; }
      const x = await coRpc('corr_attach', { p_id: e.id, p_path: path, p_name: f.name, p_size: f.size, p_mime: f.type || '' });
      if (x) { e.atts = [...(e.atts || []), x.data]; const box = $('#coAtts'); if (box) box.innerHTML = coAttsHTML(); }
    };
    i.click(); return;
  }
  if (k === 'detach') {
    const x = await coRpc('corr_detach', { p_att: Number(d.id) }); if (!x) return;
    if (x.data) { try { await sb.storage.from('corr-files').remove([x.data]); } catch (er) {} }
    e.atts = (e.atts || []).filter(a => String(a.id) !== String(d.id)); const box = $('#coAtts'); if (box) box.innerHTML = coAttsHTML(); return;
  }
  if (k === 'lang') {
    const nl = d.l === 'en' ? 'en' : 'ar'; if (nl === e.row.lang) return;
    coCollect(); const dv = document.createElement('div'); dv.innerHTML = e.row.body; const txt = dv.textContent.trim();
    if (!txt || txt === ltTplText(e.row.kind, e.row.lang)) e.row.body = LT_TPL[e.row.kind][nl];
    e.row.lang = nl; coRepaint(); ltrTouch(); return;
  }
}

/* text tools (shared) */
function ltrInBody(n) { const b = $('#ltBody'); return b && n && b.contains(n.nodeType === 1 ? n : n.parentNode); }
function ltrSelRestore() {
  const b = $('#ltBody'); if (!b) return;
  const s = window.getSelection();
  if (s.rangeCount && ltrInBody(s.anchorNode)) return;
  b.focus();
  if (CED && CED.range && ltrInBody(CED.range.startContainer)) { s.removeAllRanges(); s.addRange(CED.range); }
}
function ltrRow() { const s = window.getSelection(); const n = s.rangeCount ? s.anchorNode : CED && CED.range && CED.range.startContainer; if (!n || !ltrInBody(n)) return null; return (n.nodeType === 1 ? n : n.parentNode).closest('tr'); }
function ltrCmd(c, v) {
  ltrSelRestore();
  try { document.execCommand('styleWithCSS', false, false); } catch (e) {}
  if (c === 'rowAdd' || c === 'rowDel') {
    const tr = ltrRow(); if (!tr) return;
    if (c === 'rowAdd') { const n = tr.cloneNode(true); $$('td,th', n).forEach(td => { td.innerHTML = '<br>'; }); tr.after(n); }
    else { const tb = tr.closest('table'); tr.remove(); if (tb && !tb.querySelector('tr')) tb.remove(); }
  } else document.execCommand(c, false, v ?? null);
  ltrTouch(); ltrToolState();
}
/* pasted text goes in as is (after cleaning): the browser's own paste would add its colours and sizes */
function ltrInsert(html) {
  ltrSelRestore();
  const s = window.getSelection(); if (!s.rangeCount) return;
  const r = s.getRangeAt(0); r.deleteContents();
  const frag = r.createContextualFragment(html), last = frag.lastChild;
  r.insertNode(frag);
  if (last) { const nr = document.createRange(); nr.setStartAfter(last); nr.collapse(true); s.removeAllRanges(); s.addRange(nr); }
  ltrTouch();
}
function ltrToolState() {
  $$('#ltrov .ltb[data-c]').forEach(b => { let on = false; try { on = ['bold', 'italic', 'underline', 'insertUnorderedList', 'insertOrderedList', 'justifyRight', 'justifyCenter', 'justifyLeft', 'justifyFull'].includes(b.dataset.c) && document.queryCommandState(b.dataset.c); } catch (e) {} b.classList.toggle('on', !!on); });
}
function coWire(ov) {
  ov.addEventListener('mousedown', e => { if (e.target.closest('.ltb')) e.preventDefault(); });
  ov.addEventListener('click', async e => {
    const b = e.target.closest('[data-lt]'); if (!b || !CED) return;
    const k = b.dataset.lt;
    if (k === 'cmd') return ltrCmd(b.dataset.c);
    if (k === 'tablePop') { const p = $('#ltTbp'); p.hidden = !p.hidden; return; }
    if (k === 'table') {
      const r = Math.max(1, Math.min(40, Number($('#ltTbR').value) || 3)), c = Math.max(1, Math.min(8, Number($('#ltTbC').value) || 3));
      $('#ltTbp').hidden = true;
      const cells = n => Array.from({ length: c }, () => `<${n}><br></${n}>`).join('');
      return ltrCmd('insertHTML', `<table><tbody><tr>${cells('th')}</tr>${Array.from({ length: r - 1 }, () => `<tr>${cells('td')}</tr>`).join('')}</tbody></table><p><br></p>`);
    }
    if (CED.mode === 'edit') coEditAct(k, b.dataset); else coAct(k, b.dataset);
  });
  ov.addEventListener('change', e => {
    if (!CED || CED.mode !== 'edit') return;
    const id = e.target.id;
    if (id === 'ltSize' && e.target.value) { const v = e.target.value; e.target.value = ''; ltrCmd('fontSize', v); return; }
    if (id === 'ltDate') { CED.row.letter_date = e.target.value || today(); const s = $('#ltDates'); if (s) s.innerHTML = ltDateLine(CED.row.letter_date, CED.row.lang); ltrTouch(); return; }
    if (id === 'coKind') { coCollect(); const r = CED.row, nk = e.target.value === 'int' ? 'int' : 'out'; const dv = document.createElement('div'); dv.innerHTML = r.body; const txt = dv.textContent.trim(); if (!txt || txt === ltTplText(r.kind, r.lang)) r.body = LT_TPL[nk][r.lang]; r.kind = nk; coRepaint(); ltrTouch(); const h = $('#ltTitle'); if (h && !r.number) h.textContent = nk === 'int' ? t('co.newInt') : t('co.newOut'); return; }
    if (id === 'coDept') { coCollect(); CED.row.dept = e.target.value; CED.row.to_depts = (CED.row.to_depts || []).filter(c => c !== CED.row.dept); coRepaint(); ltrTouch(); return; }
    if (id === 'coCirc' || e.target.dataset.codep) { coCollect(); coRepaint(); ltrTouch(); return; }
    if (['coPrio', 'coDue'].includes(id)) { coCollect(); if (id === 'coPrio') coRepaint(); ltrTouch(); }
  });
  ov.addEventListener('input', e => {
    if (!CED || CED.mode !== 'edit') return;
    if (e.target.id === 'ltTo') ltrGrow();
    if (e.target.id === 'coReplyNo') { CED.replyNo = e.target.value.trim(); coReplyHint(); }
    if (['ltTo', 'ltSubj', 'ltBody', 'coReplyNo'].includes(e.target.id) || (e.target.closest && e.target.closest('#ltBody'))) ltrTouch();
  });
  ov.addEventListener('keydown', e => {
    if (!CED || CED.mode !== 'edit') return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') { e.preventDefault(); coSave(); }
    else if (e.key === 'Enter' && e.target.id === 'ltSubj') { e.preventDefault(); const bd = $('#ltBody'); if (bd) bd.focus(); }
  });
  ov.addEventListener('paste', e => {
    if (!e.target.closest || !e.target.closest('#ltBody')) return;
    const cd = e.clipboardData; if (!cd) return;
    e.preventDefault();
    const html = cd.getData('text/html');
    if (html) ltrInsert(ltrClean(html)); else ltrCmd('insertText', cd.getData('text/plain'));
  });
  ov.addEventListener('drop', e => { if (e.target.closest && e.target.closest('#ltBody')) e.preventDefault(); });
}
document.addEventListener('selectionchange', () => {
  if (!CED || CED.mode !== 'edit') return;
  const s = window.getSelection(); if (!s.rangeCount || !ltrInBody(s.anchorNode)) return;
  CED.range = s.getRangeAt(0).cloneRange(); ltrToolState();
});
window.addEventListener('beforeunload', e => { if (coDirty() && CED.ver > 0) { e.preventDefault(); e.returnValue = ''; } });

