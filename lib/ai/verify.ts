import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

/**
 * Who may post conversations: our shared secret in a header (VAPI's x-vapi-secret, or Authorization:
 * Bearer from n8n), or ElevenLabs' own signature over the body, at most 30 minutes old.
 */
export function isTrusted(headers: Headers, body: string, env: { secret?: string; elevenlabsSecret?: string }, now = Date.now()): boolean {
  const given = headers.get("x-vapi-secret") ?? headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (env.secret && given && same(given, env.secret)) return true;
  const signature = headers.get("elevenlabs-signature");
  if (!env.elevenlabsSecret || !signature) return false;
  const parts = signature.split(",").map((p) => p.trim());
  const t = parts.find((p) => p.startsWith("t="))?.slice(2) ?? "";
  if (!/^\d+$/.test(t) || Math.abs(now / 1000 - Number(t)) > 30 * 60) return false;
  const expected = `v0=${createHmac("sha256", env.elevenlabsSecret).update(`${t}.${body}`).digest("hex")}`;
  return parts.some((p) => p.startsWith("v0=") && same(p, expected));
}
