"use client";
import Link from "next/link";
import { X } from "lucide-react";
import { cn } from "@/lib/util";

/** Top of a focused study screen: close, how far along you are, and how many are left. */
export function SessionBar({
  back,
  title,
  value,
  count,
  children,
  narrow = false,
}: {
  back: string;
  title: string;
  value?: number;
  count?: string;
  children?: React.ReactNode;
  /** Line the bar up with a 40rem content column. */
  narrow?: boolean;
}) {
  const pct = value === undefined ? 0 : Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className={cn("z-20 -mx-2 flex shrink-0 items-center gap-4 px-2 py-2", value !== undefined && "sticky top-0 bg-bg", narrow && "sm:mx-auto sm:w-full sm:max-w-[40rem] sm:px-0")}>
      <Link href={back} aria-label="Close" className="frost flex size-10 shrink-0 items-center justify-center rounded-full text-text-2 transition-colors hover:text-text">
        <X className="size-4.5" strokeWidth={1.85} aria-hidden />
      </Link>
      {value !== undefined ? (
        <>
          <h1 className="sr-only">{title}</h1>
          <div
            className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--track)]"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${title} progress`}
          >
            <div className="h-full rounded-full bg-[var(--orange)] transition-[width] duration-500 ease-out" style={{ width: `${Math.max(pct, 2)}%` }} />
          </div>
        </>
      ) : (
        <span className="ui min-w-0 flex-1 truncate text-[0.9375rem] text-text-2">{title}</span>
      )}
      {count && (
        <span className="ui shrink-0 text-[0.875rem] tabular-nums text-text-2" aria-label="Progress">
          {count}
        </span>
      )}
      {children}
    </div>
  );
}
