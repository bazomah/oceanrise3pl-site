// Shared Supabase client, authentication, password, and rate-limit helpers for Edge Functions.
import { createClient, SupabaseClient } from "jsr:@supabase/supabase-js@2";

const NO_SESSION = { auth: { persistSession: false, autoRefreshToken: false } };

export const UNAME_RE = /^[a-z0-9._-]{2,40}$/;
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Sign-in e-mail behind each username (never shown, never mailed: accounts are created confirmed).
export const loginEmail = (u: string): string => `u.${u.toLowerCase()}@oceanrise3pl.com`;

export function createAdminClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, NO_SESSION);
}

export function createAnonClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, NO_SESSION);
}

export function createUserClient(token: string): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    ...NO_SESSION,
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

// Accept a temporary password typed with or without its dash.
export const passwordVariants = (p: string): string[] =>
  /^[A-Za-z0-9]{10}$/.test(p) ? [p, p.slice(0, 5) + "-" + p.slice(5)] : [p];

export async function signInWithVariants(email: string, password: string) {
  for (const pw of passwordVariants(password)) {
    const r = await createAnonClient().auth.signInWithPassword({ email, password: pw });
    if (!r.error && r.data.session) return r.data.session;
  }
  return null;
}

// Temporary passwords: 10 characters shown as xxxxx-xxxxx; the dash is part of the stored password.
export function tempPassword(): { shown: string; real: string } {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (const x of crypto.getRandomValues(new Uint8Array(10))) s += alphabet[x % alphabet.length];
  if (!/[0-9]/.test(s)) s = s.slice(0, 9) + "7";
  if (!/[A-Za-z]/.test(s)) s = "k" + s.slice(1);
  return { shown: s, real: s.slice(0, 5) + "-" + s.slice(5) };
}

export async function getActiveCaller(admin: SupabaseClient, req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: profile } = await admin.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  return profile && profile.status === "active" ? { user: data.user, profile, token } : null;
}

// Failed login / password-change attempts in the trailing window (default 15 minutes).
export async function countRecentAttempts(
  admin: SupabaseClient,
  filter: { username?: string; ip?: string },
  windowMinutes = 15,
): Promise<number> {
  const since = new Date(Date.now() - windowMinutes * 60_000).toISOString();
  let q = admin.from("login_attempts").select("id", { count: "exact", head: true }).gte("at", since);
  if (filter.username !== undefined) q = q.eq("username", filter.username);
  if (filter.ip !== undefined) q = q.eq("ip", filter.ip);
  const { count } = await q;
  return count ?? 0;
}
