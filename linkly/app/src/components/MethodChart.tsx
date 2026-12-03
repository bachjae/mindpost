"use client";
import { METHOD_LABEL, MIN_LATER, rankMethods } from "@/lib/methods";
import type { Profile } from "@/lib/types";
import { Art3D } from "./Art3D";

/** How much each way of studying leaves behind: the share remembered on a later day. */
export function MethodChart({ profile }: { profile: Profile }) {
  const { rows, best, tied } = rankMethods(profile);
  const ready = rows.some((r) => r.ranked);
  const title = best ? `Best for you so far: ${METHOD_LABEL[best].toLowerCase()}` : tied ? "Too close to call so far" : "What works best for you";
  const top = rows[0]?.n ?? 0;

  return (
    <section aria-labelledby="methods-h" data-hue={5} className="lens rounded-[1.75rem] [--y:0%]! p-6 sm:p-8">
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <h2 id="methods-h" className="serif text-[1.625rem] sm:text-[2rem]">
            {title}
          </h2>
          <p className="mt-1.5 max-w-md text-[0.9375rem] text-text-2">
            {ready
              ? "How much you still got right on a later day, by how you last studied it."
              : "Study a few different ways. When items come back on a later day, you’ll see which way made them stick."}
          </p>
        </div>
        <Art3D name="brain" className="-mr-3 -mt-4 size-24 shrink-0 sm:size-28" />
      </div>
      {rows.length > 0 ? (
        <ul className="relative mt-5 space-y-4">
          {rows.map((r) => {
            const pct = Math.round(r.share * 100);
            return (
              <li key={r.method}>
                <div className="flex items-baseline justify-between gap-3 text-[0.9375rem]">
                  <span className={r.method === best ? "font-semibold" : "font-medium"}>{METHOD_LABEL[r.method]}</span>
                  <span className="text-[0.8125rem] tabular-nums text-text-2">
                    {r.ranked ? (
                      <>
                        <span className="font-semibold text-text">{pct}%</span> of {r.n}
                      </>
                    ) : (
                      `${r.n} of ${MIN_LATER} answers so far`
                    )}
                  </span>
                </div>
                <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-[var(--track)]" aria-hidden>
                  {r.ranked && <div className="h-full rounded-full" style={{ width: `${Math.max(2, pct)}%`, background: r.method === best ? "var(--orange)" : "var(--bar)" }} />}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="relative mt-5 rounded-2xl bg-[var(--track)] px-4 py-3 text-[0.875rem]">Come back tomorrow for your first results. Each method needs {MIN_LATER} later answers before it&rsquo;s ranked.</p>
      )}
      {ready && <p className="relative mt-5 text-[0.8125rem] text-text-2">{best ? "A guide, not a rule: some material is simply harder." : tied ? "Keep mixing methods and this will get clearer." : `Two methods need ${MIN_LATER} later answers to compare.`}</p>}
      {!ready && top > 0 && <p className="relative mt-5 text-[0.8125rem] text-text-2">Nothing is ranked until it has {MIN_LATER} later answers.</p>}
    </section>
  );
}
