"use client";
import Link from "next/link";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { daysUntilExam, notebookMastery, reviewCounts } from "@/lib/srs";
import { Ring } from "./ui";
import type { Notebook } from "@/lib/types";
import { NotebookTabs } from "./NotebookTabs";

/** The top of every notebook page: round back button, the title, how well it's known, and its four tabs as pills. */
export function NotebookHeader({ nb, aside }: { nb: Notebook; aside?: React.ReactNode }) {
  const { profile } = useLinkly();
  const ideas = nb.maps.reduce((n, m) => n + m.concepts.length, 0);
  const mastery = notebookMastery(nb);
  const pct = Math.round(mastery * 100);
  const c = reviewCounts([nb], profile);
  const waiting = c.due + c.freshToday;
  const days = daysUntilExam(nb);
  return (
    <header className="mb-5 space-y-5">
      <div className="flex items-center gap-2">
        <Link href="/home" aria-label="Back to home" className="flex size-12 shrink-0 items-center justify-center rounded-full bg-surface hover:bg-surface-2">
          <ChevronLeft className="size-[1.375rem]" strokeWidth={1.75} aria-hidden />
        </Link>
        <span className="ml-auto" />
        {aside}
      </div>
      <div className="flex items-end gap-4 px-1">
        <div className="min-w-0 flex-1">
          <p className="ui text-[0.9375rem] text-text-2">
            {[nb.subject && nb.subject !== "General" ? nb.subject : null, `${nb.maps.length} ${nb.maps.length === 1 ? "topic" : "topics"}`, `${ideas} ideas`].filter(Boolean).join(" · ")}
          </p>
          <h1 className="mt-1 text-[2.25rem] leading-[1.08] sm:text-5xl">{nb.title}</h1>
        </div>
        <Ring value={mastery} size={64} stroke={5} label={`${pct}% known`} track="var(--surface)">
          <span className="ui text-[0.9375rem] font-medium leading-none tabular-nums">{pct}%</span>
          <span className="ui mt-0.5 text-[0.625rem] text-text-2">known</span>
        </Ring>
      </div>
      {(waiting > 0 || (days !== null && days >= 0)) && (
        <div className="ui flex flex-wrap gap-2 px-1 text-[0.875rem]">
          {waiting > 0 && (
            <Link href={`/session?nb=${nb.id}`} className="flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 font-medium text-on-primary active:scale-[0.98]">
              {waiting} to review <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
            </Link>
          )}
          {days !== null && days >= 0 && <span className="flex h-9 items-center rounded-full bg-surface px-4">{days === 0 ? "Exam today" : `Exam in ${days} ${days === 1 ? "day" : "days"}`}</span>}
        </div>
      )}
      <NotebookTabs nbId={nb.id} />
    </header>
  );
}

export function NotebookMissing() {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <h1 className="text-2xl">Notebook not found</h1>
      <p className="text-text-2">It may have been deleted.</p>
      <Link href="/home" className="ui font-semibold underline underline-offset-4">
        Back home
      </Link>
    </div>
  );
}
