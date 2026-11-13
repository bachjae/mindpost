"use client";
import Link from "next/link";
import { X } from "lucide-react";
import { ProgressBar } from "../ui";

/** The top of a study session: close, how far along, and anything extra (a timer, a finish button). */
export function SessionBar({ back, title, value, count, children }: { back: string; title: string; value?: number; count?: string; children?: React.ReactNode }) {
  return (
    <div className="sticky top-0 z-20 -mx-1 mb-5 pt-2 sm:pt-3">
      <div className="flex min-h-14 items-center gap-3 rounded-full border-[1.5px] border-ink bg-surface py-1.5 pl-1.5 pr-2 shadow-[var(--print)]">
        <Link href={back} aria-label="Close" className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-surface-2">
          <X className="size-5" strokeWidth={2} aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          {value !== undefined ? <ProgressBar value={value} label={`${title} progress`} className="h-2.5" /> : <span className="ui block truncate text-[0.875rem] font-bold">{title}</span>}
        </div>
        {count && (
          <span className="ui shrink-0 pr-1 text-[0.8125rem] font-bold tabular-nums text-text-2" aria-label="Progress">
            {count}
          </span>
        )}
        {children}
      </div>
    </div>
  );
}
