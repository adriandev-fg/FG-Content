import { afterEach, describe, expect, it, vi } from "vitest";
import { axisTicks, growth, NETWORKS, parseCount, parseProfileUrl, type Stat } from "./channels";
import { readFollowers } from "./fetch";

describe("parseProfileUrl", () => {
  it("knows each network", () => {
    expect(parseProfileUrl("https://www.instagram.com/Bravio.pl/?hl=pl")).toEqual({ network: "instagram", handle: "bravio.pl", url: "https://www.instagram.com/bravio.pl/" });
    expect(parseProfileUrl("tiktok.com/@Bravio_pl?lang=pl")).toMatchObject({ network: "tiktok", handle: "bravio_pl" });
    expect(parseProfileUrl("https://youtube.com/@Bravio/videos")).toMatchObject({ network: "youtube", handle: "@bravio" });
    expect(parseProfileUrl("https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv")).toMatchObject({ handle: "UCabcdefghijklmnopqrstuv" });
    expect(parseProfileUrl("https://m.facebook.com/bravio.agencja")).toMatchObject({ network: "facebook", handle: "bravio.agencja" });
    expect(parseProfileUrl("https://www.facebook.com/profile.php?id=6155")).toMatchObject({ network: "facebook", handle: "6155" });
  });
  it("refuses posts, other sites and look-alikes", () => {
    for (const v of ["", "https://www.instagram.com/p/abc/", "https://www.instagram.com/reel/abc", "https://www.tiktok.com/", "https://youtube.com/watch?v=1", "https://example.com/@x", "https://instagram.com.evil.com/x", "https://www.facebook.com/groups/1", "https://www.instagram.com/a){id}", "https://youtube.com/%E0%A4%A"]) expect(parseProfileUrl(v)).toBeNull();
  });
});

const stat = (day: string, followers: number | null): Stat => ({ channel_id: "a", day, followers });

describe("growth", () => {
  const stats = [stat("2026-12-01", 100), stat("2026-12-14", 120), stat("2026-12-22", 150)];
  it("compares with the last count on or before that day", () => {
    expect(growth({ day: "2026-12-22", followers: 150 }, stats, 7)).toBe(30);
    expect(growth({ day: "2026-12-22", followers: 150 }, stats, 21)).toBe(50);
  });
  it("says nothing when the history is too short", () => {
    expect(growth({ day: "2026-12-22", followers: 150 }, stats, 30)).toBeNull();
    expect(growth({ day: null, followers: null }, [], 7)).toBeNull();
  });
});

it("reads typed counts", () => {
  expect(parseCount("12 345")).toBe(12345);
  expect(parseCount("0")).toBe(0);
  for (const v of ["", "abc", "-5", "1e5"]) expect(parseCount(v)).toBeNull();
});

it("makes round axis values that cover the data", () => {
  for (const [a, b] of [[100, 100], [0, 0], [98, 1530], [12300, 12400], [1_000_000, 1_000_003]]) {
    const ticks = axisTicks(a, b);
    expect(ticks[0]).toBeLessThanOrEqual(a);
    expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(b);
    expect(ticks.length).toBeLessThanOrEqual(6);
    expect(ticks.every(Number.isInteger)).toBe(true);
  }
});

describe("readFollowers", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  const mock = (body: unknown, ok = true) => {
    const f = vi.fn(async (_url: string, _init?: RequestInit) => ({ ok, json: async () => body }));
    vi.stubGlobal("fetch", f);
    return f;
  };
  const target = (id: string, url: string) => ({ id, ...parseProfileUrl(url)! });
  it("never starts a run without profiles or without a token", async () => {
    const f = mock([]);
    vi.stubEnv("APIFY_API_TOKEN", "x");
    for (const n of NETWORKS) expect((await readFollowers(n, [])).size).toBe(0);
    vi.stubEnv("APIFY_API_TOKEN", "");
    expect((await readFollowers("youtube", [target("1", "youtube.com/@abc")])).get("1")).toEqual({ error: "not_configured" });
    expect(f).not.toHaveBeenCalled();
  });
  it("reads all profiles of a network in one run, with a cap on its cost", async () => {
    vi.stubEnv("APIFY_API_TOKEN", "x");
    const f = mock([{ input: "aa", authorMeta: { name: "aa", fans: 0 } }, { input: "bb", errorCode: "PROFILE_PRIVATE" }]);
    const r = await readFollowers("tiktok", [target("1", "tiktok.com/@aa"), target("2", "tiktok.com/@bb"), target("3", "tiktok.com/@cc"), target("4", "tiktok.com/@AA")]);
    expect(f).toHaveBeenCalledTimes(1);
    expect(String(f.mock.calls[0][0])).toContain("maxTotalChargeUsd=0.034");
    expect(JSON.parse(String(f.mock.calls[0][1]?.body)).profiles).toEqual(["aa", "bb", "cc"]);
    expect(r.get("1")).toEqual({ followers: 0 });
    expect(r.get("2")).toEqual({ error: "private" });
    expect(r.get("3")).toEqual({ error: "failed" });
    expect(r.get("4")).toEqual({ followers: 0 });
  });
  // Shapes as the actors really answer (checked December 2026).
  it("reads Instagram, YouTube and Facebook", async () => {
    vi.stubEnv("APIFY_API_TOKEN", "x");
    mock([{ inputUrl: "https://www.instagram.com/nasa", username: "nasa", followersCount: 963 }]);
    expect((await readFollowers("instagram", [target("1", "instagram.com/NASA")])).get("1")).toEqual({ followers: 963 });
    mock([
      { inputChannelUrl: "https://www.youtube.com/@Apify", channelUrl: "https://www.youtube.com/channel/UCTgwcoeGGKmZ3zzCXN2qo_A", channelId: "UCTgwcoeGGKmZ3zzCXN2qo_A", numberOfSubscribers: 8390 },
      { url: "https://www.youtube.com/@somechannel", input: "somechannel", error: "CHANNEL_DOES_NOT_EXIST" },
    ]);
    const yt = await readFollowers("youtube", [target("1", "youtube.com/@apify"), target("2", "youtube.com/@somechannel"), target("3", "youtube.com/channel/UCTgwcoeGGKmZ3zzCXN2qo_A")]);
    expect([...yt.values()]).toEqual([{ followers: 8390 }, { error: "not_found" }, { followers: 8390 }]);
    mock([{ facebookUrl: "https://www.facebook.com/SomePage", pageId: "100077736131324", followers: 514 }]);
    const fb = await readFollowers("facebook", [target("1", "facebook.com/somepage"), target("2", "https://www.facebook.com/profile.php?id=100077736131324")]);
    expect([...fb.values()]).toEqual([{ followers: 514 }, { followers: 514 }]);
  });
  it("marks every profile as failed when Apify refuses", async () => {
    vi.stubEnv("APIFY_API_TOKEN", "x");
    vi.spyOn(console, "error").mockImplementation(() => {});
    mock({ error: {} }, false);
    expect((await readFollowers("facebook", [target("1", "facebook.com/somepage")])).get("1")).toEqual({ error: "failed" });
  });
});
