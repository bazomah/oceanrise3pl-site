import { clientIp, corsPreflight, jsonReply } from "../_shared/http.ts";
import {
  countRecentAttempts,
  createAdminClient,
  getActiveCaller,
  signInWithVariants,
} from "../_shared/auth.ts";

const admin = createAdminClient();
const strong = (p: unknown) =>
  typeof p === "string" && p.length >= 8 && p.length <= 128 && /[A-Za-z]/.test(p) && /[0-9]/.test(p);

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

Deno.serve(async (req) => {
  const json = jsonReply(req);
  if (req.method === "OPTIONS") return corsPreflight(req);
  if (req.method !== "POST") return json({ error: "fail" }, 405);
  try {
    const me = await getActiveCaller(admin, req);
    if (!me) return json({ error: "forbidden" }, 401);
    const b = await req.json().catch(() => ({}));
    const oldPassword = typeof b?.oldPassword === "string" ? b.oldPassword : "";
    const newPassword = b?.newPassword;
    if (!oldPassword || oldPassword.length > 128) return json({ error: "wrongOld" }, 400);
    if (!strong(newPassword)) return json({ error: "weak" }, 400);
    const bare = (s: string) => String(s || "").replace(/-/g, "");
    if (bare(oldPassword) === bare(newPassword)) return json({ error: "same" }, 400);
    const key = "cp:" + me.user.id;
    if ((await countRecentAttempts(admin, { username: key })) >= 5) return json({ error: "locked" }, 429);
    if (!me.user.email || !(await signInWithVariants(me.user.email, oldPassword))) {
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
