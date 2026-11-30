// Shared UI primitives. Quiet by default: ink for the one thing to do, hairlines for the rest, colour only for meaning.
import Link from "next/link";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { cn } from "@/lib/util";

type Variant = "primary" | "ink" | "secondary" | "ghost" | "danger" | "paper" | "duo";
type Size = "sm" | "md" | "lg" | "icon";

const base =
  "ui inline-flex items-center justify-center gap-2 rounded-pill font-medium transition-[transform,background-color,color,opacity] duration-150 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none select-none whitespace-nowrap";
// Pills, like a calm reader app: ink for the one thing to do, paper for the rest.
const variants: Record<Variant, string> = {
  // Disabled ink reads as a quiet grey pill with legible text, not a muddy dark slab.
  primary: "btn-go disabled:bg-surface-3 disabled:text-muted disabled:shadow-none disabled:opacity-100",
  ink: "bg-ink text-on-primary hover:bg-primary-hover disabled:bg-surface-3 disabled:text-muted disabled:opacity-100",
  secondary: "btn-soft",
  ghost: "text-text-2 hover:bg-surface-2 hover:text-text",
  danger: "border border-border bg-surface text-bad hover:bg-bad-soft",
  // For use on an ink panel.
  paper: "bg-surface text-ink hover:bg-surface-2",
  // Answering screens: the chunky green button.
  duo: "btn-duo rounded-2xl! font-extrabold! active:scale-100",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-[0.8125rem]",
  md: "h-11 px-5 text-[0.9375rem]",
  lg: "h-12 px-7 text-[0.9375rem]",
  icon: "size-10 shrink-0 p-0",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export function Button({ variant = "primary", size = "md", className, ...props }: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type="button" className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({ variant = "primary", size = "md", className, ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

export function Card({ className, children, ...props }: ComponentProps<"div">) {
  return (
    <div className={cn("sheet relative p-5", className)} {...props}>
      {children}
    </div>
  );
}

/** A choice in a row of choices: ink when picked, outline when not. */
export function Chip({ active, className, ...props }: ComponentProps<"button"> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "ui h-8 rounded-pill border px-3 text-[0.8125rem] font-medium transition-colors",
        active ? "border-ink bg-ink text-on-primary" : "border-border bg-surface text-text-2 hover:text-text",
        className,
      )}
      {...props}
    />
  );
}

/** A small tag. "good" is filled; "bad" and "warn" get a dashed rule. */
export function Badge({ tone = "neutral", children, className }: { tone?: "neutral" | "good" | "warn" | "bad" | "info"; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "ui inline-flex items-center gap-1 rounded-md px-2 py-1 text-[0.75rem] font-medium leading-none",
        tone === "good" ? "bg-hl-green text-ink" : tone === "bad" ? "bg-hl-pink text-ink" : tone === "warn" ? "bg-hl-orange text-ink" : tone === "info" ? "bg-hl-yellow text-ink" : "bg-surface-2 text-text-2",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ProgressBar({ value, className, label, onInk }: { value: number; className?: string; label?: string; color?: string; onInk?: boolean }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className={cn("relative h-1.5 w-full overflow-hidden rounded-pill", onInk ? "bg-on-primary/20" : "bg-surface-3", className)} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={cn("h-full rounded-pill transition-[width] duration-500 ease-out", onInk ? "bg-on-primary" : "bg-ink")} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** A segmented meter, like an e-ink battery: how well something is known. */
export function Meter({ value, segments = 10, className, label, onInk }: { value: number; segments?: number; className?: string; label?: string; onInk?: boolean }) {
  const v = Math.max(0, Math.min(1, value));
  const lit = Math.round(v * segments);
  return (
    <div className={cn("flex h-1.5 gap-1", className)} role="meter" aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      {Array.from({ length: segments }, (_, i) => (
        <span key={i} className={cn("flex-1 rounded-pill", i < lit ? (onInk ? "bg-on-primary" : "bg-ink") : onInk ? "bg-on-primary/20" : "bg-surface-3")} />
      ))}
    </div>
  );
}

/** A progress ring with something in the middle. */
export function Ring({ value, size = 96, stroke = 9, children, className, label, track = "var(--surface-3)", color = "var(--ink)" }: { value: number; size?: number; stroke?: number; children?: ReactNode; className?: string; label?: string; track?: string; color?: string }) {
  const v = Math.max(0, Math.min(1, value));
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  return (
    <div className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        {v > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={len}
            strokeDashoffset={len * (1 - v)}
            className="ring-anim"
            style={{ ["--ring-len" as string]: len } as CSSProperties}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cn("inline-block size-4 animate-spin rounded-pill border-2 border-current border-t-transparent", className)} aria-hidden />;
}

const field = "w-full rounded-xl border border-border bg-surface px-3.5 text-base text-text placeholder:text-muted focus:border-ink focus:outline-none transition-colors";

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(field, "py-3 leading-relaxed", className)} {...props} />;
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(field, "h-10", className)} {...props} />;
}

export function EmptyState({ title, body, children, icon }: { title: string; body?: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      {icon}
      <h3 className="text-2xl">{title}</h3>
      {body && <p className="max-w-sm text-text-2">{body}</p>}
      {children}
    </div>
  );
}

export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("label", className)}>{children}</div>;
}

/** A titled group of things on a page. */
export function Section({ label, aside, children, className }: { label: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-3 flex items-center justify-between gap-3 px-1">
        <h2 className="text-[1.25rem]">{label}</h2>
        {aside && <div className="ui text-[0.9375rem] text-text-2">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

/** An icon in a rounded square: the visual anchor of a card or row. */
export function IconTile({ children, className, ink }: { children: ReactNode; className?: string; ink?: boolean }) {
  return <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg [&>svg]:size-[1.125rem]", ink ? "bg-ink text-on-primary" : "bg-surface-2", className)}>{children}</span>;
}

/** A whole-card link: icon, title, one line of status, chevron. */
export function RowLink({ href, icon, title, meta, aside, className }: { href: string; icon: ReactNode; title: ReactNode; meta?: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn("sheet press flex min-h-16 items-center gap-3.5 p-3.5", className)}>
      <IconTile>{icon}</IconTile>
      <span className="min-w-0 flex-1">
        <span className="ui line-clamp-2 block text-base font-medium leading-snug">{title}</span>
        {meta && <span className="ui mt-0.5 block truncate text-[0.8125rem] text-text-2">{meta}</span>}
      </span>
      {aside}
      <ChevronRight className="size-5 shrink-0 text-muted" strokeWidth={1.75} aria-hidden />
    </Link>
  );
}

/** A round icon button on the grey page, like the reference's settings and bell. */
export function RoundLink({ href, label, children, className, active }: { href: string; label: string; children: ReactNode; className?: string; active?: boolean }) {
  return (
    <Link href={href} aria-label={label} aria-current={active ? "page" : undefined} className={cn("flex size-9 shrink-0 items-center justify-center rounded-pill border transition-colors [&>svg]:size-[1.125rem]", active ? "border-ink bg-ink text-on-primary" : "border-border bg-surface text-text hover:bg-surface-2", className)}>
      {children}
    </Link>
  );
}

/** The round "go" arrow at the end of a card. */
export function GoArrow({ className }: { className?: string }) {
  return (
    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-pill bg-ink text-on-primary", className)} aria-hidden>
      <ArrowUpRight className="size-5" strokeWidth={2} />
    </span>
  );
}

/** A small rounded pill: "Today", "1h 30m". Ink when it's the key fact. */
export function Pill({ children, ink, className }: { children: ReactNode; ink?: boolean; className?: string }) {
  return <span className={cn("ui inline-flex h-7 shrink-0 items-center whitespace-nowrap rounded-md px-2.5 text-[0.8125rem] font-medium", ink ? "bg-ink text-on-primary" : "bg-surface-2 text-text", className)}>{children}</span>;
}
