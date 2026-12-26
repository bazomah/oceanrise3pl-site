import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const ORIGINS = ["https://oceanrise3pl.com", "https://www.oceanrise3pl.com", "https://bazomah.github.io"];

const corsFor = (req: Request) => {
  const o = req.headers.get("Origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
};

const reply = (req: Request) => (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), {
    status: s,
    headers: { ...corsFor(req), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const admin = createClient(SUPABASE_URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
const pub = () => createClient(SUPABASE_URL, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
const strong = (p: unknown) =>
  typeof p === "string" && p.length >= 8 && p.length <= 128 && /[A-Za-z]/.test(p) && /[0-9]/.test(p);

// Do not trust spoofable cf-connecting-ip when Supabase Edge is reached directly (consistent with login/index.ts).
const isPrivateIp = (ip: string) =>
  /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|fc|fd|fe80:)/i.test(ip);
const clientIp = (req: Request) => {
  const real = (req.headers.get("x-real-ip") || "").trim();
  if (real) return real.slice(0, 64);
  const xff = (req.headers.get("x-forwarded-for") || "").split(",").map((s) => s.trim()).filter(Boolean);
  const pubIp = xff.find((ip) => !isPrivateIp(ip));
  return (pubIp || xff[0] || "unknown").slice(0, 64);
};

// Leaked-password check (HaveIBeenPwned k-anonymity range API): only first 5 SHA-1 hex chars leave the server.
async function leaked(pw: string) {
  try {
    const h = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(pw))))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
    const r = await fetch(`https://api.pwnedpasswords.com/range/${h.slice(0, 5)}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(3000),
    });
    if (!r.ok) return false;
    const rest = h.slice(5);
    return (await r.text()).split("\n").some((l) => {
      const [s, n] = l.trim().split(":");
      return s === rest && Number(n) > 0;
    });
  } catch (_e) {
    return false;
  }
}

const variants = (p: string) => (/^[A-Za-z0-9]{10}$/.test(p) ? [p, p.slice(0, 5) + "-" + p.slice(5)] : [p]);

async function signIn(email: string, password: string) {
  for (const pw of variants(password)) {
    const r = await pub().auth.signInWithPassword({ email, password: pw });
    if (!r.error && r.data.session) return r.data.session;
  }
  return null;
}

async function caller(req: Request) {
  const tok = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!tok) return null;
  const { data, error } = await admin.auth.getUser(tok);
  if (error || !data.user) return null;
  const { data: p } = await admin.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  return p && p.status === "active" ? { user: data.user, profile: p, token: tok } : null;
}

async function attempts(username: string) {
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const { count } = await admin
    .from("login_attempts")
    .select("id", { count: "exact", head: true })
    .gte("at", since)
    .eq("username", username);
  return count ?? 0;
}

Deno.serve(async (req) => {
  const json = reply(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsFor(req) });
  if (req.method !== "POST") return json({ error: "fail" }, 405);
  try {
    const me = await caller(req);
    if (!me) return json({ error: "forbidden" }, 401);
    const b = await req.json().catch(() => ({}));
    const oldPassword = typeof b?.oldPassword === "string" ? b.oldPassword : "";
    const newPassword = b?.newPassword;
    if (!oldPassword || oldPassword.length > 128) return json({ error: "wrongOld" }, 400);
    if (!strong(newPassword)) return json({ error: "weak" }, 400);
    const bare = (s: string) => String(s || "").replace(/-/g, "");
    if (bare(oldPassword) === bare(newPassword)) return json({ error: "same" }, 400);
    const key = "cp:" + me.user.id;
    if ((await attempts(key)) >= 5) return json({ error: "locked" }, 429);
    if (!me.user.email || !(await signIn(me.user.email, oldPassword))) {
      await admin.from("login_attempts").insert({ username: key, ip: clientIp(req) });
      return json({ error: "wrongOld" }, 400);
    }
    if (await leaked(newPassword)) return json({ error: "leaked" }, 400);
    const r = await admin.auth.admin.updateUserById(me.user.id, { password: newPassword });
    if (r.error) return json({ error: "weak" }, 400);
    await admin.from("profiles").update({ must_change: false }).eq("id", me.user.id);
    await admin.from("login_attempts").delete().eq("username", key);
    try {
      await admin.auth.admin.signOut(me.token, "others");
    } catch (_e) {
      /* keep going */
    }
    return json({ ok: true });
  } catch (_e) {
    return json({ error: "fail" }, 500);
  }
});
