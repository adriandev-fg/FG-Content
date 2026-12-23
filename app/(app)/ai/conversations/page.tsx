import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { aiBusinesses, listAgents, listConversations, PAGE_SIZE, parseAiFilters } from "@/lib/ai/data";
import { isDemo } from "@/lib/ai/store";
import { CHANNELS, OUTCOMES } from "@/lib/ai/types";
import { requireSection } from "@/lib/auth";
import { fill } from "@/lib/i18n/config";
import { getI18n } from "@/lib/i18n";
import { ConversationList, DemoNote } from "@/app/_ui/ai/parts";
import { Pager } from "@/app/_ui/ai/pager";
import { Filters, type FilterDef } from "@/app/_ui/filters";
import { EmptyState, PageHeader } from "@/app/_ui/ui";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.ai.conversations };
}

export default async function ConversationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const viewer = await requireSection("ai");
  const { t, locale } = await getI18n();
  const isAdmin = viewer.role === "admin";
  const sp = await searchParams;
  const filters = parseAiFilters(sp);
  const page = Math.max(1, Math.min(10_000, Number.parseInt(String(sp.page ?? "1"), 10) || 1));
  const [agents, { rows, total }, businesses] = await Promise.all([listAgents(viewer), listConversations(viewer, filters, page), aiBusinesses(viewer)]);
  const at = (p: number) => {
    const q = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string" && e[0] !== "page"));
    if (p > 1) q.set("page", String(p));
    return `/ai/conversations${q.size ? `?${q}` : ""}`;
  };
  // A page past the end (an old link, or fewer rows since).
  if (rows.length === 0 && page > 1) redirect(at(1));

  const names = new Map(businesses.map((b) => [b.id, b.name]));
  const all = agents ?? [];
  const shownAgents = all.filter((a) => !filters.businessId || a.business_id === filters.businessId);
  const defs: FilterDef[] = [
    { name: "open", label: t.ai.filterOpen, allLabel: t.common.all, options: [{ value: "1", label: t.ai.openOnly }] },
    ...(isAdmin ? [{ name: "business", label: t.common.business, allLabel: t.common.allBusinesses, options: businesses.filter((b) => all.some((a) => a.business_id === b.id)).map((b) => ({ value: b.id, label: b.name })) }] : []),
    { name: "channel", label: t.ai.filterChannel, allLabel: t.common.all, options: CHANNELS.map((c) => ({ value: c, label: t.ai.channels[c] })) },
    { name: "agent", label: t.ai.filterAgent, allLabel: t.common.all, options: shownAgents.map((a) => ({ value: a.id, label: isAdmin && !filters.businessId ? `${a.name} · ${names.get(a.business_id) ?? ""}` : a.name })) },
    { name: "outcome", label: t.ai.filterOutcome, allLabel: t.common.all, options: OUTCOMES.map((o) => ({ value: o, label: t.ai.outcomes[o] })) },
  ];
  const pages = Math.ceil(total / PAGE_SIZE);

  return (
    <>
      <PageHeader title={t.ai.conversations} intro={isAdmin ? t.ai.listIntro : t.ai.listIntroClient} />
      <DemoNote show={isDemo()} t={t} />
      {agents && <Filters filters={defs} />}
      {rows.length === 0 ? (
        <EmptyState text={!agents ? t.ai.notReady : Object.values(filters).some(Boolean) ? t.content.emptyFiltered : t.ai.empty} />
      ) : (
        <>
          <ConversationList rows={rows} t={t} locale={locale} client={!isAdmin} businesses={isAdmin && !filters.businessId ? names : undefined} />
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <p className="tabular text-[13px] text-fg-dim">
              {fill(t.ai.count, { n: total })}
              {pages > 1 && ` · ${fill(t.ai.pageOf, { page, pages })}`}
            </p>
            <Pager page={page} pages={pages} href={at} t={t} />
          </div>
        </>
      )}
    </>
  );
}
