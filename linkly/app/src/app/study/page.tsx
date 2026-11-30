"use client";
import Link from "next/link";
import { Flame, Zap } from "lucide-react";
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

/** Answers per day this week as rounded bars: today in highlighter, earlier days in paper. */
function WeekChart({ profile }: { profile: Profile }) {
  const today = dayKey();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const counts = days.map((k) => profile.days[k]?.reviews ?? 0);
  const max = Math.max(4, ...counts);
  const total = counts.reduce((a, b) => a + b, 0);
  const active = counts.filter(Boolean).length;
  return (
    <section aria-labelledby="chart-h" className="sheet p-5 sm:p-6">
      <h2 id="chart-h" className="text-[1.0625rem] leading-tight">
        {total ? "This week" : "Your week starts here"}
      </h2>
      <p className="ui mt-1 text-[0.875rem] text-text-2">{active ? `${total} answered · ${active} of 7 days` : "Each answer fills a bar."}</p>
      <ol className="ui mt-5 grid h-32 grid-cols-7 items-end gap-2" aria-label="Answers per day">
        {days.map((k, i) => {
          const isToday = k === today;
          const h = Math.max(8, (counts[i] / max) * 100);
          const d = new Date(`${k}T12:00`);
          return (
            <li key={k} className="flex h-full flex-col items-center justify-end gap-2">
              <span className="text-[0.75rem] tabular-nums text-text-2">{counts[i] || ""}</span>
              <span
                className={cn("animate-grow w-full max-w-12 rounded-xl", counts[i] ? (isToday ? "bg-duo" : "bg-nb-5") : isToday ? "border-2 border-dashed border-border-strong" : "bg-surface-2")}
                style={{ height: `${h}%`, animationDelay: `${i * 40}ms` }}
                aria-label={`${d.toLocaleDateString(undefined, { weekday: "long" })}: ${counts[i]} answered`}
              />
              <span className={cn("text-[0.8125rem]", isToday ? "font-medium text-text" : "text-text-2")}>{d.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2)}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Progress, across every notebook: level and streak, the week, and how well each notebook is known. */
export default function StudyHub() {
  const { notebooks, profile } = useLinkly();
  const today = dayKey();
  const week = Array.from({ length: 7 }, (_, i) => profile.days[addDays(today, i - 6)]);
  const reviews = week.reduce((n, d) => n + (d?.reviews ?? 0), 0);
  const correct = week.reduce((n, d) => n + (d?.correct ?? 0), 0);
  const weekXp = week.reduce((n, d) => n + (d?.xp ?? 0), 0);
  const lv = levelInfo(profile.xp);
  const streak = currentStreak(profile);

  return (
    <AppShell>
      <header className="mb-6">
        <p className="ui text-[0.875rem] text-text-2">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 className="mt-1 text-[2rem] sm:text-[2.75rem]">Your progress</h1>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-6">
        <div className="min-w-0 space-y-5">
          <section aria-label="Level" className="relative overflow-hidden rounded-card bg-nb-5 p-6 text-ink sm:p-7">
            <ArtImage art="brain" className="absolute -right-3 -top-3 size-28 sm:right-4 sm:top-1/2 sm:size-36 sm:-translate-y-1/2" />
            <div className="relative flex items-center gap-4 sm:max-w-[70%]">
              <span className="flex size-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-surface/70">
                <span className="ui text-[0.6875rem] font-bold leading-none text-ink/60">Level</span>
                <span className="font-display text-[1.875rem] font-extrabold leading-none tabular-nums">{lv.level}</span>
              </span>
              <div className="min-w-0 flex-1 pr-16 sm:pr-0">
                <p className="ui flex items-baseline justify-between gap-2 text-[0.9375rem] font-semibold">
                  <span className="font-bold tabular-nums">{(profile.xp ?? 0).toLocaleString()} XP</span>
                  <span className="tabular-nums text-ink/60">
                    {lv.need - lv.into} to level {lv.level + 1}
                  </span>
                </p>
                <div className="mt-2 h-2.5 overflow-hidden rounded-pill bg-surface/60" role="progressbar" aria-valuenow={Math.round(lv.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to the next level">
                  <div className="h-full rounded-pill bg-ink transition-[width] duration-500" style={{ width: `${Math.max(3, Math.round(lv.progress * 100))}%` }} />
                </div>
              </div>
            </div>
          </section>
          <section aria-label="This week in numbers">
            <dl className="ui grid grid-cols-3 gap-3 text-center">
              {[
                { k: "day streak", v: String(streak), icon: true, hue: 4 },
                { k: "right this week", v: reviews ? `${Math.round((correct / reviews) * 100)}%` : "0%", hue: 1 },
                { k: "XP this week", v: weekXp.toLocaleString(), hue: 0 },
              ].map((s) => (
                <div key={s.k} data-hue={s.hue} className="rounded-card px-2 py-5 text-ink" style={{ background: "var(--hue)" }}>
                  <dd className="flex items-center justify-center gap-1 font-display text-[1.75rem] font-extrabold leading-none tabular-nums">
                    {s.icon && <Flame className={cn("size-5", streak > 0 ? "fill-flame text-flame" : "text-muted")} aria-hidden />}
                    {s.v}
                  </dd>
                  <dt className="mt-2 text-[0.75rem] font-semibold text-ink/60">{s.k}</dt>
                </div>
              ))}
            </dl>
          </section>

          <WeekChart profile={profile} />

          {notebooks.length === 0 ? (
            <ButtonLink href="/new" size="lg" className="w-full">
              Add notes to start
            </ButtonLink>
          ) : (
            <section>
              <h2 className="mb-3 text-[1.125rem]">By notebook</h2>
              <ul className="space-y-3">
                {notebooks.map((nb) => {
                  const waiting = practiceCounts([nb], profile).waiting;
                  const pct = Math.round(knownShare(nb) * 100);
                  return (
                    <li key={nb.id} data-hue={hueOf(nb.id)} className="sheet flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:p-5">
                      <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl" style={{ background: "var(--hue)" }}>
                        <ArtImage art={artFor(nb)} className="size-11" />
                      </span>
                      <Link href={`/nb/${nb.id}/study`} className="min-w-0 flex-1 basis-48">
                        <h3 className="text-[1.0625rem] leading-tight hover:underline">{nb.title}</h3>
                        <p className="ui mt-0.5 text-[0.875rem] text-text-2">{contents(nb) || "Notes"}</p>
                        <div className="mt-3 flex items-center gap-3">
                          <div className="h-2 flex-1 overflow-hidden rounded-pill bg-surface-3" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${pct}% known`}>
                            <div className="h-full rounded-pill bg-ink" style={{ width: `${Math.max(pct, 2)}%` }} />
                          </div>
                          <span className="ui shrink-0 text-[0.8125rem] tabular-nums text-text-2">{pct}% known</span>
                        </div>
                      </Link>
                      <Link href={`/review?nb=${nb.id}`} className={cn("ui flex h-10 shrink-0 items-center gap-2 rounded-pill px-4 text-[0.9375rem] font-medium active:scale-[0.98]", waiting ? "border border-border bg-surface hover:bg-surface-2" : "bg-surface-2 hover:bg-surface-3")}>
                        <Zap className={cn("size-4", waiting > 0 && "fill-current")} aria-hidden /> {waiting ? `Practise ${waiting}` : "Practise"}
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
