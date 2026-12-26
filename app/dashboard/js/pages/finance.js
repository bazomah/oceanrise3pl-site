/* ================= FINANCE: payments, settlements, e-receipt vouchers ================= */
PAGE_ICON.finance = 'wallet';
TYPE_TONE.finance = ['wallet', 't-sa'];

const FIN_TYPES = ['custody', 'advance', 'parts', 'custody_maint', 'expense', 'supplies', 'doc_renew'];
const isFinReq = r => FIN_TYPES.includes(r.type) && Number(r.amount) > 0;
const payOf = r => (isFinReq(r) && r.status === 'approved' ? (r.pay || { status: 'due' }) : null);
const nowStamp = () => new Date().toISOString();
const stampFmt = s => { try { return new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(s)); } catch (e) { return s || ''; } };

/* ----- vouchers ----- */
function allVouchers() {
  return [
    ...DB.requests.filter(r => r.pay && r.pay.voucher).map(r => ({ v: r.pay.voucher, ref: r.id, src: 'req' })),
    ...DB.maint.filter(m => m.settle && m.settle.voucher).map(m => ({ v: m.settle.voucher, ref: m.id, src: 'maint' })),
    ...DB.requests.filter(r => r.settle && r.settle.voucher).map(r => ({ v: r.settle.voucher, ref: r.id, src: 'req' }))
  ].sort((a, b) => (a.v.no < b.v.no ? 1 : -1));
}
function nextVoucherNo() { const mx = allVouchers().reduce((a, x) => Math.max(a, parseInt(String(x.v.no).replace(/\D/g, ''), 10) || 0), 0); return 'RV-' + String(mx + 1).padStart(5, '0'); }
const mkVoucher = o => Object.assign({ no: nextVoucherNo(), issuedAt: today(), issuedBy: userName(user()), status: 'draft' }, o);
const COMPANY = 'oceanrise';

/* ----- who is the claimant ----- */
function claimantOfReq(r) { const e = r.empId ? emp(r.empId) : null; return { empId: r.empId || '', name: e ? e.name : (r.holderName || r.from || '') }; }
function userIsClaimant(c) {
  const u = user(); if (!u) return false;
  if (c.empId && u.empId && c.empId === u.empId) return true;
  if (c.userId && c.userId === u.id) return true;
  return !!c.name && !c.empId && userName(u) === c.name;
}
/* the receiver confirms; when the receiver has no account in the system, only the CEO confirms for them (same rule in the database) */
const claimantResolvable = c => !!(c.userId || (c.empId ? DB.users.some(u => u.empId === c.empId && u.status === 'active') : DB.users.some(u => u.status === 'active' && userName(u) === c.name)));
const canAck = c => userIsClaimant(c) || (!claimantResolvable(c) && user().role === 'ceo');
const reqClaimant = r => claimantOfReq(r);
const setClaimant = m => ({ empId: m.settle.empId, userId: m.settle.userId, name: m.settle.holder });

/* ----- shared payment dialog ----- */
const PAY_METHODS = ['transfer', 'cash', 'cheque'];
function payDialog({ title, desc, methods, needDoc, onDone }) {
  openModal({
    title, desc, submit: t('fin.confirmPay'), size: 'lg',
    fields: [
      { id: 'method', label: t('fin.method'), type: 'select', opts: methods.map(k => [k, mLabel(k)]) },
      { id: 'ref', label: t('fin.refNo') },
      { id: 'doc', label: t('fin.docType'), type: 'select', opts: [['proof', t('fin.docProof')], ['voucher', t('fin.docVoucher')], ['both', t('fin.docBoth')]], wide: true },
      { id: 'files', label: t('fin.proof'), type: 'files', kind: 'receipt', wide: true, hint: t('fin.proofHint') },
      { id: 'note', label: t('req.note'), type: 'textarea', wide: true, max: 200 }
    ],
    onSubmit: x => {
      const need = needDoc(x.method), wantsProof = x.doc !== 'voucher';
      if (need && wantsProof && !(x.files && x.files.length)) { toast(t('fin.proofRequired'), 'warn'); return false; }
      withFiles(x.files, 'mnt', saved => { onDone({ method: x.method, ref: x.ref, note: x.note, files: saved, doc: x.doc }); closeModal(); render(); });
      return false;
    }
  });
}

/* ----- server: every money step goes through a database function (it checks the rules, numbers the voucher and records the event) ----- */
const FIN_ERR = { 'proof required': 'fin.proofRequired', 'period closed': 'fin.err.closed', 'only the receiver confirms': 'fin.err.receiver', 'only the holder clears': 'fin.err.receiver', 'invoices required': 'clr.needInv', 'close the month first': 'fin.err.closeFirst', 'already paid': 'fin.err.stale', 'nothing to confirm': 'fin.err.stale', 'nothing to settle': 'fin.err.stale', 'nothing to deduct': 'fin.err.stale', 'already submitted': 'fin.err.stale', 'nothing to decide': 'fin.err.stale', 'you cannot approve your own clearance': 'fin.err.own', 'only the CEO reopens a month': 'fin.err.reopen' };
const finErr = e => { const m = String((e && e.message) || ''); const k = Object.keys(FIN_ERR).find(x => m.includes(x)); return k ? t(FIN_ERR[k]) : t(e && e.code === '42501' ? 'sync.denied' : 'sync.fail'); };
const finSrv = () => !!(SRV.on && sb);
async function finRpc(fn, args) {
  try { await flush(); const r = await sb.rpc(fn, args); if (r.error) { toast(finErr(r.error), 'bad'); await pull(true); return null; } await pull(true); FINX.stamp = 0; return { data: r.data }; }
  catch (e) { toast(t('sync.fail'), 'bad'); return null; }
}
/* run on the server when signed in; the local copy (test mode) follows the same rules in the browser */
const finRun = (fn, args, local, ok) => { if (finSrv()) finRpc(fn, args).then(x => { if (x) { if (ok) ok(x.data); render(); } }); else { local(); save(); if (ok) ok(); render(); } };

/* ----- requests: finance pays, claimant confirms ----- */
A_.finPay = d => {
  const r = DB.requests.find(z => z.id === d.id); if (!r || !payOf(r) || payOf(r).status !== 'due') return;
  const c = claimantOfReq(r);
  payDialog({
    title: t('fin.payTitle'), desc: `${r.id} · ${c.name} · ${SAR(r.amount)}`, methods: PAY_METHODS, needDoc: () => true,
    onDone: x => finRun('fin_pay', { p_id: r.id, p_method: x.method, p_ref: x.ref || '', p_note: x.note || '', p_files: x.files || [], p_doc: x.doc }, () => {
      r.pay = { status: 'sent', method: x.method, ref: x.ref, note: x.note, files: x.files, doc: x.doc, by: userName(user()), at: today(), sentAt: nowStamp(), amount: Number(r.amount) };
      if (x.doc !== 'proof') r.pay.voucher = mkVoucher({ dir: 'pay', amount: Number(r.amount), from: COMPANY, to: c.name, purpose: reqTitle(r), ref: r.id, method: x.method, reference: x.ref });
    }, () => toast(t('fin.sentToClaimant')))
  });
};
A_.ackPay = d => {
  const r = DB.requests.find(z => z.id === d.id); if (!r || !r.pay || r.pay.status !== 'sent') return;
  const c = claimantOfReq(r); if (!canAck(c)) { toast(t('fin.err.receiver'), 'bad'); return; }
  openModal({
    title: t('fin.ackTitle'), desc: t('fin.ackDesc', { a: SAR(r.pay.amount || r.amount), m: mLabel(r.pay.method) }), submit: t('fin.ackConfirm'), size: 'sm',
    fields: [{ id: 'note', label: t('req.note'), type: 'textarea', wide: true, max: 200 }],
    onSubmit: x => {
      closeModal();
      finRun('fin_ack', { p_id: r.id, p_note: x.note || '' }, () => {
        const p = r.pay; p.status = 'done'; p.ackBy = userName(user()); p.ackAt = nowStamp(); if (x.note) p.ackNote = x.note;
        if (!p.voucher) p.voucher = mkVoucher({ dir: 'pay', amount: Number(r.amount), from: COMPANY, to: c.name, purpose: reqTitle(r), ref: r.id, method: p.method, reference: p.ref });
        Object.assign(p.voucher, { status: 'issued', ackBy: p.ackBy, ackAt: p.ackAt });
        if (r.type === 'advance' && !r.ded) r.ded = { status: 'due', amount: Number(r.amount), at: today(), kind: 'advance' };
      }, () => { const v = (DB.requests.find(z => z.id === r.id) || r).pay; toast(t('fin.voucherIssued', { n: v && v.voucher ? v.voucher.no : '' })); });
    }
  });
};

/* ----- settlements: maintenance orders and general custody ----- */
function settleRec(d) {
  if (d.src === 'request') { const r = DB.requests.find(z => z.id === d.id); return r && r.settle ? { src: 'request', rec: r, s: r.settle, title: `${r.id} · ${reqTitle(r)}` } : null; }
  const m = maintOf(d.id); return m && m.settle ? { src: 'maint', rec: m, s: m.settle, title: `${m.id} · ${m.issue}` } : null;
}
A_.finSettle = d => {
  const x0 = settleRec(d); if (!x0 || x0.s.status !== 'due') return; const s = x0.s;
  const ms = s.dir === 'return' ? ['cash', 'transfer', 'salary', 'carry'] : ['reimb', 'transfer'];
  payDialog({
    title: t('cs.settleTitle'), desc: `${x0.rec.id} · ${s.holder || ''} · ${t(s.dir === 'return' ? 'cs.left' : 'cs.over')}: ${SAR(s.amount)}`, methods: ms, needDoc: k => !['salary', 'carry'].includes(k),
    onDone: x => finRun('fin_settle', { p_src: x0.src, p_id: x0.rec.id, p_method: x.method, p_ref: x.ref || '', p_note: x.note || '', p_files: x.files || [], p_doc: x.doc }, () => {
      Object.assign(s, { status: 'sent', method: x.method, ref: x.ref, note: x.note, files: x.files, sentAt: nowStamp(), settledAt: today(), settledBy: userName(user()) });
      const collect = s.dir === 'return';
      if (x.doc !== 'proof' || ['salary', 'carry'].includes(x.method)) s.voucher = mkVoucher({ dir: collect ? 'collect' : 'pay', amount: s.amount, from: collect ? s.holder : COMPANY, to: collect ? COMPANY : s.holder, purpose: x0.title, ref: x0.rec.id, method: x.method, reference: x.ref });
    }, () => toast(t('fin.sentToClaimant')))
  });
};
A_.ackSettle = d => {
  const x0 = settleRec(d); if (!x0 || x0.s.status !== 'sent') return; const s = x0.s;
  if (!canAck(setClaimant({ settle: s }))) { toast(t('fin.err.receiver'), 'bad'); return; }
  openModal({
    title: t('fin.ackTitle'), desc: t('fin.ackDesc', { a: SAR(s.amount), m: mLabel(s.method) }), submit: t('fin.ackConfirm'), size: 'sm',
    fields: [{ id: 'note', label: t('req.note'), type: 'textarea', wide: true, max: 200 }],
    onSubmit: x => {
      closeModal();
      finRun('fin_ack_settle', { p_src: x0.src, p_id: x0.rec.id, p_note: x.note || '' }, () => {
        const collect = s.dir === 'return';
        s.status = 'settled'; s.ackBy = userName(user()); s.ackAt = nowStamp(); if (x.note) s.ackNote = x.note;
        if (!s.voucher) s.voucher = mkVoucher({ dir: collect ? 'collect' : 'pay', amount: s.amount, from: collect ? s.holder : COMPANY, to: collect ? COMPANY : s.holder, purpose: x0.title, ref: x0.rec.id, method: s.method, reference: s.ref });
        Object.assign(s.voucher, { status: 'issued', ackBy: s.ackBy, ackAt: s.ackAt });
      }, () => { const y = settleRec(d); toast(t('fin.voucherIssued', { n: y && y.s.voucher ? y.s.voucher.no : '' })); });
    }
  });
};

/* ----- general custody: the holder submits a clearance with the invoices, finance approves; the difference is settled like a maintenance custody ----- */
const clearable = r => r.type === 'custody' && r.status === 'approved' && r.pay && r.pay.status === 'done' && !r.settle && !(r.clear && ['review', 'approved'].includes(r.clear.status));
A_.clearSubmit = d => {
  const r = DB.requests.find(z => z.id === d.id); if (!r || !clearable(r)) return;
  const amt = Number(r.pay.amount || r.amount);
  openModal({
    title: t('clr.submitT'), desc: `${r.id} · ${t('cs.issued')}: ${SAR(amt)}`, submit: t('clr.submit'), size: 'lg',
    fields: [
      { id: 'spent', label: `${t('cs.spent')} (${t('sar')})`, type: 'number', min: 0, req: true },
      { id: 'files', label: t('clr.invoices'), type: 'files', kind: 'invoice', wide: true, hint: t('clr.invHint') },
      { id: 'note', label: t('req.note'), type: 'textarea', wide: true, max: 300 }
    ],
    onSubmit: v => {
      const spent = Math.round(Number(v.spent) * 100) / 100;
      if (!(spent >= 0) || v.spent === '' || v.spent === undefined) return t('err.amount');
      if (spent > 0 && !(v.files && v.files.length)) return t('clr.needInv');
      withFiles(v.files, 'req', saved => {
        closeModal();
        finRun('fin_clear_submit', { p_id: r.id, p_spent: spent, p_files: saved, p_note: v.note || '' }, () => {
          r.clear = { status: 'review', spent, files: saved, note: v.note || '', at: today(), by: userName(user()), byId: user().id };
        }, () => toast(t('clr.sent')));
      });
      return false;
    }
  });
};
A_.clearDecide = d => {
  const r = DB.requests.find(z => z.id === d.id); if (!r || !r.clear || r.clear.status !== 'review' || !canEdit('finance')) return;
  if (r.clear.byId === user().id) { toast(t('fin.err.own'), 'bad'); return; }
  const amt = Number((r.pay && r.pay.amount) || r.amount), spent = Number(r.clear.spent), diff = Math.round((amt - spent) * 100) / 100;
  const pre = `<div class="note" style="margin:0 0 14px">${ic('wallet')}<div>${esc(t('clr.preview', { a: SAR(amt), s: SAR(spent) }))} ${esc(diff > 0 ? t('clr.toReturn', { n: SAR(diff) }) : diff < 0 ? t('clr.toPay', { n: SAR(-diff) }) : t('clr.even'))}</div></div>${filesHTML(r.clear.files || [])}`;
  openModal({
    title: t('clr.decideT'), desc: `${r.id} · ${claimantOfReq(r).name}`, submit: t('clr.approve'), pre,
    fields: [{ id: 'ok', label: t('clr.decision'), type: 'select', opts: [['1', t('clr.approve')], ['0', t('clr.reject')]] }, { id: 'note', label: t('req.note'), type: 'textarea', wide: true, max: 200 }],
    onSubmit: v => {
      const ok = v.ok !== '0'; closeModal();
      finRun('fin_clear_decide', { p_id: r.id, p_ok: ok, p_note: v.note || '' }, () => {
        Object.assign(r.clear, { status: ok ? 'approved' : 'rejected', decidedBy: userName(user()), decidedAt: nowStamp(), decisionNote: v.note || '' });
        if (ok && diff) r.settle = { issued: amt, spent, amount: Math.abs(diff), dir: diff > 0 ? 'return' : 'reimburse', empId: r.empId || '', userId: '', holder: claimantOfReq(r).name, status: 'due', at: today() };
      }, () => toast(t(ok ? 'clr.approved' : 'clr.rejected')));
    }
  });
};
function clearHTML(r) {
  if (r.type !== 'custody' || !r.pay || r.pay.status !== 'done') return '';
  const c = r.clear, kv = [];
  if (!c) kv.push([t('req.status'), t('clr.st.none')]);
  else {
    kv.push([t('req.status'), t('clr.st.' + c.status)], [t('cs.spent'), SAR(c.spent)], [t('clr.by'), `${c.by} · ${fmtDate(c.at)}`]);
    if (c.note) kv.push([t('req.note'), c.note]);
    if (c.decidedBy) kv.push([t('clr.decidedBy'), `${c.decidedBy} · ${stampFmt(c.decidedAt)}`]);
    if (c.decisionNote) kv.push([t('clr.decisionNote'), c.decisionNote]);
  }
  return `<h4 style="margin:20px 0 2px">${esc(t('clr.title'))}</h4>${kv.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}${c && c.files && c.files.length ? filesHTML(c.files) : ''}${r.settle ? settleKV(r) : ''}`;
}

/* ----- chips, steps, notices ----- */
function payChip(r) {
  const p = payOf(r); if (!p) return '';
  return chip(t('fin.ps.' + p.status), p.status === 'done' ? 'ok' : p.status === 'sent' ? 'info' : 'warn');
}
function finSteps(r) {
  if (!isFinReq(r)) return [];
  const p = r.status === 'approved' ? (r.pay || { status: 'due' }) : null;
  const rej = r.status === 'rejected';
  return [
    { label: t('wf.fin'), st: !p || rej ? '' : p.status === 'due' ? 'cur' : 'done' },
    { label: t('wf.claim'), st: !p || rej ? '' : p.status === 'done' ? 'done' : p.status === 'sent' ? 'cur' : '' }
  ];
}
function finBtns(r, sm) {
  const p = payOf(r); if (!p) return '';
  const c = sm ? ' sm' : '';
  let h = '';
  if (p.status === 'due' && canEdit('finance')) h += btn('finPay', t('fin.pay'), { cls: 'pri' + c, icon: 'wallet', data: { id: r.id } });
  if (p.status === 'sent' && canAck(claimantOfReq(r))) h += btn('ackPay', t('fin.confirmReceipt'), { cls: 'ok' + c, icon: 'check', data: { id: r.id } });
  if (p.voucher) h += btn('printVoucher', sm ? '' : t('fin.printVoucher'), { cls: c.trim(), icon: 'printer', title: t('fin.printVoucher'), data: { no: p.voucher.no } });
  if (clearable(r) && canAck(claimantOfReq(r))) h += btn('clearSubmit', t('clr.submit'), { cls: 'pri' + c, icon: 'receipt', data: { id: r.id } });
  if (r.clear && r.clear.status === 'review' && canEdit('finance')) h += btn('clearDecide', t('clr.review'), { cls: 'pri' + c, icon: 'check', data: { id: r.id } });
  if (r.settle) h += settleBtns(r, sm, 'request');
  return h;
}
function payHTML(r) {
  const p = payOf(r); if (!p) return '';
  const kv = [[t('req.status'), t('fin.ps.' + p.status)]];
  if (p.status !== 'due') kv.push([t('cs.method'), mLabel(p.method)], [t('fin.refNo'), p.ref || '—'], [t('fin.paidBy'), `${p.by} · ${fmtDate(p.at)}`]);
  if (p.note) kv.push([t('req.note'), p.note]);
  if (p.ackBy) kv.push([t('fin.ackBy'), `${p.ackBy} · ${stampFmt(p.ackAt)}`]);
  if (p.voucher) kv.push([t('fin.voucherNo'), `${p.voucher.no} · ${t('fin.vs.' + p.voucher.status)}`]);
  return `<h4 style="margin:20px 0 2px">${esc(t('fin.payment'))}</h4>${kv.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}${p.files && p.files.length ? filesHTML(p.files) : ''}${clearHTML(r)}`;
}
function finNotices(out, me, u) {
  if (canEdit('finance')) {
    dedReqs().filter(r => r.ded.status === 'due').forEach(r => out.push({ kind: 'pay', id: r.id, icon: 'wallet', tone: 'warn', title: `${r.subjectName || r.empId} · ${SAR(r.ded.amount)}`, sub: `${t('ded.due')} · ${t('rtype.notice')} · ${r.id}`, date: r.ded.at, chip: chip(t('ded.due'), 'warn nodot') }));
    DB.requests.filter(r => payOf(r) && payOf(r).status === 'due').forEach(r => out.push({ kind: 'pay', id: r.id, icon: 'wallet', tone: 'warn', title: `${claimantOfReq(r).name} · ${SAR(r.amount)}`, sub: `${t('fin.ps.due')} · ${t('rtype.' + r.type)} · ${r.id}`, date: r.decidedAt || r.date, chip: chip(t('fin.ps.due'), 'warn nodot') }));
    dueSettles().forEach(m => out.push({ kind: 'pay', id: m.id, icon: 'wallet', tone: 'warn', title: `${m.settle.holder || '—'} · ${SAR(m.settle.amount)}`, sub: `${t(m.settle.dir === 'return' ? 'cs.left' : 'cs.over')} · ${m.id} · ${m.issue}`, date: m.settle.at, chip: chip(t('cs.st.due'), 'warn nodot') }));
    DB.requests.filter(r => r.settle && r.settle.status === 'due').forEach(r => out.push({ kind: 'pay', id: r.id, icon: 'wallet', tone: 'warn', title: `${r.settle.holder || '—'} · ${SAR(r.settle.amount)}`, sub: `${t(r.settle.dir === 'return' ? 'cs.left' : 'cs.over')} · ${r.id}`, date: r.settle.at, chip: chip(t('cs.st.due'), 'warn nodot') }));
    DB.requests.filter(r => r.clear && r.clear.status === 'review').forEach(r => out.push({ kind: 'pay', id: r.id, icon: 'receipt', tone: 'warn', title: `${claimantOfReq(r).name} · ${SAR(r.clear.spent)}`, sub: `${t('clr.st.review')} · ${r.id}`, date: r.clear.at, chip: chip(t('clr.st.review'), 'warn nodot') }));
  }
  DB.requests.filter(r => r.settle && r.settle.status === 'sent' && canAck(setClaimant(r))).forEach(r => out.push({ kind: 'ack', id: r.id, icon: 'check', tone: 'info', title: `${t('fin.confirmReceipt')} · ${SAR(r.settle.amount)}`, sub: `${t('clr.title')} · ${r.id}`, date: r.settle.settledAt, chip: chip(t('fin.ps.sent'), 'info nodot') }));
  DB.requests.filter(r => clearable(r) && userIsClaimant(claimantOfReq(r))).forEach(r => out.push({ kind: 'settle', id: r.id, icon: 'receipt', tone: 'warn', title: `${t('clr.submit')} · ${SAR(r.pay.amount || r.amount)}`, sub: `${t('rtype.custody')} · ${r.id}`, date: r.pay.at, chip: chip(t('clr.st.none'), 'warn nodot') }));
  DB.requests.filter(r => payOf(r) && payOf(r).status === 'sent' && canAck(claimantOfReq(r))).forEach(r => out.push({ kind: 'ack', id: r.id, icon: 'check', tone: 'info', title: `${t('fin.confirmReceipt')} · ${SAR(r.amount)}`, sub: `${t('rtype.' + r.type)} · ${r.id}`, date: r.pay.at, chip: chip(t('fin.ps.sent'), 'info nodot') }));
  DB.maint.filter(m => m.settle && m.settle.status === 'sent' && canAck(setClaimant(m))).forEach(m => out.push({ kind: 'ack', id: m.id, icon: 'check', tone: 'info', title: `${t('fin.confirmReceipt')} · ${SAR(m.settle.amount)}`, sub: `${m.id} · ${m.issue}`, date: m.settle.settledAt, chip: chip(t('fin.ps.sent'), 'info nodot') }));
  heldBy(me, u).filter(m => m.settle.status === 'due' && !canEdit('finance')).forEach(m => out.push({ kind: 'settle', id: m.id, icon: 'wallet', tone: 'warn', title: `${t('cs.mine')}: ${SAR(m.settle.amount)}`, sub: `${m.id} · ${m.issue}`, date: m.settle.at, chip: chip(t('cs.st.due'), 'warn nodot') }));
}

/* ----- voucher document ----- */
function voucherHTML(v) {
  const issued = v.status === 'issued', pay = v.dir === 'pay';
  const kv = [[t('fin.voucherNo'), v.no], [t('req.date'), fmtDate(v.issuedAt)], [t('fin.vtype'), t(pay ? 'fin.vt.pay' : 'fin.vt.collect')], [t('fin.from'), v.from], [t('fin.to'), v.to], [t('fin.purpose'), v.purpose], [t('fin.refDoc'), v.ref], [t('cs.method'), mLabel((v.method || 'transfer'))], [t('fin.refNo'), dash(v.reference)]];
  const body = `<div class="box" style="text-align:center;padding:16px"><div style="font-size:12px;opacity:.7">${esc(t('req.amount'))}</div><div style="font-size:30px;font-weight:800;margin-top:4px">${esc(SAR(money(v.amount)))}</div><div style="margin-top:8px">${pill(t('fin.vs.' + v.status), issued ? 'ok' : 'warn')}</div></div>
    <h2>${esc(t('fin.voucherInfo'))}</h2>${kvRows(kv)}
    <h2>${esc(t('fin.esign'))}</h2>
    <table class="list"><thead><tr><th>${esc(t('fin.issuedBy'))}</th><th>${esc(t('fin.receiver'))}</th></tr></thead><tbody><tr>
      <td><b>${esc(v.issuedBy || '—')}</b><br><small>${esc(t('fin.issuedAt'))}: ${esc(fmtDate(v.issuedAt))}</small></td>
      <td>${issued ? `<b>${esc(v.ackBy)}</b><br><small>${esc(t('fin.ackAt'))}: ${esc(stampFmt(v.ackAt))}</small>` : `<span class="mut">${esc(t('fin.awaitingAck'))}</span>`}</td></tr></tbody></table>
    <p style="font-size:11px;opacity:.7;margin-top:14px">${esc(t(issued ? 'fin.esignNote' : 'fin.draftNote'))}</p>`;
  return docHTML({ title: t('fin.voucher'), ref: v.no, sub: t(pay ? 'fin.vt.pay' : 'fin.vt.collect'), body });
}
A_.printVoucher = d => { const x = allVouchers().find(z => z.v.no === d.no); if (x) loadMod('print').then(() => printHTML(withLang(textLang(x.v.purpose, x.v.from, x.v.to, x.v.note, x.v.notes), () => voucherHTML(x.v)))); };

/* ----- finance page ----- */
const finReqs = () => DB.requests.filter(r => isFinReq(r) && r.status === 'approved');
const claimedSettles = () => DB.maint.filter(m => m.status === 'closed' || m.settle);
EXPORTS.payments = () => [[t('req.id'), t('req.type'), t('req.holder'), t('req.maint'), t('req.amount'), t('req.date'), t('req.status'), t('fin.voucherNo')], ...finReqs().map(r => [r.id, t('rtype.' + r.type), claimantOfReq(r).name, r.maintId, r.amount, r.decidedAt || r.date, t('fin.ps.' + payOf(r).status), payOf(r).voucher && payOf(r).voucher.no])];
EXPORTS.vouchers = () => [[t('fin.voucherNo'), t('req.date'), t('req.type'), t('fin.from'), t('fin.to'), t('req.amount'), t('fin.refDoc'), t('req.status')], ...allVouchers().map(({ v, ref }) => [v.no, v.issuedAt, t('fin.vt.' + v.dir), v.from, v.to, v.amount, ref, t('fin.vs.' + v.status)])];

function finKpis() {
  const reqs = finReqs(), sum = a => a.reduce((s, x) => s + Number(x.amount || 0), 0);
  const due = reqs.filter(r => payOf(r).status === 'due'), sent = reqs.filter(r => payOf(r).status === 'sent'), done = reqs.filter(r => payOf(r).status === 'done');
  // settlements from maintenance and from custody clearances on requests
  const setl = [...DB.maint, ...DB.requests].filter(m => m.settle);
  const sSum = (dir, st) => setl.filter(m => m.settle.dir === dir && st.includes(m.settle.status)).reduce((s, m) => s + Number(m.settle.amount || 0), 0);
  const sentN = sent.length + setl.filter(m => m.settle.status === 'sent').length;
  const list = [
    ['t-co', 'wallet', t('fin.k.due'), SAR(money(sum(due))), t('fin.k.dueFoot', { n: due.length })],
    ['t-bl', 'hourglass', t('fin.k.ack'), String(sentN), t('fin.k.ackFoot')],
    ['t-gr', 'check', t('fin.k.paid'), SAR(money(sum(done))), t('fin.k.paidFoot', { n: done.length })],
    ['t-vi', 'receipt', t('fin.k.vouchers'), String(allVouchers().filter(x => x.v.status === 'issued').length), t('fin.k.vouchersFoot')],
    ['t-sa', 'briefcase', t('fin.k.return'), SAR(money(sSum('return', ['due', 'sent']))), t('fin.k.returnFoot')],
    ['t-cy', 'user', t('fin.k.owed'), SAR(money(sSum('reimburse', ['due']))), t('fin.k.owedFoot')]
  ];
  return `<div class="grid g3 stag">${list.map(([tone, i, k, v, foot]) => `<div class="card glass spot kpi ${tone}"><div class="top"><span>${esc(k)}</span><span class="orb">${ic(i)}</span></div><div class="num" style="font-size:28px">${esc(v)}</div><div class="foot">${esc(foot)}</div></div>`).join('')}</div>`;
}
function finPaymentsTab() {
  const f = UI.flt.finpay || 'all', all = finReqs().slice().reverse();
  const list = all.filter(r => (f === 'all' || payOf(r).status === f) && matchQ('finance', r.id, claimantOfReq(r).name, reqTitle(r)));
  const cnt = k => all.filter(r => k === 'all' || payOf(r).status === k).length;
  const rows = list.map(r => { const p = payOf(r), c = claimantOfReq(r); return `<tr><td><b>${esc(r.id)}</b><br><span class="mut sm">${esc(t('rtype.' + r.type))}</span></td><td>${esc(c.name || '—')}${r.maintId ? `<br><span class="mut sm">${esc(r.maintId)}</span>` : ''}</td><td><b>${esc(SAR(money(r.amount)))}</b></td><td>${esc(fmtDate(r.decidedAt || r.date))}</td><td>${payChip(r)}</td><td><div class="acts">${finBtns(r, true)}${btn('reqDetail', '', { cls: 'sm', icon: 'file', data: { id: r.id }, title: t('act.details') })}</div></td></tr>`; }).join('');
  return `<div class="toolbar">${searchBox('finance', t('fin.search'))}<div class="fchips">${['all', 'due', 'sent', 'done'].map(k => `<button class="${f === k ? 'on' : ''}" data-act="flt" data-page="finpay" data-v="${k}">${esc(k === 'all' ? t('af.all') : t('fin.ps.' + k))} · ${cnt(k)}</button>`).join('')}</div></div>
    ${list.length ? `<div class="tw"><table><thead><tr><th>${esc(t('req.id'))}</th><th>${esc(t('req.holder'))}</th><th>${esc(t('req.amount'))}</th><th>${esc(t('req.date'))}</th><th>${esc(t('docs.status'))}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : emptyState(t('fin.emptyPayT'), t('fin.emptyPayD'))}`;
}
function settleBtns(m, sm, src) {
  const s = m.settle; if (!s) return '';
  let h = ''; src = src || 'maint';
  if (s.status === 'due' && canEdit('finance')) h += btn('finSettle', t('fin.process'), { cls: 'pri sm', icon: 'wallet', data: { id: m.id, src } });
  if (s.status === 'sent' && canAck(setClaimant(m))) h += btn('ackSettle', t('fin.confirmReceipt'), { cls: 'ok sm', icon: 'check', data: { id: m.id, src } });
  if (s.voucher) h += btn('printVoucher', '', { cls: 'sm', icon: 'printer', title: t('fin.printVoucher'), data: { no: s.voucher.no } });
  return h;
}
const custClears = () => DB.requests.filter(r => r.type === 'custody' && (r.clear || r.settle));
function custClearRows() {
  return custClears().slice().reverse().filter(r => matchQ('finance', r.id, reqTitle(r), claimantOfReq(r).name)).map(r => {
    const s = r.settle, c = r.clear || {}, st = s ? chip(t(s.status === 'sent' ? 'fin.ps.sent' : 'cs.st.' + s.status), s.status === 'settled' ? 'ok' : s.status === 'sent' ? 'info' : 'warn') : chip(t('clr.st.' + (c.status || 'none')), c.status === 'approved' ? 'ok' : c.status === 'rejected' ? 'bad' : 'warn');
    return `<tr><td><b>${esc(r.id)}</b><br><span class="mut sm">${esc(t('rtype.custody'))}</span></td><td>${esc(claimantOfReq(r).name || '—')}</td><td>${c.spent !== undefined ? esc(SAR(money(c.spent))) : '—'}<br><span class="mut sm">${esc(t('cs.spent'))}</span></td><td>${esc(SAR(money((r.pay && r.pay.amount) || r.amount)))}</td><td>${s ? `<b>${esc(SAR(money(s.amount)))}</b><br><span class="mut sm">${esc(t(s.dir === 'return' ? 'cs.left' : 'cs.over'))}</span>` : '—'}</td><td>${st}</td><td><div class="acts">${finBtns(r, true)}${btn('reqDetail', '', { cls: 'sm', icon: 'file', data: { id: r.id }, title: t('act.details') })}</div></td></tr>`;
  }).join('');
}
function finSettlementsTab() {
  const list = claimedSettles().slice().reverse().filter(m => matchQ('finance', m.id, m.issue, m.settle && m.settle.holder));
  const rows = list.map(m => { const s = m.settle, v = veh(m.vehicleId) || {}, inv = m.invoice || {}; return `<tr><td><b>${esc(m.id)}</b><br><span class="mut sm">${esc(`${v.type || ''} ${v.plate || ''}`.trim() || m.issue)}</span></td><td>${esc(s ? s.holder || '—' : '—')}</td><td>${esc(SAR(money(inv.amount || m.cost || 0)))}${inv.no ? `<br><span class="mut sm">${esc(inv.no)}</span>` : ''}</td><td>${s ? esc(SAR(money(s.issued))) : '—'}</td><td>${s ? `<b>${esc(SAR(money(s.amount)))}</b><br><span class="mut sm">${esc(t(s.dir === 'return' ? 'cs.left' : 'cs.over'))}</span>` : chip(t('fin.noBalance'), 'info')}</td><td>${s ? chip(t(s.status === 'sent' ? 'fin.ps.sent' : 'cs.st.' + s.status), s.status === 'settled' ? 'ok' : s.status === 'sent' ? 'info' : 'warn') : ''}</td><td><div class="acts">${settleBtns(m, true)}${btn('maintDetail', '', { cls: 'sm', icon: 'file', data: { id: m.id }, title: t('act.details') })}</div></td></tr>`; }).join('');
  return `<div class="toolbar">${searchBox('finance', t('fin.search'))}</div>${list.length || custClears().length ? `<div class="tw"><table><thead><tr><th>${esc(t('mnt.details'))}</th><th>${esc(t('cs.holder'))}</th><th>${esc(t('mnt.invAmount'))}</th><th>${esc(t('cs.issued'))}</th><th>${esc(t('fin.balance'))}</th><th>${esc(t('docs.status'))}</th><th></th></tr></thead><tbody>${rows}${custClearRows()}</tbody></table></div>` : emptyState(t('fin.emptySetT'), t('fin.emptySetD'))}`;
}
function finVouchersTab() {
  const list = allVouchers().filter(x => matchQ('finance', x.v.no, x.v.from, x.v.to, x.ref));
  const rows = list.map(({ v, ref }) => `<tr><td><b>${esc(v.no)}</b></td><td>${esc(fmtDate(v.issuedAt))}</td><td>${esc(t('fin.vt.' + v.dir))}</td><td>${esc(v.from)} → ${esc(v.to)}</td><td><b>${esc(SAR(money(v.amount)))}</b></td><td>${esc(ref)}</td><td>${chip(t('fin.vs.' + v.status), v.status === 'issued' ? 'ok' : 'warn')}</td><td>${btn('printVoucher', '', { cls: 'sm', icon: 'printer', title: t('fin.printVoucher'), data: { no: v.no } })}</td></tr>`).join('');
  return `<div class="toolbar">${searchBox('finance', t('fin.search'))}<div class="acts">${btn('pdfReport', t('rep.pdf'), { cls: 'sm', icon: 'file-pdf', data: { k: 'vouchers' } })}</div></div>${list.length ? `<div class="tw"><table><thead><tr><th>${esc(t('fin.voucherNo'))}</th><th>${esc(t('req.date'))}</th><th>${esc(t('req.type'))}</th><th>${esc(t('fin.party'))}</th><th>${esc(t('req.amount'))}</th><th>${esc(t('fin.refDoc'))}</th><th>${esc(t('docs.status'))}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : emptyState(t('fin.emptyVouT'), t('fin.emptyVouD'))}`;
}
function finEntitlementTab() {
  const o = OPS(), k = rates(), cur = hsPreset();
  const range = `<div class="toolbar" style="margin:0 0 14px;flex-wrap:wrap;gap:10px"><div class="acts" style="flex-wrap:wrap">${[['yday', t('hsr.pYday')], ['7', t('hsr.p7')], ['month', t('hsr.pMonth')], ['prev', t('hsr.pPrev')]].map(([p, l]) => btn('hsRange', l, { cls: 'sm' + (cur === p ? ' pri' : ''), data: { p } })).join('')}</div>${dateRange('ops')}</div>`;
  if (!o || !o.rows.length) return range + emptyState(t('fin.emptyEntT'), t('fin.emptyEntD'));
  const x = entTotals(), orders = o.rows.reduce((s, r) => s + r.orders, 0), km = o.rows.reduce((s, r) => s + (r.km || 0), 0);
  const kv = [[t('fin.rateOrder'), `${SAR(k.order)}`], [t('fin.rateKm'), `${SAR(k.km)}`], [t('hs.orders'), nf(orders)], [t('hs.km'), nf(r2(km))], [t('fin.entOrders'), SAR(money(x.orders))], [t('fin.entKm'), SAR(money(x.km))], [t('fin.entBonus'), SAR(money(x.bonus))], [t('fin.segRates'), SEGS.map(g => `${g} ${k['seg' + g]}`).join(' · ')], [t('fin.exclVat'), SAR(money(x.sub))], [`${t('fin.vat')} ${k.vat}%`, SAR(money(x.vat))], [t('fin.inclVat'), SAR(money(x.total))]];
  const rows = o.rows.map(r => { const e = entOf(r); return `<tr><td><b>${esc(r.name)}</b></td><td>${nf(r.orders)}</td><td>${r.km !== undefined ? nf(r2(r.km)) : '—'}</td><td>${r.segment ? chip(r.segment, segTone(r.segment)) : '—'}</td><td>${esc(money(e.orders))}</td><td>${esc(money(e.km))}</td><td>${esc(money(e.bonus))}</td><td><b>${esc(money(e.sub))}</b></td></tr>`; }).join('');
  return `${range}<div class="mut sm" style="margin-bottom:10px">${esc(o.file)} · ${esc(fmtDate(o.at))}</div><div class="split" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:18px"><div>${kv.map(([a, b]) => `<div class="kv"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}<div class="acts" style="margin-top:14px">${user().role === 'ceo' ? btn('editRates', t('fin.rates'), { cls: 'sm', icon: 'edit' }) : ''}${btn('exportCSV', t('rep.export'), { cls: 'sm', icon: 'download', data: { k: 'entitlement' } })}${btn('pdfReport', t('rep.pdf'), { cls: 'sm pri', icon: 'file-pdf', data: { k: 'entitlement' } })}</div></div><div class="tw"><table><thead><tr><th>${esc(t('ops.courier'))}</th><th>${esc(t('hs.orders'))}</th><th>${esc(t('hs.km'))}</th><th>${esc(t('hsr.seg'))}</th><th>${esc(t('fin.entOrders'))}</th><th>${esc(t('fin.entKm'))}</th><th>${esc(t('fin.entBonus'))}</th><th>${esc(t('fin.entSub'))}</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><td><b>${esc(t('print.total'))}</b></td><td><b>${nf(orders)}</b></td><td><b>${nf(r2(km))}</b></td><td></td><td><b>${esc(money(x.orders))}</b></td><td><b>${esc(money(x.km))}</b></td><td><b>${esc(money(x.bonus))}</b></td><td><b>${esc(money(x.sub))}</b></td></tr></tfoot></table></div></div>`;
}
function pgFinance() {
  const ent = seesEntitlement();
  const tab = UI.tab.finance && (UI.tab.finance !== 'entitlement' || ent) ? UI.tab.finance : 'payments';
  const nDue = finReqs().filter(r => payOf(r).status === 'due').length, nSet = DB.maint.filter(m => m.settle && m.settle.status === 'due').length + DB.requests.filter(r => (r.settle && r.settle.status === 'due') || (r.clear && r.clear.status === 'review')).length;
  const nDed = dedReqs().filter(r => r.ded.status === 'due').length;
  const tabs = [['payments', t('fin.tab.payments'), nDue], ['deductions', t('fin.tab.deductions'), nDed], ['settlements', t('fin.tab.settlements'), nSet], ['vouchers', t('fin.tab.vouchers')], ['report', t('fin.tab.report')], ['export', t('fin.tab.export')], ['accidents', t('acc.tabFin'), accCount('finance')], ...(ent ? [['entitlement', t('fin.tab.entitlement')]] : [])];
  const body = tab === 'accidents' ? accTab('finance') : tab === 'deductions' ? finDeductionsTab() : tab === 'settlements' ? finSettlementsTab() : tab === 'vouchers' ? finVouchersTab() : tab === 'report' ? finReportTab() : tab === 'export' ? finExportTab() : tab === 'entitlement' && ent ? finEntitlementTab() : finPaymentsTab();
  return `<div class="pg">${phead(t('page.finance'), t('fin.desc'), btn('pdfReport', t('rep.pdf'), { icon: 'file-pdf', data: { k: 'payments' } }))}${finKpis()}<div class="mt">${tabsBar('finance', tabs)}${card(body)}</div></div>`;
}

/* ================= FINANCE: events, months, export to the accounting program, expense report =================
   Signed in, the events come from the database (fin_events, written only by the finance functions).
   In local test mode the same events are rebuilt from the records in the browser. */
const FINX = { month: '', rows: null, periods: null, map: null, stamp: 0, busy: false, year: null, yrows: null };
const finMonthNow = () => monthKey(new Date(), 0);
const finMonths = () => Array.from({ length: 12 }, (_, i) => monthKey(new Date(), -i));
function localEvents() {
  const out = [], mo = d => String(d || today()).slice(0, 7), vehOfM = id => { const m = maintOf(id); return m ? m.vehicleId || '' : ''; };
  const add = e => out.push(Object.assign({ ref: 'L-' + String(out.length + 1).padStart(5, '0'), account: '', cost_center: '', status: 'pending', emp_id: '', vehicle_id: '', maint_id: '', category: '', dept: '', method: '', voucher: '' }, e));
  DB.requests.forEach(r => {
    const c = claimantOfReq(r);
    if (r.pay && r.pay.status === 'done') add({ kind: 'pay', type: r.type, source: r.id, date: String(r.pay.ackAt || r.pay.at || '').slice(0, 10), period: mo(r.pay.ackAt || r.pay.at), amount: Number(r.pay.amount || r.amount), emp_id: r.empId || '', party: c.name, vehicle_id: r.maintId ? vehOfM(r.maintId) : '', maint_id: r.maintId || '', category: r.category || '', dept: r.dept || '', method: r.pay.method, voucher: r.pay.voucher ? r.pay.voucher.no : '', description: reqTitle(r) });
    if (r.ded && r.ded.status === 'done' && Number(r.ded.amount) > 0) add({ kind: 'deduction', type: r.type, source: r.id, date: r.ded.doneAt, period: r.ded.month, amount: Number(r.ded.amount), emp_id: r.empId || '', party: dedWho(r), description: reqTitle(r) });
    if (r.clear && r.clear.status === 'approved' && Number(r.clear.spent) > 0) add({ kind: 'clear', type: 'custody', source: r.id, date: String(r.clear.decidedAt || '').slice(0, 10), period: mo(r.clear.decidedAt), amount: Number(r.clear.spent), emp_id: r.empId || '', party: c.name, description: reqTitle(r) });
    if (r.settle && r.settle.status === 'settled') add({ kind: r.settle.dir === 'return' ? 'collect' : 'pay', type: 'custody_clear', source: r.id, date: String(r.settle.ackAt || '').slice(0, 10), period: mo(r.settle.ackAt), amount: Number(r.settle.amount), emp_id: r.settle.empId || '', party: r.settle.holder, method: r.settle.method, voucher: r.settle.voucher ? r.settle.voucher.no : '', description: `${r.id} · ${reqTitle(r)}` });
  });
  DB.maint.filter(m => m.settle && m.settle.status === 'settled').forEach(m => add({ kind: m.settle.dir === 'return' ? 'collect' : 'pay', type: 'maint_settle', source: m.id, date: String(m.settle.ackAt || '').slice(0, 10), period: mo(m.settle.ackAt), amount: Number(m.settle.amount), emp_id: m.settle.empId || '', party: m.settle.holder, vehicle_id: m.vehicleId || '', maint_id: m.id, method: m.settle.method, voucher: m.settle.voucher ? m.settle.voucher.no : '', description: `${m.id} · ${m.issue}` }));
  return out;
}
const sbStamp = () => SRV.stamp || 0;
async function finLoad(force) {
  if (!finSrv() || FINX.busy) return;
  const want = FINX.month || finMonthNow();
  if (!force && FINX.rows && FINX.stamp === sbStamp() && FINX.loaded === want) return;
  FINX.busy = true;
  try {
    const [ex, pr, mp] = await Promise.all([sb.rpc('fin_export', { p_month: want, p_mark: false }), sb.from('fin_periods').select('*'), sb.from('fin_map').select('*')]);
    FINX.rows = ex.error ? [] : ex.data || []; FINX.periods = pr.error ? [] : pr.data || []; FINX.map = mp.error ? [] : mp.data || [];
    FINX.loaded = want; FINX.stamp = sbStamp();
  } catch (e) { FINX.rows = FINX.rows || []; }
  FINX.busy = false; if (UI.page === 'finance') render();
}
async function finLoadYear(y, force) {
  if (!finSrv() || FINX.ybusy) return;
  if (!force && FINX.yrows && FINX.year === y && FINX.ystamp === sbStamp()) return;
  FINX.ybusy = true;
  try { const r = await sb.from('fin_events').select('*').gte('period', y + '-01').lte('period', y + '-12').order('id', { ascending: true }).range(0, 9999); FINX.yrows = r.error ? [] : (r.data || []).map(e => ({ ...e, type: e.src_type, source: e.src_id, date: e.event_date, voucher: e.voucher_no, status: e.export_status })); FINX.year = y; FINX.ystamp = sbStamp(); }
  catch (e) { FINX.yrows = []; }
  FINX.ybusy = false; if (UI.page === 'finance') render();
}
const finMonthRows = m => finSrv() ? (FINX.loaded === m ? FINX.rows : null) : localEvents().filter(e => e.period === m);
const finClosed = m => finSrv() ? (FINX.periods || []).some(p => p.month === m && p.status === 'closed') : (DB.finClosed || []).includes(m);
const evKind = e => t('fev.' + e.kind);
const evType = e => DICT.en['rtype.' + e.type] !== undefined ? t('rtype.' + e.type) : t('fev.t.' + e.type);

/* ----- export to the accounting program ----- */
EXPORTS.finEvents = () => { const m = FINX.month || finMonthNow(), rows = finMonthRows(m) || []; return [[t('fx.ref'), t('req.date'), t('fx.period'), t('fx.kind'), t('req.type'), t('fx.source'), t('fx.account'), t('fx.cc'), t('req.amount'), t('print.empNo'), t('fx.party'), t('fx.vehicle'), t('exp.cat'), t('cs.method'), t('fin.voucherNo'), t('req.details'), t('docs.status')], ...rows.map(e => [e.ref, e.date, e.period, evKind(e), evType(e), e.source, e.account, e.cost_center, Number(e.amount), e.emp_id, e.party, e.vehicle_id, e.category ? t('ecat.' + e.category) : '', e.method ? mLabel(e.method) : '', e.voucher, e.description, t('fx.st.' + e.status)])]; };
function finExportTab() {
  const m = FINX.month || finMonthNow(); if (finSrv()) finLoad(false);
  const rows = finMonthRows(m), closed = finClosed(m), role = user().role;
  const per = (FINX.periods || []).find(p => p.month === m);
  const sel = `<select class="in" style="width:auto;min-width:130px" data-fsel="month" aria-label="${esc(t('fx.period'))}">${finMonths().map(x => `<option value="${x}" ${x === m ? 'selected' : ''}>${x}${finClosed(x) ? ' · ' + esc(t('fx.closed')) : ''}</option>`).join('')}</select>`;
  const acts = [
    !closed && ['finance_manager', 'ceo'].includes(role) ? btn('finCloseMonth', t('fx.close'), { cls: 'sm', icon: 'shield', data: { m } }) : '',
    closed && role === 'ceo' ? btn('finReopenMonth', t('fx.reopen'), { cls: 'sm', icon: 'edit', data: { m } }) : '',
    btn('exportCSV', t('fx.csv'), { cls: 'sm', icon: 'download', data: { k: 'finEvents' } }),
    closed && canEdit('finance') && (rows || []).some(e => e.status === 'pending') ? btn('finMarkExported', t('fx.mark'), { cls: 'sm pri', icon: 'check', data: { m } }) : '',
    canEdit('finance') ? btn('finMapEdit', t('fx.map'), { cls: 'sm', icon: 'settings' }) : ''
  ].join('');
  const state = `<div class="note" style="margin:0 0 12px">${ic(closed ? 'shield' : 'calendar')}<div>${esc(closed ? (per && per.closed_name ? t('fx.isClosed', { m, b: per.closed_name }) : t('fx.isClosedN', { m })) : t('fx.isOpen', { m }))} ${esc(t('fx.howto'))}</div></div>`;
  if (rows === null) return `<div class="toolbar">${sel}<div class="acts">${acts}</div></div>${state}<div class="mut">${esc(t('fx.loading'))}</div>`;
  const sum = k => rows.filter(e => e.kind === k).reduce((a, e) => a + Number(e.amount), 0);
  const tot = `<div class="mut sm" style="margin:0 0 10px">${esc(t('fx.totals', { p: SAR(money(sum('pay'))), c: SAR(money(sum('collect'))), d: SAR(money(sum('deduction'))), x: SAR(money(sum('clear'))), n: rows.length }))}</div>`;
  const miss = rows.filter(e => !e.account).length;
  const warn = miss ? `<div class="note warn" style="margin:0 0 10px">${ic('alert')}<div>${esc(t('fx.noAccount', { n: miss }))}</div></div>` : '';
  const body = rows.length ? `<div class="tw"><table><thead><tr><th>${esc(t('fx.ref'))}</th><th>${esc(t('req.date'))}</th><th>${esc(t('fx.kind'))}</th><th>${esc(t('fx.party'))}</th><th>${esc(t('req.amount'))}</th><th>${esc(t('fx.account'))}</th><th>${esc(t('fx.cc'))}</th><th>${esc(t('fin.voucherNo'))}</th><th>${esc(t('docs.status'))}</th></tr></thead><tbody>${rows.map(e => `<tr><td><b>${esc(e.ref)}</b><br><span class="mut sm">${esc(e.source)}</span></td><td>${esc(fmtDate(e.date))}</td><td>${esc(evKind(e))}<br><span class="mut sm">${esc(evType(e))}${e.category ? ' · ' + esc(t('ecat.' + e.category)) : ''}</span></td><td>${esc(e.party || '—')}${e.emp_id ? `<br><span class="mut sm">${esc(e.emp_id)}</span>` : ''}</td><td><b>${esc(SAR(money(e.amount)))}</b></td><td>${e.account ? esc(e.account) : chip(t('fx.none'), 'warn')}</td><td>${esc(e.cost_center || '—')}</td><td>${esc(e.voucher || '—')}</td><td>${chip(t('fx.st.' + e.status), e.status === 'exported' ? 'ok' : 'info')}</td></tr>`).join('')}</tbody></table></div>` : emptyState(t('fx.emptyT'), t('fx.emptyD'));
  return `<div class="toolbar">${sel}<div class="acts">${acts}</div></div>${state}${warn}${tot}${body}`;
}
A_.finCloseMonth = d => confirmBox({ title: t('fx.close'), text: t('fx.closeQ', { m: d.m }), ok: t('fx.close'), danger: false, onOk: () => finRun('fin_close_month', { p_month: d.m }, () => { DB.finClosed = [...new Set([...(DB.finClosed || []), d.m])]; }, () => { FINX.rows = null; toast(t('fx.closedOk', { m: d.m })); }) });
A_.finReopenMonth = d => confirmBox({ title: t('fx.reopen'), text: t('fx.reopenQ', { m: d.m }), ok: t('fx.reopen'), onOk: () => finRun('fin_reopen_month', { p_month: d.m }, () => { DB.finClosed = (DB.finClosed || []).filter(x => x !== d.m); }, () => { FINX.rows = null; toast(t('fx.reopened', { m: d.m })); }) });
A_.finMarkExported = d => confirmBox({ title: t('fx.mark'), text: t('fx.markQ', { m: d.m }), ok: t('fx.mark'), danger: false, onOk: () => {
  if (!finSrv()) { toast(t('fx.srvOnly'), 'warn'); return; }
  A_.exportCSV({ k: 'finEvents' });
  finRpc('fin_export', { p_month: d.m, p_mark: true }).then(x => { FINX.rows = null; if (x) toast(t('fx.marked')); render(); });
} });
A_.finMapEdit = () => {
  if (!finSrv()) { toast(t('fx.srvOnly'), 'warn'); return; }
  const cur = k => (FINX.map || []).find(x => x.key === k) || {};
  const types = ['expense', 'parts', 'custody', 'custody_maint', 'advance', 'notice', 'custody_clear', 'maint_settle'];
  const rows = [
    ...types.map(k => ['type:' + k, evType({ type: k }), 'a']),
    ...EXP_CATS.map(k => ['cat:' + k, `${t('exp.cat')}: ${t('ecat.' + k)}`, 'a']),
    ...DEPTS.map(k => ['dept:' + k, `${t('exp.dept')}: ${t('dept.' + k)}`, 'c']),
    ...DB.vehicles.filter(v => /^[A-Za-z0-9_-]+$/.test(v.id)).map(v => ['veh:' + v.id, `${t('fx.vehicle')}: ${v.plate || v.id}`, 'c'])
  ];
  const fields = rows.map(([k, label, kind]) => ({ id: 'm_' + k.replace(/[^A-Za-z0-9]/g, '_'), label: `${label} — ${t(kind === 'a' ? 'fx.account' : 'fx.cc')}`, value: kind === 'a' ? cur(k).account || '' : cur(k).cost_center || '', max: 40 }));
  openModal({
    title: t('fx.map'), desc: t('fx.mapDesc'), submit: t('act.save'), size: 'lg', fields,
    onSubmit: v => {
      const out = rows.map(([k, , kind]) => { const val = String(v['m_' + k.replace(/[^A-Za-z0-9]/g, '_')] || '').trim(), c = cur(k); return { key: k, account: kind === 'a' ? val : c.account || '', cost_center: kind === 'c' ? val : c.cost_center || '' }; });
      closeModal(); finRpc('fin_map_set', { p_rows: out }).then(x => { FINX.rows = null; if (x) toast(t('fx.mapSaved')); render(); });
      return false;
    }
  });
};

/* ----- expense report: money out and back by type, category, vehicle and person ----- */
function finReportTab() {
  const y = FINX.year || String(new Date().getFullYear()), m = FINX.rmonth || '';
  let all;
  if (finSrv()) { finLoadYear(y, false); all = FINX.year === y ? FINX.yrows : null; } else all = localEvents().filter(e => String(e.period).startsWith(y));
  const years = [0, 1, 2].map(i => String(new Date().getFullYear() - i));
  const bar = `<div class="toolbar"><div class="acts" style="flex-wrap:wrap"><select class="in" style="width:auto;min-width:130px" data-fsel="year" aria-label="${esc(t('frp.year'))}">${years.map(x => `<option ${x === y ? 'selected' : ''}>${x}</option>`).join('')}</select><select class="in" style="width:auto;min-width:130px" data-fsel="rmonth" aria-label="${esc(t('fx.period'))}"><option value="">${esc(t('frp.allYear'))}</option>${Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`).map(x => `<option value="${x}" ${x === m ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="acts">${btn('exportCSV', t('rep.export'), { cls: 'sm', icon: 'download', data: { k: 'finReport' } })}${btn('pdfReport', t('rep.pdf'), { cls: 'sm', icon: 'file-pdf', data: { k: 'finReport' } })}</div></div>`;
  if (all === null) return bar + `<div class="mut">${esc(t('fx.loading'))}</div>`;
  const ev = all.filter(e => !m || e.period === m);
  if (!ev.length) return bar + emptyState(t('frp.emptyT'), t('frp.emptyD'));
  const R = finReportData(ev);
  const tbl = (head, rows) => `<div class="tw" style="margin-bottom:16px"><table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
  const tiles = [['t-co', 'wallet', t('frp.out'), R.out], ['t-gr', 'download', t('frp.back'), R.back], ['t-sa', 'receipt', t('frp.net'), R.out - R.back], ['t-cy', 'user', t('frp.ded'), R.ded]];
  return bar + `<div class="grid g4" style="margin-bottom:16px">${tiles.map(([tone, i, k, v]) => `<div class="card kpi ${tone}"><div class="top"><span>${esc(k)}</span><span class="orb">${ic(i)}</span></div><div class="num" style="font-size:24px">${esc(SAR(money(v)))}</div></div>`).join('')}</div>
    <h4 style="margin:6px 0">${esc(t('frp.byType'))}</h4>${tbl([t('req.type'), t('frp.out'), t('frp.back'), t('frp.net'), t('frp.count')], R.byType.map(x => `<tr><td>${esc(x.label)}</td><td>${esc(money(x.out))}</td><td>${esc(money(x.back))}</td><td><b>${esc(money(x.out - x.back))}</b></td><td>${x.n}</td></tr>`).join(''))}
    ${R.byCat.length ? `<h4 style="margin:6px 0">${esc(t('frp.byCat'))}</h4>${tbl([t('exp.cat'), t('frp.net'), t('frp.count')], R.byCat.map(x => `<tr><td>${esc(x.label)}</td><td><b>${esc(money(x.out - x.back))}</b></td><td>${x.n}</td></tr>`).join(''))}` : ''}
    ${R.byVeh.length ? `<h4 style="margin:6px 0">${esc(t('frp.byVeh'))}</h4>${tbl([t('fx.vehicle'), t('frp.net'), t('frp.count')], R.byVeh.map(x => `<tr><td>${esc(x.label)}</td><td><b>${esc(money(x.out - x.back))}</b></td><td>${x.n}</td></tr>`).join(''))}` : ''}
    <h4 style="margin:6px 0">${esc(t('frp.byEmp'))}</h4>${tbl([t('fx.party'), t('frp.out'), t('frp.back'), t('frp.ded'), t('frp.net')], R.byEmp.map(x => `<tr><td>${esc(x.label)}${x.id ? `<br><span class="mut sm">${esc(x.id)}</span>` : ''}</td><td>${esc(money(x.out))}</td><td>${esc(money(x.back))}</td><td>${esc(money(x.ded))}</td><td><b>${esc(money(x.out - x.back - x.ded))}</b></td></tr>`).join(''))}
    <p class="mut sm">${esc(t('frp.note'))}</p>`;
}
/* money out = payments; money back = returned custody; deductions are shown apart (advances and penalties taken from salaries); custody clearances only explain how custody was spent */
function finReportData(ev) {
  const grp = (key, label) => { const m = new Map(); ev.forEach(e => { const k = key(e); if (k === null) return; const x = m.get(k) || { key: k, id: '', label: label(e), out: 0, back: 0, ded: 0, n: 0 }; const a = Number(e.amount) || 0; if (e.kind === 'pay') x.out += a; else if (e.kind === 'collect') x.back += a; else if (e.kind === 'deduction') x.ded += a; if (e.kind !== 'clear') x.n++; m.set(k, x); }); return [...m.values()].filter(x => x.n).sort((a, b) => (b.out - b.back) - (a.out - a.back)); };
  const out = ev.filter(e => e.kind === 'pay').reduce((a, e) => a + Number(e.amount), 0), back = ev.filter(e => e.kind === 'collect').reduce((a, e) => a + Number(e.amount), 0), ded = ev.filter(e => e.kind === 'deduction').reduce((a, e) => a + Number(e.amount), 0);
  const byType = grp(e => e.type === 'custody_clear' ? 'custody' : e.type, e => evType({ type: e.type === 'custody_clear' ? 'custody' : e.type }));
  const byCat = grp(e => e.category || null, e => t('ecat.' + e.category));
  const byVeh = grp(e => e.vehicle_id || null, e => { const v = veh(e.vehicle_id); return v ? `${v.type || ''} ${v.plate || ''}`.trim() || v.id : e.vehicle_id; });
  const byEmp = grp(e => e.emp_id || e.party || null, e => e.party || e.emp_id).map(x => Object.assign(x, { id: (ev.find(e => (e.emp_id || e.party) === x.key) || {}).emp_id || '' }));
  return { out, back, ded, byType, byCat, byVeh, byEmp };
}
document.addEventListener('change', e => {
  const el = e.target; if (!el.dataset || !el.dataset.fsel) return;
  const k = el.dataset.fsel;
  if (k === 'month') { FINX.month = el.value; FINX.rows = null; } else if (k === 'year') { FINX.year = el.value; FINX.rmonth = ''; FINX.yrows = null; } else FINX.rmonth = el.value;
  render();
});
EXPORTS.finReport = () => {
  const y = FINX.year || String(new Date().getFullYear()), m = FINX.rmonth || '';
  const all = finSrv() ? FINX.yrows || [] : localEvents().filter(e => String(e.period).startsWith(y)), R = finReportData(all.filter(e => !m || e.period === m));
  return [[t('frp.section'), t('frp.item'), t('frp.out'), t('frp.back'), t('frp.ded'), t('frp.net')],
    ...R.byType.map(x => [t('frp.byType'), x.label, x.out, x.back, x.ded, x.out - x.back]),
    ...R.byCat.map(x => [t('frp.byCat'), x.label, x.out, x.back, x.ded, x.out - x.back]),
    ...R.byVeh.map(x => [t('frp.byVeh'), x.label, x.out, x.back, x.ded, x.out - x.back]),
    ...R.byEmp.map(x => [t('frp.byEmp'), x.label + (x.id ? ' · ' + x.id : ''), x.out, x.back, x.ded, x.out - x.back - x.ded])];
};
VIEWS.finance = pgFinance;
/* ---------- finance v22: words ---------- */


/* ================= warning / deduction notices (route HR manager -> CEO; finance applies the deduction) =================
   The database writes r.ded = { status: 'due', amount, at } on the last approval; finance marks it 'done' with the payroll month.
   Operations can see notices and deductions but never approve, reject or delegate them. */
const dedReqs = () => DB.requests.filter(r => ['notice', 'advance'].includes(r.type) && r.status === 'approved' && r.ded && Number(r.ded.amount) > 0);
const dedKind = r => r.type === 'advance' ? t('rtype.advance') : t('notice.' + noticeKindOf(r));
const dedWho = r => r.subjectName || claimantOfReq(r).name;
const dedChip = r => !r.ded ? '' : r.ded.status === 'done' ? chip(t('ded.done') + (r.ded.month ? ' · ' + r.ded.month : ''), 'ok') : chip(t('ded.due'), 'warn');
const monthKey = (d, k) => { const x = new Date(d.getFullYear(), d.getMonth() + k, 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };
EXPORTS.deductions = () => [[t('req.id'), t('req.subject'), t('print.empNo'), t('notice.kind'), t('notice.deduct'), t('req.date'), t('ded.state'), t('ded.month')], ...dedReqs().map(r => [r.id, dedWho(r), r.empId, dedKind(r), r.ded.amount, r.ded.at, t(r.ded.status === 'done' ? 'ded.done' : 'ded.due'), r.ded.month || ''])];
function finDeductionsTab() {
  const f = UI.flt.finded || 'all', all = dedReqs().slice().reverse();
  const list = all.filter(r => (f === 'all' || r.ded.status === f) && matchQ('finance', r.id, dedWho(r), r.empId, r.details));
  const cnt = k => all.filter(r => k === 'all' || r.ded.status === k).length;
  const sum = a => a.reduce((s, r) => s + Number(r.ded.amount || 0), 0);
  const rows = list.map(r => `<tr><td><b>${esc(r.id)}</b><br><span class="mut sm">${esc(dedKind(r))}</span></td><td>${esc(dedWho(r) || '—')}<br><span class="mut sm">${esc(r.empId || '')}</span></td><td><b>${esc(SAR(money(r.ded.amount)))}</b></td><td>${esc(fmtDate(r.ded.at))}</td><td>${dedChip(r)}${r.ded.by ? `<br><span class="mut sm">${esc(r.ded.by)}</span>` : ''}</td><td><div class="acts">${r.ded.status === 'due' && canEdit('finance') ? btn('finDeduct', t('ded.mark'), { cls: 'pri sm', icon: 'check', data: { id: r.id } }) : ''}${btn('reqDetail', '', { cls: 'sm', icon: 'file', data: { id: r.id }, title: t('act.details') })}</div></td></tr>`).join('');
  return `<div class="toolbar">${searchBox('finance', t('fin.search'))}<div class="fchips">${['all', 'due', 'done'].map(k => `<button class="${f === k ? 'on' : ''}" data-act="flt" data-page="finded" data-v="${k}">${esc(k === 'all' ? t('af.all') : t('ded.' + k))} · ${cnt(k)}</button>`).join('')}</div><div class="acts">${btn('exportCSV', t('rep.export'), { cls: 'sm', icon: 'download', data: { k: 'deductions' } })}${btn('pdfReport', t('rep.pdf'), { cls: 'sm', icon: 'file-pdf', data: { k: 'deductions' } })}</div></div>
    <div class="mut sm" style="margin:0 0 10px">${esc(t('ded.totals', { due: SAR(money(sum(all.filter(r => r.ded.status === 'due')))), done: SAR(money(sum(all.filter(r => r.ded.status === 'done')))) }))}</div>
    ${list.length ? `<div class="tw"><table><thead><tr><th>${esc(t('req.id'))}</th><th>${esc(t('req.subject'))}</th><th>${esc(t('notice.deduct'))}</th><th>${esc(t('ded.approvedOn'))}</th><th>${esc(t('ded.state'))}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : emptyState(t('ded.emptyT'), t('ded.emptyD'))}`;
}
A_.finDeduct = d => {
  const r = DB.requests.find(x => x.id === d.id); if (!r || !r.ded || r.ded.status !== 'due' || !canEdit('finance')) return;
  const now = new Date();
  openModal({
    title: t('ded.markT'), desc: `${dedWho(r) || r.empId} · ${SAR(money(r.ded.amount))} · ${r.id}`, submit: t('ded.mark'),
    fields: [{ id: 'month', label: t('ded.month'), type: 'select', value: monthKey(now, 0), opts: [-1, 0, 1, 2].map(k => [monthKey(now, k), monthKey(now, k)]) }, { id: 'note', label: t('req.note'), type: 'textarea', max: 200, wide: true }],
    onSubmit: v => { closeModal(); finRun('fin_deduct', { p_id: r.id, p_month: v.month, p_note: v.note || '' }, () => { r.ded = Object.assign({}, r.ded, { status: 'done', month: v.month, by: userName(user()), doneAt: today(), note: v.note || '' }); }, () => toast(t('ded.marked'))); }
  });
};
function empDedHTML(e) {
  const list = DB.requests.filter(r => r.empId === e.id && ((r.type === 'notice' && (Number(r.deduct) > 0 || r.ded)) || (r.type === 'advance' && r.ded))).slice().reverse();
  if (!list.length) return '';
  const st = r => r.ded ? dedChip(r) : r.status === 'rejected' ? chip(t('st.rejected'), 'bad') : chip(t('ded.waiting'), 'info');
  const total = list.filter(r => r.ded && r.ded.status === 'done').reduce((s, r) => s + Number(r.ded.amount || 0), 0);
  return `<h4 style="margin:20px 0 4px">${esc(t('ded.title'))}</h4>${list.map(r => `<div class="kv"><span>${esc(fmtDate(r.date))} · ${esc(r.id)} · ${esc(dedKind(r))}${r.details ? ' — ' + esc(String(r.details).slice(0, 60)) : ''}</span><b>${esc(SAR(money(r.deduct || (r.ded && r.ded.amount) || 0)))} ${st(r)}</b></div>`).join('')}${total ? `<div class="kv"><span>${esc(t('ded.totalDone'))}</span><b>${esc(SAR(money(total)))}</b></div>` : ''}`;
}
/* print in a chosen language (Arabic or English), whatever the dashboard language is */
function withLang(l, fn) { const old = LANG; LANG = l === 'ar' ? 'ar' : 'en'; try { return fn(); } finally { LANG = old; } }
function noticeFormHTML(r) {
  /* a notice that deducts from the salary is a deduction notice, whatever type was picked */
  const e = emp(r.empId), amt = Number(r.deduct) || 0, kind = noticeKindOf(r);
  const info = [[t('req.id'), r.id], [t('req.date'), fmtDate(r.date)], [t('notice.kind'), t('notice.' + kind)], [t('req.status'), t('st.' + r.status)]];
  const who = [[t('nf.name'), (LANG === 'en' && e && e.nameEn) || r.subjectName || (e && e.name) || '—'], [t('print.empNo'), r.empId || '—'], [t('emp.job'), e ? trLabel(e.job) : '—'], [t('emp.dept'), e && e.dept ? t('dept.' + e.dept) : '—']];
  const ded = amt > 0 ? [[t('notice.deduct'), SAR(money(amt))], [t('ded.state'), r.ded ? (r.ded.status === 'done' ? `${t('ded.done')}${r.ded.month ? ' · ' + r.ded.month : ''}` : t('ded.due')) : t('ded.waiting')]] : null;
  const body = `<h2>${esc(t('nf.info'))}</h2>${kvRows(info)}
    <h2>${esc(t('nf.employee'))}</h2>${kvRows(who)}
    ${ded ? `<h2>${esc(t('nf.deduction'))}</h2>${kvRows(ded)}` : ''}
    <h2>${esc(t('nf.reason'))}</h2><div class="box" dir="${LANG === 'en' && r.detailsEn ? 'ltr' : 'auto'}">${esc((LANG === 'en' && r.detailsEn) || r.details || '—')}</div>
    <h2>${esc(t('nf.issued'))}</h2>${kvRows([[t('nf.issuedBy'), personTxt(r.from)], [t('req.date'), fmtDate(r.date)]])}
    ${pathTable(r)}
    <h2>${esc(t('nf.ackT'))}</h2><div class="box">${esc(t(amt > 0 ? 'nf.ackDed' : 'nf.ack', { a: SAR(money(amt)) }))}</div>
    ${sigBoxes([t('nf.empSign'), t('wf.hrx'), t('wf.ceo')])}`;
  return docHTML({ title: t('nf.title.' + kind), ref: r.id, sub: who[0][1] === '—' ? '' : who[0][1], body });
}
/* the English copy prints the English reason; a notice saved before that field existed asks for it once (HR only) */
A_.printNotice = d => {
  const r = DB.requests.find(x => x.id === d.id); if (!r) return;
  const go = () => loadMod('print').then(() => printHTML(withLang(d.l, () => noticeFormHTML(r))));
  if (d.l !== 'en' || r.detailsEn || !canEdit('people')) return go();
  openModal({
    title: t('notice.reasonEnAdd'), desc: `${r.id} · ${r.details || ''}`, size: 'sm', submit: t('nf.printEn'),
    fields: [{ id: 'en', label: t('notice.reasonEn'), type: 'textarea', req: true, wide: true, max: 250, hint: t('notice.reasonEnHint') }],
    onSubmit: v => {
      const en = String(v.en || '').trim(); if (!en) return t('notice.reasonEnReq');
      closeModal();
      if (!SRV.on) { r.detailsEn = en; save(); go(); return true; }
      (async () => {
        const x = await sb.rpc('notice_reason_en', { p_id: r.id, p_text: en });
        if (x.error) { toast(t('sync.denied'), 'bad'); return; }
        r.detailsEn = en; go(); pull(true);
      })();
      return true;
    }
  });
};
/* job titles and role names saved as Arabic text are printed in the copy's language; people's names stay as written */
const ROLE_TXT = [['المدير التنفيذي', 'CEO'], ['مدير الموارد البشرية', 'HR manager'], ['مسؤول شؤون الموظفين', 'Personnel officer'], ['مسؤول العلاقات الحكومية', 'Government relations officer'],
  ['مدير العمليات', 'Operations manager'], ['مشرف العمليات', 'Operations supervisor'], ['مدير الأسطول', 'Fleet manager'], ['مشرف الأسطول', 'Fleet supervisor'], ['مدير المالية', 'Finance manager'],
  ['المسؤول المالي', 'Finance officer'], ['المحاسب', 'Accountant'], ['أمين الصندوق', 'Cashier'], ['الموظف', 'Employee'], ['المندوب', 'Courier'], ['مندوب', 'Courier'], ['مندوب توصيل', 'Delivery courier'], ['سائق', 'Driver']];
/* a person's name in the copy's language: the English name from the employee record when it has one */
function personTxt(v) {
  const s2 = String(v ?? '').trim(); if (!s2) return v;
  const tr = trLabel(s2); if (tr !== s2) return tr;
  if (LANG === 'en') { const e = DB.employees.find(x => x.name === s2 && x.nameEn); if (e) return e.nameEn; }
  return s2;
}
function trLabel(v) {
  const s2 = String(v ?? '').trim(); if (!s2) return v;
  const hit = ROLE_TXT.find(([a, en]) => s2 === a || s2.toLowerCase() === en.toLowerCase());
  return hit ? hit[LANG === 'ar' ? 0 : 1] : v;
}

const finBadge = () => (canEdit('finance') ? finReqs().filter(r => payOf(r).status === 'due').length + dueSettles().length + dedReqs().filter(r => r.ded.status === 'due').length : 0);

function mLabel(k) { return DICT.en['fin.m.' + k] !== undefined ? t('fin.m.' + k) : t('cs.m.' + k); }
