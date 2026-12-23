import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { listContent } from "@/lib/data";
import { addDays, fmtDay, today } from "@/lib/dates";
import type { ContentRow } from "@/lib/content/types";
import { fill, type Locale } from "@/lib/i18n/config";
import type { Dict } from "@/lib/i18n/en";
import { getI18n } from "@/lib/i18n";
import { Icon } from "@/app/_ui/icons";
import { btn, FormatTag, Platforms, PageHeader, StatusBadge } from "@/app/_ui/ui";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.nav.overview };
}

/** What needs someone now, and what goes out next. */
export default async function Overview() {
  const viewer = await requireViewer();
  if (!viewer.sections.social) redirect(viewer.sections.ai ? "/ai" : "/account");
  const { t, locale } = await getI18n();
  const rows = await listContent(viewer);
  const isAdmin = viewer.role === "admin";
  const day = today();
  const in7 = addDays(day, 7);
  const in14 = addDays(day, 14);

  const byStatus = (s: ContentRow["status"]) => rows.filter((r) => r.status === s);
  const upcoming = rows.filter((r) => r.publish_on && r.publish_on >= day && r.publish_on <= in14 && r.status !== "published");
  const attention = isAdmin ? byStatus("changes_requested") : byStatus("in_review");

  const tiles = isAdmin
    ? [
        { label: t.overview.needsTeam, hint: t.overview.needsTeamHint, n: byStatus("changes_requested").length, href: "/content?status=changes_requested", hot: true },
        { label: t.overview.waitingClient, hint: t.overview.waitingClientHint, n: byStatus("in_review").length, href: "/content?status=in_review" },
        { label: t.overview.approved, hint: t.overview.approvedHint, n: byStatus("approved").length, href: "/content?status=approved" },
        { label: t.overview.thisWeek, hint: t.overview.thisWeekHint, n: upcoming.filter((r) => r.publish_on! <= in7).length, href: "/calendar" },
      ]
    : [
        { label: t.overview.waitingYou, hint: t.overview.waitingYouHint, n: byStatus("in_review").length, href: "/content?status=in_review", hot: true },
        { label: t.overview.approved, hint: t.overview.approvedHint, n: byStatus("approved").length, href: "/content?status=approved" },
        { label: t.overview.thisWeek, hint: t.overview.thisWeekHint, n: upcoming.filter((r) => r.publish_on! <= in7).length, href: "/calendar" },
      ];

  // Upcoming pieces by day: listContent sorts by date, so the days come out in order.
  const byDay = new Map<string, ContentRow[]>();
  for (const r of upcoming.slice(0, 12)) byDay.set(r.publish_on!, [...(byDay.get(r.publish_on!) ?? []), r]);
  const days = [...byDay];

  const firstName = (viewer.name || viewer.email.split("@")[0]).split(" ")[0];

  return (
    <>
      <PageHeader
        title={isAdmin ? t.overview.titleAdmin : fill(t.overview.titleClient, { name: firstName })}
        intro={isAdmin ? t.overview.introAdmin : t.overview.introClient}
        actions={
          isAdmin && (
            <Link href="/content/new" className={btn.primary}>
              <Icon name="plus" size={16} /> {t.overview.newContent}
            </Link>
          )
        }
      />

      {/* The counts as one line of links: a glance, not the main thing. Pink only when something waits for the viewer. */}
      <ul className="grid grid-cols-2 gap-x-6 border-y border-line sm:flex sm:flex-wrap sm:gap-x-10">
        {tiles.map((tile) => (
          <li key={tile.label}>
            <Link href={tile.href} title={tile.hint} className="group flex min-h-14 items-center gap-3">
              <span className={`tabular grid h-8 min-w-8 place-items-center px-1.5 font-display text-lg leading-none ${tile.hot && tile.n > 0 ? "bg-pink" : "bg-sunk"}`}>{tile.n}</span>
              <span className="text-sm font-semibold underline-offset-4 group-hover:underline">{tile.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <section className="mt-10">
        <h2 className="mb-3 font-display text-lg">{t.overview.attention}</h2>
        {attention.length === 0 ? (
          <p className="border-t border-fg py-6 text-[15px] text-fg-muted">{t.overview.noAttention}</p>
        ) : (
          <ul className="divide-y divide-line border-t border-b border-t-fg border-b-line">
            {attention.slice(0, 8).map((r) => (
              <Row key={r.id} row={r} t={t} locale={locale} isAdmin={isAdmin} action={t.overview.reviewNow} />
            ))}
          </ul>
        )}
      </section>

      <section className="mt-12">
        <h2 className="mb-3 font-display text-lg">{t.overview.upcoming}</h2>
        {days.length === 0 ? (
          <p className="border-t border-fg py-6 text-[15px] text-fg-muted">{t.overview.noUpcoming}</p>
        ) : (
          <ol className="divide-y divide-line border-t border-b border-t-fg border-b-line">
            {days.map(([d, items]) => (
              <li key={d} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-4 sm:grid-cols-[6rem_minmax(0,1fr)]">
                <div className="py-3.5">
                  <span className="tabular block font-display text-2xl leading-none sm:text-[1.75rem]">{fmtDay(d, locale, { day: "numeric" })}</span>
                  <span className="mt-1.5 block text-[13px] font-semibold text-fg-dim">{d === day ? t.calendar.today : `${fmtDay(d, locale, { weekday: "short" })}${d.slice(0, 7) === day.slice(0, 7) ? "" : ` ${fmtDay(d, locale, { month: "short" })}`}`}</span>
                </div>
                <ul className="min-w-0 divide-y divide-line">
                  {items.map((r) => (
                    <Row key={r.id} row={r} t={t} locale={locale} isAdmin={isAdmin} />
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}

/** One piece. The same columns in both lists, so formats, platforms and statuses line up down the page. */
function Row({ row, t, locale, isAdmin, action }: { row: ContentRow; t: Dict; locale: Locale; isAdmin: boolean; action?: string }) {
  const when = row.publish_on && `${fmtDay(row.publish_on, locale, { day: "numeric", month: "short" })}${row.publish_time ? `, ${row.publish_time}` : ""}`;
  return (
    <li>
      <Link href={`/content/${row.id}`} className="group flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-3.5 lg:grid lg:grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_7.5rem_11rem]">
        <span className="min-w-0 basis-full">
          <span className="block font-semibold underline-offset-4 group-hover:underline lg:truncate">{row.title}</span>
          {isAdmin && <span className="mt-0.5 block truncate text-[13px] text-fg-dim">{row.business_name}</span>}
        </span>
        <span className="flex items-center gap-3 text-[13px] text-fg-muted lg:contents">
          <FormatTag format={row.format} t={t} />
          <Platforms platforms={row.platforms} t={t} />
          <span className="tabular whitespace-nowrap">{action ? (when ?? t.common.noDate) : row.publish_time}</span>
        </span>
        <span className="flex items-center justify-end gap-3 lg:justify-between">
          {action ? (
            <span className="hidden items-center gap-1 text-[13px] font-semibold lg:inline-flex">
              {action} <Icon name="chevronR" size={14} />
            </span>
          ) : (
            <StatusBadge status={row.status} t={t} client={!isAdmin} />
          )}
          {row.open_comments > 0 && (
            <span className="tabular inline-flex items-center gap-1 text-[13px] font-semibold">
              <Icon name="chat" size={14} /> {row.open_comments}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}
