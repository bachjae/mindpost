"use client";
import Link from "next/link";
import { X } from "lucide-react";

/** The top of an answering screen: close, a thick progress bar, how far along, and anything extra (a timer, a finish button). */
export function SessionBar({ back, title, value, count, children }: { back: string; title: string; value?: number; count?: string; children?: React.ReactNode }) {
  const pct = value === undefined ? 0 : Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className="sticky top-0 z-20 -mx-2 mb-6 bg-bg/90 px-2 pb-2 pt-3 backdrop-blur-md sm:pt-5">
      <div className="flex items-center gap-4">
        <Link href={back} aria-label="Close" className="flex size-10 shrink-0 items-center justify-center rounded-pill text-muted transition-colors hover:bg-surface hover:text-text">
          <X className="size-6" strokeWidth={2.5} aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          {value !== undefined ? (
            <div className="h-4 overflow-hidden rounded-pill bg-surface-3" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${title} progress`}>
              <div className="h-full rounded-pill bg-duo transition-[width] duration-500 ease-out" style={{ width: `${Math.max(pct, 3)}%` }}>
                <div className="mx-2 mt-1 h-1 rounded-pill bg-white/30" />
              </div>
            </div>
          ) : (
            <span className="ui block truncate text-[0.9375rem] font-bold">{title}</span>
          )}
        </div>
        {count && (
          <span className="ui shrink-0 text-[0.875rem] font-bold tabular-nums text-muted" aria-label="Progress">
            {count}
          </span>
        )}
        {children}
      </div>
    </div>
  );
}
