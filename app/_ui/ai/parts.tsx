import Link from "next/link";
import { isOpen, type AgentChannel, type ConversationRow } from "@/lib/ai/types";
import { fmtDateTime } from "@/lib/dates";
import type { Locale } from "@/lib/i18n/config";
import type { Dict } from "@/lib/i18n/en";
import { Icon, type IconName } from "../icons";

const CHANNEL_ICON: Record<AgentChannel, IconName> = { voice: "phone", sms: "chat", email: "mail" };

export function ChannelTag({ channel, t }: { channel: AgentChannel; t: Dict }) {
  return (
    <span className="inline-flex items-center gap-1.5 align-middle text-[13px] font-semibold whitespace-nowrap">
      <Icon name={CHANNEL_ICON[channel]} size={15} />
      {t.ai.channels[channel]}
    </span>
  );
}

/** Our words for a known outcome; an agent's own word ("order_placed") as plain text. */
export function outcomeLabel(outcome: string | null, t: Dict): string {
  if (!outcome) return t.ai.noOutcome;
  if (Object.hasOwn(t.ai.outcomes, outcome)) return t.ai.outcomes[outcome];
  const words = outcome.replace(/_/g, " ");
  return words[0].toUpperCase() + words.slice(1);
}

/** What still waits for a person beats how the talk ended. */
export function ConversationStatus({ row, t, client }: { row: Pick<ConversationRow, "outcome" | "needs_reason" | "handled_at">; t: Dict; client: boolean }) {
  const open = isOpen(row);
  const dot = open ? "bg-pink ring-1 ring-fg ring-inset" : row.outcome === "booked" || row.outcome === "rescheduled" ? "bg-good" : "bg-raised ring-1 ring-line-bright ring-inset";
  return (
    <span className="inline-flex items-center gap-2 text-[13px] font-semibold">
      <span aria-hidden className={`size-2.5 shrink-0 ${dot}`} />
      {open ? (client ? t.ai.forYou : t.ai.forClient) : outcomeLabel(row.outcome, t)}
    </span>
  );
}

export function DemoNote({ show, t }: { show: boolean; t: Dict }) {
  return show ? <p className="mb-6 border-l-2 border-fg bg-sunk px-4 py-2.5 text-sm">{t.ai.demo}</p> : null;
}

/** Conversations, newest first. The same rows on the overview and in the full list. */
export function ConversationList({ rows, t, locale, client, businesses }: { rows: ConversationRow[]; t: Dict; locale: Locale; client: boolean; businesses?: Map<string, string> }) {
  return (
    <ul className="divide-y divide-line border-t border-b border-t-fg border-b-line">
      {rows.map((r) => (
        <li key={r.id}>
          <Link href={`/ai/conversations/${r.id}`} className="group grid gap-x-6 gap-y-1.5 py-3.5 lg:grid-cols-[13rem_minmax(0,1fr)_12rem_7.5rem] lg:items-baseline">
            <span className="flex min-w-0 items-baseline justify-between gap-3 lg:block">
              <span className="min-w-0">
                <span className="block truncate font-semibold underline-offset-4 group-hover:underline">{r.customer_name ?? r.customer_contact ?? t.ai.unknownCustomer}</span>
                {businesses && <span className="block truncate text-[13px] text-fg-dim">{businesses.get(r.business_id) ?? ""}</span>}
              </span>
              <span className="tabular shrink-0 text-[13px] text-fg-dim lg:hidden">{fmtDateTime(r.started_at, locale)}</span>
            </span>
            <span className="line-clamp-2 text-[15px] text-fg-muted">{r.summary ?? r.subject ?? t.ai.noSummary}</span>
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1 lg:grid">
              <ConversationStatus row={r} t={t} client={client} />
              <span className="text-fg-muted lg:hidden">
                <ChannelTag channel={r.channel} t={t} />
              </span>
            </span>
            <span className="hidden text-fg-muted lg:grid lg:justify-items-end lg:gap-1">
              <ChannelTag channel={r.channel} t={t} />
              <span className="tabular text-[13px] whitespace-nowrap text-fg-dim">{fmtDateTime(r.started_at, locale)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
