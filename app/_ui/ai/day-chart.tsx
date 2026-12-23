"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { fmtDay } from "@/lib/dates";
import { useI18n } from "@/lib/i18n/client";

/** The smallest round top above the highest day that halves into whole numbers. */
const top = (max: number) => {
  for (let step = 1; ; step *= 10) for (const m of [2, 4, 6, 10]) if (m * step >= max) return m * step;
};

/** One bar a day, from zero. Pointer or arrow keys read a day. */
export function DayChart({ days, label }: { days: { day: string; value: number }[]; label: string }) {
  const { t, locale } = useI18n();
  const [at, setAt] = useState<number | null>(null);
  const hi = top(Math.max(...days.map((d) => d.value)));
  const last = days.length - 1;
  const shown = at === null ? null : days[at];
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setAt(Math.min(last, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * days.length))));
  };
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    setAt((i) => Math.min(last, Math.max(0, (i ?? last + 1) + step)));
  };
  const short = { day: "numeric", month: "short" } as const;
  return (
    <div className="tabular grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 text-xs text-fg-dim">
      <div aria-hidden className="relative h-44">
        <span className="invisible">{hi}</span>
        {[0, hi / 2, hi].map((v) => (
          <span key={v} className="absolute right-0 -translate-y-1/2" style={{ top: `${100 - (v / hi) * 100}%` }}>
            {v}
          </span>
        ))}
      </div>
      <div role="group" tabIndex={0} aria-label={label} onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setAt(null)} onKeyDown={onKey} onBlur={() => setAt(null)} className="relative h-44 touch-pan-y">
        {[0, hi / 2, hi].map((v) => (
          <span key={v} aria-hidden className={`absolute inset-x-0 h-px ${v === 0 ? "bg-line-bright" : "bg-line"}`} style={{ top: `${100 - (v / hi) * 100}%` }} />
        ))}
        <div aria-hidden className="absolute inset-0 flex items-end">
          {days.map((d, i) => (
            <span key={d.day} className="flex h-full flex-1 items-end justify-center px-px">
              <span className={`w-full max-w-6 ${at === null || at === i ? "bg-fg" : "bg-line-bright"}`} style={{ height: `${(d.value / hi) * 100}%` }} />
            </span>
          ))}
        </div>
        {shown && at !== null && (
          <span className={`pointer-events-none absolute top-0 z-10 grid border border-fg bg-raised px-2.5 py-1.5 whitespace-nowrap ${at > last / 2 ? "-translate-x-[calc(100%+12px)]" : "translate-x-3"}`} style={{ left: `${((at + 0.5) / days.length) * 100}%` }}>
            <strong className="text-sm text-fg">{shown.value}</strong>
            <span>{fmtDay(shown.day, locale)}</span>
          </span>
        )}
        <span aria-live="polite" className="sr-only">
          {shown && `${fmtDay(shown.day, locale)}: ${shown.value}`}
        </span>
      </div>
      <span />
      <div className="mt-2 flex justify-between">
        <span>{fmtDay(days[0].day, locale, short)}</span>
        <span>{fmtDay(days[last].day, locale, short)}</span>
      </div>
      <details className="col-span-2 mt-3">
        <summary className="w-fit cursor-pointer py-1 text-[13px] font-semibold text-fg">{t.ai.table}</summary>
        <div className="mt-2 max-h-64 overflow-y-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-line">
                <th className="py-1.5 font-semibold">{t.ai.day}</th>
                <th className="py-1.5 text-right font-semibold">{t.ai.conversations}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-fg">
              {[...days].reverse().map((d) => (
                <tr key={d.day}>
                  <td className="py-1.5">{fmtDay(d.day, locale)}</td>
                  <td className="py-1.5 text-right font-semibold">{d.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
