// Small shared UI primitives. Paper and ink: flat, hairline rules, no color.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/util";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg" | "icon";

const base =
  "ui inline-flex items-center justify-center gap-2 rounded-[3px] font-medium tracking-[0.01em] transition-colors disabled:opacity-40 disabled:pointer-events-none select-none whitespace-nowrap";
const variants: Record<Variant, string> = {
  primary: "border border-ink bg-ink text-on-primary hover:bg-primary-hover",
  secondary: "border border-ink bg-transparent text-text hover:bg-surface-2",
  ghost: "text-text-2 underline decoration-border-strong underline-offset-4 hover:text-text hover:decoration-ink",
  danger: "border border-ink border-dashed bg-transparent text-text hover:bg-ink hover:text-on-primary",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-[0.8125rem]",
  md: "h-11 px-5 text-[0.875rem]",
  lg: "h-12 px-6 text-[0.9375rem]",
  icon: "size-10 shrink-0 p-0 no-underline",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type="button" className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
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
export function Chip({
  active,
  className,
  ...props
}: ComponentProps<"button"> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "ui h-9 rounded-[3px] border px-3.5 text-[0.8125rem] font-medium transition-colors",
        active ? "border-ink bg-ink text-on-primary" : "border-border-strong bg-transparent text-text-2 hover:border-ink hover:text-text",
        className,
      )}
      {...props}
    />
  );
}

/** A small tag. Tones are kept for callers but all print the same; "bad" and "warn" get a dashed rule. */
export function Badge({ tone = "neutral", children, className }: { tone?: "neutral" | "good" | "warn" | "bad" | "info"; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "ui inline-flex items-center gap-1 rounded-[2px] border px-1.5 py-px text-[0.6875rem] font-medium uppercase tracking-[0.06em]",
        tone === "good" ? "border-ink bg-ink text-on-primary" : tone === "bad" || tone === "warn" ? "border-dashed border-ink text-text" : "border-border-strong text-text-2",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A thin ruled bar that fills with ink. */
export function ProgressBar({ value, className, label }: { value: number; className?: string; label?: string; color?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div
      className={cn("relative h-[3px] w-full overflow-hidden bg-surface-3", className)}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className="h-full bg-ink transition-[width] duration-300" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn("inline-block size-4 animate-spin rounded-full border border-current border-t-transparent", className)}
      aria-hidden
    />
  );
}

const field =
  "w-full rounded-[3px] border border-border-strong bg-surface px-3.5 text-base text-text placeholder:text-muted focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink";

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(field, "py-3 leading-relaxed", className)} {...props} />;
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(field, "h-11", className)} {...props} />;
}

export function EmptyState({ title, body, children, icon }: { title: string; body?: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      {icon}
      <h3 className="text-xl">{title}</h3>
      {body && <p className="max-w-sm text-text-2">{body}</p>}
      {children}
    </div>
  );
}

/** Small sans caption over a section. */
export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("label", className)}>{children}</div>;
}

/** A page section: label, hairline, content. */
export function Section({ label, aside, children, className }: { label: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="flex items-baseline justify-between gap-3 border-b border-ink pb-1.5">
        <h2 className="label !text-text">{label}</h2>
        {aside && <div className="ui text-[0.8125rem] text-text-2">{aside}</div>}
      </div>
      {children}
    </section>
  );
}
