// Small shared UI primitives. Keep styling consistent across screens.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/util";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg" | "icon";

const base =
  "inline-flex items-center justify-center gap-2 rounded-xl font-extrabold disabled:opacity-50 disabled:pointer-events-none select-none";
const variants: Record<Variant, string> = {
  primary: "btn-ink bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "btn-ink bg-surface text-text hover:bg-surface-2",
  ghost: "text-text-2 transition-colors hover:bg-surface-2 hover:text-text",
  danger: "btn-ink bg-coral text-white",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-sm",
  md: "h-11 px-5 text-[15px]",
  lg: "h-13 px-7 text-base",
  icon: "size-9 shrink-0 p-0",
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

export function Card({ className, tape, children, ...props }: ComponentProps<"div"> & { tape?: "teal" | "gold" | "coral" }) {
  return (
    <div className={cn("sheet relative p-5", className)} {...props}>
      {tape && <span aria-hidden className="tape" style={{ background: `var(--tape-${tape})` }} />}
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
        "h-9 rounded-xl border-2 px-3.5 text-sm font-bold transition-all",
        active ? "-rotate-1 border-ink bg-primary-soft text-primary shadow-[2px_2px_0_var(--ink)]" : "border-dashed border-border bg-surface text-text-2 hover:border-ink-soft hover:bg-surface-2",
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
  return <span className={cn("inline-flex items-center gap-1 rounded-md border border-current/25 px-2 py-0.5 text-xs font-extrabold", tones[tone], className)}>{children}</span>;
}

export function ProgressBar({ value, className, label }: { value: number; className?: string; label?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div
      className={cn("h-3 w-full overflow-hidden rounded-full border-[1.5px] border-ink-soft bg-surface", className)}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className="h-full rounded-full bg-primary transition-[width] duration-500"
        style={{ width: `${pct}%`, backgroundImage: "repeating-linear-gradient(-45deg, transparent 0 5px, rgba(255,255,255,0.22) 5px 9px)" }}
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
        "w-full rounded-xl border-[1.5px] border-ink-soft/40 bg-surface px-4 py-3 text-[15px] text-text placeholder:text-muted focus:border-primary focus:outline-none",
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
        "h-11 w-full rounded-xl border-[1.5px] border-ink-soft/40 bg-surface px-4 text-[15px] text-text placeholder:text-muted focus:border-primary focus:outline-none",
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
