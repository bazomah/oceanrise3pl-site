// android-signing: gives the courier Android app signing key to this repo's own build workflow only.
// The caller proves who it is with GitHub's signed OIDC token (no shared secret anywhere):
// issuer GitHub Actions, audience "oceanrise-android", repo bazomah/oceanrise3pl-site,
// workflow courier-android.yml, branch courier-v2 or main, started by a push or by hand (never a pull request).
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.9.6";

const ISS = "https://token.actions.githubusercontent.com";
const JWKS = createRemoteJWKSet(new URL(ISS + "/.well-known/jwks"));
const REPO = "bazomah/oceanrise3pl-site";
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const tok = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!tok) return json({ error: "no token" }, 401);
  let p: Record<string, unknown>;
  try { p = (await jwtVerify(tok, JWKS, { issuer: ISS, audience: "oceanrise-android" })).payload as Record<string, unknown>; }
  catch (_) { return json({ error: "bad token" }, 401); }
  const ok = p.repository === REPO
    && ["refs/heads/courier-v2", "refs/heads/main"].includes(String(p.ref))
    && ["push", "workflow_dispatch"].includes(String(p.event_name))
    && String(p.workflow_ref || "").startsWith(REPO + "/.github/workflows/courier-android.yml@");
  if (!ok) return json({ error: "not allowed" }, 403);
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const r = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/rpc/android_signing_keys", {
    method: "POST", headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: "{}",
  });
  if (!r.ok) return json({ error: "store" }, 500);
  const k = await r.json();
  if (!k || !k.ks || !k.pass) return json({ error: "no key" }, 500);
  console.log("signing key given to run", p.run_id, p.ref);
  return json(k);
});
