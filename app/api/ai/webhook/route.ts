import { parseIncoming } from "@/lib/ai/ingest";
import { store } from "@/lib/ai/store";
import { isTrusted } from "@/lib/ai/verify";

/**
 * Where agents' conversations come in: VAPI, ElevenLabs or our own format (lib/ai/ingest.ts).
 * VAPI and ElevenLabs get a 200 even for something we can't use, because sending it again wouldn't help
 * and ElevenLabs switches off a webhook that keeps failing; the reason goes to the log. Our own format
 * gets a real error, so it shows up in n8n. A failed save is a 500 for everyone: that one is worth a retry.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  const env = { secret: process.env.AI_WEBHOOK_SECRET, elevenlabsSecret: process.env.ELEVENLABS_WEBHOOK_SECRET };
  if (!isTrusted(request.headers, raw, env)) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false, error: "The body is not valid JSON." }, { status: 400 });
  }
  const parsed = parseIncoming(body);
  if (parsed.kind === "ignored") return Response.json({ ok: true, ignored: true });
  if (parsed.kind === "invalid") {
    console.error(`ai webhook (${parsed.provider}): ${parsed.error}`);
    return Response.json({ ok: false, error: parsed.error }, { status: parsed.provider === "other" ? 422 : 200 });
  }
  const { conversation: c } = parsed;
  try {
    if ((await store().save(c)) === "ok") return Response.json({ ok: true });
  } catch (e) {
    console.error(`ai webhook (${c.provider}, ${c.external_id}):`, e);
    return Response.json({ ok: false, error: "Could not save the conversation." }, { status: 500 });
  }
  console.error(`ai webhook (${c.provider}): no agent with ID ${c.agentExternalId}, conversation ${c.external_id} was not saved`);
  return Response.json({ ok: false, error: `No agent with ID ${c.agentExternalId} in the panel.` }, { status: c.provider === "other" ? 404 : 200 });
}
