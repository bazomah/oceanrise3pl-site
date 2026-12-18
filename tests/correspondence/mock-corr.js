/* In-memory stand-in for the correspondence functions of the database (v18), for the dashboard page test only.
   It follows the same rules in a simplified way; the real rules are tested in sql_corr_test.sql. */
(function () {
  const S = window.__CS = { rows: [], atts: [], rcpt: [], refs: [], log: [], members: { hr: [], ops: [] }, dele: [], signs: {}, stamp: null, seq: {}, files: {}, calls: [] };
  const P = window.__PEOPLE = [
    { id: 'u-ceo', name: 'المدير التنفيذي', role: 'ceo' }, { id: 'u-hr', name: 'سارة الأحمد', role: 'hr_manager' },
    { id: 'u-ops', name: 'خالد العمر', role: 'ops_manager' }, { id: 'u-sup', name: 'فهد سالم', role: 'ops_supervisor' },
    { id: 'u-fleet', name: 'مشرف الأسطول', role: 'fleet_supervisor' }
  ];
  S.members.hr = ['u-hr']; S.members.ops = ['u-ops'];
  const DEPTS = ['exec', 'hr', 'ops', 'fleet', 'fin'], LET = { exec: 'ت', hr: 'م', ops: 'ع', fleet: 'أ', fin: 'ل' };
  const me = () => window.__ME;
  const today = () => new Date().toISOString().slice(0, 10);
  const my = () => { const u = me().id; return [...new Set([...DEPTS.filter(d => (S.members[d] || []).includes(u)), ...S.dele.filter(x => x.to === u && !x.ended && x.starts <= today() && today() <= x.ends).map(x => x.dept)])]; };
  const ceo = () => me().role === 'ceo';
  const targets = c => (c.kind !== 'int' ? [] : c.circular ? DEPTS.filter(d => d !== c.dept) : c.to_depts.filter(d => d !== c.dept));
  const canRead = c => ceo() || my().includes(c.dept) || c.writer === me().id || (c.kind === 'int' && ['sent', 'archived'].includes(c.status) && targets(c).some(d => my().includes(d))) || S.refs.some(f => f.corr_id === c.id && f.to_user === me().id);
  const canEdit = c => ['draft', 'pending'].includes(c.status) && (my().includes(c.dept) || (c.writer === me().id && c.status === 'draft'));
  const err = (code, message) => ({ data: null, error: { code, message } });
  const ok = data => ({ data, error: null });
  const log = (id, action, detail = '') => S.log.push({ id: S.log.length + 1, corr_id: id, at: new Date().toISOString(), user_id: me().id, user_name: me().name, action, detail });
  const name = () => me().name;
  let n = 0; const uid = () => 'c' + (++n).toString().padStart(3, '0') + '-0000-4000-8000-000000000000';
  const complete = c => (!c.subject.trim() ? 'subject' : c.kind === 'out' && !c.to_external.trim() ? 'recipient' : c.kind === 'int' && !c.circular && !c.to_depts.length ? 'recipient' : null);
  const R = {
    data_stamp: () => ok('x'),
    corr_me: () => ok({ ok: me().role !== 'courier', uid: me().id, name: name(), role: me().role, ceo: ceo(), depts: DEPTS.filter(d => (S.members[d] || []).includes(me().id)),
      dele: S.dele.filter(x => x.to === me().id && !x.ended).map(x => ({ id: x.id, dept: x.dept, starts: x.starts, ends: x.ends })),
      refs: S.refs.some(f => f.to_user === me().id),
      counts: { inbox: S.rows.filter(c => c.kind === 'int' && ['sent', 'archived'].includes(c.status)).reduce((s, c) => s + targets(c).filter(d => my().includes(d) && !S.rcpt.some(r => r.corr_id === c.id && r.dept === d)).length, 0),
        refs: S.refs.filter(f => f.to_user === me().id && !f.response).length, pending: S.rows.filter(c => c.status === 'pending' && my().includes(c.dept)).length,
        overdue: S.rows.filter(c => ['sent', 'archived'].includes(c.status) && c.due_date && c.due_date < today() && !c.replied_at && !c.superseded_by && (ceo() || my().includes(c.dept) || targets(c).some(d => my().includes(d)))).length },
      /* v40: unopened new email, general (info@) and departments, and the newest id */
      ...(S.noMailMe ? {} : (() => { const can = x => ceo() || (x.dept ? my().includes(x.dept) : my().includes('exec')); const L = (S.inbox || []).filter(can), un = x => x.status === 'new' && !(x.seenBy || []).includes(me().id);
        return { mail: { gen: L.filter(x => !x.dept && un(x)).length, dept: L.filter(x => x.dept && un(x)).length, last: L.reduce((m, x) => Math.max(m, x.id), 0) } }; })()) }),
    corr_people: () => ok(P.map(p => ({ id: p.id, name: p.name, role: p.role }))),
    /* v30: department mailboxes and outgoing letters by email */
    mail_boxes: () => ok((S.boxes || []).map(b => ({ ...b, can_link: ceo() || (b.dept !== 'general' && (S.members[b.dept] || []).includes(me().id)) }))),
    corr_mail_check: ({ p_id }) => { const c = S.rows.find(x => x.id === p_id); if (!c || !my().includes(c.dept)) return ok({ ok: false, why: 'denied' });
      if (c.kind !== 'out') return ok({ ok: false, why: 'kind' }); if (!['approved', 'sent', 'archived'].includes(c.status)) return ok({ ok: false, why: 'status' });
      let b = (S.boxes || []).find(x => x.dept === c.dept), via = false;
      if (!b || !b.connected) { const g = (S.boxes || []).find(x => x.dept === 'general'); if (!g || !g.connected) return ok({ ok: false, why: b ? 'unlinked' : 'nobox', from: b && b.email }); b = g; via = true; }
      const last = (S.mails || []).filter(m => m.corr_id === p_id).pop();
      return ok({ ok: true, from: b.email, box: b.dept, via_general: via, dept: c.dept, status: c.status, lang: c.lang, number: c.number, subject: c.subject, to_external: c.to_external, last_to: last ? last.to : null, last_cc: last ? last.cc : null, files: S.atts.filter(a => a.corr_id === p_id).length }); },
    /* v32: incoming email */
    corr_inbox_list: () => { const can = x => ceo() || (x.dept ? my().includes(x.dept) : my().includes('exec'));
      return ok((S.inbox || []).filter(can).map(x => ({ ...x, body_html: undefined, seen: (x.seenBy || []).includes(me().id) }))); },
    corr_inbox_open: ({ p_id }) => { const x = (S.inbox || []).find(y => y.id === p_id); const can = ceo() || (x.dept ? my().includes(x.dept) : my().includes('exec'));
      if (!can) return err('42501', 'not allowed'); (x.seenBy = x.seenBy || []).includes(me().id) || x.seenBy.push(me().id);
      return ok({ ...x, can_route: ceo() || my().includes('exec'), can_done: x.status === 'new' && !!x.dept && (ceo() || my().includes(x.dept)) }); },
    corr_inbox_route: ({ p_id, p_dept }) => { if (!(ceo() || my().includes('exec'))) return err('42501', 'not allowed'); const x = S.inbox.find(y => y.id === p_id); x.dept = p_dept; x.routed_name = me().name; return ok({ ...x }); },
    corr_inbox_done: ({ p_id, p_note }) => { const x = S.inbox.find(y => y.id === p_id); if (!x.dept || !(ceo() || my().includes(x.dept))) return err('42501', 'not allowed'); Object.assign(x, { status: 'done', done_name: me().name, done_note: p_note }); return ok({ ...x }); },
    corr_mails: ({ p_id }) => ok((S.mails || []).filter(m => m.corr_id === p_id).slice().reverse()),
    corr_save: ({ p_id, p }) => {
      if (!p_id) {
        if (!my().includes(p.dept)) return err('42501', 'department');
        const c = { id: uid(), kind: p.kind, dept: p.dept, status: 'draft', priority: p.priority, lang: p.lang, subject: p.subject, body: p.body, to_external: p.to_external, to_depts: (p.to_depts || []).filter(d => d !== p.dept), circular: !!p.circular,
          letter_date: p.letter_date || today(), due_date: p.due_date || null, replied_at: null, reply_to: p.reply_to || null, number: null, version: 1, root_id: null, prev_id: null, superseded_by: null,
          writer: me().id, writer_name: name(), writer_role: me().role, approved_name: null, approved_role: null, approved_by: null, approved_at: null, sent_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
        S.rows.push(c); log(c.id, 'create'); return ok({ ...c });
      }
      const c = S.rows.find(x => x.id === p_id); if (!c || !canEdit(c)) return err('42501', 'not allowed');
      Object.assign(c, { kind: c.prev_id ? c.kind : p.kind, lang: p.lang, priority: p.priority, subject: p.subject, body: p.body, to_external: p.to_external, to_depts: (p.to_depts || []).filter(d => d !== c.dept), circular: !!p.circular, letter_date: p.letter_date, due_date: p.due_date || null, reply_to: p.reply_to || null });
      log(c.id, 'edit'); return ok({ ...c });
    },
    corr_submit: ({ p_id }) => { const c = S.rows.find(x => x.id === p_id); if (!c || c.status !== 'draft' || !canEdit(c)) return err('42501'); const e = complete(c); if (e) return err('22023', e); c.status = 'pending'; log(c.id, 'submit'); return ok({ ...c }); },
    corr_approve: ({ p_id }) => {
      const c = S.rows.find(x => x.id === p_id); if (!c || !['draft', 'pending'].includes(c.status) || !my().includes(c.dept)) return err('42501', 'not allowed');
      const e = complete(c); if (e) return err('22023', e);
      if (c.root_id) c.number = S.rows.find(x => x.id === c.root_id).number;
      else { S.seq[c.dept] = (S.seq[c.dept] || 0) + 1; c.number = `${LET[c.dept]}/1448/${String(S.seq[c.dept]).padStart(4, '0')}`; }
      Object.assign(c, { status: 'approved', approved_by: me().id, approved_name: name(), approved_role: me().role, approved_at: new Date().toISOString() });
      if (c.prev_id) S.rows.find(x => x.id === c.prev_id).superseded_by = c.id;
      log(c.id, 'approve', c.number); return ok({ ...c });
    },
    corr_return: ({ p_id, p_note }) => { const c = S.rows.find(x => x.id === p_id); c.status = 'draft'; log(c.id, 'return', p_note); return ok({ ...c }); },
    corr_send: ({ p_id }) => {
      const c = S.rows.find(x => x.id === p_id); if (!c || c.status !== 'approved' || !my().includes(c.dept)) return err('42501');
      c.status = 'sent'; c.sent_at = new Date().toISOString(); log(c.id, 'send');
      if (c.reply_to) { const o = S.rows.find(x => x.id === c.reply_to); if (o && !o.replied_at) o.replied_at = new Date().toISOString(); log(c.reply_to, 'replied', c.number); }
      return ok({ ...c });
    },
    corr_archive: ({ p_id }) => { const c = S.rows.find(x => x.id === p_id); c.status = 'archived'; log(c.id, 'archive'); return ok({ ...c }); },
    corr_delete: ({ p_id }) => { S.rows = S.rows.filter(x => x.id !== p_id); return ok(true); },
    corr_new_version: ({ p_id }) => {
      const c = S.rows.find(x => x.id === p_id);
      const nw = { ...c, id: uid(), status: 'draft', number: null, version: c.version + 1, root_id: c.root_id || c.id, prev_id: c.id, superseded_by: null, approved_name: null, approved_role: null, approved_by: null, sent_at: null, stamped_at: null, stamped_by: null, stamped_name: null, writer: me().id, writer_name: name(), writer_role: me().role };
      S.rows.push(nw); S.atts.filter(a => a.corr_id === c.id).forEach(a => S.atts.push({ ...a, id: S.atts.length + 100, corr_id: nw.id })); log(nw.id, 'create', 'v' + nw.version); return ok({ ...nw });
    },
    corr_attach: ({ p_id, p_path, p_name, p_size, p_mime }) => { const a = { id: S.atts.length + 1, corr_id: p_id, path: p_path, name: p_name, size: p_size, mime: p_mime }; S.atts.push(a); log(p_id, 'attach', p_name); return ok(a); },
    corr_detach: ({ p_att }) => { const a = S.atts.find(x => x.id === p_att); S.atts = S.atts.filter(x => x.id !== p_att); return ok(a ? a.path : null); },
    corr_receive: ({ p_id }) => { const c = S.rows.find(x => x.id === p_id); targets(c).filter(d => my().includes(d)).forEach(d => { if (!S.rcpt.some(r => r.corr_id === p_id && r.dept === d)) { S.rcpt.push({ corr_id: p_id, dept: d, received_at: new Date().toISOString(), received_name: name() }); log(p_id, 'receive', d); } }); return ok({ ok: true }); },
    corr_refer: ({ p_id, p_to, p_instruction, p_note }) => { const c = S.rows.find(x => x.id === p_id); const d = targets(c).find(x => my().includes(x)); if (!d) return err('42501'); const to = P.find(p => p.id === p_to);
      if (!S.rcpt.some(r => r.corr_id === p_id && r.dept === d)) S.rcpt.push({ corr_id: p_id, dept: d, received_at: new Date().toISOString(), received_name: name() });
      const f = { id: S.refs.length + 1, corr_id: p_id, dept: d, to_user: p_to, to_name: to.name, instruction: p_instruction, note: p_note, by_user: me().id, by_name: name(), at: new Date().toISOString(), response: null, responded_at: null }; S.refs.push(f); log(p_id, 'refer', to.name + ' · ' + p_instruction); return ok(f); },
    corr_respond: ({ p_ref, p_text }) => { const f = S.refs.find(x => x.id === p_ref); if (!f || f.to_user !== me().id) return err('42501'); f.response = p_text; f.responded_at = new Date().toISOString(); log(f.corr_id, 'respond'); return ok(f); },
    corr_mark_replied: ({ p_id }) => { const c = S.rows.find(x => x.id === p_id); c.replied_at = new Date().toISOString(); log(p_id, 'replied', 'manual'); return ok({ ...c }); },
    corr_open: ({ p_id }) => {
      const c = S.rows.find(x => x.id === p_id); if (!c || !canRead(c)) return err('42501', 'not allowed');
      log(c.id, 'view');
      const issuer = my().includes(c.dept), tg = targets(c), rcv = tg.filter(d => my().includes(d) && ['sent', 'archived'].includes(c.status));
      const par = c.reply_to && S.rows.find(x => x.id === c.reply_to);
      return ok({ row: { ...c }, targets: tg, atts: S.atts.filter(a => a.corr_id === c.id), receipts: S.rcpt.filter(r => r.corr_id === c.id),
        refs: S.refs.filter(f => f.corr_id === c.id && (f.to_user === me().id || ceo() || issuer || my().includes(f.dept))),
        log: ceo() || issuer ? S.log.filter(l => l.corr_id === c.id) : null,
        parent: par && canRead(par) ? { id: par.id, number: par.number, subject: par.subject, dept: par.dept, date: par.letter_date } : null,
        replies: S.rows.filter(x => x.reply_to === c.id && canRead(x)).map(x => ({ id: x.id, number: x.number, subject: x.subject, dept: x.dept, status: x.status, date: x.letter_date })),
        versions: S.rows.filter(x => (x.root_id || x.id) === (c.root_id || c.id) && canRead(x)).map(x => ({ id: x.id, version: x.version, status: x.status, superseded: !!x.superseded_by })),
        sign: c.approved_by ? S.signs[c.approved_by] || null : null, stamp: c.stamped_at ? S.stamp : null, ceo_sign: c.stamped_at && c.stamped_by !== c.approved_by ? S.signs[c.stamped_by] || null : null,
        can: { edit: canEdit(c), approve: ['draft', 'pending'].includes(c.status) && issuer, send: c.status === 'approved' && issuer, archive: c.status === 'sent' && issuer,
          version: ['approved', 'sent', 'archived'].includes(c.status) && !c.superseded_by && issuer && !S.rows.some(x => x.prev_id === c.id && ['draft', 'pending'].includes(x.status)),
          receive: rcv.some(d => !S.rcpt.some(r => r.corr_id === c.id && r.dept === d)), refer: rcv.length > 0, reply: ['sent', 'archived'].includes(c.status) && (issuer || rcv.length > 0) && my().length > 0,
          replied: ['sent', 'archived'].includes(c.status) && !c.replied_at && !!c.due_date && (issuer || rcv.length > 0), log: ceo() || issuer,
          stamp: ceo() && !c.stamped_at && ['approved', 'sent', 'archived'].includes(c.status) && !c.superseded_by, unstamp: ceo() && !!c.stamped_at && c.status === 'approved', has_stamp: ceo() && !!S.stamp } });
    },
    corr_admin: () => ceo() ? ok({ depts: DEPTS.map(d => ({ code: d, letter: LET[d], members: (S.members[d] || []).map(u => { const p = P.find(x => x.id === u); return { id: u, name: p.name, role: p.role, status: 'active' }; }) })), stamp: S.stamp }) : err('42501'),
    corr_set_member: ({ p_dept, p_user }) => { if (!ceo()) return err('42501'); S.members[p_dept] = p_user ? [p_user] : []; return R.corr_admin(); },
    corr_dele_list: () => ok(S.dele.filter(x => !x.ended).map(x => ({ id: x.id, dept: x.dept, starts: x.starts, ends: x.ends, from: P.find(p => p.id === x.from).name, to: P.find(p => p.id === x.to).name }))),
    corr_delegate: ({ p_dept, p_to, p_starts, p_ends }) => { const d = { id: S.dele.length + 1, dept: p_dept, from: me().id, to: p_to, starts: p_starts, ends: p_ends, ended: false }; S.dele.push(d); return ok(d); },
    corr_delegate_end: ({ p_id }) => { S.dele.find(x => x.id === p_id).ended = true; return ok(true); },
    corr_set_sign: ({ p_path }) => { S.signs[me().id] = p_path; return ok(true); },
    corr_set_stamp: ({ p_path }) => { S.stamp = p_path; return ok(true); },
    corr_stamp: ({ p_id, p_on }) => {
      if (!ceo()) return err('42501', 'not allowed');
      const c = S.rows.find(x => x.id === p_id);
      if (p_on) { if (!S.stamp) return err('22023', 'no stamp'); if (!['approved', 'sent', 'archived'].includes(c.status)) return err('22023', 'not approved'); Object.assign(c, { stamped_at: new Date().toISOString(), stamped_by: me().id, stamped_name: name() }); log(c.id, 'stamp'); }
      else { if (c.status !== 'approved') return err('22023', 'already sent'); Object.assign(c, { stamped_at: null, stamped_by: null, stamped_name: null }); log(c.id, 'unstamp'); }
      return ok({ ...c });
    },
    corr_report: () => ceo() ? ok({ depts: DEPTS.map(d => ({ dept: d, out: S.rows.filter(c => c.dept === d && c.kind === 'out' && c.sent_at).length, int: S.rows.filter(c => c.dept === d && c.kind === 'int' && c.sent_at && c.version === 1).length,
      received: S.rcpt.filter(r => r.dept === d).length, replies: S.rows.filter(c => c.dept === d && c.reply_to && c.sent_at).length, avg_hours: S.rows.some(c => c.dept === d && c.reply_to && c.sent_at) ? 0.1 : null, owes: 0, waiting: 0 })), overdue: [] }) : err('42501')
  };
  const q = rows => {
    const o = { _r: rows, select() { return o; }, order() { return o; }, limit() { return Promise.resolve(ok(o._r)); }, eq(k, v) { o._r = o._r.filter(x => x[k] === v); return o; }, maybeSingle() { return Promise.resolve(ok(o._r[0] || null)); },
      then(res, rej) { return Promise.resolve(ok(o._r)).then(res, rej); } };
    return o;
  };
  window.__mockSb = {
    rpc(fn, args) { S.calls.push(fn); const f = R[fn]; return Promise.resolve(f ? JSON.parse(JSON.stringify(f(args || {}))) : err('PGRST', 'missing ' + fn)); },
    from(t) {
      if (t === 'correspondence') return q(S.rows.filter(canRead).map(c => { const { body, ...rest } = c; return { ...rest }; }).reverse());
      if (t === 'corr_referrals') return q(S.refs.filter(f => f.to_user === me().id || ceo() || my().includes(f.dept) || my().includes((S.rows.find(c => c.id === f.corr_id) || {}).dept)));
      if (t === 'corr_receipts') return q(S.rcpt.filter(r => canRead(S.rows.find(c => c.id === r.corr_id))));
      if (t === 'corr_signs') return q(Object.entries(S.signs).map(([user_id, path]) => ({ user_id, path })));
      return q([]);
    },
    storage: { from(b) { return {
      upload(path, f) { S.files[b + '/' + path] = f; return Promise.resolve(ok({ path })); },
      createSignedUrl(path) { return Promise.resolve(ok({ signedUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==' })); },
      download() { return Promise.resolve(ok(new Blob([Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), c => c.charCodeAt(0))], { type: 'image/png' }))); },
      remove(paths) { paths.forEach(p => delete S.files[b + '/' + p]); return Promise.resolve(ok(paths)); }
    }; } },
    functions: { invoke(name, o) { const b = o.body; S.invokes = S.invokes || []; S.invokes.push({ name, body: b });
      if (S.invokeFail) return Promise.resolve({ data: null, error: { message: 'x', context: { json: async () => ({ error: 'zoho' }) } } });
      if (b.action === 'link_url') return Promise.resolve({ data: { url: 'about:blank#zoho-consent-' + b.dept, email: (S.boxes.find(x => x.dept === b.dept) || {}).email }, error: null });
      if (b.action === 'send_letter') { const c = S.rows.find(x => x.id === b.id); const bx = S.boxes.find(x => x.dept === c.dept);
        S.mails = S.mails || []; S.mails.push({ corr_id: b.id, from: bx.email, to: b.to.split(',').join(', '), cc: b.cc || null, mode: b.pdf ? 'pdf' : 'html', files: S.atts.filter(a => a.corr_id === b.id).length, by: me().name, at: new Date().toISOString() });
        if (c.status === 'approved') { c.status = 'sent'; c.sent_at = new Date().toISOString(); } log(c.id, 'email', b.to);
        return Promise.resolve({ data: { ok: true, from: bx.email, to: b.to.split(','), mode: b.pdf ? 'pdf' : 'html' }, error: null }); }
      return Promise.resolve({ data: null, error: { message: 'unknown' } }); } },
    auth: { signOut() { return Promise.resolve({}); }, getSession() { return Promise.resolve({ data: { session: { access_token: 't' } } }); } }
  };
})();
