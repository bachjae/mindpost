"use client";
import Link from "next/link";
import { X } from "lucide-react";
import { cn } from "@/lib/util";

/** Top of a focused study screen: close, how far along you are, and how many are left. */
export function SessionBar({ back, title, value, count, children }: { back: string; title: string; value?: number; count?: string; children?: React.ReactNode }) {
  const pct = value === undefined ? 0 : Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className={cn("z-20 -mx-2 flex shrink-0 items-center gap-4 px-2 py-2", value !== undefined && "sticky top-0 bg-bg")}>
      <Link href={back} aria-label="Close" className="frost flex size-10 shrink-0 items-center justify-center rounded-full text-text-2 transition-colors hover:text-text">
        <X className="size-4.5" strokeWidth={1.85} aria-hidden />
      </Link>
      {value !== undefined ? (
        <>
          <h1 className="sr-only">{title}</h1>
          <div className="flex min-w-0 flex-1 justify-center">
            <div
              className="h-1.5 w-full max-w-[40rem] overflow-hidden rounded-full bg-[var(--track)]"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${title} progress`}
            >
              <div className="h-full rounded-full bg-[var(--orange)] transition-[width] duration-500 ease-out" style={{ width: `${Math.max(pct, 2)}%` }} />
            </div>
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
