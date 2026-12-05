"use client";
import { useState } from "react";
import { METHOD_LABEL, MIN_LATER, rankMethods } from "@/lib/methods";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/util";
import { Art3D } from "./Art3D";

const FIRST = 4;

/** How much each way of studying leaves behind: the share remembered on a later day. One short row of glass. */
export function MethodChart({ profile }: { profile: Profile }) {
  const { rows, best, tied } = rankMethods(profile);
  const [all, setAll] = useState(false);
  const ready = rows.some((r) => r.ranked);
  const shown = all ? rows : rows.slice(0, FIRST);
  const title = best ? `Best for you so far: ${METHOD_LABEL[best].toLowerCase()}` : tied ? "Too close to call so far" : "What works best for you";
  const about = best
    ? "How much you still got right on a later day. A guide, not a rule: some material is simply harder."
    : tied
      ? "Keep mixing methods and this will get clearer."
      : ready
        ? `Two methods need ${MIN_LATER} later answers to compare.`
        : rows.length
          ? `A way of studying is ranked after ${MIN_LATER} answers on a later day.`
          : "Study a few different ways. When items come back on a later day, you’ll see which way made them stick.";

  return (
    <section
      aria-labelledby="methods-h"
      data-hue={5}
      className={cn("lens grid items-center gap-x-8 gap-y-3.5 rounded-[1.5rem] px-5 py-4 [--d:12rem]! [--x:3.5rem]! [--y:50%]! sm:px-6", rows.length > 0 && "lg:grid-cols-[1fr_1.35fr]")}
    >
      <div className="relative flex items-center gap-4 sm:gap-5">
        <Art3D name="brain" className="size-12 shrink-0 sm:size-14" />
        <div className="min-w-0">
          <h2 id="methods-h" className="serif text-[1.375rem] sm:text-[1.5rem]">
            {title}
          </h2>
          <p className="mt-1 text-pretty text-[0.8125rem] text-text-2 sm:text-[0.875rem]">{about}</p>
        </div>
      </div>
      {rows.length > 0 && (
        <div className="relative">
          <ul className={cn("grid gap-x-8 gap-y-3 sm:grid-cols-2", !all && rows.length > FIRST && "max-sm:[&>:nth-child(n+4)]:hidden")}>
            {shown.map((r) => {
              const pct = Math.round(r.share * 100);
              return (
                <li key={r.method}>
                  <div className="flex items-baseline justify-between gap-3 text-[0.875rem]">
                    <span className={r.method === best ? "font-semibold" : "font-medium"}>{METHOD_LABEL[r.method]}</span>
                    <span className="text-[0.8125rem] tabular-nums text-text-2">{r.ranked ? `${pct}% of ${r.n}` : `${r.n} of ${MIN_LATER} answers`}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--track)]" aria-hidden>
                    <div
                      className={cn("h-full rounded-full", !r.ranked && "opacity-40")}
                      style={{ width: `${r.ranked ? Math.max(2, pct) : (r.n / MIN_LATER) * 100}%`, background: r.method === best ? "var(--orange)" : "var(--bar)" }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          {rows.length > FIRST && (
            <button
              type="button"
              aria-expanded={all}
              onClick={() => setAll((v) => !v)}
              className="-mb-2.5 -ml-3 mt-1 inline-flex h-10 items-center rounded-full px-3 text-[0.8125rem] font-medium text-text-2 transition-colors hover:text-text"
            >
              {all ? "Show fewer" : `Show all ${rows.length}`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
