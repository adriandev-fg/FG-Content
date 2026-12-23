import type { Metadata } from "next";
import Link from "next/link";
import { requireSection } from "@/lib/auth";
import { growth, NETWORK_NAME, shownHandle } from "@/lib/channels/channels";
import { listBusinesses, listChannels } from "@/lib/data";
import { addDays, fmtDay, today } from "@/lib/dates";
import { getI18n } from "@/lib/i18n";
import { Change, ChannelBoard, fmtCount } from "@/app/_ui/channels/board";
import { AddChannelForm } from "@/app/_ui/channels/forms";
import { NetworkLogo } from "@/app/_ui/channels/network-logo";
import { EmptyState, PageHeader } from "@/app/_ui/ui";

/** Adding a profile waits for its first count (up to two and a half minutes at worst). */
export const maxDuration = 180;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.profiles.title };
}

/** Admin: every business's profiles in one table. Client: their own, with charts. */
export default async function ProfilesPage() {
  const viewer = await requireSection("social");
  const { t, locale } = await getI18n();
  const isAdmin = viewer.role === "admin";
  const now = today();
  const [rows, businesses] = await Promise.all([listChannels(viewer, { from: addDays(now, isAdmin ? -75 : -365) }), isAdmin ? listBusinesses() : Promise.resolve([])]);

  if (!isAdmin)
    return (
      <>
        <PageHeader title={t.profiles.title} intro={t.profiles.introClient} />
        {rows?.length ? <ChannelBoard rows={rows} t={t} locale={locale} team={false} /> : <EmptyState text={t.profiles.emptyClient} />}
      </>
    );
  if (!rows)
    return (
      <>
        <PageHeader title={t.profiles.title} intro={t.profiles.intro} />
        <EmptyState text={t.profiles.notReady} />
      </>
    );

  const groups = businesses.map((b) => ({ ...b, rows: rows.filter((r) => r.channel.business_id === b.id) })).filter((g) => g.rows.length > 0);
  return (
    <>
      <PageHeader title={t.profiles.title} intro={t.profiles.intro} />
      <div className="grid grid-cols-1 items-start gap-10 xl:grid-cols-[minmax(0,1fr)_340px]">
        {groups.length === 0 ? (
          <EmptyState text={t.profiles.empty} />
        ) : (
          <div className="grid grid-cols-1 gap-10">
            {groups.map((g) => (
              <section key={g.id}>
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
                  <h2 className="font-display text-lg">{g.name}</h2>
                  <Link href={`/profiles/${g.id}`} className="inline-flex min-h-8 items-center text-[13px] font-semibold underline decoration-2 underline-offset-4">
                    {t.profiles.details}
                  </Link>
                </div>
                <table className="tabular w-full table-fixed text-left text-sm">
                  <thead className="border-b border-fg text-[13px] text-fg-dim">
                    <tr>
                      <th className="py-2.5 font-semibold">{t.profiles.colProfile}</th>
                      <th className="w-24 py-2.5 text-right font-semibold sm:w-28">{t.profiles.followers}</th>
                      <th className="w-16 py-2.5 text-right font-semibold sm:w-20">{t.profiles.days7}</th>
                      <th className="hidden w-20 py-2.5 text-right font-semibold sm:table-cell">{t.profiles.days30}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line border-b border-line">
                    {g.rows.map(({ channel: c, stats }) => {
                      const latest = { day: c.counted_on, followers: c.followers };
                      return (
                        <tr key={c.id}>
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-3">
                              <NetworkLogo network={c.network} size={22} />
                              <div className="min-w-0">
                                <a href={c.url} target="_blank" rel="noreferrer" className="block truncate font-semibold underline-offset-4 hover:underline">
                                  {NETWORK_NAME[c.network]}
                                </a>
                                <span className="block truncate text-[13px] text-fg-dim">
                                  {shownHandle(c)}
                                  {c.counted_on && c.counted_on !== now && ` · ${fmtDay(c.counted_on, locale, { day: "numeric", month: "short" })}`}
                                </span>
                                {c.last_error && <span className="mt-1 block text-[13px] text-fg-muted">{t.profiles.problems[c.last_error]}</span>}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 text-right text-[15px] font-bold">{fmtCount(c.followers, locale)}</td>
                          <td className="py-3 text-right font-semibold">
                            <Change value={growth(latest, stats, 7)} locale={locale} />
                          </td>
                          <td className="hidden py-3 text-right font-semibold sm:table-cell">
                            <Change value={growth(latest, stats, 30)} locale={locale} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            ))}
          </div>
        )}
        <section className="bg-sunk p-5 sm:p-6">
          <h2 className="mb-4 font-display text-lg">{t.profiles.add}</h2>
          <AddChannelForm businesses={businesses.map((b) => ({ id: b.id, name: b.name }))} />
        </section>
      </div>
    </>
  );
}
