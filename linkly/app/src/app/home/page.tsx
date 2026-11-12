"use client";
import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Cloud, Flame, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ProgressRing } from "@/components/LineBullet";
import { Ky, LinKy } from "@/components/Lin";
import { Metro } from "@/components/Metro";
import { StudyLauncher } from "@/components/StudyLauncher";
import { Button, ButtonLink } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { useLinkly } from "@/lib/store/StoreProvider";
import { LocalAiSetup, useAiKind } from "@/components/LocalAi";
import { notebookLine } from "@/lib/lines";
import { daysUntilExam, dueLinks, litStars, unseenLinks } from "@/lib/srs";
import { isGhost, type Notebook } from "@/lib/types";
import { currentStreak, weekStats, cn } from "@/lib/util";

function examLabel(days: number) {
  return days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`;
}

/** A notebook as a colorful tile: progress ring, title and what needs doing. */
function NotebookTile({ nb, onDelete }: { nb: Notebook; onDelete: () => void }) {
  const line = notebookLine(nb);
  const total = nb.maps.reduce((n, m) => n + m.concepts.length, 0);
  const lit = litStars(nb);
  const due = dueLinks([nb]).length;
  const toLearn = nb.maps.reduce((n, m) => n + m.links.filter(isGhost).length, 0);
  const days = daysUntilExam(nb);
  const status =
    days !== null && days >= 0 ? `Exam ${examLabel(days).toLowerCase()}` : due > 0 ? `${due} to review` : toLearn > 0 ? `${toLearn} to learn` : nb.isDemo ? "Sample" : "All learned";
  return (
    <li className="group/tile relative">
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Delete ${nb.title}`}
        title="Delete notebook"
        className="absolute right-2.5 top-2.5 z-10 flex size-9 items-center justify-center rounded-full bg-surface/80 text-text-2 transition-opacity hover:bg-coral-soft hover:text-coral focus-visible:opacity-100 sm:opacity-0 sm:group-hover/tile:opacity-100"
      >
        <Trash2 className="size-4" strokeWidth={2.5} aria-hidden />
      </button>
      <Link
        href={`/nb/${nb.id}`}
        className="group flex h-full flex-col gap-3 rounded-3xl border-2 p-4 transition-transform hover:-translate-y-0.5"
        style={{ background: `color-mix(in srgb, ${line.color} 12%, var(--surface))`, borderColor: `color-mix(in srgb, ${line.color} 28%, var(--surface))` }}
      >
        <ProgressRing done={lit} total={total} color={line.color} label={`${lit} of ${total} ideas learned`} />
        <span className="text-[1.0625rem] font-black leading-snug group-hover:underline">{nb.title}</span>
        <span className={cn("mt-auto text-sm font-extrabold", due > 0 ? "text-amber" : "text-text-2")}>{status}</span>
      </Link>
    </li>
  );
}

export default function HomePage() {
  const { notebooks, profile, mode, syncError, deleteNotebook } = useLinkly();
  const [deleting, setDeleting] = useState<Notebook | null>(null);
  const ai = useAiKind();
  const streak = currentStreak(profile);
  const week = weekStats(profile);
  const exams = notebooks
    .map((nb) => ({ nb, days: daysUntilExam(nb) }))
    .filter((x): x is { nb: Notebook; days: number } => x.days !== null && x.days >= 0)
    .sort((a, b) => a.days - b.days);

  return (
    <AppShell>
      <div className="grid gap-8 lg:grid-cols-[1fr_360px] 2xl:grid-cols-[1fr_420px]">
        <div className="min-w-0 space-y-8">
          {notebooks.length === 0 ? (
            <section className="flex flex-col items-start gap-4">
              <LinKy size={120} />
              <h1 className="text-4xl sm:text-5xl">Turn your notes into a map of ideas.</h1>
              <p className="max-w-lg text-lg font-semibold text-text-2">Paste notes, upload slides, snap a photo of handwriting, or import flashcards. Lin finds how the ideas connect, and Ky cheers you on.</p>
              <ButtonLink href="/new" size="lg" className="w-fit">
                <Plus className="size-5" strokeWidth={3} aria-hidden /> Add my notes
              </ButtonLink>
            </section>
          ) : (
            <StudyLauncher />
          )}

          {ai.kind === "demo" && <LocalAiSetup compact />}

          {exams.length > 0 && (
            <section aria-labelledby="exam-h" className="rounded-3xl bg-gold-soft p-4 sm:p-5">
              <h2 id="exam-h" className="text-lg">
                Exams coming up
              </h2>
              <ul className="mt-2 divide-y-2 divide-[color-mix(in_srgb,var(--gold)_30%,transparent)]">
                {exams.map(({ nb, days }) => {
                  const left = unseenLinks(nb).length;
                  return (
                    <li key={nb.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                      <span className="min-w-0 flex-1">
                        <span className="block text-base font-black">{nb.title}</span>
                        <span className="block text-sm font-bold text-text-2">{left ? `${left} links still to learn` : "Everything seen once"}</span>
                      </span>
                      <span className="rounded-full bg-surface px-3 py-1 text-sm font-black text-amber">{examLabel(days)}</span>
                      <Link href={`/session?test=${nb.id}`} className="text-sm font-black text-primary-text underline-offset-2 hover:underline">
                        Practice test
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {mode === "guest" && notebooks.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-3xl bg-blue-soft px-4 py-3 text-[0.9375rem] font-bold">
              <Cloud className="size-6 shrink-0 text-blue" strokeWidth={2.5} aria-hidden />
              <span className="min-w-0 flex-1">Your notebooks are saved on this device only. Sign in to keep them safe and use them anywhere.</span>
              <Link href="/login" className="font-black text-blue underline-offset-2 hover:underline">
                Sign in
              </Link>
            </div>
          )}
          {syncError && (
            <div role="alert" className="rounded-3xl bg-coral-soft px-4 py-3 text-[0.9375rem] font-bold text-coral">
              Couldn&apos;t sync: {syncError}. Your latest changes are kept in this tab. Check your connection.
            </div>
          )}

          {notebooks.length > 0 && (
            <section aria-labelledby="nb-h">
              <div className="mb-3 flex items-center justify-between">
                <h2 id="nb-h" className="text-2xl">
                  Your notebooks
                </h2>
                <Link href="/new" className="flex items-center gap-1 rounded-full px-3 py-1.5 text-[0.9375rem] font-black text-primary-text hover:bg-primary-soft">
                  <Plus className="size-4" strokeWidth={3} aria-hidden /> New
                </Link>
              </div>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {notebooks.map((nb) => (
                  <NotebookTile key={nb.id} nb={nb} onDelete={() => setDeleting(nb)} />
                ))}
                <li>
                  <Link
                    href="/new"
                    className="flex h-full min-h-36 flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-border-strong p-4 text-[0.9375rem] font-black text-text-2 hover:bg-surface-2"
                  >
                    <Plus className="size-8" strokeWidth={2.5} aria-hidden />
                    Add notes
                  </Link>
                </li>
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section aria-labelledby="streak-h" className="sheet p-5">
            <div className="flex items-center gap-3">
              <Ky size={56} mood={streak ? "happy" : "sleepy"} />
              <div>
                <h2 id="streak-h" className="flex items-center gap-1 text-2xl">
                  <Flame className={cn("size-6", streak ? "fill-[#FF8A3D] text-[#FF8A3D]" : "text-muted")} aria-hidden />
                  {streak} {streak === 1 ? "day" : "days"}
                </h2>
                <div className="text-sm font-bold text-text-2">Study streak · best {profile.longestStreak}</div>
              </div>
            </div>
            <ol className="mt-4 grid grid-cols-7 gap-1" aria-label="This week">
              {week.dots.map((d, i) => {
                const label = new Date(d.key + "T12:00").toLocaleDateString(undefined, { weekday: "narrow" });
                const today = i === week.dots.length - 1;
                return (
                  <li key={d.key} className="flex flex-col items-center gap-1">
                    <span
                      className={cn("flex size-8 items-center justify-center rounded-full", d.active ? "bg-[#FF8A3D]" : today ? "border-2 border-dashed border-[#FF8A3D]" : "bg-surface-3")}
                      aria-label={`${d.key}${d.active ? ": studied" : ""}`}
                    >
                      {d.active && <Flame className="size-4 fill-white text-white" aria-hidden />}
                    </span>
                    <span className={cn("text-xs font-extrabold", today ? "text-text" : "text-text-2")}>{label}</span>
                  </li>
                );
              })}
            </ol>
            <p className="mt-3 text-sm font-bold text-text-2">
              This week: <b className="font-black text-text">{week.reviews}</b> reviews · <b className="font-black text-text">+{week.starsLit}</b> ideas learned · <b className="font-black text-text">{week.mythsBusted}</b> myths busted
            </p>
          </section>

          <Link href="/metro" className="group block rounded-3xl border-2 border-border p-4 hover:bg-surface-2">
            <div className="flex items-center justify-between">
              <span className="text-lg font-black group-hover:underline">Your progress map</span>
              <ChevronRight className="size-5 text-text-2" strokeWidth={2.5} aria-hidden />
            </div>
            <div className="mt-2 rounded-2xl bg-surface-2 p-2">
              <Metro notebooks={notebooks} compact />
            </div>
          </Link>
        </aside>
      </div>
      <Modal open={!!deleting} onClose={() => setDeleting(null)} title={`Delete "${deleting?.title ?? ""}"?`}>
        <p className="font-semibold text-text-2">This removes its maps, progress and myth cards. This can&apos;t be undone.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleting(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              if (deleting) await deleteNotebook(deleting.id);
              setDeleting(null);
            }}
          >
            Delete
          </Button>
        </div>
      </Modal>
    </AppShell>
  );
}
