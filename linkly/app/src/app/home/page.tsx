"use client";
import { APP_BUILD } from "@/lib/api";
import Link from "next/link";
import { ArrowUpRight, ChevronRight, FileText, Mic, Plus, Sparkles } from "lucide-react";
import { AppShell, StreakChip } from "@/components/AppShell";
import { contents } from "@/components/NotebookHeader";
import { ArtImage, artFor } from "@/components/NotebookArt";
import { TodayCard } from "@/components/TodayCard";
import { buttonClass } from "@/components/ui";
import { PENDING_LABEL } from "@/lib/enrich";
import { useLinkly } from "@/lib/store/StoreProvider";
import { daysUntilExam, knownShare, practiceCounts } from "@/lib/srs";
import type { Notebook, Profile } from "@/lib/types";
import { hueOf } from "@/lib/util";

/** A notebook as a pastel card: its object, what's waiting, its name, how well it's known, and the way in. */
function NotebookCard({ nb, profile }: { nb: Notebook; profile: Profile }) {
  const waiting = practiceCounts([nb], profile).waiting;
  const days = daysUntilExam(nb);
  const pct = Math.round(knownShare(nb) * 100);
  const making = nb.pending?.[0];
  const meta = [nb.subject && nb.subject !== "General" ? nb.subject : null, nb.isDemo ? "Sample" : null].filter(Boolean).join(" · ") || "Notebook";
  return (
    <Link href={`/nb/${nb.id}`} data-hue={hueOf(nb.id)} className="group flex h-full flex-col rounded-card p-5 text-ink transition-transform duration-200 hover:-translate-y-0.5" style={{ background: "var(--hue)" }}>
      <div className="flex items-start justify-between gap-3">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-surface/60">
          <ArtImage art={artFor(nb)} className="size-11" />
        </span>
        {days !== null && days >= 0 ? (
          <span className="ui rounded-pill bg-surface/70 px-3 py-1.5 text-[0.75rem] font-bold">{days === 0 ? "Exam today" : `Exam in ${days}d`}</span>
        ) : waiting > 0 ? (
          <span className="ui rounded-pill bg-surface/70 px-3 py-1.5 text-[0.75rem] font-bold tabular-nums">{waiting} to practise</span>
        ) : (
          <span className="ui rounded-pill bg-surface/40 px-3 py-1.5 text-[0.75rem] font-semibold text-ink/60">Up to date</span>
        )}
      </div>
      <p className="ui mt-5 text-[0.8125rem] font-semibold text-ink/55">{meta}</p>
      <h3 className="mt-1 text-[1.25rem] leading-snug">{nb.title}</h3>
      <p className="ui mt-1 text-[0.8125rem] font-medium text-ink/60">{making ? `${PENDING_LABEL[making]}…` : contents(nb) || "Notes"}</p>
      <div className="mt-auto flex items-center gap-3 pt-6">
        <span className="ui flex flex-1 items-center gap-2.5 text-[0.75rem] font-bold tabular-nums text-ink/70">
          <span className="block h-2 flex-1 overflow-hidden rounded-pill bg-surface/60" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${pct}% known`}>
            <span className="block h-full rounded-pill bg-ink" style={{ width: `${Math.max(pct, 2)}%` }} />
          </span>
          {pct}%
        </span>
        <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-pill bg-ink text-on-primary transition-transform group-hover:rotate-45">
          <ArrowUpRight className="size-5" strokeWidth={2.25} />
        </span>
      </div>
    </Link>
  );
}

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

const WAYS = [
  { icon: FileText, title: "Paste your notes", body: "Messy is fine. They come back clear, with key terms marked.", href: "/new", hue: 5 },
  { icon: Mic, title: "Record a lecture", body: "Talk or play it. It's written down, then written up.", href: "/new", hue: 1 },
  { icon: Sparkles, title: "Name a topic", body: "No notes yet? Get a study set written for you.", href: "/new?tab=topic", hue: 0 },
];

export default function HomePage() {
  const { notebooks, profile, mode, syncError } = useLinkly();
  const name = profile.displayName?.split(" ")[0];

  if (notebooks.length === 0) {
    return (
      <AppShell>
        <div className="mx-auto flex max-w-xl flex-col items-center py-6 text-center sm:py-14">
          <ArtImage art="books" className="size-36 sm:size-44" />
          <h1 className="mt-4 text-[2rem] sm:text-[2.75rem]">What are you studying?</h1>
          <p className="mt-3 max-w-md text-[1.0625rem] text-text-2">Bring it in any way you have it. Linkly writes the study notes, then quizzes you on them until they stick.</p>
          <ul className="mt-8 w-full space-y-3 text-left">
            {WAYS.map(({ icon: Icon, title, body, href, hue }) => (
              <li key={title}>
                <Link href={href} data-hue={hue} className="sheet flex items-center gap-4 p-4 transition-transform hover:-translate-y-0.5">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl text-ink" style={{ background: "var(--hue)" }}>
                    <Icon className="size-5" strokeWidth={2} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="ui block text-[1rem] font-bold leading-snug">{title}</span>
                    <span className="ui block text-[0.875rem] text-text-2">{body}</span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted" strokeWidth={2} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/new" className={buttonClass("primary", "lg", "mt-8 w-full sm:w-auto")}>
            <Plus className="size-5" strokeWidth={2.5} aria-hidden /> Add notes
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <header className="mb-6 flex items-end justify-between gap-4 sm:mb-8">
        <div className="min-w-0">
          <p className="ui text-[0.9375rem] font-medium text-text-2">
            {greeting()}
            {name ? `, ${name}` : ""}
          </p>
          <h1 className="mt-1 text-[2rem] sm:text-[2.75rem]">Ready to study?</h1>
        </div>
        <StreakChip className="mb-1 shrink-0 lg:hidden" />
      </header>

      <TodayCard notebooks={notebooks} />

      {syncError && (
        <p role="alert" className="ui mt-6 rounded-2xl bg-bad-soft p-3 text-[0.875rem] text-bad">
          Couldn&apos;t sync: {syncError}. Changes are kept in this tab.
        </p>
      )}

      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[1.375rem]">Your notebooks</h2>
          <Link href="/new" className="ui flex h-9 items-center gap-1.5 rounded-pill bg-surface px-4 text-[0.8125rem] font-semibold shadow-[var(--shadow)] hover:bg-surface-2">
            <Plus className="size-4" strokeWidth={2.5} aria-hidden /> New
          </Link>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {notebooks.map((nb) => (
            <li key={nb.id}>
              <NotebookCard nb={nb} profile={profile} />
            </li>
          ))}
        </ul>
      </section>

      {mode === "guest" && (
        <p className="ui mt-12 text-center text-[0.8125rem] text-muted">
          Saved on this device only.{" "}
          {!APP_BUILD && (
            <Link href="/login" className="font-semibold text-text-2 underline underline-offset-4 hover:text-text">
              Sign in to sync
            </Link>
          )}
        </p>
      )}
    </AppShell>
  );
}
