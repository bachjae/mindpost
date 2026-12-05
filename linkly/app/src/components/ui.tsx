// Shared UI primitives — Linear / Raycast / Fey precision aesthetic in Obsidian Dark & Crisp Pearl Light.
import Link from "next/link";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { cn } from "@/lib/util";

export type Variant = "accent" | "primary" | "ink" | "secondary" | "ghost" | "danger" | "paper" | "duo";
export type Size = "sm" | "md" | "lg" | "icon";

const base =
  "ui inline-flex items-center justify-center gap-2 font-medium transition-[transform,background-color,border-color,box-shadow,color,opacity] duration-150 active:scale-[0.985] disabled:opacity-45 disabled:pointer-events-none select-none whitespace-nowrap";

const variants: Record<Variant, string> = {
  accent: "btn-accent disabled:bg-surface-3 disabled:text-muted disabled:border-border disabled:shadow-none disabled:opacity-100",
  primary: "btn-go disabled:bg-surface-3 disabled:text-muted disabled:shadow-none disabled:opacity-100",
  ink: "bg-ink text-on-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] hover:bg-primary-hover disabled:bg-surface-3 disabled:text-muted disabled:opacity-100",
  secondary: "btn-soft",
  ghost: "text-text-2 hover:bg-surface-2 hover:text-text",
  danger: "border border-bad/25 bg-bad-soft text-bad hover:border-bad/45 hover:bg-bad/15",
  paper: "border border-border bg-surface text-ink shadow-2xs hover:bg-surface-2",
  duo: "btn-duo rounded-xl! font-semibold!",
};

const sizes: Record<Size, string> = {
  sm: "h-8.5 px-3.5 text-[0.8125rem]",
  md: "h-10 px-4.5 text-[0.875rem]",
  lg: "h-11.5 px-6 text-[0.9375rem]",
  icon: "size-9.5 shrink-0 p-0",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  const hasRadius = /\brounded-/.test(className ?? "") || variant === "duo";
  const hasSizeOverride = size === "icon" && /\b(size-|w-|h-)/.test(className ?? "");
  return cn(base, !hasRadius && "rounded-lg", variants[variant], hasSizeOverride ? "shrink-0 p-0" : sizes[size], className);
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

/** A choice in a segmented or filter row: luminous accent when active, crisp hairline when idle. */
export function Chip({ active, className, ...props }: ComponentProps<"button"> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "ui inline-flex h-8 items-center justify-center rounded-lg border px-3 text-[0.8125rem] font-medium transition-[background-color,border-color,color,box-shadow] duration-150",
        active
          ? "border-accent/45 bg-accent-soft text-accent shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
          : "border-border bg-surface text-text-2 hover:border-border-strong hover:bg-surface-2 hover:text-text",
        className,
      )}
      {...props}
    />
  );
}

/** Crisp status badge with translucent tinted fill and 1px hairline border for both dark and light polarity. */
export function Badge({ tone = "neutral", children, className }: { tone?: "neutral" | "good" | "warn" | "bad" | "info" | "accent"; children: ReactNode; className?: string }) {
  const toneClass =
    tone === "good"
      ? "border-good/25 bg-good-soft text-good"
      : tone === "bad"
        ? "border-bad/25 bg-bad-soft text-bad"
        : tone === "warn"
          ? "border-warn/25 bg-warn-soft text-warn"
          : tone === "info" || tone === "accent"
            ? "border-accent/30 bg-accent-soft text-accent"
            : "border-border bg-surface-2 text-text-2";
  return <span className={cn("ui inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[0.8125rem] font-medium leading-5", toneClass, className)}>{children}</span>;
}

export function ProgressBar({ value, className, label, color, onInk }: { value: number; className?: string; label?: string; color?: string; onInk?: boolean }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div
      className={cn("relative h-1.5 w-full overflow-hidden rounded-pill", onInk ? "bg-on-primary/20" : "bg-surface-3", className)}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={cn("h-full rounded-pill transition-[width] duration-500 ease-out", onInk ? "bg-on-primary" : "bg-accent")}
        style={{ width: `${pct}%`, ...(color ? { background: color } : undefined) }}
      />
    </div>
  );
}

/** Segmented mastery meter with crisp pill cells. */
export function Meter({ value, segments = 10, className, label, onInk }: { value: number; segments?: number; className?: string; label?: string; onInk?: boolean }) {
  const v = Math.max(0, Math.min(1, value));
  const lit = Math.round(v * segments);
  return (
    <div className={cn("flex h-1.5 gap-1", className)} role="meter" aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      {Array.from({ length: segments }, (_, i) => (
        <span key={i} className={cn("flex-1 rounded-pill transition-colors", i < lit ? (onInk ? "bg-on-primary" : "bg-accent") : onInk ? "bg-on-primary/20" : "bg-surface-3")} />
      ))}
    </div>
  );
}

/** Precision radial progress ring with centered telemetry. */
export function Ring({
  value,
  size = 96,
  stroke = 8,
  children,
  className,
  label,
  track = "var(--surface-3)",
  color = "var(--accent)",
}: {
  value: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
  className?: string;
  label?: string;
  track?: string;
  color?: string;
}) {
  const v = Math.max(0, Math.min(1, value));
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  return (
    <div className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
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

/**
 * A placeholder in the shape of the page that is loading, so nothing jumps when it arrives.
 * "page": a heading, a large card and a list. "session": a progress bar, a question and its answers.
 */
export function Skeleton({ kind = "page", label = "Loading" }: { kind?: "page" | "session"; label?: string }) {
  const b = "skel-block";
  return (
    <div role="status" aria-label={label} className="skel w-full">
      {kind === "session" ? (
        <div className="mx-auto flex w-full max-w-[40rem] flex-col pt-2">
          <div className="flex items-center gap-4">
            <div className={cn(b, "size-10 rounded-full")} />
            <div className={cn(b, "h-1.5 flex-1 rounded-full")} />
          </div>
          <div className={cn(b, "mt-[18vh] h-3 w-28")} />
          <div className={cn(b, "mt-4 h-8 w-11/12")} />
          <div className={cn(b, "mt-2.5 h-8 w-3/5")} />
          <div className="mt-7 space-y-2.5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={cn(b, "h-12 rounded-xl")} style={{ animationDelay: `${i * 90}ms` }} />
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col">
          <div className={cn(b, "h-9 w-56 sm:h-11")} />
          <div className="mt-5 grid gap-3 xl:grid-cols-[1fr_18rem]">
            <div className={cn(b, "h-56 rounded-[1.5rem] sm:h-72")} />
            <div className={cn(b, "hidden h-72 rounded-[1.5rem] xl:block")} style={{ animationDelay: "90ms" }} />
          </div>
          <div className={cn(b, "mt-8 h-7 w-44")} />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i} className={cn(b, "h-28 rounded-[1.5rem]")} style={{ animationDelay: `${180 + i * 90}ms` }} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cn("inline-block size-4 animate-spin rounded-pill border-2 border-current border-t-transparent", className)} aria-hidden="true" />;
}

const field =
  "w-full rounded-xl border border-border bg-surface px-3.5 text-[0.9375rem] text-text shadow-[inset_0_1px_0_var(--border-glow)] placeholder:text-muted transition-[border-color,box-shadow,background-color] duration-150 focus:border-accent focus:ring-3 focus:ring-accent-soft focus:outline-none";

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
      <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
      {body && <p className="max-w-sm text-[0.9375rem] text-text-2">{body}</p>}
      {children}
    </div>
  );
}

export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("label", className)}>{children}</div>;
}

/** A titled group of items on a page. */
export function Section({ label, aside, children, className }: { label: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-3 flex items-center justify-between gap-3 px-0.5">
        <h2 className="text-[1.125rem] font-semibold tracking-tight">{label}</h2>
        {aside && <div className="ui text-[0.875rem] text-text-2">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

/** Squircle icon anchor for rows and cards. */
export function IconTile({ children, className, ink }: { children: ReactNode; className?: string; ink?: boolean }) {
  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-lg border [&>svg]:size-[1.0625rem] [&>img]:size-[1.0625rem]",
        ink ? "border-transparent bg-ink text-on-primary" : "border-border bg-surface-2 text-text-2",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Whole-card tactile link row: icon squircle, title, metadata, chevron. */
export function RowLink({ href, icon, title, meta, aside, className }: { href: string; icon: ReactNode; title: ReactNode; meta?: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn("sheet press group flex min-h-15 items-center gap-3.5 p-3.5", className)}>
      <IconTile className="transition-colors group-hover:border-accent/30 group-hover:bg-accent-soft group-hover:text-accent">{icon}</IconTile>
      <span className="min-w-0 flex-1">
        <span className="ui line-clamp-2 block text-[0.9375rem] font-medium leading-snug text-text">{title}</span>
        {meta && <span className="ui mt-0.5 block truncate text-[0.8125rem] text-text-2">{meta}</span>}
      </span>
      {aside}
      <ChevronRight className="size-4.5 shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-text-2" strokeWidth={1.75} aria-hidden="true" />
    </Link>
  );
}

/** Compact icon button link in chrome headers. */
export function RoundLink({ href, label, children, className, active }: { href: string; label: string; children: ReactNode; className?: string; active?: boolean }) {
  return (
    <Link
      href={href}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-lg border transition-colors [&>svg]:size-[1.0625rem] [&>img]:size-[1.0625rem]",
        active ? "border-accent/40 bg-accent-soft text-accent" : "border-border bg-surface text-text-2 hover:border-border-strong hover:bg-surface-2 hover:text-text",
        className,
      )}
    >
      {children}
    </Link>
  );
}

/** Subtle directional cue arrow at the corner of interactive cards. */
export function GoArrow({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-text-2 transition-colors group-hover:border-accent/35 group-hover:bg-accent-soft group-hover:text-accent",
        className,
      )}
      aria-hidden="true"
    >
      <ArrowUpRight className="size-4" strokeWidth={2} />
    </span>
  );
}

/** Compact telemetry / status pill. */
export function Pill({ children, ink, className }: { children: ReactNode; ink?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "ui inline-flex h-6.5 shrink-0 items-center whitespace-nowrap rounded-md border px-2.5 text-[0.8125rem] font-medium",
        ink ? "border-transparent bg-ink text-on-primary" : "border-border bg-surface-2 text-text-2",
        className,
      )}
    >
      {children}
    </span>
  );
}
