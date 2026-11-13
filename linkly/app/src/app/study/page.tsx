"use client";
import Link from "next/link";
import { ArrowUpRight, ClipboardCheck, PenLine, Repeat } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { TodayCard } from "@/components/TodayCard";
import { ButtonLink } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { notebookMastery, reviewCounts } from "@/lib/srs";
import type { Profile } from "@/lib/types";
import { addDays, cn, currentStreak, dayKey } from "@/lib/util";

/** The last seven days as tall pills, today filled in ink. A dot under a day means you studied. */
function WeekPills({ profile }: { profile: Profile }) {
  const today = dayKey();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  return (
    <ol className="ui grid grid-cols-7 gap-1.5" aria-label="This week">
      {days.map((k) => {
        const d = new Date(k + "T12:00");
        const isToday = k === today;
        const studied = (profile.days[k]?.reviews ?? 0) > 0;
        return (
          <li key={k} className="tile flex flex-col items-center gap-1.5 rounded-full py-2.5" aria-label={`${d.toLocaleDateString(undefined, { weekday: "long" })}${studied ? ", studied" : ""}`}>
            <span className="text-[0.75rem] text-text-2">{d.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 3)}</span>
            <span className={cn("flex size-8 items-center justify-center rounded-full text-[0.8125rem] font-medium tabular-nums", isToday ? "bg-ink text-on-primary" : studied ? "bg-surface" : "")}>{d.getDate()}</span>
            <span className={cn("size-1 rounded-full", studied ? "bg-ink" : "bg-transparent")} aria-hidden />
          </li>
        );
      })}
    </ol>
  );
}

/** Reviews per day as rounded bars: past days hatched, today solid ink. */
function WeekChart({ profile }: { profile: Profile }) {
  const today = dayKey();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const counts = days.map((k) => profile.days[k]?.reviews ?? 0);
  const max = Math.max(4, ...counts);
  const total = counts.reduce((a, b) => a + b, 0);
  const active = counts.filter(Boolean).length;
  return (
    <section aria-labelledby="chart-h" className="tile rounded-[28px] p-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 id="chart-h" className="text-[1.25rem] leading-tight">
            {total ? "Reviews this week" : "Your week starts here"}
          </h2>
          <p className="ui mt-1 text-[0.8125rem] text-text-2">{active ? `avg ${Math.round(total / active)} a day · ${active} of 7 days` : "Each review fills a bar"}</p>
        </div>
        <Link href="/session" aria-label="Start a review" className="flex size-12 shrink-0 items-center justify-center rounded-full bg-ink text-on-primary active:scale-95">
          <ArrowUpRight className="size-5" strokeWidth={2} aria-hidden />
        </Link>
      </div>
      <ol className="ui mt-6 grid h-52 grid-cols-7 items-end gap-2" aria-label="Reviews per day">
        {days.map((k, i) => {
          const isToday = k === today;
          const h = Math.max(14, (counts[i] / max) * 100);
          return (
            <li key={k} className="flex h-full flex-col items-center justify-end gap-2">
              <span className="text-[0.6875rem] tabular-nums text-text-2">{counts[i] || ""}</span>
              <span
                className={cn("animate-grow w-full max-w-11 rounded-full", isToday ? (counts[i] ? "bg-ink" : "border border-dashed border-ink/50") : counts[i] ? "hatch bg-surface/60" : "bg-surface/70")}
                style={{ height: `${h}%`, animationDelay: `${i * 40}ms` }}
                aria-label={`${new Date(k + "T12:00").toLocaleDateString(undefined, { weekday: "long" })}: ${counts[i]} reviews`}
              />
              <span className={cn("text-[0.8125rem]", isToday ? "font-medium text-text" : "text-text-2")}>{new Date(k + "T12:00").toLocaleDateString(undefined, { weekday: "short" }).slice(0, 3)}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Study, across every notebook: the week, today's review, then each notebook's three ways to practise. */
export default function StudyHub() {
  const { notebooks, profile } = useLinkly();
  const today = dayKey();
  const week = Array.from({ length: 7 }, (_, i) => profile.days[addDays(today, i - 6)]);
  const reviews = week.reduce((n, d) => n + (d?.reviews ?? 0), 0);
  const correct = week.reduce((n, d) => n + (d?.correct ?? 0), 0);
  const streak = currentStreak(profile);

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="animate-rise px-1">
          <h1 className="text-[2.25rem] leading-tight sm:text-5xl">Your progress</h1>
          <p className="ui mt-1 text-[1.0625rem] text-text-2">Today, {new Date().toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}</p>
        </header>

        <WeekPills profile={profile} />
        <WeekChart profile={profile} />

        <div className="grid grid-cols-2 gap-3">
          <div className="flex h-36 flex-col justify-between rounded-[28px] bg-surface-3 p-4">
            <span className="font-display text-[3rem] font-normal leading-none tabular-nums">{reviews}</span>
            <span className="ui text-[0.875rem] text-text-2">reviews this week</span>
          </div>
          <div className="flex h-36 flex-col justify-between rounded-[28px] bg-surface p-4">
            <span className="font-display text-[3rem] font-normal leading-none tabular-nums">
              {reviews ? Math.round((correct / reviews) * 100) : 0}
              <span className="text-[1.5rem] text-text-2">%</span>
            </span>
            <span className="ui text-[0.875rem] text-text-2">right · {streak}-day streak</span>
          </div>
        </div>

        <section>
          <h2 className="mb-3 px-1 text-[1.25rem]">Today&apos;s review</h2>
          <TodayCard notebooks={notebooks} />
        </section>

        {notebooks.length === 0 ? (
          <ButtonLink href="/new" size="lg" className="w-full">
            Add notes to start
          </ButtonLink>
        ) : (
          <section>
            <h2 className="mb-3 px-1 text-[1.25rem]">Practise a notebook</h2>
            <ul className="space-y-3">
              {notebooks.map((nb, i) => {
                const c = reviewCounts([nb], profile);
                const waiting = c.due + c.freshToday;
                const first = nb.maps[0];
                const pct = Math.round(notebookMastery(nb) * 100);
                const actions = [
                  { href: `/session?nb=${nb.id}`, label: waiting ? `Review ${waiting}` : "Review", icon: Repeat, ink: waiting > 0 },
                  { href: first ? (nb.maps.length === 1 ? `/session?mode=explain&nb=${nb.id}&map=${first.id}` : `/nb/${nb.id}/study#explain`) : `/nb/${nb.id}/study`, label: "Explain", icon: PenLine, ink: false },
                  { href: `/session?mode=exam&nb=${nb.id}&n=10`, label: "Exam", icon: ClipboardCheck, ink: false },
                ];
                return (
                  <li key={nb.id} className={cn("sheet animate-rise p-5", `delay-${Math.min(5, i + 1)}`)}>
                    <Link href={`/nb/${nb.id}/study`} className="block">
                      <p className="ui text-[0.875rem] text-text-2">{pct}% known</p>
                      <h3 className="mt-1 text-[1.375rem] leading-tight hover:underline">{nb.title}</h3>
                    </Link>
                    <div className="ui mt-4 flex flex-wrap gap-2">
                      {actions.map(({ href, label, icon: Icon, ink }) => (
                        <Link key={label} href={href} className={cn("flex h-11 items-center gap-2 rounded-full px-4 text-[0.9375rem] font-medium transition-colors active:scale-[0.98]", ink ? "bg-ink text-on-primary" : "bg-surface-2 hover:bg-surface-3")}>
                          <Icon className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />
                          {label}
                        </Link>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </AppShell>
  );
}
