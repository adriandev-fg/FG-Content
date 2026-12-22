import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n";
import { currentUserId } from "@/lib/auth";
import { LanguageSwitch } from "@/app/_ui/language-switch";
import { Wordmark } from "@/app/_ui/logo";
import { LoginForm } from "./login-form";
import { signOut } from "@/app/actions/session";
import { btn } from "@/app/_ui/ui";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.login.title };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; denied?: string }> }) {
  const { t } = await getI18n();
  const sp = await searchParams;
  const denied = sp.denied === "1" && Boolean(await currentUserId());

  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* The poster from the Bravio website: red field, big logo, pink band. On phones only a red bar with the logo. */}
      <section className="on-brand hidden flex-col justify-between gap-10 border-b-[48px] border-pink bg-brand p-10 text-raised lg:flex xl:p-14">
        <p className="font-display max-w-xl text-[clamp(2rem,3.1vw,3.25rem)] leading-[1.04] text-balance">{t.login.intro}</p>
        <div className="@container grid gap-10">
          <ol className="border-b border-raised text-[17px] font-semibold">
            {[t.comments.guide1, t.comments.guide2, t.comments.guide3].map((s, i) => (
              <li key={s} className="flex gap-4 border-t border-raised py-3.5">
                <span className="tabular">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
          <Wordmark className="-ml-[0.05em] text-[20.4cqw]" />
        </div>
      </section>

      <section className="flex flex-col">
        <div className="on-brand flex h-16 items-center justify-between border-b-[12px] border-pink bg-brand px-5 text-raised box-content sm:px-10 lg:hidden">
          <span className="flex items-baseline gap-2">
            <Wordmark className="text-[1.75rem]" />
            <span className="text-base font-bold">{t.brand}</span>
          </span>
          <LanguageSwitch tone="brand" />
        </div>
        <div className="hidden justify-end px-10 pt-6 lg:flex">
          <LanguageSwitch />
        </div>
        <div className="mx-auto grid w-full max-w-md flex-1 content-center gap-8 px-5 py-12">
          <div>
            <p className="mb-2 hidden text-[17px] font-bold lg:block">{t.meta.title}</p>
            <h1 className="font-display text-page">{t.login.title}</h1>
            <p className="mt-2 text-[15px] text-fg-muted lg:hidden">{t.login.intro}</p>
          </div>
          {denied ? (
            <div className="grid gap-4">
              <p role="alert" className="border-l-4 border-bad bg-bad-soft px-3 py-2 text-sm text-bad">
                {t.login.noAccess}
              </p>
              <form action={signOut}>
                <button className={btn.outline}>{t.login.signOut}</button>
              </form>
            </div>
          ) : (
            <LoginForm next={sp.next ?? "/"} />
          )}
        </div>
      </section>
    </main>
  );
}
