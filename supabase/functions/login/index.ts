import { clientIp, corsPreflight, jsonReply } from "../_shared/http.ts";
import {
  countRecentAttempts,
  createAdminClient,
  loginEmail,
  signInWithVariants,
  UNAME_RE,
} from "../_shared/auth.ts";

const admin = createAdminClient();
const pause = (min: number, max: number) => new Promise((r) => setTimeout(r, min + Math.random() * (max - min)));

// Limits per 15 minutes: one address may fail 5 times on one account and 30 times overall;
// an account is held only after 50 failures, which needs many different addresses.
const PER_PAIR = 5, PER_IP = 30, PER_USER = 50;

Deno.serve(async (req) => {
  const json = jsonReply(req);
  if (req.method === "OPTIONS") return corsPreflight(req);
  if (req.method !== "POST") return json({ error: "bad" }, 405);
  try {
    const b = await req.json().catch(() => ({}));
    const u = String(b?.username ?? "").trim().toLowerCase();
    const password = b?.password;
    if (!u || u.length > 64 || typeof password !== "string" || !password || password.length > 128) {
      return json({ error: "bad" }, 400);
    }
    const ip = clientIp(req);
    const [pair, byIp, byUser, prof] = await Promise.all([
      countRecentAttempts(admin, { username: u, ip }),
      countRecentAttempts(admin, { ip }),
      countRecentAttempts(admin, { username: u }),
      admin.from("profiles").select("id,status").eq("username", u).maybeSingle(),
    ]);
    if (pair >= PER_PAIR || byIp >= PER_IP || byUser >= PER_USER) return json({ error: "locked" }, 429);
    const fail = async () => {
      await admin.from("login_attempts").insert({ username: u, ip });
      if (Math.random() < 0.05) {
        await admin.from("login_attempts").delete().lt("at", new Date(Date.now() - 86_400_000).toISOString());
      }
      return json({ error: "bad" }, 401);
    };
    const p = prof.data;
    // Unknown or disabled account: same answer and a similar delay as a wrong password.
    if (!p || p.status !== "active" || !UNAME_RE.test(u)) {
      await pause(250, 600);
      return await fail();
    }
    let s = await signInWithVariants(loginEmail(u), password);
    if (!s) {
      const { data: au } = await admin.auth.admin.getUserById(p.id);
      if (au?.user?.email && au.user.email !== loginEmail(u)) s = await signInWithVariants(au.user.email, password);
    }
    if (!s) return await fail();
    if (pair) await admin.from("login_attempts").delete().eq("username", u).eq("ip", ip);
    return json({ access_token: s.access_token, refresh_token: s.refresh_token });
  } catch (_e) {
    return json({ error: "server" }, 500);
  }
});
