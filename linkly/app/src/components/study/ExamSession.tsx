"use client";
// Practice exam: a timed paper written from the notes. Multiple choice and written answers, marked at the end.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon3D } from "@/components/Icon3D";
import { useLinkly } from "@/lib/store/StoreProvider";
import { callAi, notesContext } from "@/lib/ai/client";
import type { TaskOut } from "@/lib/ai/schemas";
import { learnerFor, weakIdeas } from "@/lib/learner";
import { linkStatement } from "@/lib/lesson";
import type { ExamResult } from "@/lib/types";
import { cn, recordStudy } from "@/lib/util";
import { Confetti, Finish, OptionBody, optionClass, pill, ruledList, quietPill, Stage, type OptionState } from "../practice/Stage";
import { Ring, Spinner } from "../ui";
import { AnswerField } from "./AnswerField";
import { studyText } from "@/lib/notebook";
import { SetReward } from "../EarnedTime";
import { SessionBar } from "./SessionBar";

type Q = TaskOut<"exam">["questions"][number];
type Answer = { choice: number | null; text: string };
type Mark = { score: number; feedback: string };

const SECONDS_PER_QUESTION = 75;
const fmt = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

export function ExamSession({ nbId, count }: { nbId: string; count: number }) {
  // A new paper steers away from the questions just asked.
  const [round, setRound] = useState({ n: 0, avoid: [] as string[] });
  return <Paper key={round.n} nbId={nbId} count={count} avoid={round.avoid} onAgain={(avoid) => setRound((r) => ({ n: r.n + 1, avoid }))} />;
}

function Paper({ nbId, count, avoid, onAgain }: { nbId: string; count: number; avoid: string[]; onAgain: (asked: string[]) => void }) {
  const { getNotebook, updateNotebook, updateProfile, profile } = useLinkly();
  const nb = getNotebook(nbId);
  const [phase, setPhase] = useState<"loading" | "taking" | "marking" | "done" | "error">("loading");
  const [error, setError] = useState("");
  const [questions, setQuestions] = useState<Q[]>([]);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [left, setLeft] = useState(0);
  const [spent, setSpent] = useState(0);
  const [sure, setSure] = useState(false);
  const started = useRef(false);
  const startedAt = useRef(0);

  useEffect(() => {
    if (started.current || !nb) return;
    started.current = true;
    const topics = nb.maps
      .filter((m) => m.concepts.length > 0)
      .slice(0, 8)
      .map((m) => ({ title: m.title, concepts: m.concepts.slice(0, 15).map((c) => ({ label: c.label, description: c.description })), links: m.links.slice(0, 24).map((l) => linkStatement(m, l)) }));
    if (!topics.length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- nothing to ask about: report it once
      setError("This notebook has no topics to ask about yet.");
      setPhase("error");
      return;
    }
    // What lost marks last time, open mix-ups, then the ideas that aren't holding.
    const weak = [...new Set([...(nb.exams?.at(-1)?.weak ?? []), ...nb.myths.filter((m) => m.status === "active").map((m) => m.title), ...weakIdeas(nb, 8)])].slice(0, 10);
    callAi("exam", { notes: notesContext(studyText(nb)), title: nb.title, topics, count, weak, avoid: avoid.map((a) => a.slice(0, 600)).slice(0, 20), ...learnerFor(nb, profile) })
      .then((out) => {
        const qs = out.questions.slice(0, count).map((q) => (q.type === "choice" && q.options.filter((o) => o.trim()).length < 4 ? { ...q, type: "short" as const, options: [] } : q));
        setQuestions(qs);
        setAnswers(qs.map(() => ({ choice: null, text: "" })));
        setLeft(qs.length * SECONDS_PER_QUESTION);
        startedAt.current = Date.now();
        setPhase("taking");
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : "Couldn’t write the paper. Try again.");
        setPhase("error");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nb, count, profile]);

  const submit = useCallback(async () => {
    if (!nb) return;
    setPhase("marking");
    const seconds = Math.round((Date.now() - startedAt.current) / 1000);
    setSpent(seconds);
    const out: Mark[] = questions.map((q, i) =>
      q.type === "choice"
        ? { score: answers[i].choice === q.answer ? 1 : 0, feedback: answers[i].choice === null ? "Left blank." : "" }
        : { score: 0, feedback: answers[i].text.trim() ? "" : "Left blank." },
    );
    const written = questions.map((q, i) => ({ q, i })).filter(({ q, i }) => q.type === "short" && answers[i].text.trim());
    if (written.length) {
      try {
        const res = await callAi("mark", {
          notes: notesContext(
            studyText(nb),
            written.map(({ q }) => q.topic),
          ),
          items: written.map(({ q, i }) => ({ prompt: q.prompt.slice(0, 2000), model: q.model.slice(0, 2000), answer: answers[i].text.trim().slice(0, 2000) })),
          ...learnerFor(nb, profile),
        });
        written.forEach(({ i }, k) => {
          const r = res.results[k];
          if (r) out[i] = { score: r.score >= 0.75 ? 1 : r.score >= 0.25 ? 0.5 : 0, feedback: r.feedback };
        });
      } catch {
        written.forEach(({ i }) => (out[i] = { score: 0, feedback: "Couldn’t be marked automatically. Compare it with the answer below." }));
      }
    }
    const score = out.reduce((n, m) => n + m.score, 0);
    const weak = [
      ...new Set(
        questions
          .filter((_, i) => out[i].score < 1)
          .map((q) => q.topic)
          .filter(Boolean),
      ),
    ];
    const result: ExamResult = { at: new Date().toISOString(), score, total: questions.length, seconds, weak };
    updateNotebook(nbId, (cur) => ({ ...cur, exams: [...(cur.exams ?? []), result].slice(-8) }));
    updateProfile((p) => recordStudy(p, { reviews: questions.length, correct: Math.round(score) }));
    setMarks(out);
    setPhase("done");
    window.scrollTo({ top: 0 });
  }, [answers, nb, nbId, questions, updateNotebook, updateProfile, profile]);

  useEffect(() => {
    if (phase !== "taking") return;
    const t = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [phase]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- time is up: hand the paper in
    if (phase === "taking" && left <= 0 && questions.length) void submit();
  }, [left, phase, questions.length, submit]);

  if (!nb) {
    return (
      <Stage disc={false}>
        <SessionBar back="/home" title="" />
        <Finish
          icon="folder"
          title="Notebook not found"
          line="It may have been deleted."
          actions={
            <Link href="/home" className={pill}>
              Back to the library
            </Link>
          }
        />
      </Stage>
    );
  }
  const back = `/nb/${nb.id}/study`;

  if (phase === "loading" || phase === "marking") {
    return (
      <Stage disc={false}>
        <SessionBar back={back} title="" />
        <div className="my-auto flex flex-col items-center gap-4 pb-12 text-center" role="status">
          <Icon3D name="notes" className="size-28" />
          <p className="serif text-[1.75rem]">{phase === "loading" ? `Writing your ${count} questions` : "Marking your paper"}</p>
          <Spinner className="size-5 text-text-2" />
        </div>
      </Stage>
    );
  }
  if (phase === "error") {
    return (
      <Stage disc={false}>
        <SessionBar back={back} title="" />
        <Finish
          icon="notes"
          hue={0}
          title="No paper this time"
          line={error}
          actions={
            <>
              <Link href={back} className={quietPill}>
                Back
              </Link>
              <button type="button" onClick={() => onAgain(questions.map((q) => q.prompt))} className={pill}>
                Try again
              </button>
            </>
          }
        />
      </Stage>
    );
  }

  const set = (i: number, a: Partial<Answer>) => setAnswers((cur) => cur.map((x, k) => (k === i ? { ...x, ...a } : x)));
  const answered = answers.filter((a, i) => (questions[i].type === "choice" ? a.choice !== null : a.text.trim())).length;
  const done = phase === "done";
  const score = marks.reduce((n, m) => n + m.score, 0);
  const pct = questions.length ? Math.round((score / questions.length) * 100) : 0;
  const byTopic = done
    ? [...new Set(questions.map((q) => q.topic))].map((t) => {
        const idx = questions.map((q, i) => (q.topic === t ? i : -1)).filter((i) => i >= 0);
        return { topic: t || "General", got: idx.reduce((n, i) => n + marks[i].score, 0), of: idx.length };
      })
    : [];

  return (
    <Stage disc={false}>
      {done ? (
        <>
          <SessionBar back={back} title="" />
          {/* The score fills the first screen; the marked answers are below it to read. */}
          <header className="relative flex min-h-[calc(100dvh-4.5rem)] flex-col justify-center py-4">
            <span aria-hidden className="disc -right-10 top-6 -z-10 size-44 sm:-right-20 sm:size-72" style={{ background: `var(--pop-${pct >= 70 ? 2 : 3})` }} />
            <div className="frost animate-pop-in relative rounded-[2rem] px-6 py-8 sm:px-10 low:py-5">
              {pct >= 70 && <Confetti />}
              <div className="flex flex-col items-center gap-x-8 gap-y-3 text-center sm:flex-row sm:text-left">
                <Ring value={pct / 100} size={132} stroke={9} track="var(--track)" color="var(--orange)" label={`${pct}%`}>
                  <span className="serif text-[2.25rem] leading-none">{pct}%</span>
                </Ring>
                <div className="min-w-0 flex-1">
                  <h1 className="text-[2.25rem] tabular-nums sm:text-[2.75rem] low:text-[2rem]">
                    {Number.isInteger(score) ? score : score.toFixed(1)} of {questions.length}
                  </h1>
                  <p className="mt-2 text-[1rem] text-text-2">
                    {pct >= 90 ? "Top marks." : pct >= 70 ? "A pass, with room to grow." : pct >= 50 ? "Getting there." : "A practice run. The answers are below."}{" "}
                    <span className="whitespace-nowrap">Finished in {fmt(spent)}.</span>
                  </p>
                </div>
                <Icon3D name={pct >= 70 ? "trophy" : "medal"} className="hidden size-28 sm:block" />
              </div>
              <SetReward result={{ kind: "exam", right: score, of: questions.length }} />
              {byTopic.length > 1 && (
                <table className="ui mt-5 w-full border-t border-border text-left text-[0.9375rem] low:mt-3">
                  <tbody className="divide-y divide-border">
                    {byTopic
                      .sort((a, b) => a.got / a.of - b.got / b.of)
                      .slice(0, 5)
                      .map((t) => (
                        <tr key={t.topic}>
                          <th scope="row" className="py-2 pr-4 font-normal low:py-1.5">
                            {t.topic}
                          </th>
                          <td className="w-28 py-2 pr-4 sm:w-40">
                            <span className="block h-1.5 overflow-hidden rounded-full bg-[var(--track)]">
                              <span className="block h-full rounded-full bg-[var(--orange)]" style={{ width: `${(t.got / t.of) * 100}%` }} />
                            </span>
                          </td>
                          <td className="w-14 py-2 text-right tabular-nums text-text-2">
                            {Number.isInteger(t.got) ? t.got : t.got.toFixed(1)} of {t.of}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
              <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center low:mt-4">
                <Link href={back} className={quietPill}>
                  Done
                </Link>
                <button type="button" onClick={() => onAgain(questions.map((q) => q.prompt))} className={pill}>
                  New paper
                </button>
                <a href="#answers" className="ui self-center px-3 py-2 text-[0.875rem] text-text-2 underline-offset-4 hover:underline sm:ml-auto">
                  See the answers
                </a>
              </div>
            </div>
          </header>
        </>
      ) : (
        <SessionBar back={back} title="Practice exam" value={answered / questions.length} count={`${answered} of ${questions.length}`}>
          <span
            role="timer"
            aria-label="Time left"
            className={cn("ui inline-flex shrink-0 items-center gap-1.5 text-[0.9375rem] font-medium tabular-nums", left <= 30 ? "text-miss-text" : "text-text")}
          >
            <Icon3D name="clock" className="size-6" />
            {fmt(left)}
          </span>
        </SessionBar>
      )}

      <ol id="answers" className="mt-2 scroll-mt-16 space-y-4">
        {questions.map((q, i) => {
          const a = answers[i];
          const m = marks[i];
          return (
            <li key={i} data-question={q.type} className="lens page quiet rounded-[1.75rem] p-5 sm:p-7">
              <p className="serif text-[1.375rem] leading-[1.25]">
                <span className="mr-2 text-text-2">{i + 1}.</span>
                {q.prompt}
              </p>
              <div className="mt-4">
                {q.type === "choice" ? (
                  <div role="radiogroup" aria-label={`Question ${i + 1}`} className={ruledList}>
                    {q.options.map((o, k) => {
                      const picked = a.choice === k;
                      const state: OptionState = done ? (k === q.answer ? "right" : picked ? "wrong" : "dim") : picked ? "picked" : "idle";
                      return (
                        <button
                          key={k}
                          type="button"
                          role="radio"
                          aria-checked={picked}
                          disabled={done}
                          onClick={() => set(i, { choice: k })}
                          data-state={state}
                          className={optionClass(state, "animate-none!")}
                        >
                          <OptionBody state={state}>{o}</OptionBody>
                        </button>
                      );
                    })}
                  </div>
                ) : done ? (
                  <p className="whitespace-pre-wrap text-[0.9375rem] text-text-2">{a.text.trim() ? `You wrote: ${a.text.trim()}` : "No answer."}</p>
                ) : (
                  <AnswerField value={a.text} onChange={(t) => set(i, { text: t })} rows={2} label={`Answer to question ${i + 1}`} placeholder="One to three sentences" />
                )}
              </div>
              {done && m && (
                <div className="mt-4 border-t border-border pt-4 text-[0.9375rem]">
                  <p>
                    <span className={cn("font-medium", m.score === 1 ? "text-duo-text" : m.score === 0.5 ? "text-text" : "text-miss-text")}>
                      {m.score === 1 ? "1 mark" : m.score === 0.5 ? "Half a mark" : "No marks"}
                    </span>
                    {m.feedback && <span className="ml-2 text-text-2">{m.feedback}</span>}
                  </p>
                  <p className="mt-1.5 leading-relaxed">
                    <span className="mr-2 text-text-2">Answer</span>
                    {q.model}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {!done && (
        <div className="mt-6 flex flex-row-reverse flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => (answered < questions.length && !sure ? setSure(true) : void submit())} className={cn(pill, "max-sm:w-full")}>
            {sure && answered < questions.length ? "Hand in anyway" : "Hand in"}
          </button>
          <span role={sure ? "alert" : undefined} className="ui text-[0.875rem] tabular-nums text-text-2 max-sm:w-full max-sm:text-center">
            {answered < questions.length ? (sure ? `${questions.length - answered} still blank. They score no marks.` : `${questions.length - answered} left to answer`) : "All answered"}
          </span>
        </div>
      )}
    </Stage>
  );
}
