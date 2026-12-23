"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { signOut } from "@/app/actions/session";
import { Wordmark } from "@/app/_ui/logo";
import { Icon, type IconName } from "@/app/_ui/icons";
import { LanguageSwitch } from "@/app/_ui/language-switch";
import { useI18n } from "@/lib/i18n/client";

type Item = { href: string; key: "overview" | "content" | "calendar" | "profiles" | "conversations" | "agents" | "businesses" | "users" | "account"; icon: IconName; badge?: number };
type Group = { key: "groupSocial" | "groupAi" | "groupPanel"; items: Item[] };

/**
 * Desktop: a neutral sidebar with the red logo field on top (the only red in the panel), the pages in
 * groups (Social media, AI, the panel itself) and the user. Phone: a red logo bar and bottom tabs for the first
 * three pages of the group you are in, with everything behind Menu.
 */
export function Shell({ role, name, businessName, sections, badges, children }: { role: "admin" | "client"; name: string; businessName: string | null; sections: Record<"social" | "ai", boolean>; badges: { content: number; conversations: number }; children: ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [pathname]);

  const all: (Group | false)[] = [
    sections.social && {
      key: "groupSocial",
      items: [
        { href: "/", key: "overview", icon: "overview" },
        { href: "/content", key: "content", icon: "content", badge: badges.content },
        { href: "/calendar", key: "calendar", icon: "calendar" },
        { href: "/profiles", key: "profiles", icon: "growth" },
      ],
    },
    sections.ai && {
      key: "groupAi",
      items: [
        { href: "/ai", key: "overview", icon: "overview" },
        { href: "/ai/conversations", key: "conversations", icon: "chat", badge: badges.conversations },
        { href: "/ai/agents", key: "agents", icon: "agent" },
      ],
    },
    {
      key: "groupPanel",
      items: [
        ...(role === "admin"
          ? ([
              { href: "/businesses", key: "businesses", icon: "businesses" },
              { href: "/users", key: "users", icon: "users" },
            ] as Item[])
          : []),
        { href: "/account", key: "account", icon: "account" },
      ],
    },
  ];
  const groups = all.filter((g) => g !== false);
  // The two overviews are the start of the others' paths, so they match exactly.
  const isActive = (href: string) => pathname === href || (href !== "/" && href !== "/ai" && pathname.startsWith(`${href}/`));
  const inAi = pathname === "/ai" || pathname.startsWith("/ai/");
  const current = (inAi ? groups.find((g) => g.key === "groupAi") : undefined) ?? groups[0];
  const daily = current.key === "groupPanel" ? [] : current.items.slice(0, 3);
  // Work that waits outside the visible tabs still shows, on Menu.
  const hidden = groups.flatMap((g) => g.items).filter((i) => !daily.includes(i));
  const hiddenWork = hidden.some((i) => i.badge);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto border-r border-line bg-sunk lg:flex">
        <div className="on-brand bg-brand text-raised">
          <Link href="/" aria-label={t.meta.title} className="-outline-offset-4 block px-5 pt-7 pb-4">
            <Wordmark className="-ml-[0.05em] block text-[2.5rem]" />
            <span className="mt-2 block text-lg leading-none font-bold">{t.brand}</span>
          </Link>
        </div>
        {businessName && <p className="truncate border-b border-line px-5 py-3 text-sm font-bold">{businessName}</p>}
        <nav className="mt-5 grid gap-5">
          {groups.map((g) => (
            <div key={g.key} role="group" aria-labelledby={`nav-${g.key}`}>
              <p id={`nav-${g.key}`} className="px-5 pb-1.5 text-[13px] font-bold text-fg-dim">
                {t.nav[g.key]}
              </p>
              {g.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`flex h-10 items-center gap-3 px-5 -outline-offset-4 text-[15px] font-semibold transition ${isActive(item.href) ? "bg-raised text-fg" : "text-fg-muted hover:text-fg"}`}
                >
                  <Icon name={item.icon} />
                  <span className="flex-1">{t.nav[item.key]}</span>
                  {Boolean(item.badge) && <span className="tabular grid h-5 min-w-5 place-items-center bg-fg px-1.5 text-xs font-bold text-ground">{item.badge}</span>}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="mt-auto grid gap-2 px-3 pt-6 pb-4">
          <p className="truncate px-2 text-[13px] font-semibold text-fg-muted" title={name}>
            {name}
          </p>
          <div className="flex items-center justify-between gap-2">
            <LanguageSwitch />
            <form action={signOut}>
              <button className="inline-flex h-8 items-center gap-1.5 px-2 text-xs font-semibold text-fg-muted transition hover:text-fg hover:underline">
                <Icon name="out" size={15} />
                {t.nav.signOut}
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Phone and tablet top bar */}
      <header className="on-brand sticky top-0 z-30 flex h-14 items-center justify-between gap-3 bg-brand px-4 text-raised lg:hidden">
        <Link href="/" className="flex min-h-11 min-w-0 items-baseline gap-2 pt-2.5">
          <Wordmark className="text-2xl" />
          <span className="truncate text-sm font-bold">{businessName ?? t.brand}</span>
        </Link>
        <LanguageSwitch tone="brand" />
      </header>

      <main className="min-w-0 px-4 pt-6 pb-28 sm:px-8 lg:px-10 lg:pt-10 lg:pb-16">
        <div className="mx-auto max-w-[1200px]">{children}</div>
      </main>

      {/* Bottom tabs */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-raised pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label={t.nav.menu}>
        {daily.map((item) => (
          <Link key={item.href} href={item.href} aria-current={isActive(item.href) ? "page" : undefined} className={`relative grid h-14 place-items-center content-center gap-0.5 text-[11px] font-semibold ${isActive(item.href) ? "text-fg" : "text-fg-dim"}`}>
            <Icon name={item.icon} size={20} />
            {t.nav[item.key]}
            {Boolean(item.badge) && <span className="tabular absolute top-1.5 left-[calc(50%+6px)] grid h-4 min-w-4 place-items-center bg-fg px-1 text-[10px] font-bold text-ground">{item.badge}</span>}
            {isActive(item.href) && <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-fg" />}
          </Link>
        ))}
        <button type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)} className={`relative col-start-4 grid h-14 place-items-center content-center gap-0.5 text-[11px] font-semibold ${hidden.some((i) => isActive(i.href)) || menuOpen ? "text-fg" : "text-fg-dim"}`}>
          <Icon name="menu" size={20} />
          {t.nav.menu}
          {hiddenWork && <span aria-hidden className="absolute top-2 left-[calc(50%+10px)] size-2 bg-fg" />}
        </button>
      </nav>
      {menuOpen && (
        <div className="fixed inset-0 z-20 bg-fg/30 lg:hidden" onClick={() => setMenuOpen(false)}>
          <div className="absolute inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] grid max-h-[calc(100dvh-8rem)] gap-1 overflow-y-auto border-t border-fg bg-raised p-3" onClick={(e) => e.stopPropagation()}>
            {groups.map((g) => (
              <div key={g.key} role="group" aria-label={t.nav[g.key]}>
                <p className="px-3 pt-2 pb-1 text-[13px] font-bold text-fg-dim">{t.nav[g.key]}</p>
                {g.items.map((item) => (
                  <Link key={item.href} href={item.href} aria-current={isActive(item.href) ? "page" : undefined} className={`flex h-11 items-center gap-3 px-3 text-[15px] font-semibold ${isActive(item.href) ? "bg-sunk" : ""}`}>
                    <Icon name={item.icon} />
                    <span className="flex-1">{t.nav[item.key]}</span>
                    {Boolean(item.badge) && <span className="tabular grid h-5 min-w-5 place-items-center bg-fg px-1.5 text-xs font-bold text-ground">{item.badge}</span>}
                  </Link>
                ))}
              </div>
            ))}
            <p className="mt-1 truncate border-t border-line px-3 pt-3 text-[13px] text-fg-dim">{name}</p>
            <form action={signOut}>
              <button className="flex h-12 w-full items-center gap-3 px-3 text-[15px] font-semibold text-fg-muted">
                <Icon name="out" />
                {t.nav.signOut}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
