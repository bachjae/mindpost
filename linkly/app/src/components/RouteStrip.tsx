"use client";
import { TrainFront } from "lucide-react";
import type { RouteStop } from "@/lib/route";
import { cn } from "@/lib/util";

/**
 * A trip drawn as a line of stations. `at` = index of the stop the rider is heading to
 * (everything before it is done). A dashed segment means you change trains there.
 */
export function RouteStrip({ stops, at = -1, className, maxStops = 8, label = "Route" }: { stops: RouteStop[]; at?: number; className?: string; maxStops?: number; label?: string }) {
  if (!stops.length) return null;
  // Keep the strip readable: the start, the end, and the stops around the rider.
  let shown = stops.map((s, i) => ({ s, i }));
  if (stops.length > maxStops) {
    const center = at >= 0 ? at : 0;
    const inner = maxStops - 2;
    const lo = Math.max(1, Math.min(center - Math.floor(inner / 2), stops.length - 1 - inner));
    shown = [shown[0], ...shown.slice(lo, lo + inner), shown[stops.length - 1]];
  }
  return (
    <ol className={cn("grid w-full", className)} style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))` }} aria-label={label}>
      {shown.map(({ s, i }, k) => {
        const done = at >= 0 && i < at;
        const current = i === at;
        const next = shown[k + 1];
        const skipped = next && next.i !== i + 1; // stops hidden between these two
        const change = next && stops[next.i].transfer;
        return (
          <li key={`${s.key}-${i}`} className="relative flex min-w-0 flex-col gap-1.5" aria-current={current ? "step" : undefined}>
            {next && (
              <span
                aria-hidden
                className={cn("absolute left-3 top-[0.6875rem] h-1.5 w-full rounded-full", change ? "border-t-[0.1875rem] border-dashed border-border-strong" : done ? "bg-line-green" : "bg-border")}
                style={skipped && !change ? { background: "repeating-linear-gradient(90deg, var(--border-strong) 0 6px, transparent 6px 11px)" } : undefined}
              />
            )}
            <span
              className={cn(
                "relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border-4",
                current ? "border-primary bg-primary" : done ? "border-line-green bg-line-green" : "border-border-strong bg-surface",
              )}
            >
              {current && <TrainFront className="size-3.5 text-on-primary" aria-hidden />}
            </span>
            <span className={cn("truncate pr-1 text-xs font-extrabold leading-tight", current ? "text-text" : "text-text-2")} title={s.label}>
              {s.transfer && <span className="block text-[0.6875rem] font-extrabold text-amber">change</span>}
              {s.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
