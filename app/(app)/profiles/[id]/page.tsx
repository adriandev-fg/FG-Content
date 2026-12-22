import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getBusiness, listChannels } from "@/lib/data";
import { addDays, today } from "@/lib/dates";
import { getI18n } from "@/lib/i18n";
import { ChannelBoard } from "@/app/_ui/channels/board";
import { AddChannelForm } from "@/app/_ui/channels/forms";
import { BackLink, EmptyState, PageHeader } from "@/app/_ui/ui";

export const maxDuration = 180;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  await requireAdmin();
  return { title: (await getBusiness((await params).id))?.name ?? (await getI18n()).t.profiles.title };
}

/** One business's profiles for the team: charts, counts by hand, adding and removing. */
export default async function BusinessProfilesPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireAdmin();
  const { t, locale } = await getI18n();
  const business = await getBusiness((await params).id);
  if (!business) notFound();
  const rows = await listChannels(viewer, { businessId: business.id, from: addDays(today(), -365) });
  return (
    <>
      <div className="mb-4">
        <BackLink href="/profiles">{t.profiles.title}</BackLink>
      </div>
      <PageHeader title={business.name} intro={t.profiles.intro} />
      {!rows ? (
        <EmptyState text={t.profiles.notReady} />
      ) : (
        <div className="grid grid-cols-1 gap-12">
          {rows.length === 0 ? <EmptyState text={t.profiles.empty} /> : <ChannelBoard rows={rows} t={t} locale={locale} team />}
          <section className="max-w-xl bg-sunk p-5 sm:p-6">
            <h2 className="mb-4 font-display text-lg">{t.profiles.add}</h2>
            <AddChannelForm businesses={[]} businessId={business.id} />
          </section>
        </div>
      )}
    </>
  );
}
