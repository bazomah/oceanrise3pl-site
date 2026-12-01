// shift-retention: deletes shift photos older than 7 days (and location history older than 30 days).
//   * called every hour by pg_cron (job "shift-retention") with a random token kept in Supabase Vault
//   * the token is checked inside the database (shift_retention_due / shift_retention_done), so it never
//     appears in this code, in GitHub or in the browser; any other caller gets 403
//   * files are removed through the Storage API (direct SQL deletes are blocked and would leave the files behind)
//   * body {"selftest": true} (same token) uploads one tiny test photo under _selftest/ so the deletion can be tested
import { createClient } from "jsr:@supabase/supabase-js@2";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const BUCKET = "shift-photos";
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
// smallest valid JPEG (1x1 px)
const TINY_JPEG = Uint8Array.from(atob(
  "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA="
), (c) => c.charCodeAt(0));

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const token = req.headers.get("x-retention-token") || "";
  if (!/^[0-9a-f]{64}$/.test(token)) return json({ error: "forbidden" }, 403);
  const body = await req.json().catch(() => ({}));
  try {
    // the first database call also checks the token
    const first = await admin.rpc("shift_retention_due", { p_token: token, p_limit: 500 });
    if (first.error) return json({ error: first.error.code === "42501" ? "forbidden" : "server" }, first.error.code === "42501" ? 403 : 500);

    if (body && body.selftest === true) {
      const path = `_selftest/${Date.now()}.jpg`;
      const up = await admin.storage.from(BUCKET).upload(path, TINY_JPEG, { contentType: "image/jpeg", upsert: false });
      if (up.error) return json({ error: "upload", detail: up.error.message }, 500);
      return json({ selftest: path });
    }

    let due: string[] = first.data || [], removed = 0, rounds = 0;
    const all: string[] = [];
    while (due.length && rounds < 10) {
      rounds++;
      const r = await admin.storage.from(BUCKET).remove(due);
      if (r.error) throw r.error;
      removed += (r.data || []).length;
      all.push(...due);
      if (due.length < 500) break;
      const next = await admin.rpc("shift_retention_due", { p_token: token, p_limit: 500 });
      if (next.error) throw next.error;
      due = next.data || [];
    }
    const done = await admin.rpc("shift_retention_done", { p_token: token, p_paths: all });
    if (done.error) throw done.error;
    return json({ removed_files: removed, ...done.data });
  } catch (e) {
    console.error("shift-retention", e);
    return json({ error: "server" }, 500);
  }
});
