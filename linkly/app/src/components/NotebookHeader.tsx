"use client";
import Link from "next/link";
import { ArrowRight, CalendarClock, ChevronLeft } from "lucide-react";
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

/** Top banner of every notebook workspace: luminous subject glow on precision surface, vector emblem, mastery telemetry, and segmented tabs. */
export function NotebookHeader({ nb, aside }: { nb: Notebook; aside?: React.ReactNode }) {
  const { profile } = useLinkly();
  const pct = Math.round(knownShare(nb) * 100);
  const waiting = practiceCounts([nb], profile).waiting;
  const days = daysUntilExam(nb);
  const making = nb.pending?.[0];
  const subjectLabel = nb.subject && nb.subject !== "General" ? nb.subject : null;
  const statsSummary = contents(nb);

  return (
    <header className="mb-6" data-hue={hueOf(nb.id)}>
      <div className="mb-3 flex items-center gap-2 lg:hidden">
        <Link
          href="/home"
          aria-label="Back to home"
          className="-ml-1.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-text-2 transition-colors hover:bg-surface-2 hover:text-text"
        >
          <ChevronLeft className="size-5" strokeWidth={1.75} aria-hidden />
        </Link>
        <span className="ml-auto" />
        <div className="flex items-center gap-1.5">{aside}</div>
      </div>

      <div className="card-hue relative overflow-hidden p-5 sm:p-7">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-12 -top-12 size-56 rounded-full opacity-50 blur-3xl"
          style={{ background: "var(--hue-glow, var(--accent-soft))" }}
        />

        <div className="relative flex items-start gap-4 sm:gap-5">
          <div className="emblem-hue flex size-12 shrink-0 items-center justify-center rounded-2xl sm:size-14">
            <ArtImage art={artFor(nb)} className="size-7 sm:size-8" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="ui flex flex-wrap items-center gap-2 text-[0.75rem] font-medium text-text-2">
              {subjectLabel ? (
                <span
                  className="inline-flex items-center rounded-md border px-2 py-0.5 font-semibold tracking-wide"
                  style={{
                    borderColor: "var(--hue-border, var(--border))",
                    background: "var(--hue-soft, var(--surface-2))",
                    color: "var(--hue-text, var(--text))",
                  }}
                >
                  {subjectLabel}
                </span>
              ) : (
                <span className="inline-flex items-center rounded-md border border-border bg-surface-2 px-2 py-0.5 text-text-2">
                  Notebook
                </span>
              )}
              {statsSummary && (
                <span className="mono text-[0.75rem] text-muted">{statsSummary}</span>
              )}
            </div>

            <h1 className="mt-2 text-[1.625rem] font-bold tracking-[-0.035em] text-text sm:text-[2.125rem]">
              {nb.title}
            </h1>
          </div>
        </div>

        <div className="ui relative mt-5 flex flex-wrap items-center gap-2.5 border-t border-border pt-4 text-[0.8125rem]">
          {waiting > 0 && (
            <Link
              href={`/review?nb=${nb.id}`}
              className="btn-accent inline-flex h-9 items-center gap-2 rounded-lg px-4 text-[0.8125rem] font-semibold transition-all hover:brightness-105 active:scale-[0.98]"
            >
              <span>
                Practise <span className="mono">{waiting}</span>
              </span>
              <ArrowRight className="size-3.5" strokeWidth={2.25} aria-hidden />
            </Link>
          )}

          <span
            className="inline-flex h-9 items-center gap-2.5 rounded-lg border border-border bg-surface-2/70 px-3"
            role="img"
            aria-label={`${pct}% known`}
          >
            <span className="block h-1.5 w-16 overflow-hidden rounded-pill bg-surface-3" aria-hidden>
              <span
                className="block h-full rounded-pill transition-[width] duration-500"
                style={{
                  width: `${Math.max(pct, 4)}%`,
                  background: "var(--hue-accent, var(--accent))",
                }}
              />
            </span>
            <span className="mono text-[0.75rem] font-medium text-text-2" aria-hidden>
              {pct}% known
            </span>
          </span>

          {days !== null && days >= 0 && (
            <span className="mono inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface-2/70 px-3 text-[0.75rem] font-medium text-text">
              <CalendarClock className="size-3.5 text-muted" strokeWidth={1.75} aria-hidden />
              {days === 0 ? "Exam today" : `Exam in ${days} ${days === 1 ? "day" : "days"}`}
            </span>
          )}

          {making && (
            <span
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface-2/60 px-3 text-[0.8125rem] font-medium text-text-2"
              role="status"
              data-testid="pending"
            >
              <Spinner className="size-3.5 text-[var(--accent-text,currentColor)]" /> {PENDING_LABEL[making]}…
            </span>
          )}
        </div>
      </div>

      <div className="mt-3.5 flex items-center justify-between gap-3">
        <NotebookTabs nbId={nb.id} className="min-w-0" />
        {aside && <div className="hidden shrink-0 items-center gap-1.5 lg:flex">{aside}</div>}
      </div>
    </header>
  );
}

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
