"use client";
import { ArrowRight, Check } from "lucide-react";
import { dueText } from "@/components/study/RecallCard";
import { ButtonLink } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { nextDue, reviewCounts } from "@/lib/srs";
import type { Notebook } from "@/lib/types";
import { cn, weekStats } from "@/lib/util";

/** The one loud thing on Home and Study: what's waiting today and a single button to start. */
export function TodayCard({ notebooks, href = "/session", week = true }: { notebooks: Notebook[]; href?: string; week?: boolean }) {
  const { profile } = useLinkly();
  const c = reviewCounts(notebooks, profile);
  const waiting = c.due + c.freshToday;
  const next = nextDue(notebooks);
  const w = weekStats(profile);
  return (
    <section aria-label="Today" className="sheet-ink p-5 sm:p-6">
      <div className="ui text-[0.6875rem] font-bold uppercase tracking-[0.08em] opacity-70">Today</div>
      {waiting > 0 ? (
        <>
          <h1 className="mt-2 flex items-baseline gap-3 font-sans">
            <span className="text-6xl font-extrabold leading-none tracking-tight tabular-nums">{waiting}</span>
            <span className="text-xl font-semibold">to review</span>
          </h1>
          <p className="ui mt-2 text-[0.875rem] opacity-80">
            About {Math.max(1, Math.round(waiting * 0.8))} min{c.freshToday ? ` · ${c.freshToday} new` : ""}
          </p>
          <ButtonLink href={href} variant="paper" size="lg" className="mt-5 w-full sm:w-auto">
            Study now <ArrowRight className="size-5" strokeWidth={2} aria-hidden />
          </ButtonLink>
        </>
      ) : (
        <>
          <h1 className="mt-2 flex items-center gap-3 font-sans text-3xl font-extrabold tracking-tight">
            <Check className="size-8" strokeWidth={2.5} aria-hidden /> All caught up
          </h1>
          <p className="ui mt-2 text-[0.875rem] opacity-80">{next ? `Next review ${dueText(next.toISOString())}` : "Nothing scheduled yet"}</p>
        </>
      )}
      {week && (
        <ol className="ui mt-5 flex gap-2 border-t border-on-primary/20 pt-4" aria-label={`Studied ${w.activeDays} of the last 7 days`}>
          {w.dots.map((d, i) => (
            <li key={d.key} className="flex flex-1 flex-col items-center gap-1.5 text-[0.625rem] font-semibold opacity-80">
              <span className={cn("flex size-7 items-center justify-center rounded-full border-[1.5px] border-on-primary/60", d.active && "border-on-primary bg-on-primary text-ink", i === w.dots.length - 1 && !d.active && "border-dashed")}>
                {d.active && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
              </span>
              {new Date(d.key + "T12:00").toLocaleDateString(undefined, { weekday: "narrow" })}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
