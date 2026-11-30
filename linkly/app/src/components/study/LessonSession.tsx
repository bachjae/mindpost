"use client";
// Learn: a guided lesson through the notes. Read one section, answer the questions about it, move on.
// The plan comes from lib/lessonPlan.ts; the questions mark themselves (QuickQuestion) and count as reviews.
import { useState } from "react";
import { ArrowRight, BookOpen } from "lucide-react";
import { Confetti } from "@/components/feed/FeedCards";
import { GuideView } from "@/components/notes/GuideView";
import { QuickQuestion } from "@/components/practice/QuickQuestion";
import { fx } from "@/lib/fx";
import { lessonLength, lessonPlan } from "@/lib/lessonPlan";
import { useLinkly } from "@/lib/store/StoreProvider";
import { Button, ButtonLink } from "../ui";
import { SessionBar } from "./SessionBar";

export function LessonSession({ nbId }: { nbId: string }) {
  const { getNotebook } = useLinkly();
  const nb = getNotebook(nbId);
  // The plan is made once: answering reschedules the questions, which must not reshuffle the lesson under the student.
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
        <h1 className="text-3xl">Nothing to learn from yet.</h1>
        <p className="text-text-2">Once this notebook has its study notes, they can be learned here a section at a time.</p>
        <ButtonLink href={back}>Back to the notebook</ButtonLink>
      </div>
    );
  }

  if (at >= steps.length) {
    const pct = score.answered ? Math.round((score.right / score.answered) * 100) : 100;
    return (
      <div className="mx-auto max-w-xl space-y-5" data-testid="lesson-done">
        <SessionBar back={back} title={`Learn · ${nb.title}`} />
        <div className="sheet relative px-6 py-10 text-center" role="status">
          {pct >= 70 && <Confetti />}
          <h1 className="text-[2rem] leading-tight">{pct >= 90 ? "Learned." : pct >= 70 ? "Nearly all of it." : "A first pass done."}</h1>
          <p className="ui mt-2 text-text-2">
            {steps.length} {steps.length === 1 ? "section" : "sections"} read
            {score.answered ? ` · ${score.right} of ${score.answered} right · +${score.xp} XP` : ""}
          </p>
          <p className="ui mt-1 text-[0.9375rem] text-text-2">{score.answered > score.right ? "What you missed comes back in Practice soon." : "It all comes back in Practice before you forget it."}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <ButtonLink href={`/feed?nb=${nbId}`}>Practise</ButtonLink>
          <ButtonLink href={back} variant="secondary">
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
      // A step with nothing to read opens on its first question.
      setQ(steps[at + 1] && !steps[at + 1].body ? 0 : -1);
    }
  };
  const question = q >= 0 ? step.questions[q] : null;

  return (
    <div className="mx-auto max-w-2xl" data-testid="lesson">
      <SessionBar back={back} title="Learn" value={done / all} count={`${at + 1} / ${steps.length}`} />
      {question ? (
        <section aria-label="Question" className="sheet p-5 sm:p-6">
          <p className="ui mb-4 text-[0.8125rem] font-medium text-text-2">
            {step.heading} · question {q + 1} of {step.questions.length}
          </p>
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
          <p className="ui mb-3 flex items-center gap-2 px-1 text-[0.875rem] text-text-2">
            <BookOpen className="size-4" aria-hidden /> Read this, then answer from memory.
          </p>
          <GuideView guide={{ short: "", sections: [{ heading: step.heading, body: step.body }], terms: [], checks: [] }} />
          <Button variant="duo" size="lg" onClick={next} className="mt-4 w-full">
            {step.questions.length ? `I've read it: ask me ${step.questions.length === 1 ? "the question" : `${step.questions.length} questions`}` : at + 1 < steps.length ? "Next section" : "Finish"}
            <ArrowRight className="size-5" strokeWidth={2} aria-hidden />
          </Button>
        </>
      )}
    </div>
  );
}
