"use client";
import { CalendarClock, X } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { daysUntilExam, examPace, unseenLinks } from "@/lib/srs";
import { setExamDate } from "@/lib/notebook";
import { dayKey } from "@/lib/util";
import type { Notebook } from "@/lib/types";
import { ButtonLink } from "./ui";
import { cn } from "@/lib/util";

function countdown(days: number): string {
  if (days === 0) return "Exam is today. Good luck!";
  if (days === 1) return "Exam is tomorrow";
  return `Exam in ${days} days`;
}

/** Exam date for a notebook: pacing info and a practice test. */
export function ExamCard({ nb, className }: { nb: Notebook; className?: string }) {
  const { updateNotebook } = useLinkly();
  const days = daysUntilExam(nb);
  const upcoming = days !== null && days >= 0;
  const pace = examPace(nb);
  const unseen = unseenLinks(nb).length;
  const hasLinks = nb.maps.some((m) => m.links.length > 0);
  const soon = upcoming && days <= 5;

  const setDate = (v: string) => updateNotebook(nb.id, (cur) => setExamDate(cur, v));

  return (
    <div className={cn("sheet p-5", className)}>
      <div className="flex items-center gap-2">
        <span className="flex size-9 items-center justify-center rounded-xl bg-blue-soft"><CalendarClock className="size-5 text-blue" strokeWidth={2.5} aria-hidden /></span>
        <h2 className="text-xl font-black">Exam</h2>
        {upcoming && <span className={cn("ml-auto rounded-full px-3 py-1 text-sm font-extrabold", soon ? "bg-amber-soft text-amber" : "bg-blue-soft text-blue")}>{countdown(days)}</span>}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <label htmlFor={`exam-${nb.id}`} className="text-sm font-bold text-text-2">
          Exam date
        </label>
        <input
          id={`exam-${nb.id}`}
          type="date"
          min={dayKey()}
          value={nb.examDate ?? ""}
          onChange={(e) => setDate(e.target.value)}
          className="h-11 rounded-xl border-2 border-border bg-surface-2 px-3 text-sm font-bold text-text focus:border-primary focus:outline-none"
        />
        {nb.examDate && (
          <button type="button" onClick={() => setDate("")} aria-label="Clear exam date" className="flex size-9 items-center justify-center rounded-full text-text-2 hover:bg-surface-2">
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>
      <p className="mt-2 text-[0.9375rem] font-semibold text-text-2">
        {!nb.examDate
          ? "Set it and Lin paces new links so you see everything before the exam, and saves reviews for the day before."
          : !upcoming
            ? "This exam date has passed. Set a new one if you have another test coming."
            : unseen === 0
              ? "You've seen every link. Reviews will peak right before the exam."
              : `${unseen} link${unseen === 1 ? "" : "s"} still to learn: about ${pace} a day to finish in time.`}
      </p>
      {upcoming && hasLinks && (
        <ButtonLink href={`/session?test=${nb.id}`} variant={soon ? "primary" : "secondary"} className="mt-3 w-full">
          Take a practice test
        </ButtonLink>
      )}
    </div>
  );
}
