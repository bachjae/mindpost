// Shared UI primitives. Paper and ink, built for thumbs: big targets, rounded panels, one weight of line.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/util";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "paper";
type Size = "sm" | "md" | "lg" | "icon";

const base =
  "ui inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none select-none whitespace-nowrap";
const variants: Record<Variant, string> = {
  primary: "border-[1.5px] border-ink bg-ink text-on-primary hover:bg-primary-hover",
  secondary: "border-[1.5px] border-ink bg-surface text-text hover:bg-surface-2",
  ghost: "text-text-2 hover:bg-surface-2 hover:text-text",
  danger: "border-[1.5px] border-dashed border-ink bg-transparent text-text hover:bg-ink hover:text-on-primary",
  // For use on an ink panel.
  paper: "bg-bg text-ink hover:bg-surface-2",
};
const sizes: Record<Size, string> = {
  sm: "h-10 px-3.5 text-[0.8125rem]",
  md: "h-12 px-5 text-[0.9375rem]",
  lg: "h-14 px-6 text-base",
  icon: "size-11 shrink-0 p-0",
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
    <div className={cn("sheet relative p-4 sm:p-5", className)} {...props}>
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
        "ui h-10 rounded-full border-[1.5px] px-4 text-[0.875rem] font-semibold transition-colors",
        active ? "border-ink bg-ink text-on-primary" : "border-ink/30 bg-transparent text-text hover:border-ink",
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
        "ui inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.6875rem] font-semibold",
        tone === "good" ? "border-ink bg-ink text-on-primary" : tone === "bad" || tone === "warn" ? "border-dashed border-ink text-text" : "border-border-strong text-text-2",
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
    <div className={cn("relative h-1.5 w-full overflow-hidden rounded-full", onInk ? "bg-on-primary/25" : "bg-surface-3", className)} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={cn("h-full rounded-full transition-[width] duration-300", onInk ? "bg-on-primary" : "bg-ink")} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cn("inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent", className)} aria-hidden />;
}

const field = "w-full rounded-xl border-[1.5px] border-ink/40 bg-surface px-4 text-base text-text placeholder:text-muted focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink";

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(field, "py-3 leading-relaxed", className)} {...props} />;
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(field, "h-12", className)} {...props} />;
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
      <div className="mb-2.5 flex items-center justify-between gap-3 px-1">
        <h2 className="label !text-text">{label}</h2>
        {aside && <div className="ui text-[0.8125rem] font-medium text-text-2">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

/** An icon in a rounded square: the visual anchor of a card or row. */
export function IconTile({ children, className, ink }: { children: ReactNode; className?: string; ink?: boolean }) {
  return <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-2xl [&>svg]:size-6", ink ? "bg-ink text-on-primary" : "border-[1.5px] border-ink bg-surface", className)}>{children}</span>;
}

/** A whole-card link: icon, title, one line of status, chevron. */
export function RowLink({ href, icon, title, meta, aside, className }: { href: string; icon: ReactNode; title: ReactNode; meta?: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn("sheet flex min-h-[4.5rem] items-center gap-3.5 p-3.5 transition-colors hover:bg-surface-2 active:scale-[0.99]", className)}>
      <IconTile>{icon}</IconTile>
      <span className="min-w-0 flex-1">
        <span className="ui block truncate text-base font-semibold leading-snug">{title}</span>
        {meta && <span className="ui mt-0.5 block truncate text-[0.8125rem] text-text-2">{meta}</span>}
      </span>
      {aside}
      <ChevronRight className="size-5 shrink-0 text-muted" strokeWidth={1.75} aria-hidden />
    </Link>
  );
}
