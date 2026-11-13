"use client";
import Link from "next/link";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { daysUntilExam, notebookMastery, reviewCounts } from "@/lib/srs";
import { Ring } from "./ui";
import type { Notebook } from "@/lib/types";
import { NotebookTabs } from "./NotebookTabs";

/** The top of every notebook page: back, title, how well it's known, and its four tabs. */
export function NotebookHeader({ nb, aside }: { nb: Notebook; aside?: React.ReactNode }) {
  const { profile } = useLinkly();
  const ideas = nb.maps.reduce((n, m) => n + m.concepts.length, 0);
  const mastery = notebookMastery(nb);
  const pct = Math.round(mastery * 100);
  const c = reviewCounts([nb], profile);
  const waiting = c.due + c.freshToday;
  const days = daysUntilExam(nb);
  return (
    <header className="mb-5 space-y-4">
      <div className="flex items-center gap-1">
        <Link href="/home" aria-label="Back to home" className="-ml-2 flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-surface-2">
          <ChevronLeft className="size-6" strokeWidth={1.75} aria-hidden />
        </Link>
        <span className="ui min-w-0 flex-1 truncate text-[0.75rem] font-bold uppercase tracking-[0.08em] text-text-2">{nb.subject && nb.subject !== "General" ? nb.subject : "Notebook"}</span>
        {aside}
      </div>
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[1.75rem] leading-[1.1] sm:text-4xl">{nb.title}</h1>
          <p className="ui mt-1.5 text-[0.8125rem] text-text-2">{`${nb.maps.length} ${nb.maps.length === 1 ? "topic" : "topics"} · ${ideas} ideas`}</p>
        </div>
        <Ring value={mastery} size={64} stroke={6} label={`${pct}% known`}>
          <span className="ui text-[0.875rem] font-extrabold leading-none tabular-nums">{pct}%</span>
          <span className="ui mt-0.5 text-[0.5rem] font-bold uppercase tracking-[0.08em] text-text-2">known</span>
        </Ring>
      </div>
      {(waiting > 0 || (days !== null && days >= 0)) && (
        <div className="ui flex flex-wrap gap-2 text-[0.75rem] font-bold">
          {waiting > 0 && (
            <Link href={`/session?nb=${nb.id}`} className="flex h-8 items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-spot px-3 text-on-spot shadow-[2px_2px_0_0_var(--ink)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none">
              {waiting} to review <ArrowRight className="size-3.5" strokeWidth={2.5} aria-hidden />
            </Link>
          )}
          {days !== null && days >= 0 && <span className="flex h-8 items-center rounded-full border-[1.5px] border-dashed border-ink px-3">{days === 0 ? "Exam today" : `Exam in ${days} ${days === 1 ? "day" : "days"}`}</span>}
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
