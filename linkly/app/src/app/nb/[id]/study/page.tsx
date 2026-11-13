"use client";
import Link from "next/link";
import { useState } from "react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { NotebookHeader, NotebookMissing } from "@/components/NotebookHeader";
import { ChevronRight, ClipboardCheck, PenLine, Repeat, TriangleAlert } from "lucide-react";
import { Badge, ButtonLink, Chip, IconTile, ProgressBar } from "@/components/ui";
import { setExamDate } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import { daysUntilExam, examPace, isDue, linkLevel, nextDue, reviewCounts, unseenLinks } from "@/lib/srs";
import { isGhost, type ConceptMap } from "@/lib/types";
import { dayKey } from "@/lib/util";
import { dueText } from "@/components/study/RecallCard";

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** How much of a topic is holding: learned connections out of all of them. */
function hold(map: ConceptMap) {
  const real = map.links.filter((l) => !isGhost(l) && l.card);
  const strong = real.filter((l) => linkLevel(l) === "strong" || linkLevel(l) === "learning").length;
  return { strong, total: map.links.length, due: real.filter((l) => isDue(l.card)).length };
}

export default function StudyPage() {
  const { id } = useParams<{ id: string }>();
  const { getNotebook, updateNotebook, profile, ready } = useLinkly();
  const nb = getNotebook(id);
  const [n, setN] = useState(10);

  if (!nb) return <AppShell>{ready ? <NotebookMissing /> : null}</AppShell>;

  const counts = reviewCounts([nb], profile);
  const waiting = counts.due + counts.freshToday;
  const next = nextDue([nb]);
  const days = daysUntilExam(nb);
  const upcoming = days !== null && days >= 0;
  const unseen = unseenLinks(nb).length;
  const myths = nb.myths.filter((m) => m.status === "active");
  const exams = [...(nb.exams ?? [])].reverse();

  return (
    <AppShell>
      <NotebookHeader nb={nb} />
      <div className="space-y-4">
        {/* 1. Review */}
        <section aria-labelledby="review-h" className={waiting ? "sheet-ink dot-grid p-5" : "sheet p-5"}>
          <div className="flex items-center gap-3">
            <IconTile className={waiting ? "border-on-primary/60 bg-transparent" : undefined}>
              <Repeat strokeWidth={1.75} />
            </IconTile>
            <div className="min-w-0 flex-1">
              <h2 id="review-h" className="font-sans text-lg font-bold leading-tight">
                Review
              </h2>
              <p className="ui text-[0.8125rem] opacity-75">Quick questions from memory</p>
            </div>
            <span className="ui text-right text-[0.8125rem] font-semibold tabular-nums">
              {waiting ? (
                <>
                  <span className="block text-3xl font-extrabold leading-none">{waiting}</span>
                  waiting
                </>
              ) : next ? (
                `next ${dueText(next.toISOString())}`
              ) : (
                ""
              )}
            </span>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <ButtonLink href={`/session?nb=${nb.id}`} variant={waiting ? "primary" : "secondary"} className={waiting ? "w-full border-bg shadow-[3px_3px_0_0_var(--bg)] sm:w-auto" : "w-full sm:w-auto"}>
              {waiting ? `Review ${waiting} ${waiting === 1 ? "question" : "questions"}` : "Nothing due"}
            </ButtonLink>
            {!waiting && counts.fresh > 0 && (
              <Link href={`/session?nb=${nb.id}&more=1`} className="ui w-full text-center text-[0.8125rem] font-semibold underline underline-offset-4 sm:w-auto">
                Learn 5 new anyway
              </Link>
            )}
          </div>
          {nb.maps.some((m) => m.links.length) && (
            <ul className="ui mt-4 space-y-2.5 border-t border-current/20 pt-4 text-[0.8125rem]">
              {nb.maps.map((m) => {
                const h = hold(m);
                if (!h.total) return null;
                return (
                  <li key={m.id}>
                    <Link href={`/session?nb=${nb.id}&map=${m.id}`} className="block">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 truncate font-medium">{m.title}</span>
                        <span className="shrink-0 tabular-nums opacity-75">
                          {h.strong}/{h.total} learned{h.due ? ` · ${h.due} due` : ""}
                        </span>
                      </span>
                      <ProgressBar value={h.strong / h.total} className="mt-1.5" label={`${h.strong} of ${h.total} learned`} onInk={!!waiting} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* 2. Explain it back */}
        <section id="explain" aria-labelledby="explain-h" className="sheet scroll-mt-20 p-5">
          <div className="flex items-center gap-3">
            <IconTile>
              <PenLine strokeWidth={1.75} />
            </IconTile>
            <div>
              <h2 id="explain-h" className="font-sans text-lg font-bold leading-tight">
                Explain it back
              </h2>
              <p className="ui text-[0.8125rem] text-text-2">Teach a topic. See your gaps.</p>
            </div>
          </div>
          <ul className="mt-4 space-y-2">
            {nb.maps.map((m) => (
              <li key={m.id}>
                <Link href={`/session?mode=explain&nb=${nb.id}&map=${m.id}`} className="ui flex min-h-12 items-center gap-3 rounded-xl border-[1.5px] border-ink/25 px-3.5 py-2 hover:border-ink hover:bg-surface-2 active:scale-[0.99]">
                  <span className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold">{m.title}</span>
                  <span className="shrink-0 text-[0.75rem] tabular-nums text-text-2">{m.explain ? `${m.explain.score}% · ${m.explain.missing.length + m.explain.incorrect.length} gaps` : "not tried"}</span>
                  <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* 3. Practice exam */}
        <section aria-labelledby="exam-h" className="sheet p-5">
          <div className="flex items-center gap-3">
            <IconTile>
              <ClipboardCheck strokeWidth={1.75} />
            </IconTile>
            <div className="min-w-0 flex-1">
              <h2 id="exam-h" className="font-sans text-lg font-bold leading-tight">
                Practice exam
              </h2>
              <p className="ui text-[0.8125rem] text-text-2">{upcoming ? (days === 0 ? "Exam today" : `Exam in ${days} ${days === 1 ? "day" : "days"}`) : "Timed paper, marked for you"}</p>
            </div>
            {exams[0] && <Badge tone="good">last {Math.round((exams[0].score / exams[0].total) * 100)}%</Badge>}
          </div>
          <div className="mt-4 flex items-center gap-2">
            {[5, 10, 15].map((k) => (
              <Chip key={k} active={n === k} onClick={() => setN(k)} className="flex-1 sm:flex-none">
                {k}
              </Chip>
            ))}
            <span className="ui ml-1 hidden text-[0.8125rem] text-text-2 sm:inline">questions</span>
          </div>
          <ButtonLink href={`/session?mode=exam&nb=${nb.id}&n=${n}`} className="mt-3 w-full sm:w-auto">
            Start · {Math.round((n * 75) / 60)} min
          </ButtonLink>
          {exams.length > 0 && (
            <ul className="ui mt-4 divide-y divide-border border-t border-border text-[0.8125rem]">
              {exams.slice(0, 4).map((e) => (
                <li key={e.at} className="flex items-baseline gap-3 py-2">
                  <span className="w-14 shrink-0 text-text-2">{date(e.at)}</span>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {Number.isInteger(e.score) ? e.score : e.score.toFixed(1)}/{e.total} · {Math.round((e.score / e.total) * 100)}%
                  </span>
                  <span className="min-w-0 flex-1 truncate text-right text-text-2">{e.weak.length ? `Weak: ${e.weak.join(", ")}` : ""}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="ui mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-4 text-[0.8125rem]">
            <label htmlFor="exam-date" className="font-semibold">
              Real exam date
            </label>
            <input
              id="exam-date"
              type="date"
              min={dayKey()}
              value={nb.examDate ?? ""}
              onChange={(e) => updateNotebook(nb.id, (cur) => setExamDate(cur, e.target.value || undefined))}
              className="h-10 rounded-xl border-[1.5px] border-ink/30 bg-transparent px-2.5 text-text focus:border-ink"
            />
            {nb.examDate && (
              <button type="button" className="font-semibold underline underline-offset-4" onClick={() => updateNotebook(nb.id, (cur) => setExamDate(cur, undefined))}>
                Clear
              </button>
            )}
            {nb.examDate && upcoming && unseen > 0 && <span className="w-full text-text-2">{unseen} still to learn: about {examPace(nb)} a day.</span>}
          </div>
        </section>

        {myths.length > 0 && (
          <section aria-labelledby="myth-h" className="sheet p-5">
            <div className="flex items-center gap-3">
              <IconTile>
                <TriangleAlert strokeWidth={1.75} />
              </IconTile>
              <div>
                <h2 id="myth-h" className="font-sans text-lg font-bold leading-tight">
                  Misconceptions
                </h2>
                <p className="ui text-[0.8125rem] text-text-2">{myths.length} to fix. They come up in Review.</p>
              </div>
            </div>
            <ul className="mt-3 divide-y divide-border">
              {myths.map((m) => (
                <li key={m.id} className="py-3 text-[0.9375rem]">
                  <p className="line-through decoration-1">{m.statement}</p>
                  <p className="mt-1 text-text-2">{m.correction}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </AppShell>
  );
}
