"use client";
// Practice: every way to study one notebook. Quick practice first (cards and questions, marked on the spot),
// then the game, the deeper modes (explain it back, a timed exam, written answers), and the material itself.
import { useRouteParams } from "@/lib/route-params";
import Link from "next/link";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ArtImage } from "@/components/NotebookArt";
import { NotebookHeader, NotebookMissing } from "@/components/NotebookHeader";
import { BookOpen, ChevronRight, ClipboardCheck, Layers, ListChecks, PenLine, Puzzle, Repeat, TriangleAlert, Zap } from "lucide-react";
import { Badge, Button, ButtonLink, Chip, IconTile, Spinner } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { flashcardsFor, quizFor } from "@/lib/ai/client";
import { addStudyCards, quizCards, setExamDate, studyText } from "@/lib/notebook";
import { typable } from "@/lib/pop";
import { useLinkly } from "@/lib/store/StoreProvider";
import { daysUntilExam, dueCards, dueQuiz, examPace, newCards, newQuiz, practiceCounts, reviewCounts, unseenLinks } from "@/lib/srs";
import type { Notebook } from "@/lib/types";
import { dayKey } from "@/lib/util";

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
  const anything = (nb.flashcards?.length ?? 0) + (nb.quiz?.length ?? 0) + linkCount > 0;

  return (
    <AppShell>
      <NotebookHeader nb={nb} />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {/* 1. Practise: the main thing */}
        <section aria-labelledby="practise-h" className="relative overflow-hidden rounded-card bg-nb-5 p-6 text-ink sm:p-7 lg:col-span-2">
          <ArtImage art="books" className="absolute -right-2 -top-2 hidden size-32 sm:block" />
          <div className="flex flex-wrap items-center gap-4">
            <div className="min-w-0 flex-1">
              <h2 id="practise-h" className="text-[1.75rem] leading-tight">
                {counts.waiting ? `${counts.waiting} to practise` : anything ? "Nothing is due" : "Getting your practice ready"}
              </h2>
              <p className="ui mt-1 text-[0.875rem] font-medium text-ink/65">
                {counts.waiting ? [counts.due ? `${counts.due} due` : "", counts.fresh ? `${counts.fresh} new` : ""].filter(Boolean).join(" · ") : anything ? "Everything you've learned is still fresh. You can practise anyway." : "Cards and questions are being written from your notes."}
              </p>
            </div>
            <Link href={`/review?nb=${nb.id}`} className="ui btn-go relative flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-pill px-7 text-[0.9375rem] sm:mr-32 sm:w-auto">
              <Zap className="size-3.5 fill-current" aria-hidden /> {counts.waiting ? "Start" : "Practise"}
            </Link>
          </div>
        </section>

        {/* 2. Other ways in */}
        <section aria-label="More ways to practise" className="grid grid-cols-2 gap-3 lg:col-span-2 lg:grid-cols-5">
          {[
            { href: `/session?mode=lesson&nb=${nb.id}`, icon: BookOpen, label: "Learn", sub: nb.guide ? "Read a section, then recall it" : "Needs study notes", hue: 0, off: !nb.guide },
            { href: `/play?nb=${nb.id}`, icon: Puzzle, label: "Match", sub: terms >= 3 ? "Pair terms and meanings" : "Needs 3 key terms", hue: 5, off: terms < 3 },
            { href: `/session?mode=exam&nb=${nb.id}&n=${n}`, icon: ClipboardCheck, label: "Practice exam", sub: `${n} questions, timed`, hue: 2, off: false },
            { href: nb.maps[0] ? (nb.maps.length === 1 ? `/session?mode=explain&nb=${nb.id}&map=${nb.maps[0].id}` : "#explain") : "#explain", icon: PenLine, label: "Explain it back", sub: nb.maps.length ? "Teach it, see your gaps" : "Needs diagrams", hue: 1, off: !nb.maps.length },
            { href: `/session?nb=${nb.id}`, icon: Repeat, label: "Written answers", sub: linkCount ? `${links.due + links.freshToday} waiting, marked by AI` : "Needs diagrams", hue: 4, off: !linkCount },
          ].map(({ href, icon: Icon, label, sub, hue, off }) => (
            <Link key={label} href={off ? "#" : href} aria-disabled={off} data-hue={hue} className={`sheet flex flex-col gap-2 p-4 transition-[box-shadow,transform] duration-200 ${off ? "pointer-events-none opacity-50" : "hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]"}`}>
              <span className="flex size-10 items-center justify-center rounded-xl text-ink" style={{ background: "var(--hue)" }}>
                <Icon className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />
              </span>
              <span className="ui mt-2 text-[0.9375rem] font-medium leading-snug">{label}</span>
              <span className="ui text-[0.8125rem] text-text-2">{sub}</span>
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
                <h2 id="explain-h" className="text-[1.0625rem] leading-tight">
                  Explain it back
                </h2>
                <p className="ui text-[0.8125rem] text-text-2">Teach a topic. See your gaps.</p>
              </div>
            </div>
            <ul className="mt-4 space-y-2">
              {nb.maps.map((m) => (
                <li key={m.id}>
                  <Link href={`/session?mode=explain&nb=${nb.id}&map=${m.id}`} className="ui flex min-h-11 items-center gap-3 rounded-2xl bg-surface-2 px-4 py-2.5 hover:bg-surface-3 active:scale-[0.99]">
                    <span className="min-w-0 flex-1 text-[0.9375rem] font-medium leading-snug">{m.title}</span>
                    <span className="shrink-0 text-[0.75rem] tabular-nums text-text-2">{m.explain ? `${m.explain.score}% · ${m.explain.missing.length + m.explain.incorrect.length} gaps` : "not tried"}</span>
                    <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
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
              <h2 id="exam-h" className="text-[1.0625rem] leading-tight">
                Practice exam
              </h2>
              <p className="ui text-[0.8125rem] text-text-2">{upcoming ? (days === 0 ? "Exam today" : `Exam in ${days} ${days === 1 ? "day" : "days"}`) : "Timed paper, marked for you"}</p>
            </div>
            {exams[0] && <Badge tone="good">last {Math.round((exams[0].score / exams[0].total) * 100)}%</Badge>}
          </div>
          <div className="mt-4 flex items-center gap-2">
            {[5, 10, 15].map((k) => (
              <Chip key={k} active={n === k} onClick={() => setN(k)} className="flex-1 !bg-surface-2 aria-pressed:!bg-ink sm:flex-none">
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
              className="h-10 min-w-0 rounded-pill border border-transparent bg-surface-2 px-3 text-text focus:border-ink"
            />
            {nb.examDate && (
              <button type="button" className="font-semibold underline underline-offset-4" onClick={() => updateNotebook(nb.id, (cur) => setExamDate(cur, undefined))}>
                Clear
              </button>
            )}
            {nb.examDate && upcoming && unseen > 0 && <span className="w-full text-text-2">{unseen} connections still to learn: about {examPace(nb)} a day.</span>}
          </div>
        </section>

        {myths.length > 0 && (
          <section aria-labelledby="myth-h" className="sheet p-5">
            <div className="flex items-center gap-3">
              <IconTile>
                <TriangleAlert strokeWidth={1.75} />
              </IconTile>
              <div>
                <h2 id="myth-h" className="text-[1.0625rem] leading-tight">
                  Misconceptions
                </h2>
                <p className="ui text-[0.8125rem] text-text-2">{myths.length} to fix. They come up in practice.</p>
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

function Flashcards({ nb }: { nb: Notebook }) {
  const { updateNotebook } = useLinkly();
  const toast = useToast();
  const [making, setMaking] = useState(false);
  const due = dueCards(nb).length;
  const fresh = newCards(nb).length;
  const cards = nb.flashcards ?? [];
  const busy = making || nb.pending?.includes("cards");
  // The AI writes cards from the notes; asking again adds new ones and keeps progress on the old.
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
          <h2 id="cards-h" className="text-[1.0625rem] leading-tight">
            Flashcards
          </h2>
          <p className="ui text-[0.8125rem] text-text-2">
            {cards.length ? [`${cards.length} cards`, due ? `${due} due` : "", fresh ? `${fresh} new` : ""].filter(Boolean).join(" · ") : "Question and answer cards, written from your notes"}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => void make()} disabled={busy || studyText(nb).trim().length < 20} className="w-full sm:w-auto">
          {busy ? <Spinner /> : null} {busy ? "Writing cards…" : cards.length ? "More cards from notes" : "Make flashcards from notes"}
        </Button>
      </div>
      {cards.length > 0 && (
        <details className="ui mt-4 border-t border-border pt-3 text-[0.875rem]">
          <summary className="cursor-pointer font-semibold">See all cards</summary>
          <ul className="mt-2 divide-y divide-border">
            {cards.map((c) => (
              <li key={c.id} className="py-2.5">
                <p className="font-medium">{c.front}</p>
                <p className="read mt-0.5 text-text-2">{c.back}</p>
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
          <h2 id="quiz-h" className="text-[1.0625rem] leading-tight">
            Quiz questions
          </h2>
          <p className="ui text-[0.8125rem] text-text-2">{qs.length ? [`${qs.length} questions`, due ? `${due} due` : "", fresh ? `${fresh} new` : ""].filter(Boolean).join(" · ") : "Multiple choice, written from your notes"}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => void make()} disabled={busy || studyText(nb).trim().length < 20} className="w-full sm:w-auto">
          {busy ? <Spinner /> : null} {busy ? "Writing questions…" : qs.length ? "More questions from notes" : "Write quiz questions"}
        </Button>
      </div>
      {qs.length > 0 && (
        <details className="ui mt-4 border-t border-border pt-3 text-[0.875rem]">
          <summary className="cursor-pointer font-semibold">See all questions</summary>
          <ul className="mt-2 divide-y divide-border">
            {qs.map((q) => (
              <li key={q.id} className="py-2.5">
                <p className="font-medium">{q.question}</p>
                <p className="read mt-0.5 text-text-2">{q.options[q.answer]}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
