// Small shared UI primitives. Keep styling consistent across screens.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/util";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg" | "icon";

const base =
  "inline-flex items-center justify-center gap-2 rounded-2xl font-black disabled:opacity-45 disabled:pointer-events-none select-none whitespace-nowrap";
const variants: Record<Variant, string> = {
  primary: "btn-3d bg-primary text-on-primary hover:bg-primary-hover [--lip:var(--primary-lip)]",
  secondary: "btn-3d border-2 border-border bg-surface text-text hover:bg-surface-2 [--lip:var(--border)]",
  ghost: "rounded-xl font-extrabold text-text-2 transition-colors hover:bg-surface-2 hover:text-text",
  danger: "btn-3d bg-coral text-white hover:brightness-95 [--lip:var(--coral-lip)]",
};
const sizes: Record<Size, string> = {
  sm: "h-10 px-4 text-sm",
  md: "h-12 px-5 text-base",
  lg: "h-14 px-6 text-lg",
  icon: "size-11 shrink-0 p-0",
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
        "h-10 rounded-full border-2 px-4 text-sm font-extrabold transition-colors",
        active ? "border-primary bg-primary-soft text-primary-text" : "border-border bg-surface text-text-2 hover:border-border-strong hover:text-text",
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
    info: "bg-blue-soft text-blue",
  };
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold", tones[tone], className)}>{children}</span>;
}

/** A chunky rounded bar that fills as you go. */
export function ProgressBar({ value, className, label, color = "var(--line-green)" }: { value: number; className?: string; label?: string; color?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div
      className={cn("relative h-3 w-full overflow-hidden rounded-full bg-surface-3", className)}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className="h-full rounded-full shadow-[inset_0_-3px_0_rgba(0,0,0,0.08)] transition-[width] duration-500" style={{ width: `${pct}%`, background: color }} />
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
        "w-full rounded-2xl border-2 border-border bg-surface-2 px-4 py-3 text-base font-semibold text-text placeholder:font-semibold placeholder:text-muted focus:border-primary focus:bg-surface focus:outline-none",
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
        "h-12 w-full rounded-2xl border-2 border-border bg-surface-2 px-4 text-base font-semibold text-text placeholder:font-semibold placeholder:text-muted focus:border-primary focus:bg-surface focus:outline-none",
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
      <h3 className="text-xl font-black">{title}</h3>
      {body && <p className="max-w-sm text-text-2">{body}</p>}
      {children}
    </div>
  );
}
