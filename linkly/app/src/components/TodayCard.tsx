"use client";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react";
import { onGlass, ProgressCard } from "@/components/home/Cards";
import { dueText } from "@/components/study/RecallCard";
import { useLinkly } from "@/lib/store/StoreProvider";
import { nextDue, practiceCounts } from "@/lib/srs";
import type { Notebook } from "@/lib/types";
import { dayKey } from "@/lib/util";

/** Today: how many are waiting before you start, how far you've got once you have. */
export function TodayCard({ notebooks, href = "/review" }: { notebooks: Notebook[]; href?: string }) {
  const { profile } = useLinkly();
  const { waiting } = practiceCounts(notebooks, profile);
  const doneToday = profile.days[dayKey()]?.reviews ?? 0;
  const next = nextDue(notebooks);
  const mins = Math.max(1, Math.round(waiting * 0.4));
  const done = waiting === 0;
  const value = done ? 1 : doneToday / (waiting + doneToday);

  const text = done
    ? { figure: doneToday > 0 ? "All done" : "All caught up", note: next ? `Next review ${dueText(next.toISOString())}.` : "Nothing is waiting." }
    : doneToday > 0
      ? { figure: `${Math.round(value * 100)}%`, note: `${doneToday} done, ${waiting} to practise, about ${mins} min` }
      : { figure: String(waiting), unit: "to practise", note: `About ${mins} min` };

  return (
    <section aria-label="Today" data-testid="today">
      <ProgressCard value={value} {...text}>
        <Link
          href={href}
          aria-label={done ? undefined : `Start review: ${waiting} waiting`}
          className={onGlass}
        >
          {done ? "Practise anyway" : doneToday ? "Keep going" : "Start review"}
          <ArrowRight className="size-4" weight="bold" aria-hidden />
        </Link>
      </ProgressCard>
    </section>
  );
}
