/** Social profiles ("channels" in code: fgc_profiles are the app's users). Pure, tested. */

export const NETWORKS = ["instagram", "tiktok", "youtube", "facebook"] as const;
export type Network = (typeof NETWORKS)[number];
export const NETWORK_NAME: Record<Network, string> = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", facebook: "Facebook" };

/** Why there is no fresh count. */
export const CHANNEL_ERRORS = ["not_configured", "not_found", "private", "failed"] as const;
export type ChannelError = (typeof CHANNEL_ERRORS)[number];

export type Channel = {
  id: string;
  business_id: string;
  network: Network;
  handle: string;
  url: string;
  followers: number | null;
  counted_on: string | null;
  checked_at: string | null;
  last_error: ChannelError | null;
};
export type Stat = { channel_id: string; day: string; followers: number | null };

/**
 * A pasted profile link as network + handle + clean address, or null. YouTube handles keep their kind:
 * "@name", "UC..." (channel id) or "user/name".
 */
export function parseProfileUrl(raw: unknown): { network: Network; handle: string; url: string } | null {
  let v = String(raw ?? "").trim();
  if (!v) return null;
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  let u: URL;
  let parts: string[];
  try {
    u = new URL(v);
    parts = u.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/^(www|m|web|pl-pl)\./, "");
  const first = parts[0] ?? "";
  if (host === "youtube.com") {
    if (/^@[\p{L}\p{N}._·-]{3,}$/u.test(first)) return { network: "youtube", handle: first.toLowerCase(), url: `https://www.youtube.com/${encodeURI(first)}` };
    if (first === "channel" && /^UC[\w-]{22}$/.test(parts[1] ?? "")) return { network: "youtube", handle: parts[1], url: `https://www.youtube.com/channel/${parts[1]}` };
    if (first === "user" && /^\w+$/.test(parts[1] ?? "")) return { network: "youtube", handle: `user/${parts[1].toLowerCase()}`, url: `https://www.youtube.com/user/${parts[1]}` };
    return null;
  }
  if (host === "tiktok.com") {
    if (!/^@[\w.]{2,}$/.test(first)) return null;
    const handle = first.slice(1).toLowerCase();
    return { network: "tiktok", handle, url: `https://www.tiktok.com/@${handle}` };
  }
  if (host === "instagram.com") {
    if (!/^[\w.]{1,30}$/.test(first) || ["p", "reel", "reels", "stories", "explore", "tv", "accounts"].includes(first)) return null;
    const handle = first.toLowerCase();
    return { network: "instagram", handle, url: `https://www.instagram.com/${handle}/` };
  }
  if (host === "facebook.com" || host === "fb.com") {
    if (first === "profile.php") {
      const id = u.searchParams.get("id") ?? "";
      return /^\d+$/.test(id) ? { network: "facebook", handle: id, url: `https://www.facebook.com/profile.php?id=${id}` } : null;
    }
    // New pages: /people/Name/123 and /p/Name-123.
    const id = first === "people" ? parts[2] : first === "p" ? parts[1]?.match(/(\d+)$/)?.[1] : undefined;
    if (id && /^\d+$/.test(id)) return { network: "facebook", handle: id, url: `https://www.facebook.com/profile.php?id=${id}` };
    if (!/^[\p{L}\p{N}.-]{3,}$/u.test(first) || ["people", "groups", "events", "watch", "share", "reel", "photo", "photo.php", "story.php", "permalink.php"].includes(first)) return null;
    return { network: "facebook", handle: first.toLowerCase(), url: `https://www.facebook.com/${encodeURIComponent(first)}` };
  }
  return null;
}

/** The handle as people write it. */
export function shownHandle(c: Pick<Channel, "network" | "handle">): string {
  if (c.handle.startsWith("@") || c.network === "facebook" || c.network === "youtube") return c.handle;
  return `@${c.handle}`;
}

/** A whole number typed by a person ("12 345", "12,345"), or null. */
export function parseCount(raw: unknown): number | null {
  const v = String(raw ?? "").replace(/[\s,.]/g, "");
  return /^\d{1,12}$/.test(v) ? Number(v) : null;
}

/**
 * Followers gained since `days` before the latest count. Null when the history doesn't reach that far
 * back: a change over three days must not be shown as a change over thirty.
 */
export function growth(latest: { day: string | null; followers: number | null }, stats: Stat[], days: number): number | null {
  if (!latest.day || latest.followers === null) return null;
  const d = new Date(`${latest.day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  const target = d.toISOString().slice(0, 10);
  let base: Stat | null = null;
  for (const s of stats) if (s.followers !== null && s.day <= target && (!base || s.day > base.day)) base = s;
  return base ? latest.followers - base.followers! : null;
}

/** Three to five round axis values around the data. Whole numbers only: nobody has half a follower. */
export function axisTicks(min: number, max: number): number[] {
  const span = Math.max(max - min, 1);
  const raw = span / 3;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw);
  const ticks: number[] = [];
  for (let v = Math.max(0, Math.floor(min / step) * step); ; v += step) {
    ticks.push(v);
    if (v >= max && ticks.length > 1) return ticks;
  }
}
