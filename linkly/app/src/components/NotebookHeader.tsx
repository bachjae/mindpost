"use client";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { Notebook } from "@/lib/types";
import { NotebookTabs } from "./NotebookTabs";

/** The top of every notebook page: back, title, and its four tabs. */
export function NotebookHeader({ nb, aside }: { nb: Notebook; aside?: React.ReactNode }) {
  const ideas = nb.maps.reduce((n, m) => n + m.concepts.length, 0);
  return (
    <header className="mb-5 space-y-4">
      <div className="flex items-start gap-1">
        <Link href="/home" aria-label="Back to home" className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-surface-2">
          <ChevronLeft className="size-6" strokeWidth={1.75} aria-hidden />
        </Link>
        <div className="min-w-0 flex-1 pt-1">
          <h1 className="text-2xl leading-tight sm:text-3xl">{nb.title}</h1>
          <p className="ui mt-1 text-[0.8125rem] text-text-2">
            {[nb.subject && nb.subject !== "General" ? nb.subject : null, `${nb.maps.length} ${nb.maps.length === 1 ? "topic" : "topics"}`, `${ideas} ideas`].filter(Boolean).join(" · ")}
          </p>
        </div>
        {aside}
      </div>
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
