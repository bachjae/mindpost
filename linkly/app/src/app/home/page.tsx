"use client";
import Link from "next/link";
import { ArrowUpRight, Flame, Mic, Plus, Target, Trophy } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { IdeaIcon } from "@/components/learn/icons";
import { TodayCard } from "@/components/TodayCard";
import { Badge, ButtonLink, Meter } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { daysUntilExam, notebookMastery, reviewCounts } from "@/lib/srs";
import type { Notebook, Profile } from "@/lib/types";
import { cn, currentStreak, weekStats } from "@/lib/util";

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

/** Three small numbers that make progress visible: streak, accuracy this week, best streak. */
function Stats({ profile }: { profile: Profile }) {
  const streak = currentStreak(profile);
  const w = weekStats(profile);
  const correct = Object.entries(profile.days).reduce((n, [k, d]) => (w.dots.some((x) => x.key === k) ? n + d.correct : n), 0);
  const acc = w.reviews ? Math.round((correct / w.reviews) * 100) : null;
  const items = [
    { icon: Flame, value: streak, unit: streak === 1 ? "day" : "days", label: "Streak", hot: streak > 0 },
    { icon: Target, value: acc === null ? "–" : `${acc}%`, unit: "", label: "Right this week", hot: false },
    { icon: Trophy, value: Math.max(profile.longestStreak, streak), unit: "", label: "Best streak", hot: false },
  ];
  return (
    <ul className="grid grid-cols-3 gap-2.5" aria-label="Your progress">
      {items.map(({ icon: Icon, value, unit, label, hot }, i) => (
        <li key={label} className={cn("sheet animate-rise flex flex-col gap-1.5 p-3", `delay-${i + 1}`)}>
          <Icon className={cn("size-[1.125rem]", hot ? "fill-spot text-spot" : "text-text-2")} strokeWidth={2} aria-hidden />
          <span className="font-display text-[1.625rem] font-bold leading-none tabular-nums">
            {value}
            {unit && <span className="ui ml-1 text-[0.75rem] font-semibold text-text-2">{unit}</span>}
          </span>
          <span className="ui text-[0.6875rem] font-semibold leading-tight text-text-2">{label}</span>
        </li>
      ))}
    </ul>
  );
}

function NotebookCard({ nb, profile, i }: { nb: Notebook; profile: Profile; i: number }) {
  const c = reviewCounts([nb], profile);
  const days = daysUntilExam(nb);
  const mastery = notebookMastery(nb);
  const pct = Math.round(mastery * 100);
  const meta = [`${nb.maps.length} ${nb.maps.length === 1 ? "topic" : "topics"}`, days !== null && days >= 0 ? (days === 0 ? "exam today" : `exam in ${days}d`) : null, nb.isDemo ? "sample" : null].filter(Boolean).join(" · ");
  return (
    <Link href={`/nb/${nb.id}`} className={cn("sheet press animate-rise relative flex gap-3.5 overflow-hidden p-4 pl-5", `delay-${Math.min(5, i + 2)}`)}>
      {/* the notebook's spine */}
      <span className="absolute inset-y-0 left-0 w-1.5 bg-ink" aria-hidden />
      <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl border-[1.5px] border-ink bg-surface-2 [&_svg]:size-8">
        <IdeaIcon item={{ label: `${nb.subject ?? ""} ${nb.title}`, detail: nb.maps.map((m) => m.title).join(" ") }} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start gap-2">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-[1.1875rem] font-bold leading-snug">{nb.title}</span>
            <span className="ui block truncate text-[0.75rem] text-text-2">{meta}</span>
          </span>
          {c.due > 0 ? <Badge tone="good">{c.due} due</Badge> : c.freshToday > 0 ? <Badge>{c.freshToday} new</Badge> : null}
        </span>
        <span className="mt-2.5 flex items-center gap-2.5">
          <Meter value={mastery} className="flex-1" label={`${pct}% known`} />
          {pct > 0 ? <span className="ui w-16 shrink-0 text-right text-[0.75rem] font-bold tabular-nums">{pct}% known</span> : <span className="hand w-16 shrink-0 text-right text-[1.125rem]">fresh!</span>}
        </span>
      </span>
    </Link>
  );
}

export default function HomePage() {
  const { notebooks, profile, mode, syncError } = useLinkly();
  const now = new Date();

  if (notebooks.length === 0) {
    return (
      <AppShell>
        <div className="flex flex-col items-center gap-5 px-2 py-14 text-center">
          <span className="sheet ruled flex size-24 -rotate-3 items-center justify-center">
            <Plus className="size-10" strokeWidth={1.75} aria-hidden />
          </span>
          <h1 className="text-4xl">
            Start with <span className="squiggle">your notes</span>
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
      <div className="space-y-6">
        <header className="animate-rise px-1">
          <p className="label">{now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className="mt-1 text-[2rem] leading-tight sm:text-4xl">
            {greeting(now)}
            {profile.displayName ? `, ${profile.displayName.split(" ")[0]}` : ""}.
          </h1>
        </header>

        <TodayCard notebooks={notebooks} />

        <Stats profile={profile} />

        {syncError && (
          <p role="alert" className="ui rounded-xl border-[1.5px] border-dashed border-spot p-3 text-[0.8125rem]">
            Couldn&apos;t sync: {syncError}. Changes are kept in this tab.
          </p>
        )}

        <section>
          <div className="mb-3 flex items-end justify-between gap-3 px-1">
            <h2 className="text-2xl">Notebooks</h2>
            <span className="hand -rotate-3 text-[1.375rem]">{notebooks.length} on the shelf</span>
          </div>
          <ul className="space-y-3.5">
            {notebooks.map((nb, i) => (
              <li key={nb.id}>
                <NotebookCard nb={nb} profile={profile} i={i} />
              </li>
            ))}
          </ul>
        </section>

        <div className="grid grid-cols-2 gap-3">
          {[
            { href: "/talk", icon: Mic, title: "Talk it through", sub: "Ask out loud" },
            { href: "/new", icon: Plus, title: "Add notes", sub: "Paste, snap or speak" },
          ].map(({ href, icon: Icon, title, sub }) => (
            <Link key={href} href={href} className="sheet press group relative flex flex-col gap-3 p-4">
              <span className="flex size-11 items-center justify-center rounded-full bg-ink text-on-primary">
                <Icon className="size-5" strokeWidth={2} aria-hidden />
              </span>
              <span>
                <span className="ui block text-[0.9375rem] font-bold leading-tight">{title}</span>
                <span className="ui mt-0.5 block text-[0.75rem] text-text-2">{sub}</span>
              </span>
              <ArrowUpRight className="absolute right-3 top-3 size-5 text-muted transition-colors group-hover:text-spot" strokeWidth={2} aria-hidden />
            </Link>
          ))}
        </div>

        {mode === "guest" && (
          <p className="ui px-1 text-center text-[0.8125rem] text-text-2">
            Saved on this device only.{" "}
            <Link href="/login" className="font-semibold text-text underline decoration-spot decoration-2 underline-offset-4">
              Sign in to sync
            </Link>
          </p>
        )}
      </div>
    </AppShell>
  );
}
