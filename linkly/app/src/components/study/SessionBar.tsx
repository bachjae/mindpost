"use client";
import Link from "next/link";
import { X } from "lucide-react";

/** Top bar for focused study sessions: precision close button, luminous indigo progress rail, and tabular telemetry. */
export function SessionBar({ back, title, value, count, children }: { back: string; title: string; value?: number; count?: string; children?: React.ReactNode }) {
  const pct = value === undefined ? 0 : Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className="sticky top-0 z-20 -mx-3 mb-7 border-b border-border/70 bg-bg/80 px-3 pb-3 pt-3 backdrop-blur-xl sm:pt-4">
      <div className="flex items-center gap-3.5">
        <Link
          href={back}
          aria-label="Close"
          className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-text-2 transition-colors hover:border-border-strong hover:bg-surface-2 hover:text-text"
        >
          <X className="size-4" strokeWidth={2} aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          {value !== undefined ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="ui truncate text-[0.75rem] font-medium tracking-tight text-text-2">{title}</span>
              </div>
              <div
                className="relative h-1.5 overflow-hidden rounded-pill bg-surface-3"
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${title} progress`}
              >
                <div
                  className="h-full rounded-pill transition-[width] duration-500 ease-out"
                  style={{
                    width: `${Math.max(pct, 3)}%`,
                    background: "linear-gradient(90deg, var(--accent), color-mix(in srgb, var(--accent) 72%, #38bdf8))",
                    boxShadow: "0 0 12px var(--accent-glow)",
                  }}
                />
              </div>
            </div>
          ) : (
            <span className="ui block truncate text-[0.9375rem] font-semibold tracking-tight text-text">{title}</span>
          )}
        </div>
        {count && (
          <span
            className="mono shrink-0 rounded-lg border border-border bg-surface px-2.5 py-1 text-[0.75rem] font-medium text-text-2"
            aria-label="Progress"
          >
            {count}
          </span>
        )}
        {children}
      </div>
    </div>
  );
}
