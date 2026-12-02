"use client";
import Link from "next/link";
import { dueText } from "@/components/study/RecallCard";
import { useLinkly } from "@/lib/store/StoreProvider";
import { nextDue, practiceCounts } from "@/lib/srs";
import type { Notebook } from "@/lib/types";
import { dayKey } from "@/lib/util";

/** What's waiting today, said once, with the way in. */
export function TodayCard({ notebooks, href = "/review" }: { notebooks: Notebook[]; href?: string }) {
  const { profile } = useLinkly();
  const { waiting } = practiceCounts(notebooks, profile);
  const doneToday = profile.days[dayKey()]?.reviews ?? 0;
  const next = nextDue(notebooks);
  const mins = Math.max(1, Math.round(waiting * 0.4));
  const done = waiting === 0;

  return (
    <section aria-label="Today" data-testid="today" className="flex flex-wrap items-center justify-between gap-x-6 gap-y-5">
      <div className="min-w-0">
        <h2 className="text-[1.0625rem]">{done ? (doneToday > 0 ? "All done for today" : "All caught up") : `${waiting} to practise`}</h2>
        <p className="mt-0.5 text-[0.875rem] text-text-2">
          {done
            ? next
              ? `Next review ${dueText(next.toISOString())}.`
              : "Nothing is waiting."
            : `About ${mins} min${doneToday > 0 ? `, ${doneToday} answered so far` : ""}`}
        </p>
      </div>
      <div className="flex w-full items-center gap-2 sm:w-auto">
        {!done && (
          <Link href="/feed" className="flex h-11 items-center rounded-md px-3 text-[0.875rem] font-medium text-text-2 transition-colors hover:bg-surface-2 hover:text-text sm:h-9">
            Flashcards
          </Link>
        )}
        <Link
          href={href}
          aria-label={done ? undefined : `Start review: ${waiting} waiting`}
          className={
            done
              ? "flex h-11 items-center rounded-md border border-border-strong px-4 text-[0.875rem] font-medium transition-colors hover:bg-surface-2 sm:h-9"
              : "order-first flex h-11 flex-1 items-center justify-center rounded-md bg-primary px-4 text-[0.875rem] font-medium text-on-primary transition-colors hover:bg-primary-hover sm:order-none sm:h-9 sm:flex-none"
          }
        >
          {done ? "Practise anyway" : doneToday ? "Keep going" : "Start review"}
        </Link>
      </div>
    </section>
  );
}
