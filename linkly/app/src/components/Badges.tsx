"use client";
// Badges on the Progress page, as a quiet list: earned ones get a tick, the rest a thin bar showing how far along they are.
import { Check } from "lucide-react";
import { badges } from "@/lib/badges";
import { useLinkly } from "@/lib/store/StoreProvider";
import { cn } from "@/lib/util";

export function Badges() {
  const { profile, notebooks } = useLinkly();
  const all = badges(profile, notebooks);
  const earned = all.filter((b) => b.earned).length;
  return (
    <section aria-labelledby="badges-h" data-testid="badges">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="badges-h" className="text-[1.0625rem]">
          Badges
        </h2>
        <span className="ui text-[0.8125rem] tabular-nums text-text-2">
          {earned} of {all.length}
        </span>
      </div>
      <ul className="sheet mt-3 divide-y divide-border overflow-hidden">
        {all.map((b) => (
          <li key={b.id} data-earned={b.earned} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className={cn("ui text-[0.875rem] font-medium leading-snug", !b.earned && "text-text-2")}>{b.name}</p>
              <p className="ui mt-0.5 text-[0.75rem] leading-snug text-muted">{b.how}</p>
            </div>
            {b.earned ? (
              <span className="flex size-6 shrink-0 items-center justify-center rounded-pill bg-hl-green text-ink">
                <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
              </span>
            ) : (
              <div className="h-1 w-12 shrink-0 overflow-hidden rounded-pill bg-surface-3" role="progressbar" aria-valuenow={Math.round(b.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`${b.name}: ${Math.round(b.progress * 100)}%`}>
                <div className="h-full rounded-pill bg-ink" style={{ width: `${Math.round(b.progress * 100)}%` }} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
