"use client";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { dueText } from "@/components/study/RecallCard";
import { GoArrow, Pill } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { conceptById } from "@/lib/notebook";
import { nextDue, reviewCounts, reviewQueue } from "@/lib/srs";
import type { Notebook } from "@/lib/types";
import { dayKey } from "@/lib/util";

/** Today's goal: everything waiting now, plus what's already been done today. */
export function useDailyGoal(notebooks: Notebook[]) {
  const { profile } = useLinkly();
  const c = reviewCounts(notebooks, profile);
  const waiting = c.due + c.freshToday;
  const doneToday = profile.days[dayKey()]?.reviews ?? 0;
  const goal = Math.max(1, waiting + doneToday);
  return { waiting, doneToday, goal, fresh: c.freshToday, progress: Math.min(1, doneToday / goal) };
}

/** The first card waiting, so starting feels concrete. */
function firstUp(notebooks: Notebook[], profile: Parameters<typeof reviewQueue>[1]): { title: React.ReactNode; from: string } | null {
  const item = reviewQueue(notebooks, profile, { max: 1 })[0];
  if (!item) return null;
  const nb = notebooks.find((n) => n.id === item.notebookId);
  if (!nb) return null;
  if (item.kind === "myth") {
    const m = nb.myths.find((x) => x.id === item.mythId);
    return m ? { title: m.title, from: nb.title } : null;
  }
  const map = nb.maps.find((m) => m.id === item.mapId);
  const link = map?.links.find((l) => l.id === item.linkId);
  const a = map && link ? conceptById(map, link.source)?.label : undefined;
  const b = map && link ? conceptById(map, link.target)?.label : undefined;
  if (!a || !b) return null;
  return {
    title: (
      <>
        {a} <ArrowRight className="mb-1 inline size-6 text-muted" strokeWidth={1.75} aria-hidden /> {b}
      </>
    ),
    from: nb.title,
  };
}

/** Today's review as one card: when, what's first, how long, and a round arrow to start. */
export function TodayCard({ notebooks, href = "/session" }: { notebooks: Notebook[]; href?: string; week?: boolean }) {
  const { profile } = useLinkly();
  const { waiting, doneToday, fresh } = useDailyGoal(notebooks);
  const next = nextDue(notebooks);
  const up = waiting > 0 ? firstUp(notebooks, profile) : null;
  const mins = Math.max(1, Math.round(waiting * 0.8));

  if (waiting === 0) {
    return (
      <section aria-label="Today" className="sheet flex items-center gap-4 p-5">
        <span className="animate-check flex size-12 shrink-0 items-center justify-center rounded-full bg-ink text-on-primary">
          <Check className="size-6" strokeWidth={2} aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-[1.5rem] leading-tight">{doneToday > 0 ? "Today's goal is done" : "All caught up"}</h2>
          <p className="ui mt-0.5 text-[0.9375rem] text-text-2">{doneToday > 0 ? `${doneToday} cards today. ` : ""}{next ? `Next review ${dueText(next.toISOString())}.` : "Nothing scheduled yet."}</p>
        </div>
      </section>
    );
  }

  return (
    <Link href={href} aria-label={`Start today's review: ${waiting} ${waiting === 1 ? "card" : "cards"}`} className="sheet press block p-5">
      <p className="ui text-[0.9375rem] text-text-2">
        {waiting} {waiting === 1 ? "card" : "cards"} to review{fresh ? ` · ${fresh} new` : ""}
      </p>
      <h2 className="mt-1.5 text-[1.75rem] leading-[1.15]">{up?.title ?? "Today's review"}</h2>
      <p className="ui mt-1.5 text-[0.9375rem] text-text-2">{up ? `First up, from ${up.from}` : "From all your notebooks"}</p>
      <div className="mt-6 flex items-center gap-2">
        <Pill ink>Today</Pill>
        <Pill>~{mins} min</Pill>
        <GoArrow className="ml-auto" />
      </div>
    </Link>
  );
}
