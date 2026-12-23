import { getConversation } from "@/lib/ai/data";
import { DEMO_RECORDING, demoRecording } from "@/lib/ai/demo";
import { getViewer } from "@/lib/auth";

const none = () => new Response("Not found", { status: 404 });

/**
 * The only way to a recording. The provider's link plays for anyone who has it, so pages never contain
 * it: this checks the viewer first. VAPI's file is a redirect; ElevenLabs has no link, only its API.
 */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer();
  if (!viewer?.sections.ai) return none();
  const found = await getConversation(viewer, (await params).id);
  if (!found) return none();
  const { conversation: c } = found;
  if (c.recording_url === DEMO_RECORDING) return new Response(new Uint8Array(demoRecording()), { headers: { "content-type": "audio/wav" } });
  if (c.recording_url) return new Response(null, { status: 302, headers: { location: c.recording_url, "cache-control": "private, no-store" } });

  const key = process.env.ELEVENLABS_API_KEY;
  if (c.provider !== "elevenlabs" || !key) return none();
  const audio = await fetch(`https://api.elevenlabs.io/v1/convai/conversations/${encodeURIComponent(c.external_id)}/audio`, { headers: { "xi-api-key": key } });
  if (!audio.ok || !audio.body) return none();
  return new Response(audio.body, { headers: { "content-type": audio.headers.get("content-type") ?? "audio/mpeg", "cache-control": "private, no-store" } });
}
