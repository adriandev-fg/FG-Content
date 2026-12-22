"use client";

/** A row of radio buttons that looks like a switch (format pickers). */
export function Segmented({ options, value, onChange, name }: { options: { value: string; label: string }[]; value: string; onChange?: (v: string) => void; name?: string }) {
  return (
    <div role="radiogroup" className="inline-flex w-fit flex-wrap border border-fg">
      {options.map((o) => (
        <label key={o.value} className={`relative inline-flex h-10 cursor-pointer items-center px-3 text-[13px] font-semibold transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-fg ${o.value === value ? "bg-fg text-ground" : "text-fg hover:bg-sunk"}`}>
          <input type="radio" name={name ?? "segmented"} value={o.value} checked={o.value === value} onChange={() => onChange?.(o.value)} className="sr-only" />
          {o.label}
        </label>
      ))}
    </div>
  );
}
