"use client";
import Link from "next/link";
import { PENDING_LABEL } from "@/lib/enrich";
import { useLinkly } from "@/lib/store/StoreProvider";
import { standing } from "@/lib/learner";
import { daysUntilExam } from "@/lib/srs";
import { practiceCounts } from "@/lib/pop";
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
  const parts = [
    cards ? `${cards} ${cards === 1 ? "card" : "cards"}` : "",
    quiz ? `${quiz} ${quiz === 1 ? "question" : "questions"}` : "",
    maps ? `${maps} ${maps === 1 ? "diagram" : "diagrams"}` : "",
  ].filter(Boolean);
  return parts.join(", ");
}

/** The top of every notebook page: its object, its name, one quiet line about it, and the way in. */
export function NotebookHeader({ nb, aside, practise = true }: { nb: Notebook; aside?: React.ReactNode; practise?: boolean }) {
  const { profile } = useLinkly();
  const waiting = practiceCounts([nb], profile).waiting;
  const days = daysUntilExam(nb);
  const making = nb.pending?.[0];
  const exam = days === null || days < 0 ? null : days === 0 ? "Exam today" : `Exam in ${days} ${days === 1 ? "day" : "days"}`;
  const subject = nb.subject && nb.subject !== "General" ? nb.subject : null;
  const rest = [standing(nb) || null, exam].filter(Boolean).join(" \u00b7 ");

  // A long name gets smaller letters, so it stays on two lines and the page below stays in sight.
  const size = nb.title.length > 40 ? "text-[1.1875rem] sm:text-[1.5rem]" : nb.title.length > 15 ? "text-[1.375rem] sm:text-[2.25rem]" : "text-[1.75rem] sm:text-[2.25rem]";

  const side = !!aside || practise;

  return (
    <header className="mb-4 lg:mb-6">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 sm:gap-x-4">
        <Art3D name={artFor(nb)} eager className="row-span-2 -ml-1 size-14 sm:size-16" />
        <h1 title={nb.title} className={cn("-mb-[0.15em] line-clamp-2 self-end [overflow-wrap:anywhere] pb-[0.15em]", !side && "col-span-2", size)}>
          {nb.title}
        </h1>
        {side && (
          <div className="-mr-2 flex items-center self-end sm:row-span-2 sm:mr-0 sm:gap-1 sm:self-center">
            {aside}
            {practise && waiting > 0 && <Practise id={nb.id} n={waiting} />}
          </div>
        )}
        <p className={cn("col-span-2 col-start-2 truncate self-start text-nowrap! pt-0.5 text-[0.9375rem] leading-5 text-text-2", side && "sm:col-span-1")}>
          {making ? (
            <span className="inline-flex items-center gap-2" role="status" data-testid="pending">
              <Spinner className="size-3.5" /> {PENDING_LABEL[making]}…
            </span>
          ) : (
            <>
              {/* A phone has room for what changes; the subject is in the picture. */}
              {subject && <span className={rest ? "max-sm:hidden" : undefined}>{rest ? `${subject} \u00b7 ` : subject}</span>}
              {rest || (subject ? null : contents(nb) || "Notes")}
            </>
          )}
        </p>
      </div>
      <NotebookTabs nbId={nb.id} className="mt-6" />
    </header>
  );
}

/** Wide screens only: on phones it is a full-width bar under the tabs (ReviewBar). */
function Practise({ id, n }: { id: string; n: number }) {
  return (
    <Link
      href={`/review?nb=${id}`}
      aria-label={`Review, ${n} waiting`}
      className="ml-2 hidden h-11 items-center gap-2 rounded-full bg-primary px-6 text-[0.9375rem] font-medium text-on-primary transition-colors hover:bg-primary-hover sm:inline-flex"
    >
      Review
      <span className="font-normal tabular-nums opacity-75">{n} today</span>
    </Link>
  );
}

/** Phones only: the one way in to today's review, under the notebook's tabs. The other ways live on the Practice tab. */
export function ReviewBar({ nb, className }: { nb: Notebook; className?: string }) {
  const { profile } = useLinkly();
  const n = practiceCounts([nb], profile).waiting;
  if (!n) return null;
  return (
    <Link
      href={`/review?nb=${nb.id}`}
      aria-label={`Review, ${n} waiting`}
      className={cn("flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-[0.9375rem] font-medium text-on-primary transition-colors hover:bg-primary-hover sm:hidden", className)}
    >
      Review
      <span className="font-normal tabular-nums opacity-75">{n} today</span>
    </Link>
  );
}

/** A quiet round button for the things you rarely do. */
export const quietButton = "flex size-10 items-center justify-center rounded-full text-text-2 transition-colors hover:bg-[var(--track)] hover:text-text";

export function NotebookMissing() {
  return (
    <div className="lens mx-auto mt-[12vh] flex max-w-md flex-col items-center rounded-[1.75rem] px-6 py-12 text-center">
      <Art3D name="books" eager className="size-24" />
      <h1 className="mt-4 text-[1.75rem]">Notebook not found</h1>
      <p className="mt-2 text-[0.9375rem] text-text-2">It may have been deleted or moved.</p>
      <Link href="/home" className="mt-6 inline-flex h-11 items-center rounded-full bg-primary px-6 text-[0.9375rem] font-medium text-on-primary transition-colors hover:bg-primary-hover">
        Back home
      </Link>
    </div>
  );
}
