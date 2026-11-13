"use client";
import { ArrowRight, Check } from "lucide-react";
import { dueText } from "@/components/study/RecallCard";
import { ButtonLink, Ring } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { nextDue, reviewCounts, reviewQueue } from "@/lib/srs";
import { conceptById } from "@/lib/notebook";
import type { Notebook } from "@/lib/types";
import { cn, dayKey, weekStats } from "@/lib/util";

/** Today's goal: everything waiting now, plus what's already been done today. */
export function useDailyGoal(notebooks: Notebook[]) {
  const { profile } = useLinkly();
  const c = reviewCounts(notebooks, profile);
  const waiting = c.due + c.freshToday;
  const doneToday = profile.days[dayKey()]?.reviews ?? 0;
  const goal = Math.max(1, waiting + doneToday);
  return { waiting, doneToday, goal, fresh: c.freshToday, progress: Math.min(1, doneToday / goal) };
}

/** A peek at the first card waiting, so starting feels concrete. */
function firstUp(notebooks: Notebook[], profile: Parameters<typeof reviewQueue>[1]): { a: string; b: string } | { myth: string } | null {
  const item = reviewQueue(notebooks, profile, { max: 1 })[0];
  if (!item) return null;
  const nb = notebooks.find((n) => n.id === item.notebookId);
  if (!nb) return null;
  if (item.kind === "myth") {
    const m = nb.myths.find((x) => x.id === item.mythId);
    return m ? { myth: m.title } : null;
  }
  const map = nb.maps.find((m) => m.id === item.mapId);
  const link = map?.links.find((l) => l.id === item.linkId);
  const a = map && link ? conceptById(map, link.source)?.label : undefined;
  const b = map && link ? conceptById(map, link.target)?.label : undefined;
  return a && b ? { a, b } : null;
}

/** The one loud thing on Home and Study: today's goal as a ring, what's waiting, and a single button to start. */
export function TodayCard({ notebooks, href = "/session", week = true }: { notebooks: Notebook[]; href?: string; week?: boolean }) {
  const { profile } = useLinkly();
  const { waiting, doneToday, goal, fresh, progress } = useDailyGoal(notebooks);
  const next = nextDue(notebooks);
  const w = weekStats(profile);
  const met = waiting === 0 && doneToday > 0;
  const up = waiting > 0 ? firstUp(notebooks, profile) : null;
  return (
    <section aria-label="Today" className="sheet-ink dot-grid relative overflow-hidden p-5 sm:p-6">
      <div className="flex items-center gap-5">
        <Ring value={met ? 1 : progress} size={104} stroke={10} track="color-mix(in srgb, var(--on-primary) 16%, transparent)" label={`${doneToday} of ${goal} done today`}>
          {met ? (
            <Check className="size-10 text-spot" strokeWidth={3} aria-hidden />
          ) : (
            <>
              <span className="font-display text-[2rem] font-bold leading-none tabular-nums">{doneToday}</span>
              <span className="ui mt-0.5 text-[0.625rem] font-bold uppercase tracking-[0.1em] opacity-60">of {goal}</span>
            </>
          )}
        </Ring>
        <div className="min-w-0 flex-1">
          <div className="ui text-[0.6875rem] font-bold uppercase tracking-[0.1em] text-spot">Today&apos;s goal</div>
          {waiting > 0 ? (
            <>
              <h2 className="mt-1 font-display text-[1.75rem] leading-[1.05] sm:text-3xl">
                <span className="tabular-nums">{waiting}</span> {waiting === 1 ? "card" : "cards"} to go
              </h2>
              <p className="ui mt-1.5 text-[0.8125rem] opacity-70">
                About {Math.max(1, Math.round(waiting * 0.8))} min{fresh ? ` · ${fresh} new` : ""}
              </p>
            </>
          ) : (
            <>
              <h2 className="mt-1 font-display text-[1.75rem] leading-[1.05] sm:text-3xl">{met ? "Goal met." : "All caught up."}</h2>
              <p className="ui mt-1.5 text-[0.8125rem] opacity-70">{next ? `Next review ${dueText(next.toISOString())}` : "Nothing scheduled yet"}</p>
            </>
          )}
        </div>
      </div>
      {up && (
        <p className="ui mt-4 flex flex-wrap items-center gap-1.5 text-[0.8125rem]">
          <span className="font-bold uppercase tracking-[0.08em] opacity-60">First up</span>
          {"myth" in up ? (
            <span className="rounded-full border border-on-primary/30 px-2.5 py-0.5 font-semibold">Myth: {up.myth}</span>
          ) : (
            <>
              <span className="rounded-full border border-on-primary/30 px-2.5 py-0.5 font-semibold">{up.a}</span>
              <ArrowRight className="size-3.5 text-spot" strokeWidth={2.5} aria-hidden />
              <span className="rounded-full border border-on-primary/30 px-2.5 py-0.5 font-semibold">{up.b}</span>
            </>
          )}
        </p>
      )}
      {waiting > 0 && (
        <ButtonLink href={href} variant="primary" size="lg" className="mt-4 w-full border-bg shadow-[3px_3px_0_0_var(--bg)] sm:w-auto">
          {doneToday > 0 ? "Keep going" : "Start today's review"} <ArrowRight className="size-5" strokeWidth={2.25} aria-hidden />
        </ButtonLink>
      )}
      {met && <p className="hand mt-3 -rotate-2 text-[1.5rem] text-spot">{doneToday} cards today. Nice work!</p>}
      {week && (
        <ol className="ui mt-5 flex gap-1.5 border-t border-on-primary/15 pt-4" aria-label={`Studied ${w.activeDays} of the last 7 days`}>
          {w.dots.map((d, i) => {
            const today = i === w.dots.length - 1;
            return (
              <li key={d.key} className={cn("flex flex-1 flex-col items-center gap-1.5 text-[0.625rem] font-bold", today ? "opacity-100" : "opacity-70")}>
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full border-[1.5px]",
                    d.active ? "border-spot bg-spot text-on-spot" : today ? "border-dashed border-on-primary/70" : "border-on-primary/25",
                  )}
                  style={d.active ? { transform: `rotate(${(i % 3) * 7 - 7}deg)` } : undefined}
                >
                  {d.active && <Check className="size-4" strokeWidth={3.25} aria-hidden />}
                </span>
                {today ? "Today" : new Date(d.key + "T12:00").toLocaleDateString(undefined, { weekday: "narrow" })}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
