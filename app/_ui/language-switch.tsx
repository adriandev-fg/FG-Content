"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLanguage } from "@/app/actions/session";
import { LOCALES } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/client";

/** EN | PL. `tone` matches the ground it sits on (the red logo bar or the light page). */
export function LanguageSwitch({ tone = "light" }: { tone?: "light" | "brand" }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const base = tone === "brand" ? "text-raised hover:underline" : "text-fg-muted hover:text-fg hover:underline";
  const active = tone === "brand" ? "bg-raised text-fg" : "text-fg underline decoration-2 underline-offset-4";
  return (
    <div role="group" aria-label={t.nav.language} className={`inline-flex gap-0.5 p-0.5 ${pending ? "opacity-60" : ""}`}>
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={l === locale}
          title={t.lang[l]}
          disabled={pending || l === locale}
          onClick={() =>
            start(async () => {
              await setLanguage(l);
              router.refresh();
            })
          }
          className={`h-8 min-w-10 px-2 text-xs font-bold tracking-wider uppercase transition ${l === locale ? active : base}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
