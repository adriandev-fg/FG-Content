/**
 * The made-up salon and garage from lib/ai/demo.ts, in the database: two businesses named "(demo)" that
 * only have the AI section, their agents and 90 days of conversations. Safe to re-run: it replaces them.
 *   npm run seed:ai-demo
 * Remove everything (a login of these businesses loses its access too): npm run seed:ai-demo -- --remove
 */
import { createClient } from "@supabase/supabase-js";
import { build, DEMO_BUSINESSES } from "../lib/ai/demo";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error("Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env");
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const check = ({ error }: { error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
};

// Only ever these two fixed ids. Agents and conversations go with a business; so do its logins' profiles,
// which is why a re-run keeps the businesses and replaces what is under them.
const ids = DEMO_BUSINESSES.map((b) => b.id);
if (process.argv.includes("--remove")) {
  check(await db.from("fgc_businesses").delete().in("id", ids));
  console.log("Removed the AI demo businesses with their agents and conversations.");
} else {
  const { agents, conversations } = build();
  check(await db.from("fgc_businesses").upsert(DEMO_BUSINESSES.map((b) => ({ id: b.id, name: b.name, has_social: false, has_ai: true }))));
  check(await db.from("fgc_ai_agents").delete().in("business_id", ids));
  check(await db.from("fgc_ai_agents").insert(agents));
  for (let i = 0; i < conversations.length; i += 200) check(await db.from("fgc_ai_conversations").insert(conversations.slice(i, i + 200)));
  console.log(`${DEMO_BUSINESSES.map((b) => b.name).join(", ")}: ${agents.length} agents, ${conversations.length} conversations.`);
}
