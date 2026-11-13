"use client";
// Practice exam: a timed paper written from the notes. Multiple choice and written answers, marked at the end.
import { useCallback, useEffect, useRef, useState } from "react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { callAi, notesContext } from "@/lib/ai/client";
import type { TaskOut } from "@/lib/ai/schemas";
import { linkStatement } from "@/lib/lesson";
import type { ExamResult } from "@/lib/types";
import { cn, recordStudy } from "@/lib/util";
import { Burst, Button, ButtonLink, EmptyState, Ring, Spinner, Stamp } from "../ui";
import { AnswerField } from "./AnswerField";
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
  const { getNotebook, updateNotebook, updateProfile } = useLinkly();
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
    const weak = [...(nb.exams?.at(-1)?.weak ?? []), ...nb.myths.filter((m) => m.status === "active").map((m) => m.title)].slice(0, 10);
    callAi("exam", { notes: notesContext(nb.notes), title: nb.title, topics, count, weak })
      .then((out) => {
        // A choice question without four options can't be answered fairly: ask it as a written one.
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
  }, [nb, count]);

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
          notes: notesContext(nb.notes, written.map(({ q }) => q.topic)),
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

  // The clock. When it runs out the paper is handed in as it stands.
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
      <div className="mx-auto flex min-h-[60dvh] max-w-xl flex-col items-center justify-center gap-4 text-center" role="status">
        <Spinner className="size-5" />
        <p className="text-text-2">{phase === "loading" ? `Writing your ${count}-question paper…` : "Marking…"}</p>
      </div>
    );
  }
  if (phase === "error") {
    return (
      <EmptyState title="No paper this time" body={error}>
        <div className="flex gap-3">
          <Button onClick={onAgain}>Try again</Button>
          <ButtonLink href={back} variant="secondary">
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
    <div className="mx-auto max-w-xl">
      {done ? (
        <header className="space-y-4 pb-8">
          <SessionBar back={back} title={`Practice exam · ${nb.title}`} />
          <div className="sheet-ink dot-grid relative overflow-hidden px-6 pb-7 pt-8 text-center">
            {pct >= 70 && <Burst count={18} />}
            <Stamp rotate={-8} className="text-[0.75rem]">
              {pct >= 90 ? "Top marks" : pct >= 70 ? "Passed" : pct >= 50 ? "Getting there" : "Practice run"}
            </Stamp>
            <div className="mt-5 flex justify-center">
              <Ring value={pct / 100} size={148} stroke={12} track="color-mix(in srgb, var(--on-primary) 16%, transparent)" label={`${pct}%`}>
                <span className="font-display text-5xl font-bold leading-none tabular-nums">{pct}%</span>
                <span className="ui mt-1 text-[0.6875rem] font-bold uppercase tracking-[0.1em] opacity-60">Your score</span>
              </Ring>
            </div>
            <h1 className="mt-4 font-display text-3xl tabular-nums">
              {Number.isInteger(score) ? score : score.toFixed(1)} / {questions.length}
            </h1>
          </div>
          <p className="ui text-center text-[0.875rem] text-text-2">
            Finished in {fmt(spent)}
          </p>
          {byTopic.length > 1 && (
            <table className="ui w-full text-left text-[0.875rem]">
              <tbody className="divide-y divide-border border-y border-ink">
                {byTopic
                  .sort((a, b) => a.got / a.of - b.got / b.of)
                  .map((t) => (
                    <tr key={t.topic}>
                      <th scope="row" className="py-2 pr-4 font-normal">
                        {t.topic}
                      </th>
                      <td className="w-28 py-2 pr-4">
                        <span className="block h-[3px] bg-surface-3">
                          <span className="block h-full bg-ink" style={{ width: `${(t.got / t.of) * 100}%` }} />
                        </span>
                      </td>
                      <td className="w-14 py-2 text-right tabular-nums">
                        {Number.isInteger(t.got) ? t.got : t.got.toFixed(1)}/{t.of}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
          <div className="flex flex-col gap-3 pt-1 sm:flex-row">
            <Button onClick={onAgain}>New paper</Button>
            <ButtonLink href={back} variant="secondary">
              Done
            </ButtonLink>
          </div>
        </header>
      ) : (
        <SessionBar back={back} title="Practice exam" value={answered / questions.length} count={`${answered}/${questions.length}`}>
          <span role="timer" aria-label="Time left" className={cn("ui flex h-9 shrink-0 items-center rounded-full px-3 text-[0.8125rem] font-bold tabular-nums", left <= 60 ? "bg-spot text-on-spot" : "bg-ink text-on-primary", left <= 30 && "animate-blink")}>
            {fmt(left)}
          </span>
        </SessionBar>
      )}

      <ol className="space-y-4">
        {questions.map((q, i) => {
          const a = answers[i];
          const m = marks[i];
          return (
            <li key={i} data-question={q.type} className="sheet margin-rule py-4 pl-12 pr-4">
              <div className="min-w-0 space-y-3">
                <p className="text-[1.0625rem] font-medium leading-snug">
                  <span className="hand absolute left-1.5 w-6 text-center text-[1.5rem] leading-none tabular-nums">{i + 1}</span>
                  {q.prompt}
                </p>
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
                          className={cn(
                            "flex min-h-12 w-full items-center gap-3 rounded-xl border-[1.5px] px-3.5 py-2.5 text-left text-[0.9375rem] transition-colors active:scale-[0.99]",
                            done ? (right ? "border-ink bg-ink text-on-primary" : wrong ? "border-dashed border-spot bg-spot-soft/60 text-spot-text" : "border-border text-text-2") : picked ? "border-ink bg-ink text-on-primary shadow-[2px_2px_0_0_var(--spot)]" : "border-ink/25 bg-surface hover:border-ink",
                          )}
                        >
                          <span className="ui flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px] border-current text-[0.6875rem] font-bold">{LETTER[k]}</span>
                          <span className={cn("min-w-0 flex-1", wrong && "line-through decoration-1")}>{o}</span>
                          {done && right && <span className="ui text-[0.6875rem] uppercase tracking-wider">Correct</span>}
                          {wrong && <span className="ui text-[0.6875rem] uppercase tracking-wider">Your answer</span>}
                        </button>
                      );
                    })}
                  </div>
                ) : done ? (
                  <p className="whitespace-pre-wrap rounded-xl bg-surface-2 px-3.5 py-2.5 text-text-2">{a.text.trim() || "No answer."}</p>
                ) : (
                  <AnswerField value={a.text} onChange={(t) => set(i, { text: t })} rows={2} label={`Answer to question ${i + 1}`} placeholder="One to three sentences…" />
                )}
                {done && m && (
                  <div className="space-y-1 border-t border-border pt-3 text-[0.9375rem]">
                    <div className="ui flex items-baseline gap-3 text-[0.8125rem]">
                      <span className={m.score === 1 ? "rounded-full bg-spot px-2.5 py-0.5 font-bold text-on-spot" : "rounded-full border-[1.5px] border-dashed border-spot px-2.5 py-0.5 font-bold text-spot-text"}>{m.score === 1 ? "✓ 1 mark" : m.score === 0.5 ? "½ mark" : "0 marks"}</span>
                      {m.feedback && <span className="text-text-2">{m.feedback}</span>}
                    </div>
                    <p>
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
            <Button onClick={onAgain}>New paper</Button>
            <ButtonLink href={back} variant="secondary">
              Done
            </ButtonLink>
          </>
        ) : (
          <>
            <Button size="lg" onClick={() => void submit()} className="w-full sm:w-auto">
              Hand in
            </Button>
            <span className="ui text-center text-[0.8125rem] text-text-2">{answered < questions.length ? `${questions.length - answered} unanswered` : "All answered"}</span>
          </>
        )}
      </div>
    </div>
  );
}
