"use client";
import Link from "next/link";
import type { Notebook } from "@/lib/types";
import { NotebookTabs } from "./NotebookTabs";

/** The top of every notebook page: where you are, what this is, and its four tabs. */
export function NotebookHeader({ nb, aside }: { nb: Notebook; aside?: React.ReactNode }) {
  const ideas = nb.maps.reduce((n, m) => n + m.concepts.length, 0);
  return (
    <header className="mb-8 space-y-5">
      <div>
        <div className="label">
          <Link href="/home" className="hover:text-text">
            Library
          </Link>
          {nb.subject && nb.subject !== "General" ? ` / ${nb.subject}` : ""}
        </div>
        <div className="mt-1.5 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <h1 className="text-3xl sm:text-4xl">{nb.title}</h1>
          {aside}
        </div>
        <p className="ui mt-1.5 text-[0.8125rem] text-text-2">
          {nb.maps.length} {nb.maps.length === 1 ? "topic" : "topics"} · {ideas} ideas{nb.isDemo ? " · sample" : ""}
        </p>
      </div>
      <NotebookTabs nbId={nb.id} />
    </header>
  );
}

export function NotebookMissing() {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <h1 className="text-2xl">Notebook not found</h1>
      <p className="text-text-2">It may have been deleted, or the link is wrong.</p>
      <Link href="/home" className="link ui text-[0.875rem]">
        Back to the library
      </Link>
    </div>
  );
}
