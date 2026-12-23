import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { parseIncoming, type Incoming } from "./ingest";
import { pageNumbers } from "./pages";
import { byDay, byOutcome } from "./stats";
import type { StatRow } from "./types";
import { isTrusted } from "./verify";

const ok = (input: unknown): Incoming => {
  const p = parseIncoming(input);
  if (p.kind !== "ok") throw new Error(JSON.stringify(p));
  return p.conversation;
};
const vapi = (fields: object, extra: object = {}) => ({
  message: {
    type: "end-of-call-report",
    startedAt: "2026-12-20T10:00:00.000Z",
    endedAt: "2026-12-20T10:01:30.000Z",
    call: { id: "call-1", type: "inboundPhoneCall", assistantId: "asst-1", customer: { number: "+48111222333" } },
    phoneNumber: { number: "+48999999999" },
    assistant: { id: "asst-1", model: { messages: [{ role: "system", content: "SECRET PROMPT" }] } },
    artifact: {
      recordingUrl: "https://storage.example.com/a.wav",
      messages: [
        { role: "system", message: "SECRET PROMPT" },
        { role: "bot", message: "Dzień dobry", secondsFromStart: 1.2 },
        { role: "user", message: "Chcę się umówić", secondsFromStart: 4 },
        { role: "tool_calls", message: "", toolCalls: [] },
      ],
      structuredOutputs: { "uuid-1": { result: { other: 1 } }, "uuid-2": { name: "x", result: fields } },
    },
    ...extra,
  },
});

describe("VAPI", () => {
  it("maps a report, without the prompt or tool turns", () => {
    const c = ok(vapi({ call_outcome: "Appointment Booked", first_name: "Kasia", call_summary: "Wizyta", appointment_date: "2026-12-22", appointment_time: "9:30" }));
    expect(c).toMatchObject({ agentExternalId: "asst-1", external_id: "call-1", direction: "inbound", duration_seconds: 90, customer_name: "Kasia", customer_contact: "+48111222333", outcome: "booked", appointment_date: "2026-12-22", appointment_time: "09:30", needs_reason: null });
    expect(c.messages.map((m) => m.role)).toEqual(["agent", "customer"]);
    expect(JSON.stringify(c)).not.toContain("SECRET");
  });
  it("finds what needs a person", () => {
    expect(ok(vapi({ call_outcome: "transferred", call_transfer_initiated: true, call_transfer_success: false })).needs_reason).toBe("transfer_failed");
    expect(ok(vapi({ call_outcome: "transferred", call_transfer_initiated: true, call_transfer_success: true })).needs_reason).toBeNull();
    expect(ok(vapi({ call_outcome: "incomplete", booking_opportunity: "yes" })).needs_reason).toBe("missed_booking");
    expect(ok(vapi({ call_outcome: "booked", booking_opportunity: true })).needs_reason).toBeNull();
    expect(ok(vapi({ call_outcome: "callback_requested" })).needs_reason).toBe("callback");
  });
  it("keeps an outcome it doesn't know, and drops a recording link that isn't https", () => {
    const c = ok(vapi({ call_outcome: "Order placed" }, { artifact: { recordingUrl: "javascript:alert(1)", structuredOutputs: { a: { result: { call_outcome: "Order placed" } } } } }));
    expect(c.outcome).toBe("order_placed");
    expect(c.recording_url).toBeNull();
  });
  it("ignores other messages and reports missing ids", () => {
    expect(parseIncoming({ message: { type: "status-update" } }).kind).toBe("ignored");
    expect(parseIncoming({ message: { type: "end-of-call-report" } }).kind).toBe("invalid");
  });
});

it("maps an ElevenLabs transcription", () => {
  const c = ok({
    type: "post_call_transcription",
    event_timestamp: 1766225000,
    data: {
      agent_id: "agent_1",
      conversation_id: "conv_1",
      transcript: [{ role: "agent", message: "Hej", time_in_call_secs: 0 }, { role: "user", message: "Cześć", time_in_call_secs: 3 }, { role: "agent", message: null, tool_calls: [] }],
      metadata: { start_time_unix_secs: 1766224800, call_duration_secs: 42, phone_call: { direction: "outbound", external_number: "+48500" } },
      analysis: { transcript_summary: "Krótka rozmowa", data_collection_results: { appointment_booked: { value: true } } },
    },
  });
  expect(c).toMatchObject({ provider: "elevenlabs", direction: "outbound", duration_seconds: 42, summary: "Krótka rozmowa", outcome: "booked", customer_contact: "+48500", started_at: "2025-12-20T10:00:00.000Z" });
  expect(c.messages).toHaveLength(2);
  expect(parseIncoming({ type: "post_call_audio", data: {} }).kind).toBe("ignored");
});

describe("our own format", () => {
  it("maps an SMS thread", () => {
    const c = ok({ agent: "salon-sms", id: 7, customer: { name: "Kasia", phone: "+48 600" }, messages: [{ from: "customer", text: "Hej", at: "2026-12-20T11:00:00+01:00" }, { from: "system", text: "x" }], needs_you: true });
    expect(c).toMatchObject({ external_id: "7", customer_name: "Kasia", customer_contact: "+48 600", started_at: "2026-12-20T10:00:00.000Z", needs_reason: "asked" });
    expect(c.messages).toHaveLength(1);
  });
  it("says what is missing, and survives nonsense", () => {
    for (const x of [null, [], "x", {}, { agent: "a" }, { message: "hi" }]) expect(parseIncoming(x).kind).toBe("invalid");
  });
});

describe("isTrusted", () => {
  const env = { secret: "s3cret", elevenlabsSecret: "wsec" };
  const now = 1_766_225_000_000;
  const sign = (t: number, body: string) => `t=${t},v0=${createHmac("sha256", "wsec").update(`${t}.${body}`).digest("hex")}`;
  const h = (o: Record<string, string>) => new Headers(o);
  it("accepts the shared secret in either header", () => {
    expect(isTrusted(h({ "x-vapi-secret": "s3cret" }), "", env)).toBe(true);
    expect(isTrusted(h({ authorization: "Bearer s3cret" }), "", env)).toBe(true);
    expect(isTrusted(h({ authorization: "Bearer nope" }), "", env)).toBe(false);
    expect(isTrusted(h({}), "", env)).toBe(false);
    expect(isTrusted(h({ "x-vapi-secret": "" }), "", { secret: "" })).toBe(false);
  });
  it("accepts a fresh ElevenLabs signature over this body only", () => {
    const t = now / 1000;
    expect(isTrusted(h({ "elevenlabs-signature": sign(t, "body") }), "body", env, now)).toBe(true);
    expect(isTrusted(h({ "elevenlabs-signature": sign(t, "body") }), "other", env, now)).toBe(false);
    expect(isTrusted(h({ "elevenlabs-signature": sign(t - 3600, "body") }), "body", env, now)).toBe(false);
  });
});

it("counts by Warsaw day, empty days included, and by outcome", () => {
  const row = (started_at: string, outcome: string | null): StatRow => ({ agent_id: "a", channel: "sms", started_at, duration_seconds: null, outcome, needs_reason: null, handled_at: null });
  const rows = [row("2026-12-20T23:30:00Z", "booked"), row("2026-12-19T10:00:00Z", "booked"), row("2026-12-19T11:00:00Z", null)];
  expect(byDay(rows, "2026-12-19", "2026-12-21").map((d) => d.value)).toEqual([2, 0, 1]);
  expect(byOutcome(rows)).toEqual([{ outcome: "booked", n: 2 }, { outcome: null, n: 1 }]);
});

it("numbers the pages with gaps, always with the current one", () => {
  expect(pageNumbers(2, 3)).toEqual([1, 2, 3]);
  expect(pageNumbers(1, 20)).toEqual([1, 2, 3, 4, 5, null, 20]);
  expect(pageNumbers(10, 20)).toEqual([1, null, 9, 10, 11, null, 20]);
  for (let p = 1; p <= 20; p++) expect(pageNumbers(p, 20)).toContain(p);
});
