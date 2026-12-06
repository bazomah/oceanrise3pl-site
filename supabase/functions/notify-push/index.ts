// notify-push: sends the Web Push for a notice the database has just written to a courier's inbox
//   (request answered, warning / deduction notice approved, maintenance report updated).
//   * called by the database (notify_users, through pg_net) with a random token kept in Supabase Vault;
//     the token is checked inside the database (notify_push_claim / notify_push_done), never in this code
//   * each notice is sent once; the payload carries Arabic and English, the phone shows the app's language
import { createClient } from "jsr:@supabase/supabase-js@2";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

// ---------- Web Push (RFC 8291 / 8292), the same code as push-send ----------
const te = new TextEncoder();
const b64u = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s: string) => { const p = "=".repeat((4 - (s.length % 4)) % 4); const b = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
const concat = (...a: Uint8Array[]) => { const n = a.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, len * 8));
}
async function vapidKey(publicB64: string, privateB64: string) {
  const pub = unb64u(publicB64);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error("bad VAPID public key");
  const jwk = { kty: "EC", crv: "P-256", x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), d: privateB64, ext: false };
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  return { key, publicB64 };
}
async function vapidHeader(endpoint: string, vapid: { key: CryptoKey; publicB64: string }, subject: string, ttlSec = 12 * 3600) {
  const aud = new URL(endpoint).origin;
  const head = b64u(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(te.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + ttlSec, sub: subject })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, vapid.key, te.encode(head + "." + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${vapid.publicB64}`;
}
async function encrypt(payload: string, p256dhB64: string, authB64: string) {
  const uaPub = unb64u(p256dhB64), authSecret = unb64u(authB64);
  if (uaPub.length !== 65 || authSecret.length !== 16) throw new Error("bad subscription keys");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const as = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, concat(te.encode("WebPush: info\0"), uaPub, asPub), 32);
  const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const plain = concat(te.encode(payload), new Uint8Array([2]));
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, plain));
  return concat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([asPub.length]), asPub, ct);
}
async function sendPush(sub: { endpoint: string; p256dh: string; auth: string }, payload: string, vapid: { key: CryptoKey; publicB64: string }, subject: string) {
  const body = await encrypt(payload, sub.p256dh, sub.auth);
  const headers: Record<string, string> = { "Content-Type": "application/octet-stream", "Content-Encoding": "aes128gcm", "TTL": "3600", "Urgency": "high", "Authorization": await vapidHeader(sub.endpoint, vapid, subject) };
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(sub.endpoint, { method: "POST", headers, body, signal: ctl.signal });
    let detail = ""; if (!r.ok) { try { detail = (await r.text()).slice(0, 200); } catch (_) { /* ignore */ } }
    return { ok: r.status >= 200 && r.status < 300, status: r.status, gone: r.status === 404 || r.status === 410, detail };
  } catch (e) { return { ok: false, status: 0, gone: false, detail: String((e as Error)?.message || e).slice(0, 200) }; }
  finally { clearTimeout(tm); }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const token = req.headers.get("x-notify-token") || "";
  if (!/^[0-9a-f]{64}$/.test(token)) return json({ error: "forbidden" }, 403);
  const b = await req.json().catch(() => ({}));
  const nid = typeof b?.nid === "string" && /^[0-9a-f-]{36}$/i.test(b.nid) ? b.nid : "";
  if (!nid) return json({ error: "bad" }, 400);
  try {
    const c = await admin.rpc("notify_push_claim", { p_token: token, p_nid: nid });
    if (c.error) return json({ error: c.error.code === "42501" ? "forbidden" : "server" }, c.error.code === "42501" ? 403 : 500);
    const n = c.data as null | { nid: string; kind: string; title: string; body: string; title_en: string; body_en: string; users: string[] };
    if (!n) return json({ sent: false, reason: "already sent or unknown" });
    const pubKey = Deno.env.get("VAPID_PUBLIC_KEY"), privKey = Deno.env.get("VAPID_PRIVATE_KEY");
    const subject = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@oceanrise3pl.com";
    const vapid = pubKey && privKey ? await vapidKey(pubKey, privKey) : null;
    let ok = 0, fail = 0, devices = 0;
    if (vapid && n.users.length) {
      const { data: subs } = await admin.from("push_subscriptions").select("id,endpoint,p256dh,auth,fail_count").in("user_id", n.users).eq("status", "active");
      devices = (subs || []).length;
      const payload = JSON.stringify({ nid: n.nid, kind: n.kind, title: n.title, body: n.body.slice(0, 300), title_en: n.title_en, body_en: (n.body_en || "").slice(0, 300) });
      for (const s of subs || []) {
        const r = await sendPush(s, payload, vapid, subject);
        const at = new Date().toISOString();
        if (r.ok) { ok++; await admin.from("push_subscriptions").update({ last_success_at: at, fail_count: 0, last_error: null, updated_at: at }).eq("id", s.id); }
        else if (r.gone) { fail++; await admin.from("push_subscriptions").update({ status: "expired", last_error: `${r.status}`, updated_at: at }).eq("id", s.id); }
        else { fail++; const fc = (s.fail_count || 0) + 1; await admin.from("push_subscriptions").update({ fail_count: fc, status: fc >= 5 ? "expired" : "active", last_error: `${r.status} ${r.detail}`.slice(0, 300), updated_at: at }).eq("id", s.id); }
      }
    }
    await admin.rpc("notify_push_done", { p_token: token, p_nid: n.nid, p_ok: ok, p_fail: fail, p_devices: devices });
    return json({ sent: true, devices, ok, fail, pushConfigured: !!vapid });
  } catch (e) {
    console.error("notify-push", e);
    return json({ error: "server" }, 500);
  }
});
