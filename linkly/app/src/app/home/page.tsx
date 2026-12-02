"use client";
import { APP_BUILD } from "@/lib/api";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, BarChart3, BookOpen, Calendar, ChevronRight, FileText, Mic, Plus, Sparkles } from "lucide-react";
import { AppShell, StreakChip } from "@/components/AppShell";
import { contents } from "@/components/NotebookHeader";
import { ArtImage, artFor } from "@/components/NotebookArt";
import { QuestionWidget, TodayCard } from "@/components/TodayCard";
import { buttonClass } from "@/components/ui";
import { PENDING_LABEL } from "@/lib/enrich";
import { useLinkly } from "@/lib/store/StoreProvider";
import { daysUntilExam, knownShare, practiceCounts } from "@/lib/srs";
import type { Notebook, Profile } from "@/lib/types";
import { cn, hueOf } from "@/lib/util";

/** A notebook as a precision surface card: subtle subject glow, vector emblem squircle, status pill, and segmented mastery bar. */
function NotebookCard({ nb, profile }: { nb: Notebook; profile: Profile }) {
  const waiting = practiceCounts([nb], profile).waiting;
  const days = daysUntilExam(nb);
  const pct = Math.round(knownShare(nb) * 100);
  const making = nb.pending?.[0];
  const meta = [nb.subject && nb.subject !== "General" ? nb.subject : null, nb.isDemo ? "Sample" : null].filter(Boolean).join(" \u00b7 ") || "Notebook";
  const hasExam = days !== null && days >= 0;

  return (
    <Link
      href={`/nb/${nb.id}`}
      data-hue={hueOf(nb.id)}
      className="card-hue group flex h-full flex-col p-5 text-text hover:-translate-y-0.5"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="emblem-hue flex size-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-[1.04]">
          <ArtImage art={artFor(nb)} className="size-6" />
        </span>
        {hasExam ? (
          <span className="mono inline-flex items-center gap-1 rounded-pill border border-[color:var(--border-strong)] bg-[var(--warn-soft)] px-2.5 py-1 text-[0.6875rem] font-semibold text-[color:var(--warn)]">
            <Calendar className="size-3" strokeWidth={2} aria-hidden />
            {days === 0 ? "Exam today" : `Exam in ${days}d`}
          </span>
        ) : waiting > 0 ? (
          <span className="mono inline-flex items-center gap-1 rounded-pill border border-[color:var(--hue-border,var(--border))] bg-[var(--hue-soft,var(--surface-2))] px-2.5 py-1 text-[0.6875rem] font-semibold text-[color:var(--hue-accent,var(--text))]">
            {waiting} to practise
          </span>
        ) : (
          <span className="mono inline-flex items-center rounded-pill border border-border bg-surface-2 px-2.5 py-1 text-[0.6875rem] font-medium text-muted">
            Up to date
          </span>
        )}
      </div>

      <p className="ui mt-4 text-[0.75rem] font-medium tracking-[0.01em] text-muted">{meta}</p>
      <h3 className="mt-1 line-clamp-2 text-[1.125rem] font-semibold leading-snug tracking-[-0.02em] text-text transition-colors group-hover:text-[color:var(--hue-accent,var(--text))]">
        {nb.title}
      </h3>
      <p className="ui mt-1 line-clamp-1 text-[0.8125rem] text-text-2">
        {making ? `${PENDING_LABEL[making]}\u2026` : contents(nb) || "Notes"}
      </p>

      <div className="mt-auto flex items-center gap-3 border-t border-border pt-4 mt-5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span
            className="block h-1.5 flex-1 overflow-hidden rounded-pill bg-surface-3"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${pct}% known`}
          >
            <span
              className="block h-full rounded-pill transition-[width] duration-500 ease-out"
              style={{
                width: `${Math.max(pct, 3)}%`,
                background: "var(--hue-accent, var(--accent, var(--ink)))",
              }}
            />
          </span>
          <span className="mono shrink-0 text-[0.75rem] font-semibold text-text-2">{pct}%</span>
        </div>
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-text-2 transition-all duration-200 group-hover:border-[color:var(--hue-border,var(--border-strong))] group-hover:bg-[var(--hue-soft,var(--surface-3))] group-hover:text-[color:var(--hue-accent,var(--text))]"
        >
          <ArrowUpRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={2} />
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
  { icon: FileText, title: "Paste your notes", body: "Messy lecture notes or slides become crisp study guides with key terms.", href: "/new", hue: 5 },
  { icon: Mic, title: "Record a lecture", body: "Capture live audio or voice memos and turn them into structured recall.", href: "/new", hue: 1 },
  { icon: Sparkles, title: "Name a topic", body: "Starting fresh? Generate a complete study set and concept map in seconds.", href: "/new?tab=topic", hue: 0 },
];

type FilterMode = "all" | "due" | "exam";

export default function HomePage() {
  const { notebooks, profile, mode, syncError } = useLinkly();
  const [filter, setFilter] = useState<FilterMode>("all");
  const name = profile.displayName?.split(" ")[0];

  if (notebooks.length === 0) {
    return (
      <AppShell>
        <div className="mx-auto flex max-w-xl flex-col items-center py-8 text-center sm:py-14">
          <div className="relative flex items-center justify-center">
            <div
              aria-hidden
              className="pointer-events-none absolute size-28 rounded-full opacity-50 blur-2xl"
              style={{ background: "var(--accent-glow, rgba(124,102,220,0.28))" }}
            />
            <span data-hue={5} className="emblem-hue relative flex size-16 items-center justify-center rounded-2xl">
              <ArtImage art="books" className="size-9" />
            </span>
          </div>

          <h1 className="mt-6 text-[2rem] font-bold tracking-[-0.035em] sm:text-[2.5rem]">What are you studying?</h1>
          <p className="mt-3 max-w-md text-[0.9875rem] leading-relaxed text-text-2">
            Bring your material in any format. Linkly structures your study guide, maps key concepts, and schedules spaced review automatically.
          </p>

          <ul className="mt-8 w-full space-y-2.5 text-left">
            {WAYS.map(({ icon: Icon, title, body, href, hue }) => (
              <li key={title}>
                <Link
                  href={href}
                  data-hue={hue}
                  className="card-hue group flex items-center gap-4 p-4 hover:-translate-y-0.5"
                >
                  <span className="emblem-hue flex size-11 shrink-0 items-center justify-center rounded-xl">
                    <Icon className="size-5" strokeWidth={1.9} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="ui block text-[0.9375rem] font-semibold leading-snug text-text">{title}</span>
                    <span className="ui mt-0.5 block text-[0.8125rem] leading-snug text-text-2">{body}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-text" strokeWidth={2} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>

          <Link href="/new" className={cn(buttonClass("primary", "lg"), "btn-accent mt-8 w-full rounded-xl sm:w-auto")}>
            <Plus className="size-4" strokeWidth={2.5} aria-hidden /> Add notes
          </Link>
        </div>
      </AppShell>
    );
  }

  const dueNotebooks = notebooks.filter((nb) => practiceCounts([nb], profile).waiting > 0);
  const examNotebooks = notebooks.filter((nb) => {
    const d = daysUntilExam(nb);
    return d !== null && d >= 0;
  });
  const avgMastery = Math.round((notebooks.reduce((acc, nb) => acc + knownShare(nb), 0) / notebooks.length) * 100);
  const filtered = filter === "due" ? dueNotebooks : filter === "exam" ? examNotebooks : notebooks;

  return (
    <AppShell>
      {/* Workspace Header */}
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-7">
        <div className="min-w-0">
          <p className="ui flex items-center gap-2 text-[0.8125rem] font-medium text-text-2">
            <span>
              {greeting()}
              {name ? `, ${name}` : ""}
            </span>
            <span aria-hidden className="text-border-strong">&middot;</span>
            <span className="mono text-muted">
              {new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
            </span>
          </p>
          <h1 className="mt-1 text-[1.875rem] font-bold tracking-[-0.035em] sm:text-[2.375rem]">Ready to study?</h1>
        </div>
        <div className="flex items-center gap-2">
          <StreakChip className="shrink-0 lg:hidden" />
          <Link
            href="/study"
            className="btn-soft ui hidden h-9 items-center gap-1.5 rounded-lg px-3 text-[0.8125rem] font-medium text-text-2 hover:text-text sm:inline-flex"
          >
            <BarChart3 className="size-3.5" strokeWidth={2} aria-hidden />
            Analytics
          </Link>
        </div>
      </header>

      <TodayCard notebooks={notebooks} />

      {syncError && (
        <p role="alert" className="ui mt-5 rounded-xl border border-bad/25 bg-bad-soft px-4 py-3 text-[0.875rem] text-bad">
          Couldn&apos;t sync: {syncError}. Changes are kept in this tab.
        </p>
      )}

      {/* Notebooks Grid Section */}
      <section className="mt-9" aria-labelledby="notebooks-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 id="notebooks-heading" className="text-[1.25rem] font-semibold tracking-[-0.02em]">
              Your notebooks
            </h2>
            <span className="mono rounded-md border border-border bg-surface-2 px-2 py-0.5 text-[0.75rem] font-medium text-text-2">
              {notebooks.length}
            </span>
            <span className="mono hidden items-center gap-1 text-[0.75rem] text-muted sm:inline-flex">
              &middot; {avgMastery}% avg mastery
            </span>
          </div>

          <div className="flex items-center gap-2">
            {notebooks.length > 1 && (
              <div className="ui flex items-center rounded-lg border border-border bg-surface p-0.5 text-[0.75rem]" role="group" aria-label="Filter notebooks">
                {(
                  [
                    { id: "all", label: "All", count: notebooks.length },
                    { id: "due", label: "Due", count: dueNotebooks.length },
                    ...(examNotebooks.length > 0 ? [{ id: "exam" as const, label: "Exams", count: examNotebooks.length }] : []),
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={filter === tab.id}
                    onClick={() => setFilter(tab.id)}
                    className={cn(
                      "flex h-7 items-center gap-1.5 rounded-md px-2.5 font-medium transition-colors",
                      filter === tab.id ? "bg-surface-2 text-text shadow-2xs" : "text-muted hover:text-text-2",
                    )}
                  >
                    {tab.label}
                    <span className="mono text-[0.6875rem] opacity-75">{tab.count}</span>
                  </button>
                ))}
              </div>
            )}
            <Link
              href="/new"
              className="btn-soft ui inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[0.8125rem] font-medium text-text"
            >
              <Plus className="size-3.5" strokeWidth={2.25} aria-hidden /> New
            </Link>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="sheet flex items-center justify-between gap-4 px-5 py-6">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-lg border border-border bg-surface-2 text-muted">
                <BookOpen className="size-4" strokeWidth={1.75} aria-hidden />
              </span>
              <p className="ui text-[0.875rem] text-text-2">No notebooks match this filter right now.</p>
            </div>
            <button
              type="button"
              onClick={() => setFilter("all")}
              className="btn-soft ui h-8 rounded-lg px-3 text-[0.8125rem] font-medium"
            >
              Show all
            </button>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((nb) => (
              <li key={nb.id}>
                <NotebookCard nb={nb} profile={profile} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Inline Quick Recall Practice */}
      <div className="mt-8">
        <QuestionWidget notebooks={notebooks} />
      </div>

      {mode === "guest" && (
        <p className="ui mt-10 text-center text-[0.8125rem] text-muted">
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
