import type { Metadata } from "next";
import Link from "next/link";
import { aiBusinesses, conversationStats, listAgents, listConversations, parseAiFilters } from "@/lib/ai/data";
import { byChannel, byDay, byOutcome, tally } from "@/lib/ai/stats";
import { isDemo } from "@/lib/ai/store";
import { requireSection } from "@/lib/auth";
import { fmtDay } from "@/lib/dates";
import { fill } from "@/lib/i18n/config";
import { getI18n } from "@/lib/i18n";
import { DayChart } from "@/app/_ui/ai/day-chart";
import { ChannelTag, ConversationList, DemoNote, outcomeLabel } from "@/app/_ui/ai/parts";
import { Filters } from "@/app/_ui/filters";
import { EmptyState, PageHeader } from "@/app/_ui/ui";

const PERIODS = [7, 30, 90];

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.ai.title };
}

/** What waits for a person first, then what the agents did in the chosen period. */
export default async function AiOverview({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const viewer = await requireSection("ai");
  const { t, locale } = await getI18n();
  const isAdmin = viewer.role === "admin";
  const sp = await searchParams;
  const { businessId } = parseAiFilters(sp);
  const days = PERIODS.find((p) => String(p) === sp.days) ?? 30;
  const [agents, { rows, from, to }, open, businesses] = await Promise.all([listAgents(viewer), conversationStats(viewer, days, businessId), listConversations(viewer, { businessId, open: true }, 1, 6), aiBusinesses(viewer)]);

  const header = <PageHeader title={t.ai.title} intro={isAdmin ? t.ai.intro : t.ai.introClient} />;
  if (!agents)
    return (
      <>
        {header}
        <EmptyState text={t.ai.notReady} />
      </>
    );

  const total = tally(rows);
  const channels = byChannel(rows);
  const outcomes = byOutcome(rows);
  const names = new Map(businesses.map((b) => [b.id, b.name]));
  const withAgents = businesses.filter((b) => agents.some((a) => a.business_id === b.id));
  const query = (extra: string) => `?${businessId ? `business=${businessId}&` : ""}${extra}`;
  const tiles = [
    // Open conversations from any time: old ones still wait.
    { label: isAdmin ? t.ai.forClient : t.ai.forYou, hint: t.ai.forYouHint, n: open.total, href: `/ai/conversations${query("open=1")}`, hot: !isAdmin },
    { label: t.ai.conversations, n: total.total, href: `/ai/conversations${businessId ? `?business=${businessId}` : ""}` },
    { label: t.ai.booked, n: total.booked, href: `/ai/conversations${query("outcome=booked")}` },
  ];

  return (
    <>
      {header}
      <DemoNote show={isDemo()} t={t} />
      {isAdmin && withAgents.length > 1 && <Filters filters={[{ name: "business", label: t.common.business, allLabel: t.common.allBusinesses, options: withAgents.map((b) => ({ value: b.id, label: b.name })) }]} />}

      <section>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 className="flex items-center gap-3 font-display text-lg">
            {tiles[0].label}
            <span title={tiles[0].hint} className={`tabular grid h-8 min-w-8 place-items-center px-1.5 leading-none ${tiles[0].hot && open.total > 0 ? "bg-pink" : "bg-sunk"}`}>
              {open.total}
            </span>
          </h2>
          {open.total > open.rows.length && (
            <Link href={tiles[0].href} className="inline-flex min-h-8 items-center text-[13px] font-semibold underline decoration-2 underline-offset-4">
              {t.ai.seeAll}
            </Link>
          )}
        </div>
        {open.rows.length === 0 ? <p className="border-t border-fg py-6 text-[15px] text-fg-muted">{t.ai.noOpen}</p> : <ConversationList rows={open.rows} t={t} locale={locale} client={!isAdmin} businesses={isAdmin && !businessId ? names : undefined} />}
      </section>

      <section className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5 border-t border-fg pt-5">
          <dl className="flex flex-wrap gap-x-12 gap-y-4">
            {tiles.slice(1).map((s) => (
              <div key={s.label} className="flex flex-col-reverse justify-end gap-2">
                <dt className="text-sm font-semibold text-fg-muted">{s.label}</dt>
                <dd className="tabular font-display text-stat">{s.n}</dd>
              </div>
            ))}
          </dl>
          <nav aria-label={t.ai.period} className="inline-flex border border-fg">
            {PERIODS.map((p) => (
              <Link key={p} href={`/ai${query(`days=${p}`)}`} scroll={false} aria-current={p === days ? "true" : undefined} className={`inline-flex h-10 items-center px-3 text-[13px] font-semibold ${p === days ? "bg-fg text-ground" : "hover:bg-sunk"}`}>
                {fill(t.ai.days, { n: p })}
              </Link>
            ))}
          </nav>
        </div>
        {total.total === 0 ? (
          <p className="mt-6 bg-sunk px-4 py-8 text-[15px] text-fg-muted">{t.ai.noConversations}</p>
        ) : (
          <>
            <h2 className="mt-10 mb-5 font-display text-lg">{t.ai.perDay}</h2>
            <DayChart days={byDay(rows, from, to)} label={fill(t.ai.perDayLabel, { from: fmtDay(from, locale), to: fmtDay(to, locale), n: total.total })} />
            <div className="mt-12 grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-2">
              <div>
                <h2 className="mb-3 font-display text-lg">{t.ai.channelsTitle}</h2>
                <table className="tabular w-full text-left text-sm">
                  <thead className="border-b border-fg text-[13px] text-fg-dim">
                    <tr>
                      <th className="py-2.5 font-semibold">{t.ai.filterChannel}</th>
                      <th className="py-2.5 text-right font-semibold">{t.ai.conversations}</th>
                      <th className="py-2.5 text-right font-semibold">{t.ai.booked}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line border-b border-line">
                    {channels.map((c) => (
                      <tr key={c.channel}>
                        <td className="py-3">
                          <ChannelTag channel={c.channel} t={t} />
                        </td>
                        <td className="py-3 text-right font-semibold">{c.tally.total}</td>
                        <td className="py-3 text-right font-semibold">{c.tally.booked}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <h2 className="mb-3 font-display text-lg">{t.ai.outcomesTitle}</h2>
                <ul className="tabular grid gap-3 border-t border-fg pt-3.5">
                  {outcomes.map((o) => (
                    <li key={o.outcome ?? ""} className="grid gap-1.5">
                      <span className="flex justify-between gap-4 text-sm">
                        <span>{outcomeLabel(o.outcome, t)}</span>
                        <span className="font-semibold">{o.n}</span>
                      </span>
                      <span aria-hidden className="block h-1.5 bg-sunk">
                        <span className="block h-full bg-fg" style={{ width: `${(o.n / outcomes[0].n) * 100}%` }} />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </>
        )}
      </section>
    </>
  );
}
