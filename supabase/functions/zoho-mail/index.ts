// zoho-mail: the dashboard's link to the company Zoho Mail box (REST API, works without IMAP/SMTP).
// Keys stay on the server: client id / secret in Supabase Vault (or function secrets), the refresh token
// lives in public.zoho_auth (no access for anon/authenticated). Callers: the CEO, or the server itself (x-zoho-token from Vault).
const URL_ = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
let CID = Deno.env.get('ZOHO_CLIENT_ID') || '';
let CSEC = Deno.env.get('ZOHO_CLIENT_SECRET') || '';
const ACCOUNTS = 'https://accounts.zoho.com';
const MAIL = 'https://mail.zoho.com';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

async function role(auth: string): Promise<string | null> {
  const r = await fetch(`${URL_}/rest/v1/rpc/app_role`, { method: 'POST', headers: { apikey: ANON, Authorization: auth, 'Content-Type': 'application/json' }, body: '{}' });
  if (!r.ok) return null;
  return await r.json();
}
async function db(path: string, init: RequestInit = {}) {
  return fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json', Prefer: 'return=representation,resolution=merge-duplicates', ...(init.headers || {}) } });
}
async function saved() { const r = await db('zoho_auth?id=eq.1&select=*'); const a = await r.json(); return a[0] || null; }
async function token(refresh: string): Promise<string> {
  const p = new URLSearchParams({ refresh_token: refresh, client_id: CID, client_secret: CSEC, grant_type: 'refresh_token' });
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

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const auth = req.headers.get('Authorization') || '';
    const st = req.headers.get('x-zoho-token');
    let ok = false;
    if (st) { const r = await db('rpc/zoho_admin_ok', { method: 'POST', body: JSON.stringify({ p: st }) }); ok = r.ok && (await r.json()) === true; }
    else ok = (await role(auth)) === 'ceo';
    if (!ok) return json({ error: 'not allowed' }, 403);
    if (!CID || !CSEC) { const r = await db('rpc/zoho_keys', { method: 'POST', body: '{}' }); if (r.ok) { const k = await r.json(); CID = CID || k.id || ''; CSEC = CSEC || k.secret || ''; } }
    const body = await req.json().catch(() => ({}));
    const act = body.action;

    if (act === 'status') {
      const s = await saved();
      return json({ keys: !!(CID && CSEC), connected: !!(s && s.refresh_token), email: s?.email || null, connected_at: s?.connected_at || null });
    }

    if (act === 'connect') {
      if (!CID || !CSEC) return json({ error: 'missing keys' }, 400);
      const p = new URLSearchParams({ code: String(body.code || ''), client_id: CID, client_secret: CSEC, grant_type: 'authorization_code' });
      const r = await fetch(`${ACCOUNTS}/oauth/v2/token?${p}`, { method: 'POST' });
      const j = await r.json();
      if (!j.refresh_token) return json({ error: 'zoho: ' + (j.error || 'no refresh token') }, 400);
      const acc = await zget(j.access_token, '/api/accounts');
      const a = acc.ok && acc.body.data && acc.body.data[0];
      if (!a) return json({ error: 'mail api: ' + acc.status, detail: acc.body?.data || acc.body?.status || null }, 400);
      const me = (await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: ANON, Authorization: auth } }).then(x => x.json()).catch(() => ({}))).id || null;
      const w = await db('zoho_auth', { method: 'POST', body: JSON.stringify({ id: 1, refresh_token: j.refresh_token, account_id: String(a.accountId), email: a.primaryEmailAddress || a.mailboxAddress || null, display_name: a.displayName || null, connected_at: new Date().toISOString(), connected_by: me }) });
      if (!w.ok) return json({ error: 'save failed: ' + w.status + ' ' + (await w.text()).slice(0, 200) }, 500);
      return json({ ok: true, email: a.primaryEmailAddress || a.mailboxAddress, name: a.displayName });
    }

    const s = await saved();
    if (!s || !s.refresh_token) return json({ error: 'not connected' }, 400);
    const at = await token(s.refresh_token);

    if (act === 'test') {
      const f = await zget(at, `/api/accounts/${s.account_id}/folders`);
      const inbox = (f.body.data || []).find((x: any) => x.folderType === 'Inbox');
      const m = inbox ? await zget(at, `/api/accounts/${s.account_id}/messages/view?folderId=${inbox.folderId}&limit=3`) : null;
      return json({ email: s.email, folders: (f.body.data || []).map((x: any) => x.folderName), foldersStatus: f.status,
        inboxCount: m && m.ok ? (m.body.data || []).length : null, inboxStatus: m ? m.status : null,
        latest: m && m.ok ? (m.body.data || []).map((x: any) => ({ from: x.fromAddress, subject: x.subject, at: x.receivedTime })) : null });
    }

    if (act === 'test_send') {
      const r = await fetch(`${MAIL}/api/accounts/${s.account_id}/messages`, {
        method: 'POST', headers: { Authorization: `Zoho-oauthtoken ${at}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fromAddress: s.email, toAddress: s.email, subject: 'اختبار ربط الداش بورد · Dashboard link test',
          content: '<p dir="rtl">هذا إيميل تجربة من الداش بورد للتأكد من ربط Zoho Mail.</p><p>This is a test email from the dashboard to check the Zoho Mail link.</p>', mailFormat: 'html' }) });
      const j = await r.json().catch(() => ({}));
      return json({ ok: r.ok, status: r.status, detail: r.ok ? null : (j.data || j.status || null) });
    }
    return json({ error: 'unknown action' }, 400);
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
