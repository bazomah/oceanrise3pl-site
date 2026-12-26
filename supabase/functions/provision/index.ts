import { createClient } from "jsr:@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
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
// sign-in e-mail behind each username (never shown, never mailed: accounts are created confirmed)
const loginEmail = (u: string) => `u.${u.toLowerCase()}@oceanrise3pl.com`;
const UNAME = /^[a-z0-9._-]{2,40}$/;
// v38: "technician" (maintenance technician, employee number M-…) is a field role like "courier"
const ROLES = ["ceo", "hr_manager", "hr_officer", "gov_relations", "ops_manager", "ops_supervisor", "fleet_manager", "fleet_supervisor", "finance_manager", "accountant", "cashier", "employee", "courier", "technician"];
const FIELD = ["employee", "courier", "technician"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMP = /^[A-Za-z0-9._-]{0,40}$/;
const EMAIL = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[A-Za-z]{2,24}$/;
// plain text only: no control characters or angle brackets, at most 100 characters
const cleanName = (v: unknown) => String(v ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim();
// temporary passwords: 10 characters shown as xxxxx-xxxxx; the dash is part of the password
function tempPassword() {
  const a = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (const x of crypto.getRandomValues(new Uint8Array(10))) s += a[x % a.length];
  if (!/[0-9]/.test(s)) s = s.slice(0, 9) + "7";
  if (!/[A-Za-z]/.test(s)) s = "k" + s.slice(1);
  return { shown: s, real: s.slice(0, 5) + "-" + s.slice(5) };
}
const userObj = (p: any) => ({ id: p.id, name: p.name, email: p.email, role: p.role, status: p.status, empId: p.emp_id, username: p.username, mustChange: p.must_change });
async function caller(req: Request) {
  const tok = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!tok) return null;
  const { data, error } = await admin.auth.getUser(tok);
  if (error || !data.user) return null;
  const { data: p } = await admin.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  return p && p.status === "active" ? { user: data.user, profile: p } : null;
}
const LV: Record<string, string[]> = { view: ["view", "edit", "approve", "full"], edit: ["edit", "approve", "full"], approve: ["approve", "full"], full: ["full"] };
async function can(p: any, page: string, lvl: string) {
  if (!p || p.status !== "active" || p.must_change) return false;
  const { data } = await admin.from("settings").select("value").eq("key", "perms").maybeSingle();
  return LV[lvl].includes(data?.value?.[p.role]?.[page]);
}
Deno.serve(async (req) => {
  const json = reply(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsFor(req) });
  if (req.method !== "POST") return json({ error: "fail" }, 405);
  try {
    const me = await caller(req);
    if (!me) return json({ error: "forbidden" }, 401);
    const b = await req.json().catch(() => null);
    if (!b || typeof b !== "object") return json({ error: "fail" }, 400);
    if (b.action === "create") {
      if (!ROLES.includes(b.role)) return json({ error: "role" }, 400);
      const role = b.role;
      // M-6: only CEO can create a CEO account (matches guard_profile_update)
      if (role === "ceo" && me.profile.role !== "ceo") return json({ error: "forbidden" }, 403);
      const ok = (await can(me.profile, "users", "full")) || (FIELD.includes(role) && (await can(me.profile, "people", "full")));
      if (!ok) return json({ error: "forbidden" }, 403);
      const name = cleanName(b.name);
      const email = String(b.email ?? "").trim();
      const empId = String(b.empId ?? "").trim();
      if (name.length > 100) return json({ error: "name" }, 400);
      if (email && (email.length > 254 || !EMAIL.test(email))) return json({ error: "email" }, 400);
      if (!EMP.test(empId)) return json({ error: "empId" }, 400);
      let username = String(b.username || empId || "").trim().toLowerCase();
      if (!username) {
        for (let i = 0; i < 20 && !username; i++) {
          const c = "u" + String(1000 + Math.floor(Math.random() * 9000));
          const { data } = await admin.from("profiles").select("id").eq("username", c).maybeSingle();
          if (!data) username = c;
        }
      }
      if (!UNAME.test(username)) return json({ error: "username" }, 400);
      const { data: taken } = await admin.from("profiles").select("id").eq("username", username).maybeSingle();
      if (taken) return json({ error: "clash" }, 409);
      if (empId) {
        const { data: linked } = await admin.from("profiles").select("id").eq("emp_id", empId).maybeSingle();
        if (linked) return json({ error: "clash" }, 409);
      }
      const pw = tempPassword();
      const cu = await admin.auth.admin.createUser({ email: loginEmail(username), password: pw.real, email_confirm: true });
      if (cu.error || !cu.data.user) return json({ error: "clash" }, 409);
      const row = { id: cu.data.user.id, username, name, email, role, status: "active", emp_id: empId, must_change: true };
      const ins = await admin.from("profiles").insert(row).select("*").single();
      if (ins.error) { await admin.auth.admin.deleteUser(cu.data.user.id); return json({ error: "fail" }, 500); }
      return json({ user: userObj(ins.data), username, password: pw.shown });
    }
    if (b.action !== "reset" && b.action !== "delete") return json({ error: "fail" }, 400);
    const userId = String(b.userId ?? "");
    if (!UUID.test(userId)) return json({ error: "fail" }, 400);
    const { data: target } = await admin.from("profiles").select("*").eq("id", userId).maybeSingle();
    if (!target) return json({ error: "fail" }, 404);
    // M-6: only CEO can reset or delete a CEO account
    if (target.role === "ceo" && me.profile.role !== "ceo") return json({ error: "forbidden" }, 403);
    if (b.action === "reset") {
      const ok = (await can(me.profile, "users", "full")) || (FIELD.includes(target.role) && (await can(me.profile, "people", "full")));
      if (!ok) return json({ error: "forbidden" }, 403);
      const pw = tempPassword();
      const r = await admin.auth.admin.updateUserById(target.id, { password: pw.real });
      if (r.error) return json({ error: "fail" }, 500);
      await admin.from("profiles").update({ must_change: true }).eq("id", target.id);
      // M-1: revoke active sessions and refresh tokens immediately after password reset
      try { await admin.rpc("admin_revoke_user_sessions", { p_user: target.id }); } catch (_e) { /* keep going */ }
      return json({ username: target.username, password: pw.shown });
    }
    if (!(await can(me.profile, "users", "full")) || target.id === me.profile.id) return json({ error: "forbidden" }, 403);
    // M-1: revoke sessions before deleting the user account
    try { await admin.rpc("admin_revoke_user_sessions", { p_user: target.id }); } catch (_e) { /* keep going */ }
    const r = await admin.auth.admin.deleteUser(target.id);
    if (r.error) return json({ error: "fail" }, 500);
    return json({ ok: true });
  } catch (_e) { return json({ error: "fail" }, 500); }
});
