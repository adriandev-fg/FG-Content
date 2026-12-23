import "server-only";
import { db } from "../supabase/admin";
import { demoStore } from "./demo";
import type { Incoming } from "./ingest";
import type { Agent, AgentChannel, Conversation, ConversationRow, StatRow } from "./types";

/**
 * Where agents and conversations are kept. No access checks here: pages read through lib/ai/data.ts and
 * actions through app/actions/ai.ts, which check the viewer first. Two versions: the database, and made-up
 * data in memory for looking at the section locally (`npm run dev:demo`), which writes nothing anywhere.
 */

export type ConversationQuery = { businessId?: string; agentId?: string; channel?: AgentChannel; outcome?: string; open?: boolean; offset: number; limit: number };

export type Store = {
  /** Null when the tables don't exist yet (migration 0003 not run). */
  agents(businessId?: string): Promise<Agent[] | null>;
  addAgent(a: Pick<Agent, "business_id" | "name" | "channel" | "external_id" | "purpose">): Promise<"ok" | "exists" | "error">;
  pauseAgent(id: string, paused: boolean): Promise<boolean>;
  removeAgent(id: string): Promise<boolean>;
  conversations(q: ConversationQuery): Promise<{ rows: ConversationRow[]; total: number }>;
  stats(from: string, businessId?: string): Promise<StatRow[]>;
  /** The newest conversation of an agent, whenever it was. */
  lastAt(agentId: string): Promise<string | null>;
  openCount(businessId?: string): Promise<number>;
  conversation(id: string): Promise<Conversation | null>;
  setHandled(id: string, by: string | null): Promise<boolean>;
  save(c: Incoming): Promise<"ok" | "unknown_agent">;
};

export const isDemo = () => process.env.AI_DEMO === "1" && process.env.NODE_ENV !== "production";
export const store = (): Store => (isDemo() ? demoStore() : database);

const ROW = "id, agent_id, business_id, channel, direction, started_at, duration_seconds, customer_name, customer_contact, subject, summary, outcome, appointment_date, appointment_time, needs_reason, handled_at, handled_by_name";
const missingTable = (code: string | undefined) => code === "42P01" || code === "PGRST205";

/** A conversation someone took care of stays that way, unless the customer has written since. */
export const reopens = (before: { message_count: number }, now: Incoming) => now.messages.length > before.message_count;

const database: Store = {
  async agents(businessId) {
    let q = db().from("fgc_ai_agents").select("*").order("created_at");
    if (businessId) q = q.eq("business_id", businessId);
    const { data, error } = await q;
    if (missingTable(error?.code)) return null;
    if (error) throw new Error(`agents: ${error.message}`);
    return data as Agent[];
  },
  async addAgent(a) {
    const { error } = await db().from("fgc_ai_agents").insert(a);
    return !error ? "ok" : error.code === "23505" ? "exists" : "error";
  },
  async pauseAgent(id, paused) {
    const { error } = await db().from("fgc_ai_agents").update({ paused_at: paused ? new Date().toISOString() : null }).eq("id", id);
    return !error;
  },
  async removeAgent(id) {
    const { error } = await db().from("fgc_ai_agents").delete().eq("id", id);
    return !error;
  },
  async conversations(f) {
    let q = db().from("fgc_ai_conversations").select(ROW, { count: "exact" });
    if (f.businessId) q = q.eq("business_id", f.businessId);
    if (f.agentId) q = q.eq("agent_id", f.agentId);
    if (f.channel) q = q.eq("channel", f.channel);
    if (f.outcome) q = q.eq("outcome", f.outcome);
    if (f.open) q = q.not("needs_reason", "is", null).is("handled_at", null);
    const { data, count, error } = await q.order("started_at", { ascending: false }).order("id").range(f.offset, f.offset + f.limit - 1);
    // PGRST103: a page past the end.
    if (missingTable(error?.code) || error?.code === "PGRST103") return { rows: [], total: 0 };
    if (error) throw new Error(`conversations: ${error.message}`);
    return { rows: data as unknown as ConversationRow[], total: count ?? 0 };
  },
  async stats(from, businessId) {
    const out: StatRow[] = [];
    // Supabase returns at most 1000 rows a request.
    for (let at = 0; ; at += 1000) {
      let q = db().from("fgc_ai_conversations").select("agent_id, channel, started_at, duration_seconds, outcome, needs_reason, handled_at").gte("started_at", from);
      if (businessId) q = q.eq("business_id", businessId);
      const { data, error } = await q.order("started_at").order("id").range(at, at + 999);
      if (missingTable(error?.code)) return [];
      if (error) throw new Error(`stats: ${error.message}`);
      out.push(...(data as StatRow[]));
      if (data.length < 1000) return out;
    }
  },
  async lastAt(agentId) {
    const { data } = await db().from("fgc_ai_conversations").select("started_at").eq("agent_id", agentId).order("started_at", { ascending: false }).limit(1).maybeSingle<{ started_at: string }>();
    return data?.started_at ?? null;
  },
  async openCount(businessId) {
    let q = db().from("fgc_ai_conversations").select("id", { count: "exact", head: true }).not("needs_reason", "is", null).is("handled_at", null);
    if (businessId) q = q.eq("business_id", businessId);
    return (await q).count ?? 0;
  },
  async conversation(id) {
    const { data } = await db().from("fgc_ai_conversations").select("*").eq("id", id).maybeSingle<Conversation>();
    return data ?? null;
  },
  async setHandled(id, by) {
    const { error } = await db().from("fgc_ai_conversations").update({ handled_at: by === null ? null : new Date().toISOString(), handled_by_name: by ?? "" }).eq("id", id);
    return !error;
  },
  async save({ agentExternalId, ...c }) {
    const { data: agent, error: e1 } = await db().from("fgc_ai_agents").select("id, business_id, channel").eq("external_id", agentExternalId).maybeSingle<Pick<Agent, "id" | "business_id" | "channel">>();
    if (e1) throw new Error(`save: ${e1.message}`);
    if (!agent) return "unknown_agent";
    const { data: before, error: e2 } = await db().from("fgc_ai_conversations").select("message_count").eq("agent_id", agent.id).eq("external_id", c.external_id).maybeSingle<{ message_count: number }>();
    if (e2) throw new Error(`save: ${e2.message}`);
    const reopen = before && reopens(before, { ...c, agentExternalId }) ? { handled_at: null, handled_by_name: "" } : {};
    // The business and the channel come from the agent's row, never from what was sent.
    const { error } = await db()
      .from("fgc_ai_conversations")
      .upsert({ ...c, ...reopen, agent_id: agent.id, business_id: agent.business_id, channel: agent.channel, message_count: c.messages.length }, { onConflict: "agent_id,external_id" });
    if (error) throw new Error(`save: ${error.message}`);
    return "ok";
  },
};
