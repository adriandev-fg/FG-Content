import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { aiBusinesses, conversationStats, lastConversationAt, listAgents } from "@/lib/ai/data";
import { tally } from "@/lib/ai/stats";
import { isDemo } from "@/lib/ai/store";
import { requireSection } from "@/lib/auth";
import { fmtDateTime } from "@/lib/dates";
import { getI18n } from "@/lib/i18n";
import { AddAgentForm, AgentTools, HiddenNote } from "@/app/_ui/ai/forms";
import { ChannelTag, DemoNote } from "@/app/_ui/ai/parts";
import { EmptyState, PageHeader } from "@/app/_ui/ui";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.ai.agentsTitle };
}

const EXAMPLE = `{
  "agent": "salon-sms",
  "id": "thread-123",
  "started_at": "2027-01-04T10:15:00+01:00",
  "customer": { "name": "Kasia", "phone": "+48..." },
  "messages": [
    { "from": "customer", "text": "...", "at": "2027-01-04T10:15:00+01:00" },
    { "from": "agent", "text": "...", "at": "2027-01-04T10:15:20+01:00" }
  ],
  "summary": "...",
  "outcome": "booked",
  "appointment_date": "2027-01-09",
  "appointment_time": "11:15",
  "needs_you": false
}`;

/** Agents by business, each with its last 30 days. The team also adds and connects them here. */
export default async function AgentsPage() {
  const viewer = await requireSection("ai");
  const { t, locale } = await getI18n();
  const isAdmin = viewer.role === "admin";
  const [agents, { rows }, businesses] = await Promise.all([listAgents(viewer), conversationStats(viewer, 30), aiBusinesses(viewer)]);
  const last = new Map(await Promise.all((agents ?? []).map(async (a) => [a.id, await lastConversationAt(a)] as const)));
  const groups = businesses.map((b) => ({ ...b, agents: (agents ?? []).filter((a) => a.business_id === b.id) })).filter((g) => g.agents.length > 0);

  const list =
    groups.length === 0 ? (
      <EmptyState text={!agents ? t.ai.notReady : isAdmin ? t.ai.noAgents : t.ai.noAgentsClient} />
    ) : (
      <div className="grid grid-cols-1 gap-12">
        {groups.map((g) => (
          <section key={g.id}>
            {isAdmin && (
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 className="font-display text-lg">{g.name}</h2>
                {!g.hasAi && <HiddenNote businessId={g.id} />}
              </div>
            )}
            <ul className="divide-y divide-line border-t border-b border-t-fg border-b-line">
              {g.agents.map((a) => {
                const n = tally(rows.filter((r) => r.agent_id === a.id));
                const at = last.get(a.id);
                const state = a.paused_at ? "paused" : at ? "active" : "waiting";
                return (
                  <li key={a.id} className="grid gap-x-8 gap-y-4 py-5 sm:grid-cols-[minmax(0,1fr)_auto]">
                    <div className="grid min-w-0 content-start gap-1.5">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <Link href={`/ai/conversations?agent=${a.id}`} className="font-semibold underline-offset-4 hover:underline">
                          {a.name}
                        </Link>
                        <span className="text-fg-muted">
                          <ChannelTag channel={a.channel} t={t} />
                        </span>
                        <span className="inline-flex items-center gap-2 text-[13px] font-semibold">
                          <span aria-hidden className={`size-2.5 shrink-0 ${state === "active" ? "bg-good" : state === "paused" ? "bg-line-bright" : "bg-raised ring-1 ring-line-bright ring-inset"}`} />
                          {t.ai[state]}
                        </span>
                      </div>
                      {a.purpose && <p className="text-[15px] text-fg-muted">{a.purpose}</p>}
                      <p className="tabular text-[13px] text-fg-dim wrap-anywhere">
                        {at && `${t.ai.lastConversation}: ${fmtDateTime(at, locale)}`}
                        {at && isAdmin && " · "}
                        {isAdmin && `${t.ai.agentId}: ${a.external_id}`}
                      </p>
                      {isAdmin && <AgentTools id={a.id} name={a.name} paused={a.paused_at !== null} />}
                    </div>
                    <dl className="tabular flex gap-x-7">
                      {[
                        [t.ai.conversations, n.total],
                        [t.ai.booked, n.booked],
                        [isAdmin ? t.ai.forClient : t.ai.forYou, n.open],
                      ].map(([label, value]) => (
                        <div key={label} className="flex max-w-24 flex-col-reverse justify-end gap-1.5">
                          <dt className="text-[13px] leading-tight text-fg-dim">{label}</dt>
                          <dd className="font-display text-2xl leading-none">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    );

  const h = await headers();
  const host = h.get("host") ?? "";
  const address = `${h.get("x-forwarded-proto") ?? "https"}://${host}/api/ai/webhook`;
  return (
    <>
      <PageHeader title={t.ai.agentsTitle} intro={isAdmin ? t.ai.agentsIntro : t.ai.agentsIntroClient} />
      <DemoNote show={isDemo()} t={t} />
      {!isAdmin || !agents ? (
        list
      ) : (
        <div className="grid grid-cols-1 items-start gap-10 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid grid-cols-1 gap-12">
            {list}
            <details className="border-t border-fg pt-4">
              <summary className="w-fit cursor-pointer font-display text-lg">{t.ai.connect}</summary>
              <div className="mt-4 grid max-w-[68ch] grid-cols-1 gap-5 text-[15px]">
                <div className="grid gap-2">
                  <p>{t.ai.connectIntro}</p>
                  <code className="bg-sunk px-3 py-2 text-sm break-all">{address}</code>
                  <p className="text-fg-muted">{t.ai.connectSecret}</p>
                </div>
                {[
                  ["VAPI", t.ai.connectVapi],
                  ["ElevenLabs", t.ai.connectEleven],
                  [t.ai.connectOtherName, t.ai.connectOther],
                ].map(([name, text]) => (
                  <div key={name} className="grid gap-1">
                    <h3 className="font-bold">{name}</h3>
                    <p className="text-fg-muted">{text}</p>
                  </div>
                ))}
                <pre className="overflow-x-auto bg-sunk p-4 text-[13px] leading-relaxed">{EXAMPLE}</pre>
              </div>
            </details>
          </div>
          <section className="bg-sunk p-5 sm:p-6">
            <h2 className="mb-4 font-display text-lg">{t.ai.addAgent}</h2>
            <AddAgentForm businesses={businesses.map((b) => ({ id: b.id, name: b.name }))} />
          </section>
        </div>
      )}
    </>
  );
}
