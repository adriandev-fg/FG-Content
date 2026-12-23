import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { aiBusinesses, getConversation } from "@/lib/ai/data";
import { isDemo } from "@/lib/ai/store";
import { fmtLength, isOpen, type Turn } from "@/lib/ai/types";
import { requireSection } from "@/lib/auth";
import { fmtDateTime, fmtDay } from "@/lib/dates";
import { fill, type Locale } from "@/lib/i18n/config";
import { getI18n } from "@/lib/i18n";
import { HandledButton } from "@/app/_ui/ai/forms";
import { ChannelTag, ConversationStatus, DemoNote, outcomeLabel } from "@/app/_ui/ai/parts";
import { BackLink, PageHeader } from "@/app/_ui/ui";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.ai.conversation };
}

/** One conversation: what to do about it, the summary, the recording, then every word. */
export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireSection("ai");
  const { t, locale } = await getI18n();
  const found = await getConversation(viewer, (await params).id);
  if (!found) notFound();
  const { conversation: c, agent } = found;
  const isAdmin = viewer.role === "admin";
  const business = isAdmin ? (await aiBusinesses(viewer)).find((b) => b.id === c.business_id)?.name : null;
  // Only whether there is one: the link itself stays on the server.
  const hasRecording = Boolean(c.recording_url) || (c.provider === "elevenlabs" && c.channel === "voice" && Boolean(process.env.ELEVENLABS_API_KEY));
  const time = (m: Turn) => (m.sec !== null ? fmtLength(m.sec) : m.at ? fmtDateTime(m.at, locale) : null);

  const details: [string, ReactNode][] = [
    ...(business ? [[t.common.business, business] as [string, ReactNode]] : []),
    [t.ai.filterAgent, agent?.name ?? "-"],
    [t.ai.filterChannel, <ChannelTag key="c" channel={c.channel} t={t} />],
    [t.ai.colWhen, fmtDateTime(c.started_at, locale)],
    ...(c.customer_contact ? [[t.ai.contact, <Contact key="k" value={c.customer_contact} />] as [string, ReactNode]] : []),
    ...(c.duration_seconds !== null ? [[t.ai.length, fmtLength(c.duration_seconds)] as [string, ReactNode]] : []),
    ...(c.direction ? [[t.ai.direction, t.ai[c.direction]] as [string, ReactNode]] : []),
    [t.ai.colOutcome, outcomeLabel(c.outcome, t)],
    ...(c.appointment_date ? [[t.ai.appointment, visit(c.appointment_date, c.appointment_time, locale)] as [string, ReactNode]] : []),
  ];

  return (
    <>
      <div className="mb-4">
        <BackLink href="/ai/conversations">{t.ai.conversations}</BackLink>
      </div>
      <PageHeader title={c.customer_name ?? c.customer_contact ?? t.ai.unknownCustomer} intro={c.subject ?? undefined} actions={<ConversationStatus row={c} t={t} client={!isAdmin} />} />
      <DemoNote show={isDemo()} t={t} />
      <div className="grid grid-cols-1 items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid min-w-0 gap-10">
          {c.needs_reason && (
            <section className="grid gap-4 border-t border-fg pt-5">
              <p className="text-[15px] font-semibold">{t.ai.reasons[c.needs_reason]}</p>
              {c.handled_at && <p className="text-sm text-fg-muted">{fill(t.ai.handledBy, { name: c.handled_by_name, date: fmtDateTime(c.handled_at, locale) })}</p>}
              <HandledButton id={c.id} handled={!isOpen(c)} />
            </section>
          )}
          <section>
            <h2 className="mb-2 font-display text-lg">{t.ai.summary}</h2>
            <p className="max-w-[68ch] text-[17px] leading-relaxed whitespace-pre-line">{c.summary ?? t.ai.noSummary}</p>
          </section>
          {hasRecording && (
            <section>
              <h2 className="mb-3 font-display text-lg">{t.ai.recording}</h2>
              <audio controls preload="none" src={`/api/ai/recording/${c.id}`} aria-label={t.ai.recording} className="w-full max-w-[68ch]" />
            </section>
          )}
          <section>
            <h2 className="mb-3 font-display text-lg">{t.ai.transcript}</h2>
            {c.messages.length === 0 ? (
              <p className="border-t border-fg py-6 text-[15px] text-fg-muted">{t.ai.noTranscript}</p>
            ) : (
              <ol className="grid gap-5 border-t border-fg pt-5">
                {c.messages.map((m, i) => (
                  <li key={i} className={`grid max-w-[85%] gap-1.5 sm:max-w-[34rem] ${m.role === "agent" ? "justify-self-end" : "justify-self-start"}`}>
                    <p className="flex justify-between gap-4 text-[13px] text-fg-dim">
                      <span className="font-semibold text-fg">{m.role === "agent" ? t.ai.agentSays : t.ai.customerSays}</span>
                      <span className="tabular">{time(m)}</span>
                    </p>
                    <p className={`px-4 py-3 text-[15px] leading-relaxed whitespace-pre-line wrap-anywhere ${m.role === "agent" ? "bg-sunk" : "border border-line-bright"}`}>{m.text}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
        <aside className="order-first lg:order-none">
          <h2 className="mb-3 font-display text-lg">{t.ai.details}</h2>
          <dl className="tabular divide-y divide-line border-t border-b border-t-fg border-b-line text-sm">
            {details.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5">
                <dt className="shrink-0 text-fg-dim">{k}</dt>
                <dd className="min-w-0 text-right font-semibold wrap-anywhere">{v}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </>
  );
}

const visit = (day: string, time: string | null, locale: Locale) => `${fmtDay(day, locale, { weekday: "short", day: "numeric", month: "short" })}${time ? `, ${time}` : ""}`;

function Contact({ value }: { value: string }) {
  const href = value.includes("@") ? `mailto:${value}` : /^\+?[\d\s().-]{7,}$/.test(value) ? `tel:${value.replace(/[^\d+]/g, "")}` : null;
  return href ? (
    <a href={href} className="underline underline-offset-4">
      {value}
    </a>
  ) : (
    value
  );
}
