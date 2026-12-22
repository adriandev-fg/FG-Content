"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { axisTicks } from "@/lib/channels/channels";
import { fmtDay } from "@/lib/dates";
import { localeTag } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/client";

export type Point = { day: string; value: number };
const dayNumber = (d: string) => Date.parse(`${d}T00:00:00Z`) / 86_400_000;

/**
 * One line of followers over time. Days are placed by date, so a gap in counting looks like a gap. The
 * axis doesn't start at zero: the question is how the count moves. Pointer or arrow keys read a day.
 */
export function FollowerChart({ points, label }: { points: Point[]; label: string }) {
  const { locale } = useI18n();
  const [at, setAt] = useState<number | null>(null);
  const n = (v: number) => new Intl.NumberFormat(localeTag(locale)).format(v);
  const values = points.map((p) => p.value);
  const ticks = axisTicks(Math.min(...values), Math.max(...values));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const x0 = dayNumber(points[0].day);
  const span = Math.max(dayNumber(points[points.length - 1].day) - x0, 1);
  const x = (p: Point) => ((dayNumber(p.day) - x0) / span) * 100;
  const y = (v: number) => 100 - ((v - lo) / (hi - lo)) * 100;
  const last = points.length - 1;
  const shown = points[at ?? last];

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * 100;
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(x(p) - px) < Math.abs(x(points[best]) - px)) best = i;
    });
    setAt(best);
  };
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    setAt((i) => Math.min(last, Math.max(0, (i ?? last) + step)));
  };

  return (
    <div className="tabular grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 text-xs text-fg-dim">
      <div aria-hidden className="relative h-40">
        {/* The widest label sets the column's width. */}
        <span className="invisible">{n(hi)}</span>
        {ticks.map((v) => (
          <span key={v} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(v)}%` }}>
            {n(v)}
          </span>
        ))}
      </div>
      <div
        role="group"
        tabIndex={0}
        aria-label={label}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setAt(null)}
        onKeyDown={onKey}
        onBlur={() => setAt(null)}
        className="relative h-40 touch-pan-y"
      >
        {ticks.map((v) => (
          <span key={v} aria-hidden className="absolute inset-x-0 h-px bg-line" style={{ top: `${y(v)}%` }} />
        ))}
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          <polyline points={points.map((p) => `${x(p)},${y(p.value)}`).join(" ")} className="fill-none stroke-fg" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {at !== null && <span aria-hidden className="absolute inset-y-0 w-px bg-line-bright" style={{ left: `${x(shown)}%` }} />}
        <span aria-hidden className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg ring-2 ring-ground" style={{ left: `${x(shown)}%`, top: `${y(shown.value)}%` }} />
        {at !== null && (
          <span
            className={`pointer-events-none absolute z-10 grid border border-fg bg-raised px-2.5 py-1.5 whitespace-nowrap ${x(shown) > 50 ? "-translate-x-[calc(100%+12px)]" : "translate-x-3"} ${y(shown.value) > 50 ? "top-0" : "bottom-0"}`}
            style={{ left: `${x(shown)}%` }}
          >
            <strong className="text-sm text-fg">{n(shown.value)}</strong>
            <span>{fmtDay(shown.day, locale)}</span>
          </span>
        )}
        <span aria-live="polite" className="sr-only">
          {at !== null && `${fmtDay(shown.day, locale)}: ${n(shown.value)}`}
        </span>
      </div>
      <span />
      <div className="mt-2 flex justify-between">
        <span>{fmtDay(points[0].day, locale, { day: "numeric", month: "short" })}</span>
        <span>{fmtDay(points[last].day, locale, { day: "numeric", month: "short" })}</span>
      </div>
    </div>
  );
}
