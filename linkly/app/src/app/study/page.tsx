"use client";
import Link from "next/link";
import { ArrowRight, Flame, Sparkles, Target, TrendingUp, Zap } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badges } from "@/components/Badges";
import { contents } from "@/components/NotebookHeader";
import { ArtImage, artFor } from "@/components/NotebookArt";
import { ButtonLink } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { knownShare, practiceCounts } from "@/lib/srs";
import type { Profile } from "@/lib/types";
import { addDays, cn, currentStreak, dayKey, hueOf } from "@/lib/util";
import { levelInfo } from "@/lib/xp";

/** Answers per day this week: precision bar chart with horizontal gridlines, hover tooltips, and luminous gradients. */
function WeekChart({ profile }: { profile: Profile }) {
  const today = dayKey();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const counts = days.map((k) => profile.days[k]?.reviews ?? 0);
  const accuracies = days.map((k) => {
    const d = profile.days[k];
    return d && d.reviews > 0 ? Math.round((d.correct / d.reviews) * 100) : null;
  });
  const max = Math.max(8, ...counts);
  const total = counts.reduce((a, b) => a + b, 0);
  const active = counts.filter(Boolean).length;
  const avg = Math.round(total / 7);

  return (
    <section aria-labelledby="chart-h" className="sheet p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="chart-h" className="text-[1.0625rem] font-semibold tracking-[-0.02em]">
            {total ? "Weekly activity" : "Your week starts here"}
          </h2>
          <p className="ui mt-0.5 text-[0.8125rem] text-text-2">
            {active ? `${total} answered across ${active} of 7 days` : "Each answered question illuminates today\u2019s bar."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="mono rounded-md border border-border bg-surface-2 px-2.5 py-1 text-[0.75rem] font-medium text-text-2">
            {avg}/day avg
          </span>
        </div>
      </div>

      {/* Chart Canvas with Horizontal Reference Gridlines */}
      <div className="relative mt-6 pt-2">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-2 bottom-7 flex flex-col justify-between">
          <div className="border-t border-dashed border-border" />
          <div className="border-t border-dashed border-border" />
          <div className="border-t border-border" />
        </div>

        <ol className="ui relative grid h-40 grid-cols-7 items-end gap-2.5 sm:gap-3.5" aria-label="Answers per day">
          {days.map((k, i) => {
            const isToday = k === today;
            const count = counts[i];
            const acc = accuracies[i];
            const h = count > 0 ? Math.max(14, (count / max) * 100) : isToday ? 10 : 6;
            const d = new Date(`${k}T12:00`);
            const fullDay = d.toLocaleDateString(undefined, { weekday: "long" });
            const shortDay = d.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2);

            return (
              <li key={k} className="group relative flex h-full flex-col items-center justify-end gap-2">
                {/* Hover Tooltip */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute -top-8 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-border-strong bg-surface px-2 py-1 text-[0.6875rem] shadow-md group-hover:block"
                >
                  <span className="font-medium text-text">{fullDay}:</span>{" "}
                  <span className="mono font-semibold text-text">{count}</span>
                  {acc !== null && <span className="mono text-muted"> &middot; {acc}%</span>}
                </div>

                {/* Count Readout */}
                <span
                  className={cn(
                    "mono text-[0.6875rem] font-medium transition-opacity",
                    count > 0 ? (isToday ? "font-semibold text-text" : "text-text-2") : "opacity-0 group-hover:opacity-60 text-muted",
                  )}
                >
                  {count}
                </span>

                {/* Bar Track Wrapper */}
                <div className="flex w-full flex-1 items-end justify-center">
                  <span
                    className={cn(
                      "animate-grow relative w-full max-w-11 rounded-t-lg rounded-b-sm transition-all duration-200",
                      count > 0
                        ? "border border-white/10 shadow-xs group-hover:brightness-110"
                        : isToday
                          ? "border border-dashed border-border-strong bg-surface-2/60"
                          : "bg-surface-2/80",
                    )}
                    style={{
                      height: `${h}%`,
                      animationDelay: `${i * 35}ms`,
                      ...(count > 0
                        ? {
                            background: isToday
                              ? "linear-gradient(180deg, #34d399 0%, #10b981 100%)"
                              : "linear-gradient(180deg, var(--accent, #7c66dc) 0%, color-mix(in srgb, var(--accent, #7c66dc) 45%, var(--surface-3)) 100%)",
                            boxShadow: isToday
                              ? "0 0 18px -4px rgba(16, 185, 129, 0.45), inset 0 1px 0 rgba(255,255,255,0.35)"
                              : "0 0 14px -4px var(--accent-glow, rgba(124,102,220,0.28)), inset 0 1px 0 rgba(255,255,255,0.22)",
                          }
                        : undefined),
                    }}
                    aria-label={`${fullDay}: ${count} answered`}
                  />
                </div>

                {/* Weekday Label */}
                <span
                  className={cn(
                    "mono flex h-5 items-center gap-1 text-[0.75rem]",
                    isToday ? "font-semibold text-text" : "text-muted group-hover:text-text-2",
                  )}
                >
                  {shortDay}
                  {isToday && <span className="size-1 rounded-full bg-[var(--accent,var(--ink))]" aria-hidden />}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/** Progress & Analytics Hub: Fey/Linear telemetry cards, Level & XP progression, weekly bar chart, and mastery breakdown. */
export default function StudyHub() {
  const { notebooks, profile } = useLinkly();
  const today = dayKey();
  const week = Array.from({ length: 7 }, (_, i) => profile.days[addDays(today, i - 6)]);
  const reviews = week.reduce((n, d) => n + (d?.reviews ?? 0), 0);
  const correct = week.reduce((n, d) => n + (d?.correct ?? 0), 0);
  const weekXp = week.reduce((n, d) => n + (d?.xp ?? 0), 0);
  const lv = levelInfo(profile.xp);
  const streak = currentStreak(profile);
  const bestStreak = Math.max(profile.longestStreak ?? 0, streak);
  const totalWaiting = practiceCounts(notebooks, profile).waiting;
  const lvPct = Math.max(3, Math.round(lv.progress * 100));
  const accuracyPct = reviews ? Math.round((correct / reviews) * 100) : 0;

  return (
    <AppShell>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-7">
        <div>
          <p className="mono text-[0.75rem] font-medium uppercase tracking-[0.06em] text-muted">
            {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1 className="mt-1 text-[1.875rem] font-bold tracking-[-0.035em] sm:text-[2.375rem]">Your progress</h1>
        </div>
        {totalWaiting > 0 && (
          <Link
            href="/review"
            className="btn-accent ui inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-[0.8125rem] font-semibold"
          >
            <Zap className="size-3.5 fill-current" strokeWidth={2} aria-hidden />
            Review {totalWaiting}
          </Link>
        )}
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6">
        <div className="min-w-0 space-y-5">
          {/* Level & XP Hero Card */}
          <section aria-label="Level" data-hue={5} className="card-hue relative overflow-hidden p-6 sm:p-7">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-12 -top-12 size-60 rounded-full opacity-35 blur-3xl"
              style={{ background: "var(--accent-glow, rgba(124,102,220,0.3))" }}
            />
            <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <div className="emblem-hue flex size-16 shrink-0 flex-col items-center justify-center rounded-2xl">
                  <span className="mono text-[0.625rem] font-semibold uppercase tracking-[0.08em] opacity-80">LVL</span>
                  <span className="mono text-[1.75rem] font-bold leading-none text-text">{lv.level}</span>
                </div>
                <div className="sm:hidden">
                  <p className="mono text-[1.25rem] font-bold text-text">{(profile.xp ?? 0).toLocaleString()} XP</p>
                  <p className="mono text-[0.75rem] text-text-2">
                    {lv.need - lv.into} XP to Level {lv.level + 1}
                  </p>
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <div className="hidden items-baseline justify-between gap-3 sm:flex">
                  <div className="flex items-center gap-2">
                    <span className="mono text-[1.375rem] font-bold tracking-[-0.02em] text-text">
                      {(profile.xp ?? 0).toLocaleString()} XP
                    </span>
                    <span className="rounded-pill border border-border bg-surface-2 px-2 py-0.5 text-[0.6875rem] font-medium text-text-2">
                      Tier {lv.level}
                    </span>
                  </div>
                  <span className="mono text-[0.8125rem] text-text-2">
                    <span className="font-semibold text-text">{lv.into}</span>/{lv.need} &middot; {lv.need - lv.into} to level {lv.level + 1}
                  </span>
                </div>

                <div
                  className="mt-2.5 h-2.5 overflow-hidden rounded-pill bg-surface-3 p-0.5"
                  role="progressbar"
                  aria-valuenow={Math.round(lv.progress * 100)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Progress to the next level"
                >
                  <div
                    className="h-full rounded-pill transition-[width] duration-500 ease-out"
                    style={{
                      width: `${lvPct}%`,
                      background: "linear-gradient(90deg, var(--accent, #7c66dc), #a78bfa)",
                      boxShadow: "0 0 12px var(--accent-glow, rgba(124,102,220,0.4))",
                    }}
                  />
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[0.75rem] text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="size-3.5 text-[color:var(--accent,var(--text-2))]" strokeWidth={2} aria-hidden />
                    Earn XP with every active recall &amp; quiz session
                  </span>
                  <span className="mono">{Math.round(lv.progress * 100)}%</span>
                </div>
              </div>
            </div>
          </section>

          {/* 3 Precision KPI Telemetry Cards */}
          <section aria-label="This week in numbers">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {/* Day Streak */}
              <div data-hue={4} className="card-hue flex flex-col justify-between p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <dt className="ui text-[0.75rem] font-medium text-text-2">Day streak</dt>
                  <span className="emblem-hue flex size-7 items-center justify-center rounded-lg">
                    <Flame className={cn("size-3.5", streak > 0 && "fill-current")} strokeWidth={2} aria-hidden />
                  </span>
                </div>
                <dd className="mono mt-3 text-[1.875rem] font-bold leading-none tracking-[-0.03em] text-text">
                  {streak}
                  <span className="ml-1 text-[0.875rem] font-medium text-muted">d</span>
                </dd>
                <p className="mono mt-2 text-[0.6875rem] text-muted">Best: {bestStreak}d</p>
              </div>

              {/* Accuracy This Week */}
              <div data-hue={1} className="card-hue flex flex-col justify-between p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <dt className="ui text-[0.75rem] font-medium text-text-2">Accuracy this week</dt>
                  <span className="emblem-hue flex size-7 items-center justify-center rounded-lg">
                    <Target className="size-3.5" strokeWidth={2} aria-hidden />
                  </span>
                </div>
                <dd className="mono mt-3 text-[1.875rem] font-bold leading-none tracking-[-0.03em] text-text">
                  {accuracyPct}%
                </dd>
                <p className="mono mt-2 text-[0.6875rem] text-muted">
                  {reviews ? `${correct}/${reviews} correct` : "No reviews yet"}
                </p>
              </div>

              {/* XP This Week */}
              <div data-hue={0} className="card-hue flex flex-col justify-between p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <dt className="ui text-[0.75rem] font-medium text-text-2">XP this week</dt>
                  <span className="emblem-hue flex size-7 items-center justify-center rounded-lg">
                    <TrendingUp className="size-3.5" strokeWidth={2} aria-hidden />
                  </span>
                </div>
                <dd className="mono mt-3 text-[1.875rem] font-bold leading-none tracking-[-0.03em] text-text">
                  +{weekXp.toLocaleString()}
                </dd>
                <p className="mono mt-2 text-[0.6875rem] text-muted">{reviews} answers logged</p>
              </div>
            </dl>
          </section>

          <WeekChart profile={profile} />

          {/* Mastery By Notebook */}
          {notebooks.length === 0 ? (
            <ButtonLink href="/new" size="lg" className="btn-accent w-full rounded-xl">
              Add notes to start
            </ButtonLink>
          ) : (
            <section aria-labelledby="by-notebook-h">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 id="by-notebook-h" className="text-[1.125rem] font-semibold tracking-[-0.02em]">
                  By notebook
                </h2>
                <span className="mono text-[0.75rem] text-muted">{notebooks.length} total</span>
              </div>
              <ul className="space-y-2.5">
                {notebooks.map((nb) => {
                  const waiting = practiceCounts([nb], profile).waiting;
                  const pct = Math.round(knownShare(nb) * 100);
                  return (
                    <li
                      key={nb.id}
                      data-hue={hueOf(nb.id)}
                      className="card-hue flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:px-5"
                    >
                      <span className="emblem-hue flex size-11 shrink-0 items-center justify-center rounded-xl">
                        <ArtImage art={artFor(nb)} className="size-6" />
                      </span>

                      <Link href={`/nb/${nb.id}/study`} className="group min-w-0 flex-1 basis-48">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-[1rem] font-semibold leading-snug text-text group-hover:text-[color:var(--hue-accent,var(--text))]">
                            {nb.title}
                          </h3>
                          <ArrowRight className="size-3.5 shrink-0 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-70" strokeWidth={2} aria-hidden />
                        </div>
                        <p className="ui mt-0.5 truncate text-[0.8125rem] text-text-2">{contents(nb) || "Notes"}</p>
                        <div className="mt-2.5 flex items-center gap-3">
                          <div
                            className="h-1.5 flex-1 overflow-hidden rounded-pill bg-surface-3"
                            role="progressbar"
                            aria-valuenow={pct}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={`${pct}% known`}
                          >
                            <div
                              className="h-full rounded-pill transition-[width] duration-500 ease-out"
                              style={{
                                width: `${Math.max(pct, 3)}%`,
                                background: "var(--hue-accent, var(--accent, var(--ink)))",
                              }}
                            />
                          </div>
                          <span className="mono shrink-0 text-[0.75rem] font-medium text-text-2">{pct}% known</span>
                        </div>
                      </Link>

                      <Link
                        href={`/review?nb=${nb.id}`}
                        className={cn(
                          "ui inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-[0.8125rem] font-semibold transition-all active:scale-[0.98]",
                          waiting > 0 ? "btn-accent" : "btn-soft text-text-2 hover:text-text",
                        )}
                      >
                        <Zap className={cn("size-3.5", waiting > 0 && "fill-current")} strokeWidth={2} aria-hidden />
                        {waiting ? `Practise ${waiting}` : "Practise"}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-5">
          <Badges />
        </aside>
      </div>
    </AppShell>
  );
}
