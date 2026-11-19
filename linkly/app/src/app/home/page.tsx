"use client";
import { APP_BUILD } from "@/lib/api";
import Link from "next/link";
import { CalendarDays, Flame, Layers, Plus, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { IdeaIcon } from "@/components/learn/icons";
import { TodayCard, useDailyGoal } from "@/components/TodayCard";
import { ButtonLink, GoArrow, Pill } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { daysUntilExam, notebookMastery, reviewCounts } from "@/lib/srs";
import type { Notebook, Profile } from "@/lib/types";
import { cn, currentStreak } from "@/lib/util";

/** Four soft counters, two by two: what's due, what's new, the streak, how much is known. */
function Counters({ notebooks, profile }: { notebooks: Notebook[]; profile: Profile }) {
  const { waiting } = useDailyGoal(notebooks);
  const c = reviewCounts(notebooks, profile);
  const known = notebooks.length ? Math.round((notebooks.reduce((n, nb) => n + notebookMastery(nb), 0) / notebooks.length) * 100) : 0;
  const streak = currentStreak(profile);
  const items = [
    { icon: CalendarDays, label: "Due today", value: String(waiting), unit: waiting === 1 ? "card" : "cards", href: "/session" },
    { icon: Sparkles, label: "New", value: String(c.fresh), unit: "to learn", href: "/study" },
    { icon: Flame, label: "Streak", value: String(streak), unit: streak === 1 ? "day" : "days", href: "/study" },
    { icon: Layers, label: "Known", value: String(known), unit: "%", href: "/study" },
  ];
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Your numbers">
      {items.map(({ icon: Icon, label, value, unit, href }, i) => (
        <li key={label}>
          <Link href={href} className={cn("tile animate-rise flex h-36 flex-col justify-between p-3.5 transition-colors hover:bg-surface min-[360px]:h-[9.5rem] min-[360px]:p-4", `delay-${i + 1}`)}>
            <span className="ui flex min-w-0 items-center gap-2 text-[0.875rem] min-[360px]:gap-2.5 min-[360px]:text-[0.9375rem]">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface min-[360px]:size-9">
                <Icon className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />
              </span>
              {label}
            </span>
            <span className="flex items-baseline gap-1.5 whitespace-nowrap">
              <span className="font-display text-[2.25rem] font-normal leading-none tracking-tight tabular-nums min-[360px]:text-[2.75rem]">{value}</span>
              <span className="ui text-[0.875rem] text-text-2 min-[360px]:text-[0.9375rem]">{unit}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A notebook as a card: what's in it, then pills for what's waiting and how well it's known. */
function NotebookCard({ nb, profile, i = 0 }: { nb: Notebook; profile: Profile; i?: number }) {
  const c = reviewCounts([nb], profile);
  const waiting = c.due + c.freshToday;
  const days = daysUntilExam(nb);
  const pct = Math.round(notebookMastery(nb) * 100);
  const ideas = nb.maps.reduce((n, m) => n + m.concepts.length, 0);
  // The subject, else the topic names (not a lone topic named like the notebook itself).
  const sub = nb.subject && nb.subject !== "General" ? nb.subject : nb.maps.map((m) => m.title).filter((t) => t.trim().toLowerCase() !== nb.title.trim().toLowerCase()).join(", ");
  return (
    <Link href={`/nb/${nb.id}`} className={cn("sheet press animate-rise block p-5", `delay-${Math.min(5, i + 1)}`)}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="ui text-[0.875rem] text-text-2">
            {nb.maps.length} {nb.maps.length === 1 ? "topic" : "topics"} · {ideas} ideas{nb.isDemo ? " · sample" : ""}
          </p>
          <h3 className="mt-1 text-[1.5rem] leading-tight">{nb.title}</h3>
          {sub && <p className="ui mt-1 truncate text-[0.9375rem] text-text-2">{sub}</p>}
        </div>
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-surface-2 [&_svg]:size-8">
          <IdeaIcon item={{ label: `${nb.subject ?? ""} ${nb.title}`, detail: nb.maps.map((m) => m.title).join(" ") }} />
        </span>
      </div>
      <div className="mt-5 flex items-center gap-2">
        {waiting > 0 ? <Pill ink>{waiting} due</Pill> : <Pill>Up to date</Pill>}
        {days !== null && days >= 0 ? <Pill>{days === 0 ? "Exam today" : `Exam in ${days}d`}</Pill> : <Pill>{pct}% known</Pill>}
        <GoArrow className="ml-auto" />
      </div>
    </Link>
  );
}

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function HomePage() {
  const { notebooks, profile, mode, syncError } = useLinkly();
  const name = profile.displayName?.split(" ")[0];

  if (notebooks.length === 0) {
    return (
      <AppShell>
        <div className="flex flex-col items-center gap-5 px-2 py-16 text-center">
          <span className="flex size-20 items-center justify-center rounded-full bg-surface">
            <Plus className="size-9" strokeWidth={1.5} aria-hidden />
          </span>
          <h1 className="text-[2.5rem] leading-tight">
            <span className="text-muted">Start with</span> your notes.
          </h1>
          <p className="max-w-xs text-text-2">Paste, upload, photograph or just talk. Linkly turns them into diagrams and practice.</p>
          <ButtonLink href="/new" size="lg" className="w-full max-w-xs">
            Add notes
          </ButtonLink>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-7">
        <header className="animate-rise px-1">
          <p className="ui text-[1.0625rem] text-text-2">
            {greeting()}
            {name ? `, ${name}` : ""}
          </p>
          <h1 className="mt-1 text-[2.5rem] leading-[1.08] sm:text-5xl">
            <span className="text-muted">Start</span> today&apos;s
            <br />
            review.
          </h1>
        </header>

        <Counters notebooks={notebooks} profile={profile} />

        <section>
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 className="text-[1.25rem]">Today&apos;s review</h2>
            <Link href="/study" className="ui text-[0.9375rem] text-text-2 hover:text-text">
              View all
            </Link>
          </div>
          <TodayCard notebooks={notebooks} />
        </section>

        {syncError && (
          <p role="alert" className="ui rounded-2xl border border-dashed border-ink p-3 text-[0.875rem]">
            Couldn&apos;t sync: {syncError}. Changes are kept in this tab.
          </p>
        )}

        <section>
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 className="text-[1.25rem]">Notebooks</h2>
            <Link href="/new" className="ui text-[0.9375rem] text-text-2 hover:text-text">
              Add new
            </Link>
          </div>
          <ul className="space-y-3">
            {notebooks.map((nb, i) => (
              <li key={nb.id}>
                <NotebookCard nb={nb} profile={profile} i={i} />
              </li>
            ))}
          </ul>
        </section>

        {mode === "guest" && (
          <p className="ui px-1 text-center text-[0.875rem] text-text-2">
            Saved on this device only.{" "}
            {!APP_BUILD && (
              <Link href="/login" className="font-medium text-text underline underline-offset-4">
                Sign in to sync
              </Link>
            )}
          </p>
        )}
      </div>
    </AppShell>
  );
}
