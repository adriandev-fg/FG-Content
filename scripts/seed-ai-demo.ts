/**
 * The made-up salon and garage from lib/ai/demo.ts, in the database: two businesses named "(demo)" with
 * their agents and 90 days of conversations. The salon also has the social media section, with content,
 * comments and follower counts; the garage has only AI. Safe to re-run: it replaces everything in them.
 *   npm run seed:ai-demo
 * Remove everything (a login of these businesses loses its access too): npm run seed:ai-demo -- --remove
 */
import { createClient } from "@supabase/supabase-js";
import { build, DEMO_BUSINESSES } from "../lib/ai/demo";
import { buildAnchor } from "../lib/content/anchor";
import { addDays, today } from "../lib/dates";
import { doc } from "./demo-doc";
import { SALON_CHANNELS, SALON_CONTENT } from "./demo-salon-social";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error("Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env");
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const check = ({ error }: { error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
};

// Only ever these two fixed ids. Agents and conversations go with a business; so do its logins' profiles,
// which is why a re-run keeps the businesses and replaces what is under them.
const [salon] = DEMO_BUSINESSES;
const ids = DEMO_BUSINESSES.map((b) => b.id);
if (process.argv.includes("--remove")) {
  check(await db.from("fgc_businesses").delete().in("id", ids));
  console.log("Removed the AI demo businesses with their agents and conversations.");
} else {
  const { agents, conversations } = build();
  check(await db.from("fgc_businesses").upsert(DEMO_BUSINESSES.map((b) => ({ id: b.id, name: b.name, has_social: b.id === salon.id, has_ai: true }))));
  check(await db.from("fgc_ai_agents").delete().in("business_id", ids));
  check(await db.from("fgc_ai_agents").insert(agents));
  for (let i = 0; i < conversations.length; i += 200) check(await db.from("fgc_ai_conversations").insert(conversations.slice(i, i + 200)));
  await seedSocial(salon.id);
  console.log(`${DEMO_BUSINESSES.map((b) => b.name).join(", ")}: ${agents.length} agents, ${conversations.length} conversations, ${SALON_CONTENT.length} pieces of content.`);
}

async function seedSocial(businessId: string) {
  const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
  const now = today();
  const { data: people } = await db.from("fgc_profiles").select("user_id, role, business_id").order("created_at");
  const team = people?.find((p) => p.role === "admin")?.user_id ?? null;
  const client = people?.find((p) => p.business_id === businessId)?.user_id ?? null;

  check(await db.from("fgc_content").delete().eq("business_id", businessId));
  for (const { comments = [], blocks, date, time, ...item } of SALON_CONTENT) {
    const text = doc(blocks);
    const done = item.status === "approved" || item.status === "published";
    const { data: row, error } = await db
      .from("fgc_content")
      .insert({
        ...item,
        ...text,
        business_id: businessId,
        publish_on: date === null ? null : addDays(now, date),
        publish_time: time ?? null,
        published_url: item.status === "published" ? "https://example.com/" : "",
        status_changed_at: ago(24),
        approved_at: done ? ago(30) : null,
        approved_by_kind: done ? "client" : null,
        approved_by_name: done ? "Salon Miodowa" : "",
        created_by: team,
        created_at: ago(96),
        updated_at: ago(48),
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    for (const c of comments) {
      const at = c.quote ? text.body_text.indexOf(c.quote) : -1;
      if (c.quote && at < 0) throw new Error(`Quote not in text: ${c.quote}`);
      const anchor = c.quote ? buildAnchor(text.body_text, at, at + c.quote.length) : null;
      const base = { content_id: row.id, business_id: businessId };
      const { data: thread, error: e } = await db
        .from("fgc_comments")
        .insert({ ...base, author_id: client, author_kind: "client", author_name: "Salon Miodowa", body: c.body, quote: anchor?.quote, prefix: anchor?.prefix, suffix: anchor?.suffix, anchor_from: anchor?.from, anchor_to: anchor?.to, resolved_at: c.resolved ? ago(c.hoursAgo - 2) : null, created_at: ago(c.hoursAgo) })
        .select("id")
        .single();
      if (e) throw new Error(e.message);
      for (const body of c.replies ?? []) check(await db.from("fgc_comments").insert({ ...base, parent_id: thread.id, author_id: team, author_kind: "team", author_name: "Bravio", body, created_at: ago(c.hoursAgo - 1) }));
    }
  }

  // lib/channels/refresh.ts skips these businesses, so the made-up profiles are never looked up (or paid for).
  check(await db.from("fgc_channels").delete().eq("business_id", businessId));
  for (const { perDay, ...c } of SALON_CHANNELS) {
    const { data: channel, error } = await db.from("fgc_channels").insert({ ...c, business_id: businessId, url: "https://example.com/", counted_on: now }).select("id").single();
    if (error) throw new Error(error.message);
    const stats = Array.from({ length: 60 }, (_, back) => ({ channel_id: channel.id, day: addDays(now, -back), followers: Math.round(c.followers - back * perDay + (back ? Math.sin(back * 1.7) * perDay : 0)), source: "manual" }));
    check(await db.from("fgc_channel_stats").insert(stats));
  }
}
