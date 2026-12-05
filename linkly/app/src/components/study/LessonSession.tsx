"use client";
// Learn: the notes a section at a time. Read one, answer its questions, move on.
import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react";
import { GuideView } from "@/components/notes/GuideView";
import { QuickQuestion } from "@/components/practice/QuickQuestion";
import { Finish, pill, quietPill, Stage, Tally } from "@/components/practice/Stage";
import { fx } from "@/lib/fx";
import { lessonLength, lessonPlan } from "@/lib/lessonPlan";
import { useLinkly } from "@/lib/store/StoreProvider";
import { Art3D, hueFor } from "../Art3D";
import { artFor } from "../NotebookArt";
import { SetReward } from "../EarnedTime";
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
      <Stage disc={false}>
        <SessionBar back={back} title="" />
        <Finish
          icon="books"
          hue={0}
          title="Nothing to learn from yet"
          line="Once this notebook has its study notes, you can learn them here a section at a time."
          actions={
            <Link href={back} className={pill}>
              Back to the notebook
            </Link>
          }
        />
      </Stage>
    );
  }

  if (at >= steps.length) {
    const pct = score.answered ? score.right / score.answered : 1;
    return (
      <Stage disc={false} data-testid="lesson-done">
        <SessionBar back={back} title="" />
        <Finish
          role="status"
          icon={pct >= 0.7 ? "cap" : "books"}
          hue={pct >= 0.7 ? 3 : 0}
          celebrate={pct >= 0.7}
          title={pct >= 0.9 ? "Learned" : pct >= 0.7 ? "Nearly all of it" : "A first pass done"}
          line={`${steps.length} ${steps.length === 1 ? "section" : "sections"} read${score.answered ? `, ${score.right} of ${score.answered} right` : ""}. ${score.answered > score.right ? "What you missed comes back soon." : "It all comes back before you forget it."}`}
          actions={
            <>
              <Link href={back} className={quietPill}>
                Back to the notes
              </Link>
              <Link href={`/feed?nb=${nbId}`} className={pill}>
                Practice
                <ArrowRight className="size-4" weight="bold" aria-hidden />
              </Link>
            </>
          }
        >
          {score.answered > 0 && (
            <p className="mt-4 flex justify-center">
              <Tally icon="bolt">+{score.xp} XP</Tally>
            </p>
          )}
          <SetReward result={score.answered ? { kind: "lesson", right: score.right, of: score.answered, cleared: score.answered >= 3 } : null} />
        </Finish>
      </Stage>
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
    <Stage disc={false} data-testid="lesson">
      <SessionBar back={back} title="Learn" value={done / all} count={`${Math.min(done + 1, all)} of ${all}`} />
      {question ? (
        <section aria-label="Question" className="relative my-auto py-4 low:py-1">
          <span aria-hidden className="disc -right-8 -top-2 -z-10 size-40 sm:-right-16 sm:-top-10 sm:size-64" style={{ background: `var(--pop-${hueFor(nb)})` }} />
          <div className="frost rounded-[2rem] px-5 py-5 sm:px-9 sm:py-8 low:py-4">
            <p className="ui mb-2 flex min-w-0 items-center gap-2.5 text-[0.875rem] text-text-2">
              <Art3D name={artFor(nb)} eager className="size-9 shrink-0" />
              <span className="truncate">{step.heading}</span>
              <span className="ml-auto shrink-0 tabular-nums">
                Question {q + 1} of {step.questions.length}
              </span>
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
          </div>
        </section>
      ) : (
        <>
          <div className="my-auto py-4">
            <GuideView guide={{ short: "", sections: [{ heading: step.heading, body: step.body }], terms: [], checks: [] }} />
          </div>
          <div className="flex shrink-0 justify-end pt-2">
            <button type="button" onClick={next} className={`${pill} max-sm:w-full`}>
              {step.questions.length
                ? `I've read it, ask me ${step.questions.length === 1 ? "one question" : `${step.questions.length} questions`}`
                : at + 1 < steps.length
                  ? "Next section"
                  : "Finish"}
              <ArrowRight className="size-4" weight="bold" aria-hidden />
            </button>
          </div>
        </>
      )}
    </Stage>
  );
}
