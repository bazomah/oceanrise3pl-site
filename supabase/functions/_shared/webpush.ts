// Shared Web Push implementation (RFC 8291 aes128gcm + RFC 8292 ES256 VAPID)
// Used by push-send, notify-push, and loc-watch Edge Functions (WebCrypto only, zero third-party deps).

export interface PushSub {
  id: string;
  user_id?: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  fail_count?: number | null;
}

export interface VapidKeys {
  key: CryptoKey;
  publicB64: string;
}

export interface PushResult {
  ok: boolean;
  status: number;
  gone: boolean;
  detail: string;
}

export interface PushOptions {
  ttl?: number;
  urgency?: string;
  topic?: string;
}

const te = new TextEncoder();

export const b64u = (buf: ArrayBuffer | Uint8Array): string =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

export const unb64u = (s: string): Uint8Array => {
  const p = "=".repeat((4 - (s.length % 4)) % 4);
  const b = atob((s + p).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};

const concat = (...a: Uint8Array[]): Uint8Array => {
  const n = a.reduce((s, x) => s + x.length, 0);
  const o = new Uint8Array(n);
  let i = 0;
  for (const x of a) {
    o.set(x, i);
    i += x.length;
  }
  return o;
};

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, len * 8));
}

export async function vapidKey(publicB64: string, privateB64: string): Promise<VapidKeys> {
  const pub = unb64u(publicB64);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error("bad VAPID public key");
  const jwk = {
    kty: "EC",
    crv: "P-256",
    x: b64u(pub.slice(1, 33)),
    y: b64u(pub.slice(33, 65)),
    d: privateB64,
    ext: false,
  };
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  return { key, publicB64 };
}

export async function vapidHeader(
  endpoint: string,
  vapid: VapidKeys,
  subject: string,
  ttlSec = 12 * 3600,
): Promise<string> {
  const aud = new globalThis.URL(endpoint).origin;
  const head = b64u(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(te.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + ttlSec, sub: subject })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, vapid.key, te.encode(`${head}.${body}`));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${vapid.publicB64}`;
}

export async function encryptPushPayload(
  payload: string | Uint8Array,
  p256dhB64: string,
  authB64: string,
): Promise<Uint8Array> {
  const uaPub = unb64u(p256dhB64);
  const authSecret = unb64u(authB64);
  if (uaPub.length !== 65 || authSecret.length !== 16) throw new Error("bad subscription keys");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const as = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
    "deriveBits",
  ])) as CryptoKeyPair;
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, concat(te.encode("WebPush: info\0"), uaPub, asPub), 32);
  const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const plain = concat(typeof payload === "string" ? te.encode(payload) : payload, new Uint8Array([2]));
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, plain));
  return concat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([asPub.length]), asPub, ct);
}

export async function sendPush(
  sub: Pick<PushSub, "endpoint" | "p256dh" | "auth">,
  payload: string | Uint8Array,
  vapid: VapidKeys,
  subject: string,
  opts: PushOptions = {},
): Promise<PushResult> {
  const { ttl = 3600, urgency = "high", topic } = opts;
  const body = await encryptPushPayload(payload, sub.p256dh, sub.auth);
  const headers: Record<string, string> = {
    "Content-Type": "application/octet-stream",
    "Content-Encoding": "aes128gcm",
    "TTL": String(ttl),
    "Urgency": urgency,
    "Authorization": await vapidHeader(sub.endpoint, vapid, subject),
  };
  if (topic) headers["Topic"] = topic;
  const ctl = new AbortController();
  const tm = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(sub.endpoint, { method: "POST", headers, body, signal: ctl.signal });
    let detail = "";
    if (!r.ok) {
      try {
        detail = (await r.text()).slice(0, 200);
      } catch (_) {
        /* ignore */
      }
    }
    return {
      ok: r.status >= 200 && r.status < 300,
      status: r.status,
      gone: r.status === 404 || r.status === 410,
      detail,
    };
  } catch (e) {
    return {
      ok: false,
      status: 0,
      gone: false,
      detail: String((e as Error)?.message || e).slice(0, 200),
    };
  } finally {
    clearTimeout(tm);
  }
}

// Updates push_subscriptions row based on delivery outcome and returns classification.
// deno-lint-ignore no-explicit-any
export async function recordPushOutcome(admin: any, sub: PushSub, r: PushResult): Promise<"ok" | "expired" | "fail"> {
  const at = new Date().toISOString();
  if (r.ok) {
    await admin
      .from("push_subscriptions")
      .update({ last_success_at: at, fail_count: 0, last_error: null, updated_at: at })
      .eq("id", sub.id);
    return "ok";
  }
  if (r.gone) {
    await admin
      .from("push_subscriptions")
      .update({ status: "expired", last_error: `${r.status}`, updated_at: at })
      .eq("id", sub.id);
    return "expired";
  }
  const fc = (sub.fail_count || 0) + 1;
  await admin
    .from("push_subscriptions")
    .update({
      fail_count: fc,
      status: fc >= 5 ? "expired" : "active",
      last_error: `${r.status} ${r.detail}`.slice(0, 300),
      updated_at: at,
    })
    .eq("id", sub.id);
  return "fail";
}
