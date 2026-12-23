/** The AI section's words and rows. Pure: used by the server, the browser and the tests. */

export const CHANNELS = ["voice", "sms", "email"] as const;
export type AgentChannel = (typeof CHANNELS)[number];
export const isChannel = (v: unknown): v is AgentChannel => CHANNELS.includes(v as AgentChannel);

/** Outcomes with a translation. Agents may report others: they are kept and shown as they came. */
export const OUTCOMES = ["booked", "rescheduled", "cancelled", "answered", "interested", "callback_requested", "message_taken", "transferred", "not_interested", "incomplete", "no_answer", "voicemail"] as const;
export type Outcome = (typeof OUTCOMES)[number];
export const isOutcome = (v: unknown): v is Outcome => OUTCOMES.includes(v as Outcome);

/** Why a person has to step in. */
export const NEEDS = ["transfer_failed", "missed_booking", "callback", "asked"] as const;
export type NeedsReason = (typeof NEEDS)[number];

export type Provider = "vapi" | "elevenlabs" | "other";

export type Agent = {
  id: string;
  business_id: string;
  name: string;
  channel: AgentChannel;
  external_id: string;
  purpose: string;
  paused_at: string | null;
  created_at: string;
};

export type Turn = { role: "agent" | "customer"; text: string; at: string | null; sec: number | null };

/** A conversation without its messages, as lists and counts read it. */
export type ConversationRow = {
  id: string;
  agent_id: string;
  business_id: string;
  channel: AgentChannel;
  direction: "inbound" | "outbound" | null;
  started_at: string;
  duration_seconds: number | null;
  customer_name: string | null;
  customer_contact: string | null;
  subject: string | null;
  summary: string | null;
  outcome: string | null;
  appointment_date: string | null;
  appointment_time: string | null;
  needs_reason: NeedsReason | null;
  handled_at: string | null;
  handled_by_name: string;
};

export type Conversation = ConversationRow & { external_id: string; messages: Turn[]; message_count: number; recording_url: string | null; provider: Provider };

/** The few columns the counts need. */
export type StatRow = Pick<ConversationRow, "agent_id" | "channel" | "started_at" | "duration_seconds" | "outcome" | "needs_reason" | "handled_at">;

export const isOpen = (c: Pick<ConversationRow, "needs_reason" | "handled_at">) => c.needs_reason !== null && c.handled_at === null;

/** 95 -> "1:35". */
export const fmtLength = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds) % 60).padStart(2, "0")}`;
