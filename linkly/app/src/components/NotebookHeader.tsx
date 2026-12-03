"use client";
import Link from "next/link";
import { PENDING_LABEL } from "@/lib/enrich";
import { useLinkly } from "@/lib/store/StoreProvider";
import { standing } from "@/lib/learner";
import { daysUntilExam, practiceCounts } from "@/lib/srs";
import { cn } from "@/lib/util";
import { Art3D } from "./Art3D";
import { artFor } from "./NotebookArt";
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

/** The top of every notebook page: its object, its name, one quiet line about it, and the way in. */
export function NotebookHeader({ nb, aside, practise = true }: { nb: Notebook; aside?: React.ReactNode; practise?: boolean }) {
  const { profile } = useLinkly();
  const waiting = practiceCounts([nb], profile).waiting;
  const days = daysUntilExam(nb);
  const making = nb.pending?.[0];
  const exam = days === null || days < 0 ? null : days === 0 ? "Exam today" : `Exam in ${days} ${days === 1 ? "day" : "days"}`;
  const about = [nb.subject && nb.subject !== "General" ? nb.subject : null, standing(nb) || null, exam].filter(Boolean).join(" \u00b7 ");

  return (
    <header className="mb-7 sm:mb-9">
      <div className="flex items-center gap-4 sm:gap-6">
        <Art3D name={artFor(nb)} eager className="-ml-2 size-20 shrink-0 sm:size-28" />
        <div className="min-w-0 flex-1">
          <h1 className="text-[2rem] [overflow-wrap:anywhere] sm:text-[3rem]">{nb.title}</h1>
          <p className="mt-1.5 text-[0.9375rem] text-text-2">
            {making ? (
              <span className="inline-flex items-center gap-2" role="status" data-testid="pending">
                <Spinner className="size-3.5" /> {PENDING_LABEL[making]}…
              </span>
            ) : (
              about || contents(nb) || "Notes"
            )}
          </p>
        </div>
        <div className={cn("shrink-0 items-center gap-1 sm:flex", practise ? "hidden" : "flex self-start")}>
          {aside}
          {practise && waiting > 0 && <Practise id={nb.id} n={waiting} className="ml-2" />}
        </div>
      </div>
      {practise && (
        <div className="mt-4 flex items-center gap-1 sm:hidden">
          {waiting > 0 && <Practise id={nb.id} n={waiting} className="mr-auto" />}
          {aside}
        </div>
      )}
      <NotebookTabs nbId={nb.id} className="mt-4 sm:mt-6" />
    </header>
  );
}

function Practise({ id, n, className }: { id: string; n: number; className?: string }) {
  return (
    <Link
      href={`/review?nb=${id}`}
      className={cn("inline-flex h-11 items-center rounded-full bg-primary px-6 text-[0.9375rem] font-medium text-on-primary transition-colors hover:bg-primary-hover", className)}
    >
      Practise {n}
    </Link>
  );
}

/** A quiet round button for the things you rarely do. */
export const quietButton = "flex size-10 items-center justify-center rounded-full text-text-2 transition-colors hover:bg-[var(--track)] hover:text-text";

export function NotebookMissing() {
  return (
    <div className="sheet mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-14 text-center">
      <h1 className="text-xl font-bold tracking-[-0.025em]">Notebook not found</h1>
      <p className="text-[0.9375rem] text-text-2">It may have been deleted or moved.</p>
      <Link
        href="/home"
        className="ui mt-2 inline-flex h-9 items-center rounded-lg border border-border bg-surface-2 px-4 text-[0.8125rem] font-medium text-text transition-colors hover:bg-surface-3"
      >
        Back home
      </Link>
    </div>
  );
}
