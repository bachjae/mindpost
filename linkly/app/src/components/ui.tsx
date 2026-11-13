// Shared UI primitives. Paper, ink and one red pencil, built for thumbs: big targets, printed panels, one weight of line.
import Link from "next/link";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/util";

type Variant = "primary" | "ink" | "secondary" | "ghost" | "danger" | "paper";
type Size = "sm" | "md" | "lg" | "icon";

const base =
  "ui inline-flex items-center justify-center gap-2 rounded-xl font-bold tracking-[-0.005em] transition-[transform,box-shadow,background-color,color] duration-100 disabled:opacity-40 disabled:pointer-events-none disabled:shadow-none select-none whitespace-nowrap";
// Printed buttons: an ink edge that presses flat into the page.
const printed = "border-[1.5px] border-ink shadow-[var(--print)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none";
const variants: Record<Variant, string> = {
  primary: cn(printed, "bg-spot text-on-spot hover:bg-spot-hover"),
  ink: cn(printed, "bg-ink text-on-primary hover:bg-primary-hover"),
  secondary: cn(printed, "bg-surface text-text hover:bg-surface-2"),
  ghost: "text-text-2 hover:bg-surface-2 hover:text-text active:scale-[0.98]",
  danger: "border-[1.5px] border-dashed border-ink bg-transparent text-text hover:bg-ink hover:text-on-primary active:scale-[0.98]",
  // For use on an ink panel: a paper button with a red edge.
  paper: "border-[1.5px] border-bg bg-bg text-ink shadow-[3px_3px_0_0_var(--spot)] hover:bg-surface active:translate-x-[3px] active:translate-y-[3px] active:shadow-none",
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
        active ? "border-ink bg-ink text-on-primary shadow-[2px_2px_0_0_var(--spot)]" : "border-ink/30 bg-transparent text-text hover:border-ink",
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
        tone === "good" ? "border-spot bg-spot text-on-spot" : tone === "bad" || tone === "warn" ? "border-dashed border-spot text-spot-text" : tone === "info" ? "border-ink bg-ink text-on-primary" : "border-ink/40 text-text-2",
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
    <div className={cn("relative h-2 w-full overflow-hidden rounded-full border", onInk ? "border-on-primary/40 bg-on-primary/10" : "border-ink bg-surface", className)} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="h-full rounded-full bg-spot transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** A segmented meter, like an e-ink battery: how well something is known. */
export function Meter({ value, segments = 10, className, label, onInk }: { value: number; segments?: number; className?: string; label?: string; onInk?: boolean }) {
  const v = Math.max(0, Math.min(1, value));
  const lit = Math.round(v * segments);
  return (
    <div className={cn("flex h-2.5 gap-[3px]", className)} role="meter" aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      {Array.from({ length: segments }, (_, i) => (
        <span key={i} className={cn("flex-1 rounded-[2px] border", i < lit ? "border-spot bg-spot" : onInk ? "border-on-primary/30" : "border-ink/25 bg-surface")} />
      ))}
    </div>
  );
}

/** A progress ring with something in the middle. The arc is the red pencil. */
export function Ring({ value, size = 96, stroke = 9, children, className, label, track = "var(--surface-3)" }: { value: number; size?: number; stroke?: number; children?: ReactNode; className?: string; label?: string; track?: string }) {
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
            stroke="var(--spot)"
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

/** A red rubber stamp, turned a little. */
export function Stamp({ children, className, rotate = -10, animate = true }: { children: ReactNode; className?: string; rotate?: number; animate?: boolean }) {
  return (
    <span className={cn("stamp inline-flex items-center justify-center px-3 py-1 text-[0.8125rem]", animate && "animate-stamp", className)} style={{ ["--stamp-rot" as string]: `${rotate}deg`, transform: animate ? undefined : `rotate(${rotate}deg)` } as CSSProperties}>
      {children}
    </span>
  );
}

/** A burst of ink and red dots, for a right answer or a finished session. */
export function Burst({ count = 14, className }: { count?: number; className?: string }) {
  return (
    <span className={cn("pointer-events-none absolute inset-0", className)} aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + (i % 2) * 0.3;
        const d = 46 + (i % 3) * 22;
        return <span key={i} className={cn("burst-dot", i % 3 === 0 ? "bg-ink" : "bg-spot")} style={{ ["--bx" as string]: `${Math.cos(a) * d}px`, ["--by" as string]: `${Math.sin(a) * d}px`, animationDelay: `${(i % 4) * 25}ms`, width: i % 2 ? 6 : 9, height: i % 2 ? 6 : 9 } as CSSProperties} />;
      })}
    </span>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cn("inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent", className)} aria-hidden />;
}

const field = "w-full rounded-xl border-[1.5px] border-ink/40 bg-surface px-4 text-base text-text placeholder:text-muted focus:border-ink focus:outline-none focus:shadow-[var(--print)] transition-shadow";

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
  return <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-2xl [&>svg]:size-6", ink ? "bg-ink text-on-primary" : "border-[1.5px] border-ink bg-surface-2", className)}>{children}</span>;
}

/** A whole-card link: icon, title, one line of status, chevron. */
export function RowLink({ href, icon, title, meta, aside, className }: { href: string; icon: ReactNode; title: ReactNode; meta?: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn("sheet press flex min-h-[4.5rem] items-center gap-3.5 p-3.5", className)}>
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
