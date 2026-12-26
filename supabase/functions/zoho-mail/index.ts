// zoho-mail: the dashboard's link to the company Zoho Mail boxes (REST API, works on the free plan, no IMAP/SMTP).
// One mailbox per department (zoho_boxes). Keys and refresh tokens stay encrypted in Supabase Vault.
// Callers: signed-in dashboard users (their own token decides what they may do), the server itself (x-zoho-token),
// and Zoho's redirect after a manager approves the link (GET ?code=&state=).
const URL_ = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const ACCOUNTS = 'https://accounts.zoho.com';
const MAIL = 'https://mail.zoho.com';
const SELF = `${URL_}/functions/v1/zoho-mail`;
const DASH = 'https://oceanrise3pl.com/app/dashbord/';
const SCOPES = 'ZohoMail.accounts.READ,ZohoMail.folders.READ,ZohoMail.messages.ALL';
const ORIGINS = ['https://oceanrise3pl.com', 'https://www.oceanrise3pl.com', 'https://bazomah.github.io'];
const EXT_MIME: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif',
  pdf: 'application/pdf',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv', txt: 'text/plain',
};
const SAFE_INBOX_MIME = new Set(Object.values(EXT_MIME));
const SAFE_INBOX_EXT = /\.(jpe?g|png|webp|gif|pdf|docx?|xlsx?|csv|txt)$/i;

const corsFor = (req: Request) => {
  const o = req.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Vary': 'Origin',
  };
};
const reply = (req: Request) => (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsFor(req), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const esc = (s: string) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
// Server-side HTML sanitizer for outgoing correspondence emails (defense-in-depth alongside dashboard ltrClean)
function sanitizeEmailHtml(raw: string): string {
  return String(raw || '')
    .slice(0, 600000)
    .replace(/<(script|iframe|object|embed|form|input|button|textarea|select|svg|math|meta|link|base)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|iframe|object|embed|form|input|button|textarea|select|svg|math|meta|link|base)\b[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\b(href|src|action|formaction)\s*=\s*(["'])\s*(?:javascript:|vbscript:|data\s*:\s*text\/html)[^"']*\2/gi, '$1=$2#$2')
    .replace(/\b(href|src|action|formaction)\s*=\s*(?:javascript:|vbscript:)[^\s>]+/gi, '$1="#"');
}

/* ---------- database (service role) and the caller's own rights (their token) ---------- */
async function db(path: string, init: RequestInit = {}) {
  return fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers || {}) } });
}
async function rpcSvc(fn: string, args: unknown) { const r = await db(`rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) }); if (!r.ok) return null; const t = await r.text(); return t ? JSON.parse(t) : null; }
async function rpcUser(auth: string, fn: string, args: unknown) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: ANON, Authorization: auth, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  return r.ok ? r.json() : null;
}
async function whoAmI(auth: string) {
  if (!auth.startsWith('Bearer ')) return null;
  const r = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: ANON, Authorization: auth } });
  if (!r.ok) return null;
  const u = await r.json(); return u && u.id ? u.id as string : null;
}
async function box(dept: string) { const r = await db(`zoho_boxes?dept=eq.${encodeURIComponent(dept)}&select=*`); const a = r.ok ? await r.json() : []; return a[0] || null; }
const isLinked = (b: any) => !!(b && (b.refresh_secret_id || b.refresh_token));
const keysCache: Record<string, { id: string; secret: string }> = {};
async function keys(client: string) { return keysCache[client] ||= await rpcSvc('zoho_client_keys', { p_client: client }); }

/* ---------- Zoho ---------- */
async function accessToken(b: any): Promise<string> {
  const rt = await rpcSvc('zoho_box_token', { p_dept: b.dept });
  if (!rt) throw new Error('token: unlinked');
  const k = await keys(b.client);
  const p = new URLSearchParams({ refresh_token: String(rt), client_id: k.id, client_secret: k.secret, grant_type: 'refresh_token' });
  const r = await fetch(`${ACCOUNTS}/oauth/v2/token?${p}`, { method: 'POST' });
  const j = await r.json();
  if (!j.access_token) throw new Error('token: ' + (j.error || r.status));
  return j.access_token;
}
async function zget(at: string, path: string) {
  const r = await fetch(`${MAIL}${path}`, { headers: { Authorization: `Zoho-oauthtoken ${at}` } });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, body: j };
}
async function zupload(at: string, acc: string, name: string, bytes: Uint8Array, type: string) {
  const fd = new FormData(); fd.append('attach', new Blob([bytes], { type: type || 'application/octet-stream' }), name);
  const r = await fetch(`${MAIL}/api/accounts/${acc}/messages/attachments?uploadType=multipart`, { method: 'POST', headers: { Authorization: `Zoho-oauthtoken ${at}` }, body: fd });
  const j = await r.json().catch(() => ({}));
  const d = Array.isArray(j.data) ? j.data[0] : j.data;
  if (!r.ok || !d || !d.storeName) throw new Error('upload ' + name + ': ' + r.status + ' ' + JSON.stringify(j.status || j.data || '').slice(0, 200));
  return { storeName: d.storeName, attachmentPath: d.attachmentPath, attachmentName: d.attachmentName };
}
const b64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const EMAIL = /^[^\s@<>(),;:"\[\]]+@[^\s@<>(),;:"\[\]]+\.[a-z]{2,}$/i;
const emails = (s: unknown) => String(s || '').split(/[,;\s]+/).map(x => x.trim()).filter(Boolean);

/* ---------- Zoho sends the manager back here; we send him on to the dashboard with the result ---------- */
function back(r: string, dept = '', extra: Record<string, string> = {}) {
  const q = new URLSearchParams({ zm: r, ...(dept ? { zd: dept } : {}), ...extra });
  return new Response(null, { status: 302, headers: { Location: `${DASH}?${q}`, 'Cache-Control': 'no-store' } });
}

async function callback(u: URL) {
  const state = u.searchParams.get('state') || '', code = u.searchParams.get('code') || '';
  const r = await db(`zoho_oauth_state?state=eq.${encodeURIComponent(state)}&select=*`);
  const st = (r.ok ? await r.json() : [])[0];
  if (st) await db(`zoho_oauth_state?state=eq.${encodeURIComponent(state)}`, { method: 'DELETE' });
  if (!st || Date.now() - new Date(st.created_at).getTime() > 20 * 60000) return back('expired');
  if (u.searchParams.get('error') || !code) return back('cancelled', st.dept);
  const b = await box(st.dept);
  if (!b) return back('unknown', st.dept);
  const k = await keys('web');
  const p = new URLSearchParams({ code, client_id: k.id, client_secret: k.secret, grant_type: 'authorization_code', redirect_uri: SELF });
  const tr = await fetch(`${ACCOUNTS}/oauth/v2/token?${p}`, { method: 'POST' });
  const tj = await tr.json();
  if (!tj.refresh_token) return back('token', st.dept, { ze: String(tj.error || tr.status).slice(0, 60) });
  const acc = await zget(tj.access_token, '/api/accounts');
  const list: any[] = (acc.body && acc.body.data) || [];
  const want = String(b.email).toLowerCase();
  const a = list.find(x => String(x.primaryEmailAddress || x.mailboxAddress || '').toLowerCase() === want
    || (x.emailAddress || []).some((e: any) => String(e.mailId || '').toLowerCase() === want));
  if (!a) {
    const got = list.map(x => x.primaryEmailAddress || x.mailboxAddress).filter(Boolean).join(', ').slice(0, 120) || '-';
    return back('mismatch', st.dept, { zg: got });
  }
  // H-7: store refresh_token encrypted in Supabase Vault, never plaintext in zoho_boxes
  await rpcSvc('zoho_box_set_token', { p_dept: st.dept, p_token: tj.refresh_token });
  await db(`zoho_boxes?dept=eq.${encodeURIComponent(st.dept)}`, { method: 'PATCH', body: JSON.stringify({ client: 'web', account_id: String(a.accountId), display_name: a.displayName || null, connected_at: new Date().toISOString(), connected_by: st.user_id, connected_name: st.user_name || null }) });
  return back('linked', st.dept);
}

/* ---------- send an outgoing letter ---------- */
async function sendLetter(json: (b: unknown, s?: number) => Response, auth: string, uid: string, body: any) {
  const id = String(body.id || '');
  const chk = await rpcUser(auth, 'corr_mail_check', { p_id: id });
  if (!chk || !chk.ok) return json({ error: 'check', why: chk ? chk.why : 'denied' }, 403);
  const to = emails(body.to), cc = emails(body.cc);
  if (!to.length) return json({ error: 'to' }, 400);
  if ([...to, ...cc].some(x => !EMAIL.test(x)) || to.length + cc.length > 15) return json({ error: 'email' }, 400);
  // the department's own mailbox; while it is not linked, the general mailbox (info@) sends for it
  const b = await box(chk.box || chk.dept);
  if (!isLinked(b)) return json({ error: 'check', why: 'unlinked' }, 403);
  const at = await accessToken(b);
  const att: any[] = [];
  const mode = body.pdf ? 'pdf' : 'html';
  if (body.pdf) {
    const bytes = b64(String(body.pdf));
    if (bytes.length > 12 * 1024 * 1024) return json({ error: 'big' }, 413);
    att.push(await zupload(at, b.account_id, String(body.pdfName || `${chk.number || 'letter'}.pdf`).replace(/[\\/:*?"<>|]+/g, '-'), bytes, 'application/pdf'));
  }
  // the letter's own attachments
  let files = 0;
  if (body.withFiles !== false) {
    const fr = await db(`corr_attachments?corr_id=eq.${encodeURIComponent(id)}&select=path,name,mime,size&order=id`);
    for (const f of (fr.ok ? await fr.json() : [])) {
      if (f.size && f.size > 15 * 1024 * 1024) continue;
      const d = await fetch(`${URL_}/storage/v1/object/corr-files/${f.path.split('/').map(encodeURIComponent).join('/')}`, { headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` } });
      if (!d.ok) continue;
      att.push(await zupload(at, b.account_id, f.name || 'file', new Uint8Array(await d.arrayBuffer()), f.mime));
      files++;
    }
  }
  const ar = (chk.lang || 'ar') === 'ar';
  const msg = esc(String(body.message || '').slice(0, 4000)).replace(/\n/g, '<br>');
  const html = mode === 'html' ? sanitizeEmailHtml(String(body.html || '')) : '';
  const content = `<div dir="${ar ? 'rtl' : 'ltr'}" style="font-family:Tahoma,Arial,sans-serif;font-size:14px;line-height:1.8;color:#111">${msg ? `<p>${msg}</p>` : ''}${html}</div>`;
  const subject = String(body.subject || `${chk.number || ''} ${chk.subject || ''}`).trim().slice(0, 250);
  const payload: any = { fromAddress: b.email, toAddress: to.join(','), subject, content, mailFormat: 'html', askReceipt: 'no' };
  if (cc.length) payload.ccAddress = cc.join(',');
  if (att.length) payload.attachments = att;
  const r = await fetch(`${MAIL}/api/accounts/${b.account_id}/messages`, { method: 'POST', headers: { Authorization: `Zoho-oauthtoken ${at}`, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error('zoho-mail sendLetter', r.status, JSON.stringify(j.data || j.status || '').slice(0, 300));
    return json({ error: 'zoho', status: r.status }, 502);
  }
  await rpcSvc('corr_mail_record', { p_id: id, p_user: uid, p_from: b.email, p_to: to.join(', '), p_cc: cc.join(', '), p_subject: subject, p_mode: mode, p_files: files, p_zoho: String((j.data && j.data.messageId) || '') });
  return json({ ok: true, from: b.email, to, mode, files });
}

/* ---------- employee notices waiting in emp_mail (every 2 minutes) ---------- */
async function flush(json: (b: unknown, s?: number) => Response) {
  const rows: any[] = (await rpcSvc('emp_mail_claim', { p_limit: 25 })) || [];
  const tokens: Record<string, { b: any; at: string } | null> = {};
  let ok = 0, bad = 0;
  for (const m of rows) {
    let res: { ok: boolean; err: string | null; zoho: string | null };
    try {
      if (!(m.dept in tokens)) {
        // the department's own mailbox; while it is not linked, the general mailbox (info@) sends for it
        let b = await box(m.dept); if (!isLinked(b)) b = await box('general');
        tokens[m.dept] = isLinked(b) ? { b, at: await accessToken(b) } : null;
      }
      const t = tokens[m.dept];
      if (!t) throw new Error('mailbox not linked');
      const r = await fetch(`${MAIL}/api/accounts/${t.b.account_id}/messages`, { method: 'POST', headers: { Authorization: `Zoho-oauthtoken ${t.at}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fromAddress: t.b.email, toAddress: m.to_email, subject: String(m.subject).slice(0, 250), content: m.body_html, mailFormat: 'html', askReceipt: 'no' }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error('zoho ' + r.status + ' ' + JSON.stringify(j.data || j.status || '').slice(0, 300));
      res = { ok: true, err: null, zoho: String((j.data && j.data.messageId) || '') };
    } catch (e) {
      res = { ok: false, err: String((e as Error).message || e), zoho: null };
    }
    if (res.ok) ok++; else bad++;
    try { await rpcSvc('emp_mail_done', { p_id: m.id, p_ok: res.ok, p_error: res.err, p_zoho: res.zoho }); } catch (_) { /* stays 'sending'; not resent before 15 minutes */ }
  }
  return json({ claimed: rows.length, sent: ok, failed: bad });
}

/* ---------- incoming mail -> Correspondence (every 5 minutes) ---------- */
const SKIP_FROM = /(^|@)(noreply@zoho|no-reply@zoho|mailer-daemon|postmaster)|@zohoaccounts\.com$|@zohocorp\.com$/i;
const textOf = (h: string) => String(h || '').replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const parseFrom = (s: string) => { const m = String(s || '').match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/); return m ? { name: m[1].trim() || null, email: m[2].trim().toLowerCase() } : { name: null, email: String(s || '').trim().toLowerCase() }; };
async function pullBox(b: any, ours: Set<string>) {
  const at = await accessToken(b);
  let folder = b.inbox_folder;
  if (!folder) {
    const f = await zget(at, `/api/accounts/${b.account_id}/folders`);
    folder = ((f.body.data || []).find((x: any) => x.folderType === 'Inbox') || {}).folderId;
    if (!folder) throw new Error('no inbox folder');
    await db(`zoho_boxes?dept=eq.${encodeURIComponent(b.dept)}`, { method: 'PATCH', body: JSON.stringify({ inbox_folder: String(folder) }) });
  }
  // first run: start from now (no old history)
  if (!b.last_pull) { await db(`zoho_boxes?dept=eq.${encodeURIComponent(b.dept)}`, { method: 'PATCH', body: JSON.stringify({ last_pull: new Date().toISOString() }) }); return { box: b.dept, started: true }; }
  const since = new Date(b.last_pull).getTime();
  const l = await zget(at, `/api/accounts/${b.account_id}/messages/view?folderId=${folder}&limit=50&sortorder=false`);
  if (!l.ok) throw new Error('list ' + l.status);
  const fresh = ((l.body.data || []) as any[]).filter(m => Number(m.receivedTime) > since).sort((a, b2) => Number(a.receivedTime) - Number(b2.receivedTime));
  let added = 0, skipped = 0, last = since;
  for (const m of fresh) {
    last = Math.max(last, Number(m.receivedTime));
    const from = parseFrom(m.fromAddress || m.sender || '');
    if (!from.email || SKIP_FROM.test(from.email) || ours.has(from.email)) { skipped++; continue; }
    const c = await zget(at, `/api/accounts/${b.account_id}/folders/${folder}/messages/${m.messageId}/content`);
    const html = c.ok && c.body.data ? String(c.body.data.content || '') : '';
    const row = { box: b.dept, box_email: b.email, dept: b.dept === 'general' ? null : b.dept, zoho_id: String(m.messageId),
      from_email: from.email, from_name: from.name || m.sender || null, to_emails: m.toAddress || null, cc_emails: m.ccAddress || null,
      subject: String(m.subject || '').slice(0, 500), summary: (textOf(html) || String(m.summary || '')).slice(0, 1000), body_html: html.slice(0, 400000),
      received_at: new Date(Number(m.receivedTime)).toISOString() };
    const ins = await db('corr_inbox?on_conflict=box,zoho_id', { method: 'POST', headers: { Prefer: 'return=representation,resolution=ignore-duplicates' }, body: JSON.stringify(row) });
    const rec = ins.ok ? (await ins.json())[0] : null;
    if (!rec) { skipped++; continue; }
    added++;
    if (String(m.hasAttachment) === '1' || m.hasAttachment === true) {
      const ai = await zget(at, `/api/accounts/${b.account_id}/folders/${folder}/messages/${m.messageId}/attachmentinfo`);
      const list: any[] = (ai.body.data && ai.body.data.attachments) || [];
      const atts: any[] = [];
      for (const a of list.slice(0, 10)) {
        if (Number(a.attachmentSize) > 15 * 1024 * 1024) { atts.push({ name: a.attachmentName, size: Number(a.attachmentSize), skipped: true }); continue; }
        const safe = String(a.attachmentName || 'file').replace(/[\\/:*?"<>|#%]+/g, '-').slice(0, 120);
        // H-6: skip unsafe file types (HTML, SVG, JS, executables) from external senders
        const extM = safe.match(SAFE_INBOX_EXT);
        if (!extM) { atts.push({ name: a.attachmentName, size: Number(a.attachmentSize), skipped: true }); continue; }
        const d = await fetch(`${MAIL}/api/accounts/${b.account_id}/folders/${folder}/messages/${m.messageId}/attachments/${a.attachmentId}`, { headers: { Authorization: `Zoho-oauthtoken ${at}` } });
        if (!d.ok) continue;
        const rawMime = (d.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        const mime = SAFE_INBOX_MIME.has(rawMime)
          ? rawMime
          : (!rawMime || rawMime === 'application/octet-stream' ? EXT_MIME[extM[1].toLowerCase()] : '');
        if (!mime) { atts.push({ name: a.attachmentName, size: Number(a.attachmentSize), skipped: true }); continue; }
        const bytes = new Uint8Array(await d.arrayBuffer());
        const path = `${rec.id}/${atts.length + 1}-${safe}`;
        const up = await fetch(`${URL_}/storage/v1/object/corr-inbox/${path.split('/').map(encodeURIComponent).join('/')}`, { method: 'POST', headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': mime, 'x-upsert': 'true' }, body: bytes });
        if (up.ok) atts.push({ name: a.attachmentName, size: bytes.length, path, mime });
      }
      if (atts.length) await db(`corr_inbox?id=eq.${rec.id}`, { method: 'PATCH', body: JSON.stringify({ atts }) });
    }
  }
  if (last > since) await db(`zoho_boxes?dept=eq.${encodeURIComponent(b.dept)}`, { method: 'PATCH', body: JSON.stringify({ last_pull: new Date(last).toISOString() }) });
  return { box: b.dept, added, skipped };
}
async function pull(json: (b: unknown, s?: number) => Response) {
  const r = await db('zoho_boxes?or=(refresh_secret_id.not.is.null,refresh_token.not.is.null)&select=*');
  const boxes: any[] = r.ok ? await r.json() : [];
  const all = await db('zoho_boxes?select=email'); const ours = new Set<string>(((all.ok ? await all.json() : []) as any[]).map(x => String(x.email).toLowerCase()));
  const out: any[] = [];
  for (const b of boxes) { try { out.push(await pullBox(b, ours)); } catch (e) { console.error('zoho-mail pull', b.dept, e); out.push({ box: b.dept, error: 'failed' }); } }
  return json({ boxes: out });
}

Deno.serve(async req => {
  const json = reply(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsFor(req) });
  const u = new URL(req.url);
  try {
    if (req.method === 'GET') return u.searchParams.has('state') ? await callback(u) : new Response('ok');
    const auth = req.headers.get('Authorization') || '';
    const st = req.headers.get('x-zoho-token');
    const body = await req.json().catch(() => ({}));
    const act = body.action;

    /* server jobs (Vault token) — M-8: test/test_send removed from production */
    if (st) {
      if ((await rpcSvc('zoho_admin_ok', { p: st })) !== true) return json({ error: 'not allowed' }, 403);
      if (act === 'flush') return await flush(json);
      if (act === 'pull') return await pull(json);
      return json({ error: 'unknown action' }, 400);
    }

    /* signed-in dashboard users */
    const uid = await whoAmI(auth);
    if (!uid) return json({ error: 'not allowed' }, 401);
    if (act === 'link_url') {
      const dept = String(body.dept || '');
      const b = await box(dept);
      if (!b || (await rpcUser(auth, 'mail_can_link', { p_dept: dept })) !== true) return json({ error: 'not allowed' }, 403);
      const k = await keys('web');
      const state = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');
      const pr = await db(`profiles?id=eq.${uid}&select=name,username`); const me = (pr.ok ? await pr.json() : [])[0] || {};
      await db(`zoho_oauth_state?created_at=lt.${new Date(Date.now() - 3600e3).toISOString()}`, { method: 'DELETE' });
      await db('zoho_oauth_state', { method: 'POST', body: JSON.stringify({ state, dept, user_id: uid, user_name: me.name || me.username || null }) });
      const p = new URLSearchParams({ scope: SCOPES, client_id: k.id, response_type: 'code', access_type: 'offline', prompt: 'consent', redirect_uri: SELF, state, login_hint: b.email });
      return json({ url: `${ACCOUNTS}/oauth/v2/auth?${p}`, email: b.email });
    }
    if (act === 'send_letter') return await sendLetter(json, auth, uid, body);
    return json({ error: 'unknown action' }, 400);
  } catch (e) {
    console.error('zoho-mail', e);
    if (req.method === 'GET') return back('token', '', { ze: 'server' });
    return json({ error: 'server' }, 500);
  }
});
