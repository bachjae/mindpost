"use client";
import Link from "next/link";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { PENDING_LABEL } from "@/lib/enrich";
import { useLinkly } from "@/lib/store/StoreProvider";
import { daysUntilExam, knownShare, practiceCounts } from "@/lib/srs";
import { hueOf } from "@/lib/util";
import { ArtImage, artFor } from "./NotebookArt";
import { Spinner } from "./ui";
import type { Notebook } from "@/lib/types";
import { NotebookTabs } from "./NotebookTabs";

/** What a notebook holds, in a few words: "12 cards, 8 questions, 3 diagrams". */
export function contents(nb: Notebook): string {
  const cards = nb.flashcards?.length ?? 0;
  const quiz = nb.quiz?.length ?? 0;
  const maps = nb.maps.length;
  const parts = [cards ? `${cards} ${cards === 1 ? "card" : "cards"}` : "", quiz ? `${quiz} ${quiz === 1 ? "question" : "questions"}` : "", maps ? `${maps} ${maps === 1 ? "diagram" : "diagrams"}` : ""].filter(Boolean);
  return parts.join(", ");
}

/** The top of every notebook page: a pastel cover with the notebook's object, its name, what's waiting, then its tabs. */
export function NotebookHeader({ nb, aside }: { nb: Notebook; aside?: React.ReactNode }) {
  const { profile } = useLinkly();
  const pct = Math.round(knownShare(nb) * 100);
  const waiting = practiceCounts([nb], profile).waiting;
  const days = daysUntilExam(nb);
  const making = nb.pending?.[0];
  return (
    <header className="mb-6" data-hue={hueOf(nb.id)}>
      <div className="mb-3 flex items-center gap-2 lg:hidden">
        <Link href="/home" aria-label="Back to home" className="-ml-2 flex size-10 shrink-0 items-center justify-center rounded-pill text-text-2 hover:bg-surface">
          <ChevronLeft className="size-6" strokeWidth={2} aria-hidden />
        </Link>
        <span className="ml-auto" />
        {aside}
      </div>
      <div className="relative overflow-hidden rounded-card p-6 text-ink sm:p-8" style={{ background: "var(--hue)" }}>
        <ArtImage art={artFor(nb)} className="absolute right-6 top-1/2 hidden size-44 -translate-y-1/2 sm:block" />
        <div className="relative sm:max-w-[65%]">
          <div className="flex items-start justify-between gap-3">
            <p className="ui pt-1 text-[0.875rem] font-semibold text-ink/60">{[nb.subject && nb.subject !== "General" ? nb.subject : null, contents(nb) || null].filter(Boolean).join(" · ") || "Notebook"}</p>
            <ArtImage art={artFor(nb)} className="-mr-2 -mt-3 size-16 shrink-0 sm:hidden" />
          </div>
          <h1 className="mt-1 text-[1.875rem] sm:mt-2 sm:text-[2.5rem]">{nb.title}</h1>
          <div className="ui mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 text-[0.8125rem] font-semibold">
            {waiting > 0 && (
              <Link href={`/review?nb=${nb.id}`} className="flex h-11 items-center gap-2 rounded-pill bg-ink pl-5 pr-2 text-[0.875rem] text-on-primary transition-transform active:scale-[0.98]">
                Practise {waiting}
                <span className="flex size-7 items-center justify-center rounded-pill bg-surface/20">
                  <ArrowRight className="size-4" strokeWidth={2.5} aria-hidden />
                </span>
              </Link>
            )}
            <span className="flex items-center gap-2 text-ink/70" role="img" aria-label={`${pct}% known`}>
              <span className="block h-2 w-20 overflow-hidden rounded-pill bg-surface/60" aria-hidden>
                <span className="block h-full rounded-pill bg-ink" style={{ width: `${Math.max(pct, 3)}%` }} />
              </span>
              <span className="tabular-nums" aria-hidden>
                {pct}% known
              </span>
            </span>
            {days !== null && days >= 0 && <span className="rounded-pill bg-surface/70 px-3 py-1.5">{days === 0 ? "Exam today" : `Exam in ${days} ${days === 1 ? "day" : "days"}`}</span>}
            {making && (
              <span className="flex items-center gap-2 text-ink/70" role="status" data-testid="pending">
                <Spinner className="size-3.5" /> {PENDING_LABEL[making]}…
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <NotebookTabs nbId={nb.id} className="min-w-0 flex-1" />
        <div className="hidden shrink-0 gap-1.5 lg:flex">{aside}</div>
      </div>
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
