import "server-only";
import { DEMO_BUSINESSES } from "@/lib/ai/demo";
import { db } from "@/lib/supabase/admin";
import { today } from "@/lib/dates";
import { NETWORKS, type Channel } from "./channels";
import { readFollowers } from "./fetch";

/** Saves today's count: a row in the history, and the latest number on the profile itself. */
export async function saveCount(channelId: string, followers: number, source: "auto" | "manual"): Promise<boolean> {
  const day = today();
  const { error } = await db().from("fgc_channel_stats").upsert({ channel_id: channelId, day, followers, source }, { onConflict: "channel_id,day" });
  if (error) return false;
  const { error: e2 } = await db().from("fgc_channels").update({ followers, counted_on: day }).eq("id", channelId);
  return !e2;
}

/**
 * Checks profiles (all, or the one just added) of businesses that aren't archived or made up. Every check costs
 * money, so a profile already checked today is skipped, also when the cron fires twice. A failed check
 * keeps the last known number and notes why.
 */
export async function refreshChannels(channelId?: string): Promise<{ updated: number; failed: number }> {
  let q = db().from("fgc_channels").select("id, network, handle, url, checked_at, fgc_businesses!inner(archived_at)").is("fgc_businesses.archived_at", null).not("business_id", "in", `(${DEMO_BUSINESSES.map((b) => b.id).join(",")})`);
  if (channelId) q = q.eq("id", channelId);
  const { data, error } = await q;
  if (error) throw new Error(`refreshChannels: ${error.message}`);
  const channels = (data ?? []) as unknown as Pick<Channel, "id" | "network" | "handle" | "url" | "checked_at">[];
  const due = channels.filter((c) => !c.checked_at || today(new Date(c.checked_at)) !== today());
  let updated = 0;
  let failed = 0;
  await Promise.all(
    NETWORKS.map(async (network) => {
      for (const [id, r] of await readFollowers(network, due.filter((c) => c.network === network))) {
        const failure = "error" in r ? r.error : (await saveCount(id, r.followers, "auto")) ? null : "failed";
        if (failure) failed++;
        else updated++;
        // A missing token is not a check.
        await db().from("fgc_channels").update({ last_error: failure, ...(failure === "not_configured" ? {} : { checked_at: new Date().toISOString() }) }).eq("id", id);
      }
    }),
  );
  return { updated, failed };
}
