"use client";
// Practice exam: a timed paper written from the notes. Multiple choice and written answers, marked at the end.
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { Timer } from "@/components/Icon3D";
import { useLinkly } from "@/lib/store/StoreProvider";
import { callAi, notesContext } from "@/lib/ai/client";
import type { TaskOut } from "@/lib/ai/schemas";
import { learnerFor, weakIdeas } from "@/lib/learner";
import { linkStatement } from "@/lib/lesson";
import type { ExamResult } from "@/lib/types";
import { cn, recordStudy } from "@/lib/util";
import { ButtonLink, EmptyState, Ring, Spinner } from "../ui";
import { AnswerField } from "./AnswerField";
import { studyText } from "@/lib/notebook";
import { SessionBar } from "./SessionBar";

type Q = TaskOut<"exam">["questions"][number];
type Answer = { choice: number | null; text: string };
type Mark = { score: number; feedback: string };

const SECONDS_PER_QUESTION = 75;
const fmt = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;
const LETTER = ["A", "B", "C", "D"];

export function ExamSession({ nbId, count }: { nbId: string; count: number }) {
  const [round, setRound] = useState(0);
  return <Paper key={round} nbId={nbId} count={count} onAgain={() => setRound((r) => r + 1)} />;
}

function Paper({ nbId, count, onAgain }: { nbId: string; count: number; onAgain: () => void }) {
  const { getNotebook, updateNotebook, updateProfile, profile } = useLinkly();
  const nb = getNotebook(nbId);
  const [phase, setPhase] = useState<"loading" | "taking" | "marking" | "done" | "error">("loading");
  const [error, setError] = useState("");
  const [questions, setQuestions] = useState<Q[]>([]);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [left, setLeft] = useState(0);
  const [spent, setSpent] = useState(0);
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
    callAi("exam", { notes: notesContext(studyText(nb)), title: nb.title, topics, count, weak, ...learnerFor(nb, profile) })
      .then((out) => {
        const qs = out.questions.slice(0, count).map((q) => (q.type === "choice" && q.options.filter((o) => o.trim()).length < 4 ? { ...q, type: "short" as const, options: [] } : q));
        setQuestions(qs);
        setAnswers(qs.map(() => ({ choice: null, text: "" })));
        setLeft(qs.length * SECONDS_PER_QUESTION);
        startedAt.current = Date.now();
        setPhase("taking");
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : "Couldn't write the paper. Try again.");
        setPhase("error");
      });
  }, [nb, count, profile]);

  const submit = useCallback(async () => {
    if (!nb) return;
    setPhase("marking");
    const seconds = Math.round((Date.now() - startedAt.current) / 1000);
    setSpent(seconds);
    const out: Mark[] = questions.map((q, i) =>
      q.type === "choice" ? { score: answers[i].choice === q.answer ? 1 : 0, feedback: "" } : { score: 0, feedback: answers[i].text.trim() ? "" : "Left blank." },
    );
    const written = questions.map((q, i) => ({ q, i })).filter(({ q, i }) => q.type === "short" && answers[i].text.trim());
    if (written.length) {
      try {
        const res = await callAi("mark", {
          notes: notesContext(studyText(nb), written.map(({ q }) => q.topic)),
          items: written.map(({ q, i }) => ({ prompt: q.prompt.slice(0, 2000), model: q.model.slice(0, 2000), answer: answers[i].text.trim().slice(0, 2000) })),
        });
        written.forEach(({ i }, k) => {
          const r = res.results[k];
          if (r) out[i] = { score: r.score >= 0.75 ? 1 : r.score >= 0.25 ? 0.5 : 0, feedback: r.feedback };
        });
      } catch {
        written.forEach(({ i }) => (out[i] = { score: 0, feedback: "Couldn't be marked automatically. Compare it with the answer below." }));
      }
    }
    const score = out.reduce((n, m) => n + m.score, 0);
    const weak = [...new Set(questions.filter((_, i) => out[i].score < 1).map((q) => q.topic).filter(Boolean))];
    const result: ExamResult = { at: new Date().toISOString(), score, total: questions.length, seconds, weak };
    updateNotebook(nbId, (cur) => ({ ...cur, exams: [...(cur.exams ?? []), result].slice(-8) }));
    updateProfile((p) => recordStudy(p, { reviews: questions.length, correct: Math.round(score) }));
    setMarks(out);
    setPhase("done");
    window.scrollTo({ top: 0 });
  }, [answers, nb, nbId, questions, updateNotebook, updateProfile]);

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
      <EmptyState title="Notebook not found" body="It may have been deleted.">
        <ButtonLink href="/home">Back to the library</ButtonLink>
      </EmptyState>
    );
  }
  const back = `/nb/${nb.id}/study`;

  if (phase === "loading" || phase === "marking") {
    return (
      <div className="mx-auto flex min-h-[60dvh] max-w-xl flex-col items-center justify-center gap-3.5 text-center" role="status">
        <Spinner className="size-5 text-accent" />
        <p className="ui text-[0.9375rem] font-medium text-text-2">{phase === "loading" ? `Writing your ${count}-question paper…` : "Marking your paper…"}</p>
      </div>
    );
  }
  if (phase === "error") {
    return (
      <EmptyState title="No paper this time" body={error}>
        <div className="flex gap-3">
          <button type="button" onClick={onAgain} className="btn-accent ui h-11 rounded-xl px-6 text-[0.875rem] font-semibold">
            Try again
          </button>
          <ButtonLink href={back} variant="secondary" className="rounded-xl">
            Back
          </ButtonLink>
        </div>
      </EmptyState>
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
    <div className="mx-auto max-w-2xl pb-12">
      {done ? (
        <header className="space-y-4 pb-8">
          <SessionBar back={back} title={`Practice exam · ${nb.title}`} />
          <div className="card-hue px-6 pb-7 pt-8 text-center" data-hue={pct >= 70 ? 1 : 2}>
            <div className="flex justify-center">
              <Ring value={pct / 100} size={148} stroke={9} color={pct >= 70 ? "#10b981" : "var(--accent)"} label={`${pct}%`}>
                <span className="mono text-[2.5rem] font-semibold leading-none tracking-tight">{pct}%</span>
                <span className="ui mt-1 text-[0.75rem] font-medium text-text-2">Your score</span>
              </Ring>
            </div>
            <h1 className="mono mt-6 text-[1.75rem] font-semibold tracking-tight">
              {Number.isInteger(score) ? score : score.toFixed(1)} / {questions.length}
            </h1>
            <p className="ui mt-1 text-[0.9375rem] text-text-2">
              {pct >= 90 ? "Top marks." : pct >= 70 ? "A pass, with room to grow." : pct >= 50 ? "Getting there." : "A practice run. Read the answers below."}
            </p>
            <p className="mono mt-3 inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-2/80 px-2.5 py-1 text-[0.75rem] text-text-2">
              <Timer className="size-3.5" aria-hidden="true" />
              Finished in {fmt(spent)}
            </p>
          </div>
          {byTopic.length > 1 && (
            <div className="sheet overflow-hidden px-5 py-3">
              <table className="ui w-full text-left text-[0.875rem]">
                <tbody className="divide-y divide-border">
                  {byTopic
                    .sort((a, b) => a.got / a.of - b.got / b.of)
                    .map((t) => (
                      <tr key={t.topic}>
                        <th scope="row" className="py-2.5 pr-4 font-medium text-text">
                          {t.topic}
                        </th>
                        <td className="w-32 py-2.5 pr-4">
                          <span className="block h-1.5 overflow-hidden rounded-pill bg-surface-3">
                            <span
                              className="block h-full rounded-pill transition-all"
                              style={{
                                width: `${(t.got / t.of) * 100}%`,
                                background: t.got / t.of >= 0.7 ? "#10b981" : "var(--accent)",
                              }}
                            />
                          </span>
                        </td>
                        <td className="mono w-14 py-2.5 text-right text-[0.8125rem] font-medium text-text-2">
                          {Number.isInteger(t.got) ? t.got : t.got.toFixed(1)}/{t.of}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
            <button type="button" onClick={onAgain} className="btn-accent ui h-11 rounded-xl px-6 text-[0.875rem] font-semibold">
              New paper
            </button>
            <ButtonLink href={back} variant="secondary" className="rounded-xl">
              Done
            </ButtonLink>
          </div>
        </header>
      ) : (
        <SessionBar back={back} title="Practice exam" value={answered / questions.length} count={`${answered}/${questions.length}`}>
          <span
            role="timer"
            aria-label="Time left"
            className={cn(
              "mono inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[0.8125rem] font-semibold",
              left <= 30
                ? "animate-blink border-[#f43f5e]/40 bg-[#f43f5e]/15 text-miss-text"
                : "border-border bg-surface text-text",
            )}
          >
            <Timer className="size-3.5 text-text-2" aria-hidden="true" />
            {fmt(left)}
          </span>
        </SessionBar>
      )}

      <ol className="space-y-4">
        {questions.map((q, i) => {
          const a = answers[i];
          const m = marks[i];
          return (
            <li key={i} data-question={q.type} className="sheet p-5">
              <div className="min-w-0 space-y-3.5">
                <div className="flex items-start gap-3">
                  <span className="mono mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-[0.75rem] font-semibold text-text-2">
                    {i + 1}
                  </span>
                  <p className="min-w-0 flex-1 text-[1rem] font-medium leading-snug text-text">{q.prompt}</p>
                </div>
                {q.type === "choice" ? (
                  <div role="radiogroup" aria-label={`Question ${i + 1}`} className="space-y-2">
                    {q.options.map((o, k) => {
                      const picked = a.choice === k;
                      const right = done && k === q.answer;
                      const wrong = done && picked && k !== q.answer;
                      return (
                        <button
                          key={k}
                          type="button"
                          role="radio"
                          aria-checked={picked}
                          disabled={done}
                          onClick={() => set(i, { choice: k })}
                          data-state={done ? (right ? "right" : wrong ? "wrong" : undefined) : picked ? "picked" : undefined}
                          className={cn(
                            "tile-duo ui flex min-h-12 w-full items-center gap-3 px-3.5 py-2.5 text-left text-[0.9375rem] font-medium",
                            done && !right && !wrong && "opacity-45",
                          )}
                        >
                          {right ? (
                            <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-md bg-[#10b981] text-white">
                              <Check className="size-3.5" strokeWidth={2.75} />
                            </span>
                          ) : wrong ? (
                            <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-md bg-[#f43f5e] text-white">
                              <X className="size-3.5" strokeWidth={2.75} />
                            </span>
                          ) : (
                            <kbd
                              aria-hidden="true"
                              className={cn(
                                "kbd flex size-6 shrink-0 items-center justify-center p-0 text-[0.6875rem] font-semibold",
                                picked && "border-accent! bg-accent! text-on-accent!",
                              )}
                            >
                              {LETTER[k]}
                            </kbd>
                          )}
                          <span className={cn("min-w-0 flex-1", wrong && "line-through decoration-1")}>{o}</span>
                          {done && right && <span className="mono shrink-0 text-[0.75rem] font-semibold text-duo-text">Correct</span>}
                          {wrong && <span className="mono shrink-0 text-[0.75rem] font-semibold text-miss-text">Your answer</span>}
                        </button>
                      );
                    })}
                  </div>
                ) : done ? (
                  <p className="whitespace-pre-wrap rounded-xl border border-border bg-surface-2/70 px-3.5 py-2.5 text-[0.9375rem] text-text-2">
                    {a.text.trim() || "No answer."}
                  </p>
                ) : (
                  <AnswerField value={a.text} onChange={(t) => set(i, { text: t })} rows={2} label={`Answer to question ${i + 1}`} placeholder="One to three sentences…" />
                )}
                {done && m && (
                  <div className="space-y-2 border-t border-border pt-3.5 text-[0.9375rem]">
                    <div className="ui flex flex-wrap items-center gap-2.5 text-[0.8125rem]">
                      <span
                        className={cn(
                          "mono shrink-0 rounded-md border px-2 py-0.5 text-[0.75rem] font-semibold",
                          m.score === 1
                            ? "border-[#10b981]/35 bg-[#10b981]/10 text-duo-text"
                            : m.score === 0.5
                              ? "border-[#f59e0b]/35 bg-[#f59e0b]/10 text-warn"
                              : "border-[#f43f5e]/35 bg-[#f43f5e]/10 text-miss-text",
                        )}
                      >
                        {m.score === 1 ? "1 mark" : m.score === 0.5 ? "½ mark" : "0 marks"}
                      </span>
                      {m.feedback && <span className="text-text-2">{m.feedback}</span>}
                    </div>
                    <p className="leading-relaxed text-text">
                      <span className="label mr-2">Answer</span>
                      {q.model}
                    </p>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        {done ? (
          <>
            <button type="button" onClick={onAgain} className="btn-accent ui h-11 rounded-xl px-6 text-[0.875rem] font-semibold">
              New paper
            </button>
            <ButtonLink href={back} variant="secondary" className="rounded-xl">
              Done
            </ButtonLink>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void submit()}
              className="btn-accent ui h-12 w-full rounded-xl px-8 text-[0.9375rem] font-semibold transition-all active:scale-[0.98] sm:w-auto"
            >
              Hand in
            </button>
            <span className="mono text-center text-[0.8125rem] text-text-2">
              {answered < questions.length ? `${questions.length - answered} unanswered` : "All answered"}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
