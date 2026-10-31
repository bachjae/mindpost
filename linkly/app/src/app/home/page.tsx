"use client";
import Link from "next/link";
import { CalendarClock, ChevronRight, Cloud, Flame, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Lin } from "@/components/Lin";
import { Sky } from "@/components/Sky";
import { StudyLauncher } from "@/components/StudyLauncher";
import { Badge, ButtonLink, Card, ProgressBar } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { countFading, daysUntilExam, dueLinks, litStars, notebookMastery, unseenLinks } from "@/lib/srs";
import { isGhost, type Notebook } from "@/lib/types";
import { currentStreak, weekStats, cn } from "@/lib/util";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function examLabel(days: number) {
  return days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
}

function NotebookCard({ nb }: { nb: Notebook }) {
  const due = dueLinks([nb]).length;
  const toLearn = nb.maps.reduce((n, m) => n + m.links.filter(isGhost).length, 0);
  const m = notebookMastery(nb);
  const days = daysUntilExam(nb);
  const myths = nb.myths.filter((x) => x.status === "active").length;
  return (
    <Link href={`/nb/${nb.id}`} className="group sheet flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {nb.subject && <div className="text-xs font-extrabold uppercase tracking-wider text-primary">{nb.subject}</div>}
          <h3 className="mt-0.5 truncate text-lg">{nb.title}</h3>
        </div>
        <ChevronRight className="size-5 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
      </div>
      <div className="mt-4 flex items-center gap-3">
        <ProgressBar value={m} label={`${nb.title} mastery`} />
        <span className="w-10 shrink-0 text-right text-sm font-extrabold tabular-nums text-text-2">{Math.round(m * 100)}%</span>
      </div>
      <p className="mt-2 text-sm text-text-2">
        {nb.maps.length} {nb.maps.length === 1 ? "map" : "maps"} · {litStars(nb)} stars lit
      </p>
      {(due > 0 || toLearn > 0 || myths > 0 || nb.isDemo || (days !== null && days >= 0)) && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {days !== null && days >= 0 && <Badge tone="warn">Exam {examLabel(days)}</Badge>}
          {due > 0 && <Badge tone="warn">{due} fading</Badge>}
          {toLearn > 0 && <Badge tone="info">{toLearn} to learn</Badge>}
          {myths > 0 && <Badge tone="bad">{myths} {myths === 1 ? "myth" : "myths"}</Badge>}
          {nb.isDemo && <Badge>Sample</Badge>}
        </div>
      )}
    </Link>
  );
}

export default function HomePage() {
  const { notebooks, profile, mode, syncError } = useLinkly();
  const fading = countFading(notebooks);
  const streak = currentStreak(profile);
  const week = weekStats(profile);
  const totalStars = notebooks.reduce((s, nb) => s + nb.maps.reduce((a, m) => a + m.concepts.length, 0), 0);
  const lit = notebooks.reduce((s, nb) => s + litStars(nb), 0);
  const exams = notebooks
    .map((nb) => ({ nb, days: daysUntilExam(nb) }))
    .filter((x): x is { nb: Notebook; days: number } => x.days !== null && x.days >= 0)
    .sort((a, b) => a.days - b.days);

  return (
    <AppShell>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-8">
          <section className="sheet relative overflow-hidden p-6 sm:p-8" aria-labelledby="study-h">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
              <div className="flex-1">
                <p className="text-sm font-extrabold uppercase tracking-wider text-primary">{greeting()}!</p>
                {notebooks.length === 0 ? (
                  <>
                    <h1 id="study-h" className="mt-1 text-3xl">
                      Let&apos;s turn your notes into a map.
                    </h1>
                    <p className="mt-2 max-w-md text-text-2">Paste notes, upload slides, snap a photo of handwriting, or import flashcards. Lin finds how the ideas connect and explains it.</p>
                    <ButtonLink href="/new" size="lg" className="mt-5">
                      <Plus className="size-5" aria-hidden /> Add my notes
                    </ButtonLink>
                  </>
                ) : (
                  <>
                    <h1 id="study-h" className="mt-1 text-3xl">
                      {fading > 0 ? `${fading} ${fading === 1 ? "star is" : "stars are"} fading.` : "Ready when you are."}
                    </h1>
                    <p className="mb-5 mt-2 max-w-md text-text-2">Pick how long you have. Lin reviews what&apos;s fading first, then teaches new links.</p>
                    <StudyLauncher className="max-w-md" />
                  </>
                )}
              </div>
              <Lin size={120} mood={fading ? "curious" : "happy"} className="animate-bob mx-auto hidden shrink-0 sm:block" />
            </div>
          </section>

          {exams.length > 0 && (
            <section aria-labelledby="exam-h">
              <h2 id="exam-h" className="mb-3 flex items-center gap-2 text-xl">
                <CalendarClock className="size-5 text-primary" aria-hidden /> Coming up
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {exams.map(({ nb, days }) => {
                  const left = unseenLinks(nb).length;
                  return (
                    <li key={nb.id} className="sheet flex items-center gap-4 p-4">
                      <div className={cn("flex size-14 shrink-0 flex-col items-center justify-center rounded-2xl font-black", days <= 3 ? "bg-amber-soft text-amber" : "bg-primary-soft text-primary")}>
                        <span className="text-xl leading-none tabular-nums">{days}</span>
                        <span className="text-[10px] uppercase tracking-wider">{days === 1 ? "day" : "days"}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-extrabold">{nb.title} exam</div>
                        <div className="text-sm text-text-2">{left ? `${left} links still to learn` : "Everything seen once. Keep reviewing."}</div>
                      </div>
                      <ButtonLink href={`/session?test=${nb.id}`} size="sm" variant="secondary">
                        Practice test
                      </ButtonLink>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {mode === "guest" && notebooks.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-primary-soft px-4 py-3 text-sm">
              <Cloud className="size-5 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0 flex-1">Your notebooks are saved on this device only. Sign in to keep them safe and use them anywhere.</span>
              <Link href="/login" className="font-extrabold text-primary underline-offset-2 hover:underline">
                Sign in
              </Link>
            </div>
          )}
          {syncError && (
            <div role="alert" className="rounded-2xl bg-coral-soft px-4 py-3 text-sm font-semibold text-coral">
              Couldn&apos;t sync: {syncError}. Your latest changes are kept in this tab. Check your connection.
            </div>
          )}

          <section aria-labelledby="nb-h">
            <div className="flex items-center justify-between">
              <h2 id="nb-h" className="text-xl">
                Your notebooks
              </h2>
              <ButtonLink href="/new" variant="ghost" size="sm">
                <Plus className="size-4" aria-hidden /> New
              </ButtonLink>
            </div>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {notebooks.map((nb) => (
                <NotebookCard key={nb.id} nb={nb} />
              ))}
              <Link
                href="/new"
                className="flex min-h-36 flex-col items-center justify-center gap-1.5 rounded-[var(--radius-card)] border-2 border-dashed border-border-strong p-4 font-extrabold text-text-2 transition hover:border-primary hover:bg-primary-soft hover:text-primary"
              >
                <Plus className="size-7" aria-hidden />
                New notebook
              </Link>
            </div>
          </section>
        </div>

        <aside className="space-y-6">
          <Card>
            <div className="flex items-center gap-3">
              <span className={cn("flex size-12 items-center justify-center rounded-2xl", streak ? "bg-gold-soft text-gold-deep" : "bg-surface-2 text-muted")}>
                <Flame className={cn("size-7", streak > 0 && "fill-gold")} aria-hidden />
              </span>
              <div>
                <div className="text-2xl font-black">
                  {streak} day{streak === 1 ? "" : "s"}
                </div>
                <div className="text-sm text-text-2">Study streak · best {profile.longestStreak}</div>
              </div>
            </div>
            <ol className="mt-4 flex justify-between" aria-label="This week">
              {week.dots.map((d, i) => {
                const label = new Date(d.key + "T12:00").toLocaleDateString(undefined, { weekday: "narrow" });
                const today = i === week.dots.length - 1;
                return (
                  <li key={d.key} className="flex flex-col items-center gap-1 text-xs font-bold text-text-2">
                    <span
                      className={cn(
                        "flex size-8 items-center justify-center rounded-full text-sm font-black",
                        d.active ? "bg-gold text-navy" : "bg-surface-2",
                        today && !d.active && "ring-2 ring-primary",
                      )}
                      aria-label={`${d.key}${d.active ? ": studied" : ""}`}
                    >
                      {d.active ? "✓" : ""}
                    </span>
                    {label}
                  </li>
                );
              })}
            </ol>
            <p className="mt-4 text-sm text-text-2">
              This week: <b className="text-text">{week.reviews}</b> reviews · <b className="text-text">+{week.starsLit}</b> stars · <b className="text-text">{week.mythsBusted}</b> myths busted
            </p>
          </Card>

          <Link href="/sky" className="night block overflow-hidden rounded-[var(--radius-card)] shadow-[var(--shadow)] transition hover:-translate-y-0.5">
            <Sky notebooks={notebooks} compact />
            <div className="flex items-center justify-between px-5 py-3.5">
              <span className="font-extrabold">Your sky</span>
              <span className="text-sm text-text-2">
                {lit}/{totalStars} stars lit
              </span>
            </div>
          </Link>
        </aside>
      </div>
    </AppShell>
  );
}
