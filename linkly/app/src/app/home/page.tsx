"use client";
import Link from "next/link";
import { ChevronRight, Cloud, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { LineBullet, StationRun } from "@/components/LineBullet";
import { Lin } from "@/components/Lin";
import { Metro } from "@/components/Metro";
import { StudyLauncher } from "@/components/StudyLauncher";
import { ButtonLink } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { notebookLine } from "@/lib/lines";
import { daysUntilExam, dueLinks, litStars, unseenLinks } from "@/lib/srs";
import { isGhost, type Notebook } from "@/lib/types";
import { currentStreak, weekStats, cn } from "@/lib/util";

function examLabel(days: number) {
  return days === 0 ? "TODAY" : days === 1 ? "1 DAY" : `${days} DAYS`;
}

function LineRow({ nb }: { nb: Notebook }) {
  const line = notebookLine(nb);
  const total = nb.maps.reduce((n, m) => n + m.concepts.length, 0);
  const lit = litStars(nb);
  const due = dueLinks([nb]).length;
  const toLearn = nb.maps.reduce((n, m) => n + m.links.filter(isGhost).length, 0);
  const status = due > 0 ? `${due} fading` : toLearn > 0 ? `${toLearn} to learn` : nb.isDemo ? "sample" : "all learned";
  return (
    <li>
      <Link href={`/nb/${nb.id}`} className="group flex items-center gap-3 border-b-2 border-ink py-3.5">
        <LineBullet nb={nb} />
        <span className="flex min-w-0 flex-1 flex-col gap-2">
          <span className="flex items-baseline gap-2">
            <span className="truncate text-[17px] font-extrabold group-hover:underline">{nb.title}</span>
            <span className={cn("shrink-0 font-mono text-[11px] font-bold uppercase", due > 0 ? "text-amber" : "text-text-2")}>{status}</span>
          </span>
          <StationRun done={lit} total={total} color={line.color} />
        </span>
        <span className="w-12 shrink-0 text-right font-mono text-sm font-bold tabular-nums text-text-2">
          {lit}/{total}
        </span>
        <ChevronRight className="size-5 shrink-0 text-text-2" aria-hidden />
      </Link>
    </li>
  );
}

export default function HomePage() {
  const { notebooks, profile, mode, syncError } = useLinkly();
  const streak = currentStreak(profile);
  const week = weekStats(profile);
  const exams = notebooks
    .map((nb) => ({ nb, days: daysUntilExam(nb) }))
    .filter((x): x is { nb: Notebook; days: number } => x.days !== null && x.days >= 0)
    .sort((a, b) => a.days - b.days);

  return (
    <AppShell>
      <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-10">
          {notebooks.length === 0 ? (
            <section className="flex flex-col gap-4">
              <div className="sign">First stop</div>
              <h1 className="text-4xl sm:text-5xl">Turn your notes into a map of ideas.</h1>
              <p className="max-w-lg text-lg text-text-2">Paste notes, upload slides, snap a photo of handwriting, or import flashcards. Lin finds how the ideas connect and explains it.</p>
              <ButtonLink href="/new" size="lg" className="w-fit">
                <Plus className="size-5" aria-hidden /> Add my notes
              </ButtonLink>
            </section>
          ) : (
            <StudyLauncher />
          )}

          {exams.length > 0 && (
            <section aria-label="Upcoming exams" className="rounded-md bg-ink px-4 py-3 font-mono text-bg">
              <div className="flex justify-between text-[11px] font-bold uppercase tracking-[0.12em] opacity-70">
                <span>Departures</span>
                <span>Time to exam</span>
              </div>
              <ul className="mt-1 divide-y divide-white/15">
                {exams.map(({ nb, days }) => {
                  const left = unseenLinks(nb).length;
                  return (
                    <li key={nb.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
                      <span className="text-base font-bold uppercase text-line-yellow">{nb.title}</span>
                      <span className="text-base font-bold text-line-yellow">{examLabel(days)}</span>
                      <span className="w-full text-[13px] font-semibold opacity-85 sm:w-auto sm:flex-1">{left ? `${left} links still to learn` : "Everything seen once"}</span>
                      <Link href={`/session?test=${nb.id}`} className="text-[13px] font-bold text-line-yellow underline-offset-2 hover:underline">
                        Practice test →
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {mode === "guest" && notebooks.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 border-l-4 border-primary bg-primary-soft px-4 py-3 text-sm">
              <Cloud className="size-5 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0 flex-1">Your notebooks are saved on this device only. Sign in to keep them safe and use them anywhere.</span>
              <Link href="/login" className="font-extrabold text-primary underline-offset-2 hover:underline">
                Sign in
              </Link>
            </div>
          )}
          {syncError && (
            <div role="alert" className="border-l-4 border-coral bg-coral-soft px-4 py-3 text-sm font-semibold text-coral">
              Couldn&apos;t sync: {syncError}. Your latest changes are kept in this tab. Check your connection.
            </div>
          )}

          {notebooks.length > 0 && (
          <section aria-labelledby="nb-h">
            <div className="flex items-end justify-between border-b-4 border-ink pb-2">
              <h2 id="nb-h" className="text-2xl">
                Your lines
              </h2>
              <Link href="/new" className="flex items-center gap-1 text-sm font-extrabold text-primary hover:underline">
                <Plus className="size-4" aria-hidden /> New notebook
              </Link>
            </div>
            <ul>
              {notebooks.map((nb) => (
                <LineRow key={nb.id} nb={nb} />
              ))}
            </ul>
          </section>
          )}
        </div>

        <aside className="space-y-8">
          <section aria-labelledby="streak-h" className="border-t-4 border-ink pt-3">
            <div className="flex items-center gap-3">
              <Lin size={44} mood={streak ? "happy" : "sleepy"} />
              <div>
                <h2 id="streak-h" className="font-mono text-2xl font-bold">
                  {streak} {streak === 1 ? "DAY" : "DAYS"}
                </h2>
                <div className="text-sm text-text-2">Study streak · best {profile.longestStreak}</div>
              </div>
            </div>
            <ol className="mt-4 flex items-center" aria-label="This week">
              {week.dots.map((d, i) => {
                const label = new Date(d.key + "T12:00").toLocaleDateString(undefined, { weekday: "narrow" });
                const today = i === week.dots.length - 1;
                return (
                  <li key={d.key} className="flex flex-1 flex-col items-center gap-1 last:flex-none">
                    <span className="flex w-full items-center">
                      <span
                        className={cn("size-5 shrink-0 rounded-full border-[3px]", d.active ? "border-ink bg-line-red" : today ? "border-primary bg-surface" : "border-border bg-surface")}
                        aria-label={`${d.key}${d.active ? ": studied" : ""}`}
                      />
                      {i < week.dots.length - 1 && <span className={cn("h-1 flex-1", d.active && week.dots[i + 1].active ? "bg-line-red" : "bg-border")} />}
                    </span>
                    <span className="self-start pl-1 font-mono text-[11px] font-bold text-text-2">{label}</span>
                  </li>
                );
              })}
            </ol>
            <p className="mt-3 text-sm text-text-2">
              This week: <b className="text-text">{week.reviews}</b> reviews · <b className="text-text">+{week.starsLit}</b> stations · <b className="text-text">{week.mythsBusted}</b> myths busted
            </p>
          </section>

          <Link href="/metro" className="group block border-t-4 border-ink pt-3">
            <div className="flex items-center justify-between">
              <span className="text-lg font-black group-hover:underline">Your metro map</span>
              <ChevronRight className="size-5 text-text-2" aria-hidden />
            </div>
            <div className="mt-2 rounded-md border-2 border-border bg-surface p-2">
              <Metro notebooks={notebooks} compact />
            </div>
          </Link>
        </aside>
      </div>
    </AppShell>
  );
}
