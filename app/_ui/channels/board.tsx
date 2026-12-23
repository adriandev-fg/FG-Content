import { growth, NETWORK_NAME, shownHandle, type Channel, type Stat } from "@/lib/channels/channels";
import { fmtDay } from "@/lib/dates";
import { fill, localeTag, type Locale } from "@/lib/i18n/config";
import type { Dict } from "@/lib/i18n/en";
import { Icon } from "../icons";
import { FollowerChart } from "./chart";
import { NetworkLogo } from "./network-logo";
import { ChannelTools } from "./forms";

export const fmtCount = (v: number | null, locale: Locale) => (v === null ? "-" : new Intl.NumberFormat(localeTag(locale)).format(v));

/** A change with its sign. No change is a plain 0; "-" means the history is still too short. */
export function Change({ value, locale }: { value: number | null; locale: Locale }) {
  if (value === null) return <span className="text-fg-dim">-</span>;
  const text = new Intl.NumberFormat(localeTag(locale), { signDisplay: "exceptZero" }).format(value);
  return <span className={value > 0 ? "text-good" : value < 0 ? "text-bad" : "text-fg-muted"}>{text}</span>;
}

/** One business's profiles: the number, how it changed, and the line behind it. `team` adds the tools. */
export function ChannelBoard({ rows, t, locale, team }: { rows: { channel: Channel; stats: Stat[] }[]; t: Dict; locale: Locale; team: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-x-10 gap-y-12 xl:grid-cols-2">
      {rows.map(({ channel: c, stats }) => {
        const name = `${NETWORK_NAME[c.network]} ${shownHandle(c)}`;
        const latest = { day: c.counted_on, followers: c.followers };
        const points = stats.filter((s) => s.followers !== null).map((s) => ({ day: s.day, value: s.followers! }));
        const problem = c.last_error ? t.profiles.problems[c.last_error] : null;
        return (
          <section key={c.id} className="grid content-start gap-5 border-t border-fg pt-4">
            <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <h2 className="flex items-center gap-2.5 font-display text-lg">
                <NetworkLogo network={c.network} size={24} />
                {NETWORK_NAME[c.network]}
              </h2>
              <a href={c.url} target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center gap-1.5 text-sm font-semibold break-all text-fg-muted underline-offset-4 hover:text-fg hover:underline">
                {shownHandle(c)} <Icon name="external" size={14} />
              </a>
            </header>
            <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
              <div>
                <p className="tabular font-display text-4xl leading-none">{fmtCount(c.followers, locale)}</p>
                <p className="mt-2 text-[13px] text-fg-dim">{c.network === "youtube" ? t.profiles.subscribers : t.profiles.followers}</p>
              </div>
              <dl className="tabular flex flex-wrap gap-x-6 gap-y-2 text-[15px] font-semibold">
                {[
                  { label: t.profiles.days7, node: <Change value={growth(latest, stats, 7)} locale={locale} /> },
                  { label: t.profiles.days30, node: <Change value={growth(latest, stats, 30)} locale={locale} /> },
                ].map((x) => (
                  <div key={x.label} className="flex flex-col-reverse justify-end gap-1">
                    <dt className="text-[13px] font-normal text-fg-dim">{x.label}</dt>
                    <dd>{x.node}</dd>
                  </div>
                ))}
              </dl>
            </div>
            {points.length > 1 ? (
              <FollowerChart points={points} label={fill(t.profiles.chartLabel, { name, from: fmtDay(points[0].day, locale), to: fmtDay(points[points.length - 1].day, locale) })} />
            ) : (
              <p className="bg-sunk px-4 py-6 text-sm text-fg-muted">{t.profiles.chartSoon}</p>
            )}
            <div className="grid gap-2">
              <p className="text-[13px] text-fg-dim">
                {c.counted_on ? fill(t.profiles.counted, { date: fmtDay(c.counted_on, locale) }) : t.profiles.never}
                {c.network === "youtube" && (c.followers ?? 0) >= 1000 && `. ${t.profiles.rounded}`}
              </p>
              {team && problem && <p className="text-sm text-fg-muted">{problem}</p>}
              {points.length > 1 && (
                <details>
                  <summary className="w-fit cursor-pointer py-1 text-[13px] font-semibold">{t.profiles.table}</summary>
                  <div className="mt-2 max-h-64 overflow-y-auto">
                    <table className="tabular w-full text-left text-[13px]">
                      <thead className="text-fg-dim">
                        <tr className="border-b border-line">
                          <th className="py-1.5 font-semibold">{t.profiles.day}</th>
                          <th className="py-1.5 text-right font-semibold">{t.profiles.followers}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {[...stats].reverse().map((s) => (
                          <tr key={s.day}>
                            <td className="py-1.5">{fmtDay(s.day, locale)}</td>
                            <td className="py-1.5 text-right font-semibold">{fmtCount(s.followers, locale)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}
              {team && <ChannelTools id={c.id} name={name} open={c.followers === null} />}
            </div>
          </section>
        );
      })}
    </div>
  );
}
