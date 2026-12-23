import { addDays, today } from "../dates";
import { CHANNELS, isOpen, type AgentChannel, type StatRow } from "./types";

export type Tally = { total: number; booked: number; open: number };

export function tally(rows: StatRow[]): Tally {
  return { total: rows.length, booked: rows.filter((r) => r.outcome === "booked").length, open: rows.filter(isOpen).length };
}

export const byChannel = (rows: StatRow[]): { channel: AgentChannel; tally: Tally }[] => CHANNELS.map((channel) => ({ channel, tally: tally(rows.filter((r) => r.channel === channel)) })).filter((c) => c.tally.total > 0);

/** Conversations per Warsaw day, the days without any included. */
export function byDay(rows: StatRow[], from: string, to: string): { day: string; value: number }[] {
  const counts = new Map<string, number>();
  for (const r of rows) {
    const d = today(new Date(r.started_at));
    counts.set(d, (counts.get(d) ?? 0) + 1);
  }
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push({ day: d, value: counts.get(d) ?? 0 });
  return days;
}

/** Outcomes from the most common; conversations without one count under null. */
export function byOutcome(rows: StatRow[]): { outcome: string | null; n: number }[] {
  const counts = new Map<string | null, number>();
  for (const r of rows) counts.set(r.outcome, (counts.get(r.outcome) ?? 0) + 1);
  return [...counts].map(([outcome, n]) => ({ outcome, n })).sort((a, b) => b.n - a.n);
}
