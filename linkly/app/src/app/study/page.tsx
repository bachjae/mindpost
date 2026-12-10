"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Art3D } from "@/components/Art3D";
import { Badges } from "@/components/Badges";
import { Icon3D, type Icon3DName } from "@/components/Icon3D";
import { MethodChart } from "@/components/MethodChart";
import { artFor } from "@/components/NotebookArt";
import { Ring } from "@/components/ui";
import { standing } from "@/lib/learner";
import { knownShare } from "@/lib/srs";
import { practiceCounts } from "@/lib/pop";
import { useLinkly } from "@/lib/store/StoreProvider";
import type { Notebook, Profile } from "@/lib/types";
import { addDays, cn, currentStreak, dayKey } from "@/lib/util";
import { levelInfo } from "@/lib/xp";

const lastWeek = (today = dayKey()) => Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
const H2 = "serif text-[1.375rem] sm:text-[1.5rem]";

function Stat({ icon, value, label }: { icon: Icon3DName; value: string; label: React.ReactNode }) {
  return (
    <li className="relative flex min-w-0 items-center gap-3">
      <Icon3D name={icon} className="hidden size-10 sm:block" />
      <span className="min-w-0">
        <span className="serif block text-[1.625rem] leading-none tabular-nums">{value}</span>
        <span className="mt-1 block text-[0.8125rem] leading-tight text-text-2">{label}</span>
      </span>
    </li>
  );
}

/** The numbers, once each: level, run of days, how the week went. */
function Numbers({ profile }: { profile: Profile }) {
  const week = lastWeek().map((k) => profile.days[k]);
  const sum = (f: "reviews" | "correct" | "xp") => week.reduce((n, d) => n + (d?.[f] ?? 0), 0);
  const reviews = sum("reviews");
  const lv = levelInfo(profile.xp);
  const streak = currentStreak(profile);
  const best = Math.max(profile.longestStreak ?? 0, streak);

  return (
    <ul
      aria-label="So far"
      data-hue={4}
      className="lens grid grid-cols-[repeat(auto-fit,minmax(5rem,1fr))] items-center gap-x-4 gap-y-3.5 rounded-[1.5rem] px-5 py-4 [--d:12rem]! [--x:3.5rem]! [--y:50%]! sm:flex sm:gap-x-6 sm:px-6 sm:[&>li]:flex-1 sm:[&>li+li]:border-l sm:[&>li+li]:border-border sm:[&>li+li]:pl-6"
    >
      <li className="relative col-span-full flex items-center gap-3.5">
        <span role="progressbar" aria-label="Progress to the next level" aria-valuenow={Math.round(lv.progress * 100)} aria-valuemin={0} aria-valuemax={100} className="flex">
          <Ring value={lv.progress} size={58} stroke={5} color="var(--orange)" track="var(--track)">
            <Icon3D name="medal" className="size-9" />
          </Ring>
        </span>
        <span>
          <span className="serif block text-[1.625rem] leading-none">Level {lv.level}</span>
          <span className="mt-1 block text-[0.8125rem] leading-tight text-text-2 tabular-nums">
            {(lv.need - lv.into).toLocaleString()} XP to level {lv.level + 1}
          </span>
        </span>
      </li>
      <Stat
        icon="flame"
        value={String(streak)}
        label={
          <>
            {streak === 1 ? "day" : "days"} in a row
            {best > streak && <span className="hidden lg:inline">, best {best}</span>}
          </>
        }
      />
      {reviews > 0 && <Stat icon="target" value={`${Math.round((sum("correct") / reviews) * 100)}%`} label="right this week" />}
      <Stat icon="bolt" value={sum("xp").toLocaleString()} label="XP this week" />
    </ul>
  );
}

/** Answers per day this week. */
function WeekChart({ profile, className }: { profile: Profile; className?: string }) {
  const today = dayKey();
  const days = lastWeek(today).map((k) => ({ k, n: profile.days[k]?.reviews ?? 0, date: new Date(`${k}T12:00`) }));
  const max = Math.max(1, ...days.map((d) => d.n));
  const total = days.reduce((a, d) => a + d.n, 0);

  return (
    <section aria-labelledby="week-h" data-hue={0} className={cn("lens flex flex-col rounded-[1.5rem] px-5 pb-4 pt-4.5 sm:px-6", className)}>
      <div className="relative flex items-baseline justify-between gap-3">
        <h2 id="week-h" className={H2}>
          This week
        </h2>
        {total > 0 && <p className="text-[0.875rem] text-text-2">{total === 1 ? "1 answer" : `${total} answers`}</p>}
      </div>
      <ol aria-label="Answers per day" className="relative mt-3 grid min-h-34 flex-1 grid-cols-7 gap-2">
        {days.map(({ k, n, date }) => (
          <li key={k} className="flex min-h-0 flex-col items-center gap-1.5 text-[0.8125rem]">
            <span className="sr-only">
              {date.toLocaleDateString(undefined, { weekday: "long" })}: {n}
            </span>
            {/* Plot: the tallest day fills it, leaving 1.25rem on top for that day's count. */}
            <span aria-hidden className="relative w-full max-w-7 flex-1">
              {n > 0 ? (
                <>
                  <span
                    className="absolute inset-x-0 bottom-0 min-h-1 rounded-t-[6px]"
                    style={{ height: `calc((100% - 1.25rem) * ${n / max})`, background: k === today ? "var(--orange)" : "var(--bar)" }}
                  />
                  <span
                    className={cn("absolute left-1/2 -translate-x-1/2 whitespace-nowrap leading-4 tabular-nums", k === today ? "font-semibold text-text" : "text-text-2")}
                    style={{ bottom: `calc((100% - 1.25rem) * ${n / max} + 0.25rem)` }}
                  >
                    {n}
                  </span>
                </>
              ) : (
                <span className="absolute inset-x-0 bottom-0 h-1 rounded-sm bg-[var(--track)]" />
              )}
            </span>
            <span aria-hidden className={cn(k === today ? "font-semibold text-text" : "text-text-2")}>
              {date.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

const FIRST = 4;

function ByNotebook({ notebooks, profile, className }: { notebooks: Notebook[]; profile: Profile; className?: string }) {
  const [all, setAll] = useState(false);
  const rows = notebooks.map((nb) => ({ nb, waiting: practiceCounts([nb], profile).waiting })).sort((a, b) => b.waiting - a.waiting);
  const few = rows.length < 3;

  return (
    <section aria-labelledby="by-notebook-h" data-hue={1} className={cn("lens flex flex-col rounded-[1.5rem] px-5 pb-4 pt-4.5 sm:px-6", className)}>
      <div className="relative flex items-center justify-between gap-3">
        <h2 id="by-notebook-h" className={H2}>
          By notebook
        </h2>
        {rows.length > FIRST && (
          <button
            type="button"
            aria-expanded={all}
            onClick={() => setAll((v) => !v)}
            className="-my-1.5 -mr-3 inline-flex h-10 items-center rounded-full px-3 text-[0.875rem] font-medium text-text-2 transition-colors hover:text-text"
          >
            {all ? "Show fewer" : `Show all ${rows.length}`}
          </button>
        )}
      </div>
      <ul className={cn("relative mt-2 flex flex-col divide-y divide-border", !all && rows.length > FIRST && "max-sm:[&>:nth-child(n+4)]:hidden")}>
        {(all ? rows : rows.slice(0, FIRST)).map(({ nb, waiting }) => {
          const pct = Math.round(knownShare(nb) * 100);
          return (
            <li key={nb.id} className={cn("flex items-center gap-3", few ? "py-4" : "py-3")}>
              <Art3D name={artFor(nb)} className={cn("-my-1 -ml-1 shrink-0", few ? "size-12 sm:size-14 lg:size-22" : "size-13")} />
              <Link href={`/nb/${nb.id}/study`} className="group min-w-0 flex-1 rounded-lg py-1">
                <h3 className="line-clamp-2 [overflow-wrap:anywhere] text-[0.9375rem] leading-snug underline-offset-4 group-hover:underline">{nb.title}</h3>
                <span
                  className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--track)]"
                  role="progressbar"
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuetext={standing(nb) || "Not started"}
                  aria-label="How well this is known"
                >
                  <span className="block h-full rounded-full bg-[var(--orange)]" style={{ width: `${pct}%` }} />
                </span>
                <span className="mt-1.5 block text-[0.8125rem] text-text-2">{[pct >= 5 ? `${pct}% known` : "Just started", standing(nb).match(/^\d+ to relearn/)?.[0]].filter(Boolean).join(" · ")}</span>
              </Link>
              <Link
                href={`/review?nb=${nb.id}`}
                aria-label={`Review ${nb.title}${waiting ? `, ${waiting} waiting` : ""}`}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[var(--track)] px-3 sm:px-4 text-[0.875rem] font-medium tabular-nums transition-colors hover:bg-surface"
              >
                Review
                {!!waiting && <span className="font-normal tabular-nums text-text-2">{waiting} today</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const VIEWS = [
  ["overview", "Overview"],
  ["badges", "Badges"],
] as const;
type View = (typeof VIEWS)[number][0];

/** How the studying is going: the numbers, the week and each notebook on one screen, badges on the other. */
export default function StudyHub() {
  const { notebooks, profile } = useLinkly();
  const [view, setView] = useState<View>("overview");
  const tabs = useRef<HTMLDivElement>(null);
  const waiting = practiceCounts(notebooks, profile).waiting;

  function onKey(e: React.KeyboardEvent) {
    const i = VIEWS.findIndex(([v]) => v === view);
    const to = { ArrowRight: (i + 1) % VIEWS.length, ArrowLeft: (i + VIEWS.length - 1) % VIEWS.length, Home: 0, End: VIEWS.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setView(VIEWS[to][0]);
    tabs.current?.querySelectorAll<HTMLElement>("[role=tab]")[to]?.focus();
  }

  return (
    <AppShell>
      {/* On wide screens the page is as tall as the window (4.5rem is the shell's padding). */}
      <div className="flex flex-col xl:min-h-[calc(100svh-4.5rem)]">
        <header className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-3.5 sm:mb-6">
          <h1 className="mr-auto text-[2.125rem] sm:text-[2.75rem]">Your progress</h1>
          <div ref={tabs} role="tablist" aria-label="View" onKeyDown={onKey} className="frost order-last flex w-full rounded-full p-1 sm:order-none sm:w-auto">
            {VIEWS.map(([v, label]) => (
              <button
                key={v}
                type="button"
                role="tab"
                id={`tab-${v}`}
                aria-controls={`panel-${v}`}
                aria-selected={view === v}
                tabIndex={view === v ? 0 : -1}
                onClick={() => setView(v)}
                className={cn(
                  "flex h-10 flex-1 items-center justify-center rounded-full px-5 text-[0.9375rem] transition-colors",
                  view === v ? "bg-surface font-semibold text-text shadow-[var(--shadow)]" : "font-medium text-text-2 hover:text-text",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {waiting > 0 && (
            <Link
              href="/review"
              className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-[0.9375rem] font-medium tabular-nums text-on-primary transition-colors hover:bg-primary-hover sm:h-12 sm:px-6"
            >
              Review {waiting}
            </Link>
          )}
        </header>

        <div role="tabpanel" id="panel-overview" aria-labelledby="tab-overview" hidden={view !== "overview"} className="flex flex-1 flex-col gap-3 sm:gap-4">
          <Numbers profile={profile} />
          <div className="grid gap-3 sm:gap-4 lg:grid-cols-2 lg:has-[[aria-expanded=true]]:items-start">
            <WeekChart profile={profile} className="xl:min-h-[clamp(15rem,43svh,28rem)]" />
            {notebooks.length > 0 ? (
              <ByNotebook notebooks={notebooks} profile={profile} />
            ) : (
              <div data-hue={1} className="lens flex flex-col items-center justify-center gap-4 rounded-[1.5rem] px-5 py-5 [--x:50%]! [--y:30%]!">
                <Art3D name="notes" className="relative size-24 lg:size-40" />
                <Link
                  href="/new"
                  className="relative flex h-12 items-center justify-center rounded-full bg-primary px-8 text-[0.9375rem] font-medium text-on-primary transition-colors hover:bg-primary-hover"
                >
                  Add notes to start
                </Link>
              </div>
            )}
          </div>
          <MethodChart profile={profile} />
        </div>

        <div role="tabpanel" id="panel-badges" aria-labelledby="tab-badges" hidden={view !== "badges"} className="flex flex-1 flex-col">
          <Badges />
        </div>
      </div>
    </AppShell>
  );
}
