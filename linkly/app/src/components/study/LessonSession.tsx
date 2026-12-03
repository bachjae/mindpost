"use client";
// Learn: a guided step-by-step lesson through the notes. Read one section, answer its questions, move on.
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { BookOpen } from "@/components/Icon3D";
import { Confetti } from "@/components/feed/FeedCards";
import { GuideView } from "@/components/notes/GuideView";
import { QuickQuestion } from "@/components/practice/QuickQuestion";
import { fx } from "@/lib/fx";
import { lessonLength, lessonPlan } from "@/lib/lessonPlan";
import { useLinkly } from "@/lib/store/StoreProvider";
import { ButtonLink } from "../ui";
import { SessionBar } from "./SessionBar";

export function LessonSession({ nbId }: { nbId: string }) {
  const { getNotebook } = useLinkly();
  const nb = getNotebook(nbId);
  const [steps] = useState(() => (nb ? lessonPlan(nb) : []));
  const [at, setAt] = useState(0);
  // Within a step: -1 = reading the section, 0.. = which question.
  const [q, setQ] = useState(-1);
  const [score, setScore] = useState({ answered: 0, right: 0, xp: 0, run: 0 });
  const back = `/nb/${nbId}`;
  const total = lessonLength(steps);

  if (!nb || !steps.length) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <SessionBar back={back} title="Learn" />
        <div className="sheet p-6">
          <h1 className="text-[1.625rem] font-semibold tracking-tight">Nothing to learn from yet.</h1>
          <p className="mt-2 text-text-2">Once this notebook has its study notes, they can be learned here a section at a time.</p>
          <ButtonLink href={back} className="mt-5 rounded-xl">
            Back to the notebook
          </ButtonLink>
        </div>
      </div>
    );
  }

  if (at >= steps.length) {
    const pct = score.answered ? Math.round((score.right / score.answered) * 100) : 100;
    return (
      <div className="mx-auto max-w-xl space-y-5" data-testid="lesson-done">
        <SessionBar back={back} title={`Learn · ${nb.title}`} />
        <div className="card-hue relative px-6 py-10 text-center" data-hue={pct >= 70 ? 1 : 0} role="status">
          {pct >= 70 && <Confetti />}
          <p className="mono text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-text-2">Lesson Complete</p>
          <h1 className="mt-2 text-[2rem] font-semibold leading-tight tracking-tight">
            {pct >= 90 ? "Learned." : pct >= 70 ? "Nearly all of it." : "A first pass done."}
          </h1>
          <p className="ui mt-2 text-[0.9375rem] font-medium text-text-2">
            {steps.length} {steps.length === 1 ? "section" : "sections"} read
            {score.answered ? ` · ${score.right} of ${score.answered} right · +${score.xp} XP` : ""}
          </p>
          <p className="ui mt-1.5 text-[0.875rem] text-text-2">
            {score.answered > score.right ? "What you missed comes back in Practice soon." : "It all comes back in Practice before you forget it."}
          </p>
        </div>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <ButtonLink href={`/feed?nb=${nbId}`} className="btn-accent rounded-xl">
            Practise
          </ButtonLink>
          <ButtonLink href={back} variant="secondary" className="rounded-xl">
            Back to the notes
          </ButtonLink>
        </div>
      </div>
    );
  }

  const step = steps[at];
  const done = steps.slice(0, at).reduce((n, s) => n + 1 + s.questions.length, 0) + (q < 0 ? 0 : 1 + q);
  const all = steps.length + total;
  const next = () => {
    if (q + 1 < step.questions.length) setQ(q + 1);
    else {
      if (at + 1 >= steps.length) fx("win");
      setAt(at + 1);
      setQ(steps[at + 1] && !steps[at + 1].body ? 0 : -1);
    }
  };
  const question = q >= 0 ? step.questions[q] : null;

  return (
    <div className="mx-auto max-w-2xl pb-12" data-testid="lesson">
      <SessionBar back={back} title="Learn" value={done / all} count={`${at + 1} / ${steps.length}`} />
      {question ? (
        <section aria-label="Question" className="sheet p-5 sm:p-6">
          <div className="ui mb-4 flex items-center justify-between gap-2 text-[0.8125rem] font-medium text-text-2">
            <span className="truncate">{step.heading}</span>
            <span className="mono shrink-0 text-[0.75rem] text-muted">
              Q{q + 1}/{step.questions.length}
            </span>
          </div>
          <QuickQuestion
            key={question.key}
            q={question}
            big
            autoFocus
            run={score.run}
            onAnswered={(right, xp) => setScore((s) => ({ answered: s.answered + 1, right: s.right + (right ? 1 : 0), xp: s.xp + xp, run: right ? s.run + 1 : 0 }))}
            onNext={next}
            nextLabel={q + 1 < step.questions.length ? "Next question" : at + 1 < steps.length ? "Next section" : "Finish"}
          />
        </section>
      ) : (
        <>
          <div className="ui mb-3.5 inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-[0.8125rem] font-medium text-text-2">
            <BookOpen className="size-3.5 text-accent" aria-hidden="true" /> Read carefully, then recall from memory.
          </div>
          <GuideView guide={{ short: "", sections: [{ heading: step.heading, body: step.body }], terms: [], checks: [] }} />
          <button
            type="button"
            onClick={next}
            className="btn-accent ui mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[0.9375rem] font-semibold transition-all active:scale-[0.98]"
          >
            {step.questions.length ? `I've read it: ask me ${step.questions.length === 1 ? "the question" : `${step.questions.length} questions`}` : at + 1 < steps.length ? "Next section" : "Finish"}
            <ArrowRight className="size-4" strokeWidth={2.25} aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
}
