"use client";
import { ChevronDown } from "lucide-react";
import { Icon3D, type Icon3DName } from "@/components/Icon3D";
import { cn } from "@/lib/util";

/** A group of settings on one sheet of glass. `hue` colours the glass behind its corner. */
export function SettingGroup({ id, title, note, hue, className, children }: { id?: string; title?: string; note?: React.ReactNode; hue?: number; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-label={title} data-hue={hue} className={cn("lens page scroll-mt-20 rounded-[1.75rem] px-4 sm:px-7", hue === undefined && "quiet", className)}>
      {title && (
        <div className="pt-4 sm:pt-6">
          <h2 className="serif text-[1.5rem]">{title}</h2>
          {note && <p className="mt-1 max-w-prose text-[0.9375rem] text-text-2">{note}</p>}
        </div>
      )}
      <div className="divide-y divide-border">{children}</div>
    </section>
  );
}

/** One setting: what it is on the left, how to change it on the right. A control too wide for its line takes the next one. */
export function SettingRow({ label, labelId, note, icon, children }: { label: React.ReactNode; labelId?: string; note?: React.ReactNode; icon?: Icon3DName; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 py-3 sm:min-h-21 sm:gap-x-5 sm:py-4 short:min-h-19 tiny:min-h-0 tiny:py-3">
      {icon && <Icon3D name={icon} className="-ml-1 hidden size-9 sm:block" />}
      <div className="min-w-0 flex-[999] basis-24 sm:basis-40">
        <div id={labelId} className="font-medium">
          {label}
        </div>
        {note && <p className="mt-0.5 max-w-md text-[0.875rem] text-text-2">{note}</p>}
      </div>
      {children}
    </div>
  );
}

/** One of several choices side by side. On phones they stack, and each opens from its heading. */
export function Choice({ id, icon, title, note, open, onToggle, className, children }: { id: string; icon: Icon3DName; title: string; note: string; open: boolean; onToggle: () => void; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-label={title} className={cn("scroll-mt-20 py-3 sm:py-5", className)}>
      <div className="relative flex min-h-11 items-center gap-3">
        <Icon3D name={icon} className="-ml-1 size-9" />
        <div className="min-w-0 flex-1">
          <h3 className="text-[1rem]">{title}</h3>
          <p className="text-[0.875rem] text-text-2">{note}</p>
        </div>
        <button type="button" aria-expanded={open} aria-label={title} onClick={onToggle} className="flex size-10 shrink-0 items-center justify-center rounded-full before:absolute before:inset-0 before:content-[''] md:hidden">
          <ChevronDown className={cn("size-5 text-text-2 transition-transform", open && "rotate-180")} aria-hidden />
        </button>
      </div>
      <div className={cn("space-y-2.5 pb-1 pt-3", !open && "max-md:hidden")}>{children}</div>
    </section>
  );
}

/** A small action that reads as part of a row's note. */
export function NoteAction(props: React.ComponentProps<"button">) {
  return <button type="button" {...props} className="-my-2.5 py-2.5 text-left text-text underline decoration-border-strong underline-offset-4 hover:decoration-text" />;
}

export function Segmented<T extends string>({ label, labelledBy, value, options, onChange }: { label?: string; labelledBy?: string; value: T; options: readonly (readonly [T, string, boolean?])[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} aria-labelledby={labelledBy} className="flex max-w-full grow rounded-full bg-[var(--track)] p-0.5 sm:p-1">
      {options.map(([id, text, disabled]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          disabled={disabled}
          onClick={() => onChange(id)}
          className={cn("h-10 grow whitespace-nowrap rounded-full px-2.5 text-[0.875rem] transition-colors disabled:opacity-40 sm:px-4", value === id ? "bg-surface font-semibold text-text shadow-[var(--shadow)] dark:bg-border-strong" : "text-text-2 hover:text-text")}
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
      className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors before:absolute before:-inset-x-1 before:-inset-y-2 before:content-[''] disabled:opacity-40", on ? "bg-primary" : "bg-border-strong")}
    >
      <span className={cn("absolute left-1 top-1 size-5 rounded-full bg-surface transition-transform", on && "translate-x-5")} />
    </button>
  );
}

export const pillButton = "inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[var(--track)] px-5 text-[0.9375rem] font-medium text-text transition-colors hover:bg-surface-3 disabled:opacity-50";
