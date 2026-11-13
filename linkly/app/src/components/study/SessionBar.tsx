"use client";
import Link from "next/link";
import { X } from "lucide-react";
import { ProgressBar } from "../ui";

/** The top of a study session: close, how far along, and anything extra (a timer, a finish button). */
export function SessionBar({ back, title, value, count, children }: { back: string; title: string; value?: number; count?: string; children?: React.ReactNode }) {
  return (
    <div className="sticky top-0 z-20 -mx-4 mb-5 flex items-center gap-3 bg-bg/85 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6">
      <Link href={back} aria-label="Close" className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-surface-2">
        <X className="size-6" strokeWidth={1.75} aria-hidden />
      </Link>
      <div className="min-w-0 flex-1">
        {value !== undefined ? <ProgressBar value={value} label={`${title} progress`} className="h-2" /> : <span className="ui block truncate text-[0.875rem] font-semibold">{title}</span>}
      </div>
      {count && (
        <span className="ui shrink-0 text-[0.8125rem] font-semibold tabular-nums text-text-2" aria-label="Progress">
          {count}
        </span>
      )}
      {children}
    </div>
  );
}
