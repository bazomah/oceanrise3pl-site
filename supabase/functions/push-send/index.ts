// push-send: management sends a notification to one courier, a group, or all couriers.
//   * caller must be signed in, active, and hold Operations permission at "edit" or above (checked server-side via push_can_send)
//   * recipients must be active accounts with the courier role
//   * every recipient gets an inbox row; devices with notifications on also get a Web Push (VAPID)
import { createClient } from "jsr:@supabase/supabase-js@2";
import { PushSub, recordPushOutcome, sendPush, vapidKey } from "../_shared/webpush.ts";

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

async function caller(req: Request) {
  const tok = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!tok) return null;
  const { data, error } = await admin.auth.getUser(tok);
  if (error || !data.user) return null;
  const { data: p } = await admin.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  return p && p.status === "active" ? { user: data.user, profile: p, token: tok } : null;
}

const COURIER_ROLES = ["courier"];
const KINDS = ["circular", "admin", "general", "task_new", "task_update", "schedule"];
const MAX_PER_HOUR = 30;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const clean = (s: unknown, max: number) =>
  typeof s === "string" ? s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max) : "";

Deno.serve(async (req) => {
  const send = reply(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsFor(req) });
  if (req.method !== "POST") return send({ error: "method" }, 405);
  try {
    const me = await caller(req);
    if (!me) return send({ error: "auth" }, 401);

    const asUser = createClient(SUPABASE_URL, ANON, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${me.token}` } },
    });
    const { data: allowed, error: permErr } = await asUser.rpc("push_can_send");
    if (permErr || allowed !== true) return send({ error: "forbidden" }, 403);

    const b = await req.json().catch(() => ({}));
    const title = clean(b.title, 120);
    const body = clean(b.body, 1000);
    const kind = KINDS.includes(b.kind) ? b.kind : "admin";
    const audience = ["one", "group", "all"].includes(b.audience) ? b.audience : "";
    if (!title || !body || !audience) return send({ error: "invalid" }, 400);

    const wanted: string[] = Array.isArray(b.user_ids)
      ? ([...new Set(b.user_ids.filter((x: unknown) => typeof x === "string" && UUID_RE.test(x)))] as string[])
      : [];
    if (audience !== "all" && (!wanted.length || wanted.length > 1000 || (audience === "one" && wanted.length !== 1))) {
      return send({ error: "recipients" }, 400);
    }

    let refType: string | null = null;
    let refId: string | null = null;
    if (b.ref_id) {
      refId = clean(b.ref_id, 40);
      refType = "request";
      if (!/^[A-Z]+-\d+$/.test(refId)) return send({ error: "ref" }, 400);
      const { data: rq } = await admin.from("requests").select("id").eq("id", refId).maybeSingle();
      if (!rq) return send({ error: "ref" }, 400);
    }

    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count: recent } = await admin
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("sender_id", me.user.id)
      .gte("created_at", since);
    if ((recent ?? 0) >= MAX_PER_HOUR) return send({ error: "rate" }, 429);

    let q = admin.from("profiles").select("id").in("role", COURIER_ROLES).eq("status", "active");
    if (audience !== "all") q = q.in("id", wanted);
    const { data: pool, error: poolErr } = await q;
    if (poolErr) throw poolErr;
    const ids = (pool || []).map((p: { id: string }) => p.id);
    if (audience !== "all" && ids.length !== wanted.length) return send({ error: "recipients" }, 400);
    if (!ids.length) return send({ error: "recipients" }, 400);

    const { data: n, error: nErr } = await admin
      .from("notifications")
      .insert({
        kind,
        title,
        body,
        audience,
        sender_id: me.user.id,
        sender_name: me.profile.name || me.profile.username || "",
        ref_type: refType,
        ref_id: refId,
        target_count: ids.length,
      })
      .select("id")
      .single();
    if (nErr) throw nErr;
    const nid = n.id as string;

    for (let i = 0; i < ids.length; i += 500) {
      const { error } = await admin
        .from("notification_recipients")
        .insert(ids.slice(i, i + 500).map((u: string) => ({ notification_id: nid, user_id: u })));
      if (error) throw error;
    }

    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("id,user_id,endpoint,p256dh,auth,fail_count")
      .in("user_id", ids)
      .eq("status", "active");
    const devices = (subs || []) as PushSub[];
    const per: Record<string, { ok: number; fail: number }> = {};
    let sent = 0;
    let failed = 0;
    let expired = 0;
    const pubKey = Deno.env.get("VAPID_PUBLIC_KEY");
    const privKey = Deno.env.get("VAPID_PRIVATE_KEY");
    const subject = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@oceanrise3pl.com";
    const configured = !!(pubKey && privKey);

    if (configured && devices.length) {
      const vapid = await vapidKey(pubKey!, privKey!);
      const payload = JSON.stringify({ nid, kind, title, body: body.slice(0, 300) });
      const queue = [...devices];
      const worker = async () => {
        while (queue.length) {
          const s = queue.shift()!;
          const r = await sendPush(s, payload, vapid, subject, { ttl: 86400, urgency: "high" });
          const outcome = await recordPushOutcome(admin, s, r);
          const cnt = (per[s.user_id!] ||= { ok: 0, fail: 0 });
          if (outcome === "ok") {
            sent++;
            cnt.ok++;
          } else if (outcome === "expired") {
            expired++;
            cnt.fail++;
          } else {
            failed++;
            cnt.fail++;
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(8, devices.length) }, worker));
      const rows = Object.entries(per).map(([u, c]) => ({
        notification_id: nid,
        user_id: u,
        push_ok: c.ok,
        push_fail: c.fail,
      }));
      for (let i = 0; i < rows.length; i += 500) {
        await admin
          .from("notification_recipients")
          .upsert(rows.slice(i, i + 500), { onConflict: "notification_id,user_id" });
      }
    }

    const withDevice = new Set(devices.map((d) => d.user_id!));
    const result = {
      id: nid,
      targets: ids.length,
      devices: configured ? devices.length : 0,
      sent,
      failed,
      expired,
      noDevice: ids.filter((u: string) => !withDevice.has(u)).length,
      pushConfigured: configured,
    };
    await admin
      .from("notifications")
      .update({ device_count: result.devices, sent_ok: sent, sent_fail: failed, expired_count: expired })
      .eq("id", nid);
    return send(result, 200);
  } catch (e) {
    console.error("push-send", e);
    return send({ error: "server" }, 500);
  }
});
