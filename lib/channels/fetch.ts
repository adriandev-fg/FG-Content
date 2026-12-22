import { parseProfileUrl, type Channel, type ChannelError, type Network } from "./channels";

/**
 * Reads follower counts through Apify, paid per profile checked (not per follower). One run per network
 * covers all its profiles. No profiles of a network: no run, no cost. No token: counts are typed in by hand.
 */
export type Reading = { followers: number } | { error: ChannelError };
type Target = Pick<Channel, "id" | "network" | "handle" | "url">;
type Item = Record<string, unknown>;

const env = (k: string) => process.env[k]?.trim() || undefined;
const startUrls = (targets: Target[]) => ({ startUrls: targets.map((t) => ({ url: t.url })) });
/** The YouTube channel: asked for no videos, the actor returns it as the item itself, else inside each video. */
const about = (i: Item) => (i.aboutChannelInfo ?? i) as Item;
const author = (i: Item) => (i.authorMeta ?? {}) as Item;

/**
 * `usd`: the price of one profile on Apify's free plan (December 2026), used only to cap what a run may
 * cost. `names`: where an item says whose it is, as a link or a bare name.
 */
const ACTORS: Record<Network, { actor: string; usd: number; input: (t: Target[]) => object; names: (i: Item) => unknown[]; followers: (i: Item) => unknown }> = {
  instagram: {
    actor: "apify~instagram-profile-scraper",
    usd: 0.0026,
    input: (t) => ({ usernames: t.map((x) => x.handle) }),
    names: (i) => [i.username, i.inputUrl, i.url],
    followers: (i) => i.followersCount,
  },
  tiktok: {
    actor: "clockworks~tiktok-profile-scraper",
    usd: 0.003,
    input: (t) => ({ profiles: t.map((x) => x.handle), resultsPerPage: 1, shouldDownloadVideos: false, shouldDownloadCovers: false, shouldDownloadSubtitles: false }),
    names: (i) => [i.input, author(i).name],
    followers: (i) => author(i).fans,
  },
  youtube: {
    actor: "streamers~youtube-channel-scraper",
    usd: 0.0013,
    // Zero videos: only the channel itself.
    input: (t) => ({ ...startUrls(t), maxResults: 0, maxResultsShorts: 0, maxResultStreams: 0 }),
    names: (i) => [i.input, i.url, about(i).inputChannelUrl, about(i).channelUrl],
    followers: (i) => about(i).numberOfSubscribers,
  },
  facebook: {
    actor: "apify~facebook-pages-scraper",
    usd: 0.012,
    input: startUrls,
    names: (i) => [i.facebookUrl, i.pageUrl, i.pageId, i.pageName, i.url],
    followers: (i) => i.followers,
  },
};

/** A link or a bare name from an item, in the form we store handles in. */
function handleOf(network: Network, name: unknown): string | null {
  const v = String(name ?? "").trim();
  if (!v) return null;
  if (!v.includes("/")) return (network === "youtube" ? "@" : "") + v.toLowerCase().replace(/^@/, "");
  const p = parseProfileUrl(v);
  return p?.network === network ? p.handle : null;
}

function problem(items: Item[]): ChannelError {
  const code = items.map((i) => `${i.errorCode ?? ""} ${i.error ?? ""}`).join(" ");
  return /PRIVATE/i.test(code) ? "private" : /NOT.?FOUND|NOT.?EXIST/i.test(code) ? "not_found" : "failed";
}

/** Follower counts of the given profiles of one network. No profiles: no request. */
export async function readFollowers(network: Network, targets: Target[]): Promise<Map<string, Reading>> {
  const all = (error: ChannelError) => new Map<string, Reading>(targets.map((t) => [t.id, { error }]));
  if (targets.length === 0) return new Map();
  const token = env("APIFY_API_TOKEN");
  if (!token) return all("not_configured");
  const a = ACTORS[network];
  const unique = [...new Map(targets.map((t) => [t.handle, t])).values()];
  const cap = (0.02 + unique.length * a.usd * 1.5).toFixed(3);
  let items: Item[];
  try {
    const res = await fetch(`https://api.apify.com/v2/acts/${a.actor}/run-sync-get-dataset-items?timeout=150&maxTotalChargeUsd=${cap}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(a.input(unique)),
      cache: "no-store",
      signal: AbortSignal.timeout(160_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    items = await res.json();
    if (!Array.isArray(items)) throw new Error("not a list");
  } catch (e) {
    console.error(`Apify ${a.actor}:`, e instanceof Error ? e.message : e);
    return all("failed");
  }
  return new Map(
    targets.map((t): [string, Reading] => {
      const own = items.filter((i) => a.names(i).some((n) => handleOf(network, n) === t.handle || (network === "youtube" && about(i).channelId === t.handle)));
      const count = own.map(a.followers).find((v) => typeof v === "number" && Number.isFinite(v)) as number | undefined;
      return [t.id, count === undefined ? { error: problem(own) } : { followers: count }];
    }),
  );
}
