import { refreshChannels } from "@/lib/channels/refresh";

export const maxDuration = 300;

/** Once a day (vercel.json). Vercel sends CRON_SECRET; anyone else gets a 401. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  return Response.json(await refreshChannels());
}
