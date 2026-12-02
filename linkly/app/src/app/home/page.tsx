"use client";
import { APP_BUILD } from "@/lib/api";
import Link from "next/link";
import { ChevronRight, FileText, Mic, PenLine, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { contents } from "@/components/NotebookHeader";
import { NotebookIcon } from "@/components/NotebookIcon";
import { TodayCard } from "@/components/TodayCard";
import { PENDING_LABEL } from "@/lib/enrich";
import { useLinkly } from "@/lib/store/StoreProvider";
import { daysUntilExam, knownShare, practiceCounts } from "@/lib/srs";
import type { Notebook, Profile } from "@/lib/types";

/** A notebook as one row: its name, what's in it, what's waiting, how well it's known. */
function NotebookRow({ nb, profile }: { nb: Notebook; profile: Profile }) {
  const waiting = practiceCounts([nb], profile).waiting;
  const days = daysUntilExam(nb);
  const pct = Math.round(knownShare(nb) * 100);
  const making = nb.pending?.[0];
  const exam = days === null || days < 0 ? null : days === 0 ? "Exam today" : days === 1 ? "Exam tomorrow" : `Exam in ${days} days`;
  const sub = [exam, making ? `${PENDING_LABEL[making]}\u2026` : contents(nb) || "Notes"].filter(Boolean).join(" \u00b7 ");

  return (
    <Link href={`/nb/${nb.id}`} className="-mx-3 flex min-h-14 items-center gap-3 rounded-md px-3 py-2.5 transition-colors hover:bg-surface-2">
      <NotebookIcon nb={nb} className="size-[1.125rem] shrink-0 text-muted" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.9375rem] font-medium">{nb.title}</span>
        <span className="block truncate text-[0.8125rem] text-text-2">{sub}</span>
      </span>
      <span className="shrink-0 text-right text-[0.8125rem] tabular-nums text-text-2 sm:flex sm:items-center">
        <span className="block sm:w-20">{waiting > 0 ? `${waiting} ready` : "Up to date"}</span>
        <span className="block text-muted sm:w-24">{pct}% known</span>
      </span>
    </Link>
  );
}

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

const WAYS = [
  { icon: FileText, title: "Paste your notes", body: "Messy is fine. They come back clear, with key terms marked.", href: "/new" },
  { icon: Mic, title: "Record a lecture", body: "It\u2019s written down, then written up.", href: "/new" },
  { icon: PenLine, title: "Name a topic", body: "No notes yet? Start from a topic instead.", href: "/new?tab=topic" },
];

export default function HomePage() {
  const { notebooks, profile, mode, syncError } = useLinkly();
  const name = profile.displayName?.split(" ")[0];

  if (notebooks.length === 0) {
    return (
      <AppShell plain>
        <div className="max-w-xl py-6 sm:py-12">
          <h1 className="text-[1.75rem]">What are you studying?</h1>
          <p className="mt-2 text-[0.9375rem] text-text-2">Bring it in any way you have it. Linkly writes the study notes, then quizzes you on them until they stick.</p>
          <ul className="mt-8 divide-y divide-border border-y border-border">
            {WAYS.map(({ icon: Icon, title, body, href }) => (
              <li key={title}>
                <Link href={href} className="group flex items-center gap-3.5 py-4">
                  <Icon className="size-[1.125rem] shrink-0 text-muted" strokeWidth={1.75} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.9375rem] font-medium">{title}</span>
                    <span className="block text-[0.8125rem] text-text-2">{body}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted transition-colors group-hover:text-text" strokeWidth={1.75} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/new" className="mt-8 flex h-11 w-full items-center justify-center rounded-md bg-primary px-5 text-[0.875rem] font-medium text-on-primary transition-colors hover:bg-primary-hover sm:inline-flex sm:h-10 sm:w-auto">
            Add notes
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell plain>
      <h1 className="mb-7 text-[1.75rem] sm:mb-8">
        {greeting()}
        {name ? `, ${name}` : ""}
      </h1>

      <TodayCard notebooks={notebooks} />

      {syncError && (
        <p role="alert" className="mt-5 rounded-md bg-bad-soft px-4 py-3 text-[0.875rem] text-bad">
          Couldn&apos;t sync: {syncError}. Changes are kept in this tab.
        </p>
      )}

      <section className="mt-10 sm:mt-12" aria-labelledby="notebooks-heading">
        <div className="flex items-center justify-between border-b border-border pb-2">
          <h2 id="notebooks-heading" className="text-[0.875rem]">
            Notebooks
          </h2>
          <Link href="/new" className="-mr-2 flex h-9 items-center gap-1.5 rounded-md px-2 text-[0.8125rem] font-medium text-text-2 transition-colors hover:bg-surface-2 hover:text-text sm:h-7">
            <Plus className="size-3.5" strokeWidth={2} aria-hidden /> New
          </Link>
        </div>
        <ul className="divide-y divide-border">
          {notebooks.map((nb) => (
            <li key={nb.id} className="py-0.5">
              <NotebookRow nb={nb} profile={profile} />
            </li>
          ))}
        </ul>
      </section>

      {mode === "guest" && (
        <p className="ui mt-10 text-[0.8125rem] text-muted">
          Saved locally on this device.{" "}
          {!APP_BUILD && (
            <Link href="/login" className="font-medium text-text-2 underline underline-offset-4 hover:text-text">
              Sign in to sync
            </Link>
          )}
        </p>
      )}
    </AppShell>
  );
}
