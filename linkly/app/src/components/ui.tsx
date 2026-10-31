// Small shared UI primitives. Keep styling consistent across screens.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/util";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg" | "icon";

const base =
  "inline-flex items-center justify-center gap-2 rounded-md font-extrabold disabled:opacity-45 disabled:pointer-events-none select-none whitespace-nowrap";
const variants: Record<Variant, string> = {
  primary: "btn-3d bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "btn-3d border-[3px] border-ink bg-surface text-text hover:bg-surface-2",
  ghost: "text-text-2 transition-colors hover:bg-surface-2 hover:text-text",
  danger: "btn-3d bg-coral text-white hover:brightness-95",
};
const sizes: Record<Size, string> = {
  sm: "h-10 px-4 text-sm",
  md: "h-12 px-5 text-[15px]",
  lg: "h-14 px-6 text-[17px]",
  icon: "size-10 shrink-0 p-0",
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
        "h-10 rounded-md border-[3px] px-3.5 text-sm font-extrabold transition-colors",
        active ? "border-ink bg-ink text-bg" : "border-border bg-surface text-text-2 hover:border-ink hover:text-text",
        className,
      )}
      {...props}
    />
  );
}

export function Badge({ tone = "neutral", children, className }: { tone?: "neutral" | "good" | "warn" | "bad" | "info"; children: ReactNode; className?: string }) {
  const tones = {
    neutral: "bg-surface-2 text-text-2",
    good: "bg-green-soft text-green",
    warn: "bg-amber-soft text-amber",
    bad: "bg-coral-soft text-coral",
    info: "bg-primary-soft text-primary",
  };
  return <span className={cn("inline-flex items-center gap-1 rounded-sm px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wide", tones[tone], className)}>{children}</span>;
}

/** A line that fills as you go, ending at a station. */
export function ProgressBar({ value, className, label, color = "var(--primary)" }: { value: number; className?: string; label?: string; color?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div
      className={cn("relative flex h-3 w-full items-center", className)}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className="h-1.5 w-full rounded-full bg-border" />
      <div className="absolute left-0 h-1.5 rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: color }} />
      <span
        aria-hidden
        className="absolute right-0 size-3 rounded-full border-[3px]"
        style={{ borderColor: pct >= 100 ? color : "var(--border)", background: pct >= 100 ? color : "var(--surface)" }}
      />
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn("inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent", className)}
      aria-hidden
    />
  );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "w-full rounded-md border-[3px] border-ink bg-surface px-4 py-3 text-[15px] text-text placeholder:text-muted focus:border-primary focus:outline-none",
        className,
      )}
      {...props}
    />
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-12 w-full rounded-md border-[3px] border-ink bg-surface px-4 text-[15px] text-text placeholder:text-muted focus:border-primary focus:outline-none",
        className,
      )}
      {...props}
    />
  );
}

export function EmptyState({ title, body, children, icon }: { title: string; body?: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      {icon}
      <h3 className="text-lg font-bold">{title}</h3>
      {body && <p className="max-w-sm text-text-2">{body}</p>}
      {children}
    </div>
  );
}
