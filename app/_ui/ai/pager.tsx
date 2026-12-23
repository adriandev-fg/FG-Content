import Link from "next/link";
import { pageNumbers } from "@/lib/ai/pages";
import { fill } from "@/lib/i18n/config";
import type { Dict } from "@/lib/i18n/en";
import { Icon } from "../icons";

/** Numbered pages with arrows. `href` keeps the filters. */
export function Pager({ page, pages, href, t }: { page: number; pages: number; href: (page: number) => string; t: Dict }) {
  if (pages < 2) return null;
  const box = "tabular grid h-11 min-w-9 place-items-center px-1.5 text-sm font-semibold sm:h-10 sm:min-w-10";
  const arrow = (to: number, label: string, icon: "chevronL" | "chevronR") =>
    to < 1 || to > pages ? (
      <span aria-hidden className={`${box} text-line-bright`}>
        <Icon name={icon} />
      </span>
    ) : (
      <Link href={href(to)} aria-label={label} className={`${box} hover:bg-sunk`}>
        <Icon name={icon} />
      </Link>
    );
  return (
    <nav aria-label={t.ai.pages} className="flex items-center">
      {arrow(page - 1, t.ai.newer, "chevronL")}
      {pageNumbers(page, pages).map((n, i) =>
        n === null ? (
          <span key={`gap${i}`} aria-hidden className={`${box} text-fg-dim`}>
            ...
          </span>
        ) : (
          <Link key={n} href={href(n)} aria-label={fill(t.ai.page, { page: n })} aria-current={n === page ? "page" : undefined} className={`${box} ${n === page ? "bg-fg text-ground" : "hover:bg-sunk"}`}>
            {n}
          </Link>
        ),
      )}
      {arrow(page + 1, t.ai.older, "chevronR")}
    </nav>
  );
}
