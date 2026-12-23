import "server-only";
import type { Viewer } from "../auth";
import { addDays, today } from "../dates";
import { db } from "../supabase/admin";
import { DEMO_BUSINESSES } from "./demo";
import { isDemo, store, type ConversationQuery } from "./store";
import { isChannel, isOutcome, type Agent, type Conversation, type ConversationRow, type StatRow } from "./types";

/**
 * Every read of the AI section. Like lib/data.ts: each function takes the viewer and scopes the query
 * itself, so a client only ever gets their own business's agents and conversations.
 */

const UUID = /^[0-9a-f-]{36}$/i;
const scope = (viewer: Viewer, businessId?: string) => (viewer.role === "client" ? viewer.businessId! : businessId);

export type AiFilters = Pick<ConversationQuery, "businessId" | "agentId" | "channel" | "outcome" | "open">;
export function parseAiFilters(sp: Record<string, string | string[] | undefined>): AiFilters {
  const id = (k: string) => (typeof sp[k] === "string" && UUID.test(sp[k]) ? sp[k] : undefined);
  return {
    businessId: id("business"),
    agentId: id("agent"),
    channel: isChannel(sp.channel) ? sp.channel : undefined,
    outcome: isOutcome(sp.outcome) ? sp.outcome : undefined,
    open: sp.open === "1" || undefined,
  };
}

/** Null when migration 0003 hasn't been run, so a page can say so. */
export const listAgents = (viewer: Viewer, businessId?: string): Promise<Agent[] | null> => store().agents(scope(viewer, businessId));

export const PAGE_SIZE = 20;
export const listConversations = (viewer: Viewer, f: AiFilters, page = 1, limit = PAGE_SIZE): Promise<{ rows: ConversationRow[]; total: number }> =>
  store().conversations({ ...f, businessId: scope(viewer, f.businessId), offset: (page - 1) * limit, limit });

/** The last `days` Warsaw days, today included. A day of slack on the query, then cut to the exact day. */
export async function conversationStats(viewer: Viewer, days: number, businessId?: string): Promise<{ rows: StatRow[]; from: string; to: string }> {
  const to = today();
  const from = addDays(to, 1 - days);
  const rows = await store().stats(`${addDays(from, -1)}T00:00:00Z`, scope(viewer, businessId));
  return { rows: rows.filter((r) => today(new Date(r.started_at)) >= from), from, to };
}

export const lastConversationAt = (agent: Agent): Promise<string | null> => store().lastAt(agent.id);
export const openConversationCount = (viewer: Viewer): Promise<number> => store().openCount(scope(viewer));

export async function getConversation(viewer: Viewer, id: string): Promise<{ conversation: Conversation; agent: Agent | null } | null> {
  if (!UUID.test(id)) return null;
  const conversation = await store().conversation(id);
  if (!conversation || (viewer.role === "client" && conversation.business_id !== viewer.businessId)) return null;
  const agent = (await store().agents(conversation.business_id))?.find((a) => a.id === conversation.agent_id) ?? null;
  return { conversation, agent };
}

export type AiBusiness = { id: string; name: string; hasAi: boolean };
/** Businesses for the team's names and pickers. A client gets only their own. */
export async function aiBusinesses(viewer: Viewer): Promise<AiBusiness[]> {
  if (viewer.role === "client") return [{ id: viewer.businessId!, name: viewer.businessName ?? "", hasAi: true }];
  if (isDemo()) return DEMO_BUSINESSES;
  const { data } = await db().from("fgc_businesses").select("*").is("archived_at", null).order("name");
  return (data ?? []).map((b) => ({ id: b.id as string, name: b.name as string, hasAi: Boolean(b.has_ai) }));
}
