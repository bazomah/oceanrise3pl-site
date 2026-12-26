// notify-push: sends the Web Push for a notice the database has just written to a user's inbox
//   (request answered, warning / deduction notice approved, maintenance updated, shift closed, cash limit).
//   * called by the database (notify_users, through pg_net) with a random token kept in Supabase Vault;
//     the token is checked inside the database (notify_push_claim / notify_push_done), never in this code
//   * each notice is sent once; the payload carries Arabic and English, the phone shows the app's language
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
  const token = req.headers.get("x-notify-token") || "";
  if (!/^[0-9a-f]{64}$/.test(token)) return json({ error: "forbidden" }, 403);
  const b = await req.json().catch(() => ({}));
  const nid = typeof b?.nid === "string" && /^[0-9a-f-]{36}$/i.test(b.nid) ? b.nid : "";
  if (!nid) return json({ error: "bad" }, 400);
  try {
    const c = await admin.rpc("notify_push_claim", { p_token: token, p_nid: nid });
    if (c.error) {
      return json({ error: c.error.code === "42501" ? "forbidden" : "server" }, c.error.code === "42501" ? 403 : 500);
    }
    const n = c.data as null | {
      nid: string;
      kind: string;
      title: string;
      body: string;
      title_en: string;
      body_en: string;
      users: string[];
    };
    if (!n) return json({ sent: false, reason: "already sent or unknown" });
    const pubKey = Deno.env.get("VAPID_PUBLIC_KEY");
    const privKey = Deno.env.get("VAPID_PRIVATE_KEY");
    const subject = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@oceanrise3pl.com";
    const vapid = pubKey && privKey ? await vapidKey(pubKey, privKey) : null;
    let ok = 0;
    let fail = 0;
    let devices = 0;
    if (vapid && n.users.length) {
      const { data: subs } = await admin
        .from("push_subscriptions")
        .select("id,endpoint,p256dh,auth,fail_count")
        .in("user_id", n.users)
        .eq("status", "active");
      const list = (subs || []) as PushSub[];
      devices = list.length;
      const payload = JSON.stringify({
        nid: n.nid,
        kind: n.kind,
        title: n.title,
        body: n.body.slice(0, 300),
        title_en: n.title_en,
        body_en: (n.body_en || "").slice(0, 300),
      });
      for (const s of list) {
        const r = await sendPush(s, payload, vapid, subject, { ttl: 3600, urgency: "high" });
        const outcome = await recordPushOutcome(admin, s, r);
        if (outcome === "ok") ok++;
        else fail++;
      }
    }
    await admin.rpc("notify_push_done", { p_token: token, p_nid: n.nid, p_ok: ok, p_fail: fail, p_devices: devices });
    return json({ sent: true, devices, ok, fail, pushConfigured: !!vapid });
  } catch (e) {
    console.error("notify-push", e);
    return json({ error: "server" }, 500);
  }
});
