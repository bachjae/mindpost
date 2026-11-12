"use client";
import Link from "next/link";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
import { dueText } from "@/components/study/RecallCard";
import { Button, ButtonLink, Section } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { daysUntilExam, nextDue, reviewCounts } from "@/lib/srs";
import type { Notebook } from "@/lib/types";
import { cn, weekStats } from "@/lib/util";

function examLabel(days: number) {
  return days === 0 ? "exam today" : days === 1 ? "exam tomorrow" : `exam in ${days} days`;
}

export default function HomePage() {
  const { notebooks, profile, mode, syncError, deleteNotebook } = useLinkly();
  const [deleting, setDeleting] = useState<Notebook | null>(null);
  const counts = reviewCounts(notebooks, profile);
  const waiting = counts.due + counts.freshToday;
  const next = nextDue(notebooks);
  const week = weekStats(profile);
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

  if (notebooks.length === 0) {
    return (
      <AppShell>
        <div className="prose-page space-y-5 py-8">
          <div className="label">{today}</div>
          <h1 className="text-4xl sm:text-5xl">An empty shelf.</h1>
          <p className="text-lg text-text-2">Paste notes, upload slides or a PDF, photograph handwriting, or just talk. Linkly draws them as diagrams and builds your review, explain-back and practice exams from them.</p>
          <ButtonLink href="/new" size="lg">
            Add your first notes
          </ButtonLink>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="prose-page space-y-12">
        <header className="space-y-4">
          <div className="label">{today}</div>
          <h1 className="text-4xl sm:text-5xl">{waiting ? `${waiting} ${waiting === 1 ? "question" : "questions"} to review.` : "Nothing due today."}</h1>
          <p className="text-lg text-text-2">
            {waiting
              ? `${counts.due} from earlier${counts.freshToday ? ` and ${counts.freshToday} new` : ""}. About ${Math.max(1, Math.round(waiting * 0.8))} minutes.`
              : next
                ? `What you've learned is still fresh. The next review comes due ${dueText(next.toISOString())}.`
                : "Open a notebook to read its diagrams, explain a topic back, or sit a practice exam."}
          </p>
          <div className="flex flex-wrap items-center gap-5">
            {waiting > 0 && (
              <ButtonLink href="/session" size="lg">
                Start review
              </ButtonLink>
            )}
            <ol className="ui flex items-end gap-1.5" aria-label={`Studied ${week.activeDays} of the last 7 days`}>
              {week.dots.map((d, i) => (
                <li key={d.key} className="flex flex-col items-center gap-1 text-[0.625rem] text-muted">
                  <span className={cn("block size-3 border border-ink", d.active && "bg-ink", i === week.dots.length - 1 && !d.active && "border-dashed")} />
                  {new Date(d.key + "T12:00").toLocaleDateString(undefined, { weekday: "narrow" })}
                </li>
              ))}
            </ol>
          </div>
        </header>

        {mode === "guest" && (
          <p className="ui border-l-[2px] border-ink pl-3 text-[0.8125rem] text-text-2">
            Saved on this device only.{" "}
            <Link href="/login" className="link text-text">
              Sign in
            </Link>{" "}
            to keep your notebooks safe and use them anywhere.
          </p>
        )}
        {syncError && (
          <p role="alert" className="ui border-l-[2px] border-dashed border-ink pl-3 text-[0.8125rem]">
            Couldn&apos;t sync: {syncError}. Your latest changes are kept in this tab. Check your connection.
          </p>
        )}

        <Section
          label="Notebooks"
          aside={
            <Link href="/new" className="link">
              New notebook
            </Link>
          }
        >
          <ul className="divide-y divide-border border-b border-border">
            {notebooks.map((nb) => {
              const c = reviewCounts([nb], profile);
              const days = daysUntilExam(nb);
              const ideas = nb.maps.reduce((n, m) => n + m.concepts.length, 0);
              const status = [c.due ? `${c.due} due` : null, c.fresh ? `${c.fresh} new` : null, days !== null && days >= 0 ? examLabel(days) : null].filter(Boolean).join(" · ");
              return (
                <li key={nb.id} className="group/row flex items-baseline gap-4 py-3.5">
                  <Link href={`/nb/${nb.id}`} className="group min-w-0 flex-1">
                    <span className="block text-xl leading-snug group-hover:underline">{nb.title}</span>
                    <span className="ui mt-0.5 block text-[0.8125rem] text-text-2">
                      {[nb.subject && nb.subject !== "General" ? nb.subject : null, `${nb.maps.length} ${nb.maps.length === 1 ? "topic" : "topics"}`, `${ideas} ideas`, nb.isDemo ? "sample" : null].filter(Boolean).join(" · ")}
                    </span>
                  </Link>
                  <span className={cn("ui whitespace-nowrap text-[0.8125rem] tabular-nums", c.due ? "font-medium text-text" : "text-text-2")}>{status || "up to date"}</span>
                  <button
                    type="button"
                    onClick={() => setDeleting(nb)}
                    aria-label={`Delete ${nb.title}`}
                    className="ui text-[0.75rem] text-muted underline-offset-4 hover:text-text hover:underline focus-visible:opacity-100 sm:opacity-0 sm:group-hover/row:opacity-100"
                  >
                    Delete
                  </button>
                </li>
              );
            })}
          </ul>
        </Section>
      </div>
      <Modal open={!!deleting} onClose={() => setDeleting(null)} title={`Delete "${deleting?.title ?? ""}"?`}>
        <p className="text-text-2">This removes its notes, diagrams and study progress. This can&apos;t be undone.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleting(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              if (deleting) await deleteNotebook(deleting.id);
              setDeleting(null);
            }}
          >
            Delete
          </Button>
        </div>
      </Modal>
    </AppShell>
  );
}
