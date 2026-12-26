// Shared HTTP, CORS, and hardened client-IP helpers for OceanRise 3PL Edge Functions.
// Single source of truth for allowed browser origins and rate-limit IP extraction.

export const ORIGINS = [
  "https://oceanrise3pl.com",
  "https://www.oceanrise3pl.com",
  "https://bazomah.github.io",
];

export function corsFor(req: Request, methods = "POST, OPTIONS"): Record<string, string> {
  const origin = req.headers.get("Origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

export function corsPreflight(req: Request, methods = "POST, OPTIONS"): Response {
  return new Response("ok", { headers: corsFor(req, methods) });
}

export function jsonReply(req: Request, methods = "POST, OPTIONS") {
  return (body: unknown, status = 200): Response =>
    new Response(JSON.stringify(body), {
      status,
      headers: {
        ...corsFor(req, methods),
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
}

export function jsonSimple(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

// H-9 / v47: do not trust spoofable cf-connecting-ip when Supabase Edge is reached directly.
// Prefer edge-assigned x-real-ip; otherwise pick the first non-private hop from x-forwarded-for
// so internal proxy hops never collapse all users into one shared rate-limit bucket.
export const isPrivateIp = (ip: string): boolean =>
  /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|fc|fd|fe80:)/i.test(ip);

export function clientIp(req: Request): string {
  const real = (req.headers.get("x-real-ip") || "").trim();
  if (real) return real.slice(0, 64);
  const xff = (req.headers.get("x-forwarded-for") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const pubIp = xff.find((ip) => !isPrivateIp(ip));
  return (pubIp || xff[0] || "unknown").slice(0, 64);
}
