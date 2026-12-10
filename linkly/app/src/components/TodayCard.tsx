"use client";
import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react";
import { ProgressCard } from "@/components/home/Cards";
import { dueText } from "@/components/study/RecallCard";
import { useLinkly } from "@/lib/store/StoreProvider";
import { nextDue } from "@/lib/srs";
import { practiceCounts } from "@/lib/pop";
import type { Notebook } from "@/lib/types";
import { dayKey } from "@/lib/util";
import { balanceMs, earnSettings, gate, minutesText } from "@/lib/earn";

const noop = () => () => {};
const localDay = () => new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });

/** Today: how many are waiting before you start, how far you've got once you have. */
export function TodayCard({ notebooks, href = "/review", className }: { notebooks: Notebook[]; href?: string; className?: string }) {
  const { profile } = useLinkly();
  // The device's own day, read after mount so a prerendered page never shows the server's date.
  const today = useSyncExternalStore(noop, localDay, () => "");
  const { waiting } = practiceCounts(notebooks, profile);
  const day = profile.days[dayKey()];
  const doneToday = day?.reviews ?? 0;
  const next = nextDue(notebooks);
  const mins = Math.max(1, Math.round(waiting * 0.4));
  const done = waiting === 0;
  const value = done ? 1 : doneToday / (waiting + doneToday);

  const text = done
    ? { figure: doneToday > 0 ? "All done" : "All caught up", note: next ? `Next review ${dueText(next.toISOString())}.` : "Nothing is waiting." }
    : doneToday > 0
      ? { figure: `${Math.round(value * 100)}%`, note: `${doneToday} done, ${waiting} to review, about ${mins} min` }
      : { figure: String(waiting), unit: "to review", note: `About ${mins} min` };

  // With earned scroll time on, the third fact is the student's apps: locked, or the minutes banked.
  const scrollFact = () => {
    const g = gate(profile, notebooks);
    return { label: "Scroll time", value: g.met ? minutesText(balanceMs(profile)) : `${Math.max(0, g.goal - g.done)} to unlock` };
  };
  // The streak lives in the profile chip; here, only today.
  const facts = [
    { label: "Done today", value: String(doneToday) },
    // The big number already says how many wait, so the facts don't repeat it.
    { label: "Right today", value: doneToday ? `${Math.round(((day?.correct ?? 0) / doneToday) * 100)}%` : "None yet" },
    earnSettings(profile).on ? scrollFact() : { label: "Time left", value: done ? "None" : `${mins} min` },
  ];

  return (
    <section aria-label="Today" data-testid="today" className={className}>
      <ProgressCard compact value={value} facts={facts} date={today} {...text}>
        <Link
          href={href}
          aria-label={done ? undefined : `Start review: ${waiting} waiting`}
          className="mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-primary px-4.5 text-[0.9375rem] font-medium text-on-primary transition-colors hover:bg-primary-hover sm:mt-4 sm:h-12 sm:px-7"
        >
          {done ? "Review anyway" : doneToday ? "Keep going" : "Start review"}
          <ArrowRight className="size-4" weight="bold" aria-hidden />
        </Link>
      </ProgressCard>
    </section>
  );
}
