"use client";
//Practice Hub: sleek Linear/Raycast mode-launcher bento for one notebook (Daily Review, Swipe Feed,
// Written Recall, Match Speed Grid, Explain-It-Back, Mock Exam) plus Flashcard & Quiz banks.
import { useRouteParams } from "@/lib/route-params";
import Link from "next/link";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ArtImage, artFor } from "@/components/NotebookArt";
import { NotebookHeader, NotebookMissing } from "@/components/NotebookHeader";
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  ChevronRight,
  ClipboardCheck,
  Flame,
  Layers,
  ListChecks,
  PenLine,
  Puzzle,
  Repeat,
  Sparkles,
  TriangleAlert,
  Zap,
} from "lucide-react";
import { Badge, Button, ButtonLink, Chip, IconTile, Spinner } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { flashcardsFor, quizFor } from "@/lib/ai/client";
import { addStudyCards, quizCards, setExamDate, studyText } from "@/lib/notebook";
import { typable } from "@/lib/pop";
import { useLinkly } from "@/lib/store/StoreProvider";
import { daysUntilExam, dueCards, dueQuiz, examPace, newCards, newQuiz, practiceCounts, reviewCounts, unseenLinks } from "@/lib/srs";
import type { Notebook } from "@/lib/types";
import { cn, dayKey, hueOf } from "@/lib/util";
import { dueText } from "@/components/study/RecallCard";

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export default function StudyPage() {
  const { id } = useRouteParams();
  const { getNotebook, updateNotebook, profile, ready } = useLinkly();
  const nb = getNotebook(id);
  const [n, setN] = useState(10);

  if (!nb) return <AppShell>{ready ? <NotebookMissing /> : null}</AppShell>;

  const counts = practiceCounts([nb], profile);
  const links = reviewCounts([nb], profile);
  const linkCount = nb.maps.reduce((k, m) => k + m.links.length, 0);
  const days = daysUntilExam(nb);
  const upcoming = days !== null && days >= 0;
  const unseen = unseenLinks(nb).length;
  const myths = nb.myths.filter((m) => m.status === "active");
  const exams = [...(nb.exams ?? [])].reverse();
  const terms = (nb.flashcards ?? []).filter(typable).length;
  const feedTotal = (nb.flashcards?.length ?? 0) + (nb.quiz?.length ?? 0) + linkCount;
  const anything = feedTotal > 0;

  const modes = [
    {
      href: `/feed?nb=${nb.id}`,
      icon: Layers,
      label: "Flashcards Swipe Feed",
      sub: anything ? "Flip, swipe, or use ← → Space keys" : "Needs cards or notes",
      metric: `${feedTotal} items`,
      hue: 5,
      off: !anything,
    },
    {
      href: `/session?mode=lesson&nb=${nb.id}`,
      icon: BookOpen,
      label: "Learn Step-by-Step",
      sub: nb.guide ? "Read a section, then test recall" : "Needs study notes",
      metric: nb.guide ? "Guided" : "Locked",
      hue: 0,
      off: !nb.guide,
    },
    {
      href: `/session?nb=${nb.id}`,
      icon: Repeat,
      label: "Written Recall",
      sub: linkCount ? "Open-ended answers marked by AI" : "Needs concept diagrams",
      metric: linkCount ? `${links.due + links.freshToday} due` : "0 links",
      hue: 4,
      off: !linkCount,
    },
    {
      href: `/play?nb=${nb.id}`,
      icon: Puzzle,
      label: "Match Speed Grid",
      sub: terms >= 3 ? "Pair terms & meanings against the clock" : "Needs 3+ key terms",
      metric: `${terms} terms`,
      hue: 3,
      off: terms < 3,
    },
    {
      href: nb.maps[0] ? (nb.maps.length === 1 ? `/session?mode=explain&nb=${nb.id}&map=${nb.maps[0].id}` : "#explain") : "#explain",
      icon: PenLine,
      label: "Explain-It-Back",
      sub: nb.maps.length ? "Teach from memory & uncover gaps" : "Needs concept diagrams",
      metric: `${nb.maps.length} ${nb.maps.length === 1 ? "topic" : "topics"}`,
      hue: 1,
      off: !nb.maps.length,
    },
    {
      href: `/session?mode=exam&nb=${nb.id}&n=${n}`,
      icon: ClipboardCheck,
      label: "Mock Exam",
      sub: "Timed mixed paper with rubric grading",
      metric: `${n}Q · ${Math.round((n * 75) / 60)}m`,
      hue: 2,
      off: !nb.maps.some((m) => m.concepts.length > 0),
    },
  ];

  return (
    <AppShell>
      <NotebookHeader nb={nb} />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {/* 1. Command-Center Daily Review Hero */}
        <section
          aria-labelledby="practise-h"
          data-hue={hueOf(nb.id)}
          className="card-hue relative overflow-hidden p-6 sm:p-7 lg:col-span-2"
        >
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="emblem-hue hidden size-13 shrink-0 items-center justify-center rounded-2xl sm:flex">
                <ArtImage art={artFor(nb)} className="size-7" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mono inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-2/80 px-2 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-wider text-text-2">
                    <Flame className="size-3 text-[#f59e0b]" aria-hidden="true" />
                    Daily Review
                  </span>
                  {counts.due > 0 && (
                    <span className="mono rounded-md border border-accent/30 bg-accent-soft px-2 py-0.5 text-[0.6875rem] font-semibold text-accent">
                      {counts.due} due
                    </span>
                  )}
                  {counts.fresh > 0 && (
                    <span className="mono rounded-md border border-[#10b981]/30 bg-[#10b981]/10 px-2 py-0.5 text-[0.6875rem] font-semibold text-[#10b981]">
                      {counts.fresh} new
                    </span>
                  )}
                </div>
                <h2 id="practise-h" className="mt-2 text-[1.5rem] font-semibold leading-tight tracking-tight sm:text-[1.75rem]">
                  {counts.waiting ? `${counts.waiting} to practise` : anything ? "Nothing is due" : "Getting your practice ready"}
                </h2>
                <p className="ui mt-1 max-w-xl text-[0.875rem] leading-relaxed text-text-2">
                  {counts.waiting
                    ? "Spaced-repetition sprint mixing multiple-choice and active term recall. Missed items loop back until mastered."
                    : anything
                      ? "Everything you've studied is scheduled ahead. Jump in anytime for an extra practice round."
                      : "Cards and questions are being synthesised from your notes."}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <Link
                href={`/review?nb=${nb.id}`}
                className="btn-accent ui inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-6 text-[0.875rem] font-semibold transition-all active:scale-[0.98] sm:flex-none"
              >
                <Zap className="size-4 fill-current" aria-hidden="true" />
                {counts.waiting ? "Start review" : "Practise"}
              </Link>
              {anything && (
                <Link
                  href={`/feed?nb=${nb.id}`}
                  className="btn-soft ui inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-[0.875rem] font-medium text-text-2 hover:text-text"
                >
                  Swipe feed
                  <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* 2. Mode-Launcher Bento */}
        <section aria-label="More ways to practise" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-3">
          {modes.map(({ href, icon: Icon, label, sub, metric, hue, off }) => (
            <Link
              key={label}
              href={off ? "#" : href}
              aria-disabled={off}
              data-hue={hue}
              className={cn(
                "card-hue group flex flex-col justify-between gap-4 p-4.5 transition-all",
                off ? "pointer-events-none opacity-45" : "hover:-translate-y-0.5",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="emblem-hue flex size-10 shrink-0 items-center justify-center rounded-xl">
                  <Icon className="size-[1.125rem]" strokeWidth={1.85} aria-hidden="true" />
                </span>
                <span className="mono rounded-md border border-border bg-surface-2/80 px-2 py-0.5 text-[0.6875rem] font-medium text-text-2">
                  {metric}
                </span>
              </div>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="ui text-[0.9375rem] font-semibold leading-snug text-text">{label}</span>
                  <ArrowUpRight
                    className="size-4 shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-text"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </div>
                <span className="ui mt-1 block text-[0.8125rem] leading-snug text-text-2">{sub}</span>
              </div>
            </Link>
          ))}
        </section>

        <Flashcards nb={nb} />
        <Quiz nb={nb} />

        {/* Explain it back, by topic */}
        {nb.maps.length > 1 && (
          <section id="explain" aria-labelledby="explain-h" className="sheet scroll-mt-20 p-5">
            <div className="flex items-center gap-3">
              <IconTile>
                <PenLine strokeWidth={1.75} />
              </IconTile>
              <div>
                <h2 id="explain-h" className="text-[1.0625rem] font-semibold leading-tight">
                  Explain it back
                </h2>
                <p className="ui text-[0.8125rem] text-text-2">Select a topic to teach from memory and spot missing links.</p>
              </div>
            </div>
            <ul className="mt-4 space-y-2">
              {nb.maps.map((m) => (
                <li key={m.id}>
                  <Link
                    href={`/session?mode=explain&nb=${nb.id}&map=${m.id}`}
                    className="ui flex min-h-11 items-center gap-3 rounded-xl border border-border bg-surface-2/60 px-3.5 py-2.5 transition-colors hover:border-border-strong hover:bg-surface-2 active:scale-[0.99]"
                  >
                    <span className="min-w-0 flex-1 text-[0.875rem] font-medium leading-snug">{m.title}</span>
                    <span className="mono shrink-0 text-[0.75rem] text-text-2">
                      {m.explain ? `${m.explain.score}% · ${m.explain.missing.length + m.explain.incorrect.length} gaps` : "untested"}
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Practice exam */}
        <section aria-labelledby="exam-h" className="sheet p-5">
          <div className="flex items-center gap-3">
            <IconTile>
              <ClipboardCheck strokeWidth={1.75} />
            </IconTile>
            <div className="min-w-0 flex-1">
              <h2 id="exam-h" className="text-[1.0625rem] font-semibold leading-tight">
                Practice exam
              </h2>
              <p className="ui text-[0.8125rem] text-text-2">
                {upcoming ? (days === 0 ? "Exam today" : `Exam in ${days} ${days === 1 ? "day" : "days"}`) : "Timed paper, marked for you"}
              </p>
            </div>
            {exams[0] && (
              <Badge tone="good" className="mono">
                last {Math.round((exams[0].score / exams[0].total) * 100)}%
              </Badge>
            )}
          </div>
          <div className="mt-4 flex items-center gap-2">
            {[5, 10, 15].map((k) => (
              <Chip key={k} active={n === k} onClick={() => setN(k)} className="mono flex-1 sm:flex-none">
                {k}
              </Chip>
            ))}
            <span className="ui ml-1 hidden text-[0.8125rem] text-text-2 sm:inline">questions</span>
          </div>
          <ButtonLink href={`/session?mode=exam&nb=${nb.id}&n=${n}`} className="btn-accent mt-3.5 w-full rounded-xl sm:w-auto">
            Start · {Math.round((n * 75) / 60)} min
          </ButtonLink>
          {exams.length > 0 && (
            <ul className="ui mt-4 divide-y divide-border border-t border-border text-[0.8125rem]">
              {exams.slice(0, 4).map((e) => (
                <li key={e.at} className="flex items-baseline gap-3 py-2.5">
                  <span className="mono w-14 shrink-0 text-text-2">{date(e.at)}</span>
                  <span className="mono shrink-0 font-semibold text-text">
                    {Number.isInteger(e.score) ? e.score : e.score.toFixed(1)}/{e.total} · {Math.round((e.score / e.total) * 100)}%
                  </span>
                  <span className="min-w-0 flex-1 truncate text-right text-text-2">{e.weak.length ? `Weak: ${e.weak.join(", ")}` : "Clean run"}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="ui mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-4 text-[0.8125rem]">
            <label htmlFor="exam-date" className="inline-flex items-center gap-1.5 font-medium text-text-2">
              <Calendar className="size-3.5" aria-hidden="true" />
              Real exam date
            </label>
            <input
              id="exam-date"
              type="date"
              min={dayKey()}
              value={nb.examDate ?? ""}
              onChange={(e) => updateNotebook(nb.id, (cur) => setExamDate(cur, e.target.value || undefined))}
              className="mono h-9 min-w-0 rounded-lg border border-border bg-surface-2 px-3 text-[0.8125rem] text-text transition-colors focus:border-accent focus:outline-none!"
            />
            {nb.examDate && (
              <button
                type="button"
                className="text-[0.75rem] font-medium text-text-2 underline underline-offset-4 hover:text-text"
                onClick={() => updateNotebook(nb.id, (cur) => setExamDate(cur, undefined))}
              >
                Clear
              </button>
            )}
            {nb.examDate && upcoming && unseen > 0 && (
              <span className="w-full text-text-2">
                <span className="mono font-medium text-text">{unseen}</span> connections still to learn: about{" "}
                <span className="mono font-medium text-text">{examPace(nb)}</span> a day.
              </span>
            )}
          </div>
        </section>

        {myths.length > 0 && (
          <section aria-labelledby="myth-h" className="sheet p-5">
            <div className="flex items-center gap-3">
              <IconTile className="text-[#f43f5e]">
                <TriangleAlert strokeWidth={1.75} />
              </IconTile>
              <div>
                <h2 id="myth-h" className="text-[1.0625rem] font-semibold leading-tight">
                  Misconceptions
                </h2>
                <p className="ui text-[0.8125rem] text-text-2">
                  <span className="mono font-medium text-text">{myths.length}</span> active — resurfaced automatically during practice.
                </p>
              </div>
            </div>
            <ul className="mt-3 divide-y divide-border">
              {myths.map((m) => (
                <li key={m.id} className="py-3 text-[0.875rem]">
                  <p className="text-muted line-through decoration-[#f43f5e]/60">{m.statement}</p>
                  <p className="mt-1 font-medium text-text">{m.correction}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </AppShell>
  );
}

function Flashcards({ nb }: { nb: Notebook }) {
  const { updateNotebook } = useLinkly();
  const toast = useToast();
  const [making, setMaking] = useState(false);
  const due = dueCards(nb).length;
  const fresh = newCards(nb).length;
  const cards = nb.flashcards ?? [];
  const busy = making || nb.pending?.includes("cards");

  const make = async () => {
    setMaking(true);
    try {
      const before = cards.length;
      const made = await flashcardsFor(studyText(nb), nb.title, cards.map((c) => c.front));
      let added = 0;
      updateNotebook(nb.id, (cur) => {
        const next = addStudyCards(cur, made);
        added = (next.flashcards?.length ?? 0) - before;
        return next;
      });
      toast(added > 0 ? `${added} new ${added === 1 ? "card" : "cards"} from your notes.` : "No new cards: these notes are already covered.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't make cards. Try again.", "bad");
    } finally {
      setMaking(false);
    }
  };

  return (
    <section aria-labelledby="cards-h" className="sheet p-5">
      <div className="flex items-center gap-3">
        <IconTile>
          <Layers strokeWidth={1.75} />
        </IconTile>
        <div className="min-w-0 flex-1">
          <h2 id="cards-h" className="text-[1.0625rem] font-semibold leading-tight">
            Flashcards
          </h2>
          <p className="ui text-[0.8125rem] text-text-2">
            {cards.length ? (
              <span className="mono">
                {[
                  `${cards.length} cards`,
                  due ? `${due} due` : "",
                  fresh ? `${fresh} new` : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            ) : (
              "Question and answer cards, written from your notes"
            )}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => void make()} disabled={busy || studyText(nb).trim().length < 20} className="w-full rounded-xl sm:w-auto">
          {busy ? <Spinner /> : <Sparkles className="size-3.5 text-accent" aria-hidden="true" />}
          {busy ? "Writing cards…" : cards.length ? "More cards from notes" : "Make flashcards from notes"}
        </Button>
      </div>
      {cards.length > 0 && (
        <details className="ui mt-4 border-t border-border pt-3 text-[0.875rem]">
          <summary className="cursor-pointer font-medium text-text-2 transition-colors hover:text-text">
            See all cards (<span className="mono">{cards.length}</span>)
          </summary>
          <ul className="mt-2.5 divide-y divide-border">
            {cards.map((c) => (
              <li key={c.id} className="py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-text">{c.front}</p>
                  <span className="mono shrink-0 rounded-md border border-border bg-surface-2 px-1.5 py-0.5 text-[0.6875rem] text-text-2">
                    {c.card?.due ? dueText(c.card.due) : "new"}
                  </span>
                </div>
                <p className="read mt-1 text-[0.875rem] text-text-2">{c.back}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function Quiz({ nb }: { nb: Notebook }) {
  const { updateNotebook } = useLinkly();
  const toast = useToast();
  const [making, setMaking] = useState(false);
  const qs = nb.quiz ?? [];
  const due = dueQuiz(nb).length;
  const fresh = newQuiz(nb).length;
  const busy = making || nb.pending?.includes("quiz");

  const make = async () => {
    setMaking(true);
    try {
      const made = await quizFor(studyText(nb), nb.title, qs.map((q) => q.question));
      let added = 0;
      updateNotebook(nb.id, (cur) => {
        const more = quizCards(made, cur.quiz ?? []);
        added = more.length;
        return more.length ? { ...cur, quiz: [...(cur.quiz ?? []), ...more] } : cur;
      });
      toast(added > 0 ? `${added} new ${added === 1 ? "question" : "questions"} from your notes.` : "No new questions: these notes are already covered.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't write questions. Try again.", "bad");
    } finally {
      setMaking(false);
    }
  };

  return (
    <section aria-labelledby="quiz-h" className="sheet p-5">
      <div className="flex items-center gap-3">
        <IconTile>
          <ListChecks strokeWidth={1.75} />
        </IconTile>
        <div className="min-w-0 flex-1">
          <h2 id="quiz-h" className="text-[1.0625rem] font-semibold leading-tight">
            Quiz questions
          </h2>
          <p className="ui text-[0.8125rem] text-text-2">
            {qs.length ? (
              <span className="mono">
                {[
                  `${qs.length} questions`,
                  due ? `${due} due` : "",
                  fresh ? `${fresh} new` : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            ) : (
              "Multiple choice, written from your notes"
            )}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => void make()} disabled={busy || studyText(nb).trim().length < 20} className="w-full rounded-xl sm:w-auto">
          {busy ? <Spinner /> : <Sparkles className="size-3.5 text-accent" aria-hidden="true" />}
          {busy ? "Writing questions…" : qs.length ? "More questions from notes" : "Write quiz questions"}
        </Button>
      </div>
      {qs.length > 0 && (
        <details className="ui mt-4 border-t border-border pt-3 text-[0.875rem]">
          <summary className="cursor-pointer font-medium text-text-2 transition-colors hover:text-text">
            See all questions (<span className="mono">{qs.length}</span>)
          </summary>
          <ul className="mt-2.5 divide-y divide-border">
            {qs.map((q) => (
              <li key={q.id} className="py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-text">{q.question}</p>
                  <span className="mono shrink-0 rounded-md border border-border bg-surface-2 px-1.5 py-0.5 text-[0.6875rem] text-text-2">
                    {q.card?.due ? dueText(q.card.due) : "new"}
                  </span>
                </div>
                <p className="read mt-1 text-[0.875rem] text-text-2">{q.options[q.answer]}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
