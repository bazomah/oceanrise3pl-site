// loc-watch: reminds a courier whose location has not reached us for 30 minutes during a shift.
//   * called every 5 minutes by pg_cron (job "loc-watch") with a random token kept in Supabase Vault;
//     the token is checked inside the database (loc_stale_claim / loc_stale_done), never in this code
//   * the database writes the inbox notification; this function sends the Web Push (VAPID)
import { createClient } from "jsr:@supabase/supabase-js@2";
import { PushSub, recordPushOutcome, sendPush, vapidKey } from "../_shared/webpush.ts";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), {
    status: s,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const token = req.headers.get("x-loc-token") || "";
  if (!/^[0-9a-f]{64}$/.test(token)) return json({ error: "forbidden" }, 403);
  const b = await req.json().catch(() => ({}));
  try {
    const args: Record<string, unknown> = { p_token: token };
    if (b && Number.isInteger(b.after_min) && b.after_min >= 1) args.p_after_min = b.after_min;
    const c = await admin.rpc("loc_stale_claim", args);
    if (c.error) {
      return json({ error: c.error.code === "42501" ? "forbidden" : "server" }, c.error.code === "42501" ? 403 : 500);
    }
    const due = (c.data || []) as { nid: string; user_id: string; title: string; body: string }[];
    const pubKey = Deno.env.get("VAPID_PUBLIC_KEY");
    const privKey = Deno.env.get("VAPID_PRIVATE_KEY");
    const subject = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@oceanrise3pl.com";
    const vapid = pubKey && privKey ? await vapidKey(pubKey, privKey) : null;
    const results = [];
    for (const n of due) {
      let ok = 0;
      let fail = 0;
      let devices = 0;
      if (vapid) {
        const { data: subs } = await admin
          .from("push_subscriptions")
          .select("id,endpoint,p256dh,auth,fail_count")
          .eq("user_id", n.user_id)
          .eq("status", "active");
        const list = (subs || []) as PushSub[];
        devices = list.length;
        const payload = JSON.stringify({ nid: n.nid, kind: "loc_stale", title: n.title, body: n.body.slice(0, 300) });
        for (const s of list) {
          const r = await sendPush(s, payload, vapid, subject, { ttl: 3600, urgency: "high" });
          const outcome = await recordPushOutcome(admin, s, r);
          if (outcome === "ok") ok++;
          else fail++;
        }
      }
      await admin.rpc("loc_stale_done", { p_token: token, p_nid: n.nid, p_ok: ok, p_fail: fail, p_devices: devices });
      results.push({ nid: n.nid, devices, ok, fail });
    }
    return json({ reminded: due.length, pushConfigured: !!vapid, results });
  } catch (e) {
    console.error("loc-watch", e);
    return json({ error: "server" }, 500);
  }
});
