import { isIsoDay } from "../dates";
import type { NeedsReason, Provider, Turn } from "./types";

/**
 * Turns what a provider sends after a conversation into one row. Three shapes come to the same address:
 * VAPI's end-of-call-report, ElevenLabs' post_call_transcription, and our own simple format for anything
 * built in n8n (SMS, email). Only the fields named here are kept: a VAPI report carries the agent's whole
 * prompt, which must never reach a table a client's page reads. Nothing here throws on odd input.
 */

export type Incoming = {
  provider: Provider;
  agentExternalId: string;
  external_id: string;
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
  messages: Turn[];
  recording_url: string | null;
};

export type Parsed = { kind: "ok"; conversation: Incoming } | { kind: "ignored" } | { kind: "invalid"; provider: Provider; error: string };

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Rec) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown, max = 500): string | null => {
  const s = typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "";
  return s === "" || /^(n\/a|null|unknown)$/i.test(s) ? null : s.slice(0, max);
};
const seconds = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null);
const bool = (v: unknown): boolean => v === true || v === 1 || (typeof v === "string" && /^(true|yes|1)$/i.test(v.trim()));
const iso = (v: unknown): string | null => {
  if (typeof v !== "string" && typeof v !== "number") return null;
  const d = new Date(v);
  return v === "" || Number.isNaN(d.getTime()) ? null : d.toISOString();
};
const httpsUrl = (v: unknown): string | null => {
  const s = str(v, 2000);
  return s && URL.canParse(s) && new URL(s).protocol === "https:" ? s : null;
};
const time = (v: unknown): string | null => {
  const m = str(v)?.match(/^(\d{1,2}):([0-5]\d)/);
  return m && Number(m[1]) < 24 ? `${m[1].padStart(2, "0")}:${m[2]}` : null;
};
const day = (v: unknown): string | null => (isIsoDay(v) ? v : null);

const ALIASES: Record<string, string> = { appointment_booked: "booked", canceled: "cancelled", handed_over: "transferred", callback: "callback_requested", info_given: "answered" };
export function normalizeOutcome(v: unknown): string | null {
  const s = str(v)?.toLowerCase().replace(/[\s-]+/g, "_").slice(0, 64);
  return s ? (ALIASES[s] ?? s) : null;
}

/** Fields an agent extracts from the talk (VAPI structured output, ElevenLabs data collection), same names. */
function extracted(f: Rec) {
  const booked = bool(f.appointment_booked);
  const outcome = normalizeOutcome(f.call_outcome ?? f.outcome) ?? (booked ? "booked" : null);
  const name = [str(f.first_name), str(f.last_name)].filter(Boolean).join(" ") || str(f.caller_name) || str(f.customer_name);
  let needs: NeedsReason | null = null;
  if (bool(f.call_transfer_initiated) && f.call_transfer_success !== undefined && f.call_transfer_success !== null && !bool(f.call_transfer_success)) needs = "transfer_failed";
  else if (outcome === "callback_requested" || outcome === "message_taken") needs = "callback";
  else if (bool(f.needs_you)) needs = "asked";
  else if (bool(f.booking_opportunity) && !booked && outcome !== "booked" && outcome !== "rescheduled") needs = "missed_booking";
  return {
    outcome,
    needs_reason: needs,
    customer_name: name || null,
    phone: str(f.phone),
    email: str(f.email),
    summary: str(f.call_summary ?? f.summary, 4000),
    appointment_date: day(f.appointment_date),
    appointment_time: time(f.appointment_time),
  };
}

const turn = (role: Turn["role"] | null, text: unknown, at: string | null, sec: number | null): Turn[] => {
  const s = str(text, 10_000);
  return role && s ? [{ role, text: s, at, sec }] : [];
};
const MAX_TURNS = 2000;

function vapi(msg: Rec): Parsed {
  if (msg.type !== "end-of-call-report") return { kind: "ignored" };
  const call = rec(msg.call);
  const artifact = rec(msg.artifact);
  const id = str(call.id, 200) ?? str(msg.callId, 200);
  const agent = str(rec(msg.assistant).id, 200) ?? str(call.assistantId, 200);
  if (!id || !agent) return { kind: "invalid", provider: "vapi", error: "The report has no call id or no assistant id." };

  // Keyed by output id, which changes when an assistant is rebuilt: take the one that looks like ours.
  const outputs = Object.values(rec(artifact.structuredOutputs)).map((o) => rec("result" in rec(o) ? rec(o).result : o));
  const analysis = rec(msg.analysis);
  const f = extracted(outputs.find((o) => "call_outcome" in o) ?? outputs[0] ?? rec(analysis.structuredData));
  const customer = { ...rec(call.customer), ...rec(msg.customer) };
  const started = iso(msg.startedAt) ?? iso(call.startedAt) ?? iso(call.createdAt) ?? iso(msg.timestamp) ?? new Date().toISOString();
  const ended = iso(msg.endedAt);
  return {
    kind: "ok",
    conversation: {
      provider: "vapi",
      agentExternalId: agent,
      external_id: id,
      direction: call.type === "outboundPhoneCall" ? "outbound" : "inbound",
      started_at: started,
      duration_seconds: seconds(msg.durationSeconds) ?? (ended ? seconds((Date.parse(ended) - Date.parse(started)) / 1000) : null),
      customer_name: f.customer_name ?? str(customer.name),
      // msg.phoneNumber is the agent's own number, so it is not used here. The line's number beats what a model heard.
      customer_contact: str(customer.number) ?? f.phone ?? f.email,
      subject: null,
      summary: f.summary ?? str(analysis.summary, 4000) ?? str(msg.summary, 4000),
      outcome: f.outcome,
      appointment_date: f.appointment_date,
      appointment_time: f.appointment_time,
      needs_reason: f.needs_reason,
      messages: list(artifact.messages ?? msg.messages)
        .map(rec)
        // system (the prompt) and tool turns are left out.
        .flatMap((m) => turn(m.role === "bot" || m.role === "assistant" ? "agent" : m.role === "user" ? "customer" : null, m.message, null, seconds(m.secondsFromStart)))
        .slice(0, MAX_TURNS),
      recording_url: httpsUrl(artifact.recordingUrl) ?? httpsUrl(rec(rec(artifact.recording).mono).combinedUrl) ?? httpsUrl(msg.recordingUrl),
    },
  };
}

function elevenlabs(body: Rec): Parsed {
  if (body.type !== "post_call_transcription") return { kind: "ignored" };
  const data = rec(body.data);
  const id = str(data.conversation_id, 200);
  const agent = str(data.agent_id, 200);
  if (!id || !agent) return { kind: "invalid", provider: "elevenlabs", error: "No conversation_id or no agent_id." };
  const meta = rec(data.metadata);
  const phone = rec(meta.phone_call);
  const analysis = rec(data.analysis);
  const collected = Object.fromEntries(Object.entries(rec(analysis.data_collection_results)).map(([k, v]) => [k, rec(v).value]));
  const f = extracted(collected);
  const startSecs = seconds(meta.start_time_unix_secs) ?? seconds(body.event_timestamp);
  return {
    kind: "ok",
    conversation: {
      provider: "elevenlabs",
      agentExternalId: agent,
      external_id: id,
      direction: phone.direction === "outbound" ? "outbound" : "inbound",
      started_at: startSecs ? new Date(startSecs * 1000).toISOString() : new Date().toISOString(),
      duration_seconds: seconds(meta.call_duration_secs),
      customer_name: f.customer_name,
      customer_contact: str(phone.external_number) ?? f.phone ?? f.email,
      subject: null,
      summary: f.summary ?? str(analysis.transcript_summary, 4000),
      outcome: f.outcome,
      appointment_date: f.appointment_date,
      appointment_time: f.appointment_time,
      needs_reason: f.needs_reason,
      messages: list(data.transcript)
        .map(rec)
        .flatMap((m) => turn(m.role === "agent" ? "agent" : m.role === "user" ? "customer" : null, m.message, null, seconds(m.time_in_call_secs)))
        .slice(0, MAX_TURNS),
      recording_url: null,
    },
  };
}

/** Our own format. The whole conversation every time: a later send with the same id replaces the earlier one. */
function simple(body: Rec): Parsed {
  const agent = str(body.agent, 200);
  const id = str(body.id, 200);
  if (!agent || !id) return { kind: "invalid", provider: "other", error: 'Send "agent" (the agent\'s ID from the panel) and "id" (your conversation id).' };
  const customer = rec(body.customer);
  const f = extracted({ ...body, customer_name: customer.name });
  const messages = list(body.messages)
    .map(rec)
    .flatMap((m) => turn(m.from === "agent" ? "agent" : m.from === "customer" ? "customer" : null, m.text, iso(m.at), null))
    .slice(0, MAX_TURNS);
  return {
    kind: "ok",
    conversation: {
      provider: "other",
      agentExternalId: agent,
      external_id: id,
      direction: body.direction === "outbound" ? "outbound" : "inbound",
      started_at: iso(body.started_at) ?? messages.find((m) => m.at)?.at ?? new Date().toISOString(),
      duration_seconds: seconds(body.duration_seconds),
      customer_name: f.customer_name,
      customer_contact: str(customer.phone) ?? str(customer.email),
      subject: str(body.subject),
      summary: f.summary,
      outcome: f.outcome,
      appointment_date: f.appointment_date,
      appointment_time: f.appointment_time,
      needs_reason: f.needs_reason,
      messages,
      recording_url: httpsUrl(body.recording_url),
    },
  };
}

export function parseIncoming(input: unknown): Parsed {
  const body = rec(input);
  if (typeof rec(body.message).type === "string") return vapi(rec(body.message));
  if (typeof body.type === "string" && "data" in body) return elevenlabs(body);
  return simple(body);
}
