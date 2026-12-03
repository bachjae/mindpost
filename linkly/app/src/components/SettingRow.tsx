"use client";
import { cn } from "@/lib/util";

/** A group of settings on one sheet of glass. */
export function SettingGroup({ id, title, note, children }: { id?: string; title?: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} aria-label={title} className="lens page quiet scroll-mt-24 rounded-[1.75rem] px-5 sm:px-7">
      {title && (
        <div className="pb-1 pt-6">
          <h2 className="serif text-[1.5rem]">{title}</h2>
          {note && <p className="mt-1 max-w-prose text-[0.9375rem] text-text-2">{note}</p>}
        </div>
      )}
      <div className="divide-y divide-border">{children}</div>
    </section>
  );
}

/** One setting: what it is on the left, how to change it on the right. */
export function SettingRow({ label, labelId, note, children }: { label: string; labelId?: string; note?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5">
      <div className="min-w-0 max-w-md flex-1 basis-52">
        <p id={labelId} className="font-medium">
          {label}
        </p>
        {note && <p className="mt-0.5 text-[0.875rem] text-text-2">{note}</p>}
      </div>
      {children}
    </div>
  );
}

export function Segmented<T extends string>({ label, labelledBy, value, options, onChange }: { label?: string; labelledBy?: string; value: T; options: readonly (readonly [T, string, boolean?])[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} aria-labelledby={labelledBy} className="inline-flex max-w-full flex-wrap rounded-[1.375rem] bg-[var(--track)] p-1">
      {options.map(([id, text, disabled]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          disabled={disabled}
          onClick={() => onChange(id)}
          className={cn("h-9 rounded-full px-3 text-[0.875rem] sm:px-4 transition-colors disabled:opacity-40", value === id ? "bg-surface font-semibold text-text shadow-[var(--shadow)]" : "text-text-2 hover:text-text")}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function Switch({ on, onChange, labelledBy, label, disabled }: { on: boolean; onChange: (on: boolean) => void; labelledBy?: string; label?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-labelledby={labelledBy}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-40", on ? "bg-primary" : "bg-border-strong")}
    >
      <span className={cn("absolute left-1 top-1 size-5 rounded-full bg-surface transition-transform", on && "translate-x-5")} />
    </button>
  );
}

export const pillButton = "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--track)] px-5 text-[0.9375rem] font-medium text-text transition-colors hover:bg-surface-3 disabled:opacity-50";
