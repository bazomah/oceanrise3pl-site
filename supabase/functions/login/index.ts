import { createClient } from "jsr:@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
// only the platform's own pages may call these functions from a browser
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
  new Response(JSON.stringify(b), { status: s, headers: { ...corsFor(req), "Content-Type": "application/json", "Cache-Control": "no-store" } });
const admin = createClient(URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
const pub = () => createClient(URL, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
// sign-in e-mail behind each username (never shown, never mailed: accounts are created confirmed)
const loginEmail = (u: string) => `u.${u.toLowerCase()}@oceanrise3pl.com`;
const UNAME = /^[a-z0-9._-]{2,40}$/;
// H-9: do not trust client-supplied cf-connecting-ip when Supabase Edge is reached directly.
// Use the edge-assigned x-real-ip; only if absent, pick the first public (non-private) hop from x-forwarded-for
// so an internal proxy IP never collapses all users into one shared rate-limit bucket.
const isPrivateIp = (ip: string) =>
  /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|fc|fd|fe80:)/i.test(ip);
const clientIp = (req: Request) => {
  const real = (req.headers.get("x-real-ip") || "").trim();
  if (real) return real.slice(0, 64);
  const xff = (req.headers.get("x-forwarded-for") || "").split(",").map((s) => s.trim()).filter(Boolean);
  const pubIp = xff.find((ip) => !isPrivateIp(ip));
  return (pubIp || xff[0] || "unknown").slice(0, 64);
};
const pause = (min: number, max: number) => new Promise((r) => setTimeout(r, min + Math.random() * (max - min)));
// accept a temporary password typed with or without its dash
const variants = (p: string) => (/^[A-Za-z0-9]{10}$/.test(p) ? [p, p.slice(0, 5) + "-" + p.slice(5)] : [p]);
async function signIn(email: string, password: string) {
  for (const pw of variants(password)) {
    const r = await pub().auth.signInWithPassword({ email, password: pw });
    if (!r.error && r.data.session) return r.data.session;
  }
  return null;
}
// attempts in the last 15 minutes, counted by address, by username, or both
async function attempts(f: { username?: string; ip?: string }) {
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  let q = admin.from("login_attempts").select("id", { count: "exact", head: true }).gte("at", since);
  if (f.username !== undefined) q = q.eq("username", f.username);
  if (f.ip !== undefined) q = q.eq("ip", f.ip);
  const { count } = await q;
  return count ?? 0;
}
// limits per 15 minutes: one address may fail 5 times on one account and 30 times overall;
// an account is held only after 50 failures, which needs many different addresses
const PER_PAIR = 5, PER_IP = 30, PER_USER = 50;
Deno.serve(async (req) => {
  const json = reply(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsFor(req) });
  if (req.method !== "POST") return json({ error: "bad" }, 405);
  try {
    const b = await req.json().catch(() => ({}));
    const u = String(b?.username ?? "").trim().toLowerCase();
    const password = b?.password;
    if (!u || u.length > 64 || typeof password !== "string" || !password || password.length > 128) return json({ error: "bad" }, 400);
    const ip = clientIp(req);
    const [pair, byIp, byUser, prof] = await Promise.all([
      attempts({ username: u, ip }), attempts({ ip }), attempts({ username: u }),
      admin.from("profiles").select("id,status").eq("username", u).maybeSingle(),
    ]);
    if (pair >= PER_PAIR || byIp >= PER_IP || byUser >= PER_USER) return json({ error: "locked" }, 429);
    const fail = async () => {
      await admin.from("login_attempts").insert({ username: u, ip });
      if (Math.random() < 0.05) await admin.from("login_attempts").delete().lt("at", new Date(Date.now() - 86_400_000).toISOString());
      return json({ error: "bad" }, 401);
    };
    const p = prof.data;
    // unknown or disabled account: same answer and a similar delay as a wrong password
    if (!p || p.status !== "active" || !UNAME.test(u)) { await pause(250, 600); return await fail(); }
    let s = await signIn(loginEmail(u), password);
    if (!s) {
      const { data: au } = await admin.auth.admin.getUserById(p.id);
      if (au?.user?.email && au.user.email !== loginEmail(u)) s = await signIn(au.user.email, password);
    }
    if (!s) return await fail();
    if (pair) await admin.from("login_attempts").delete().eq("username", u).eq("ip", ip);
    return json({ access_token: s.access_token, refresh_token: s.refresh_token });
  } catch (_e) { return json({ error: "server" }, 500); }
});
