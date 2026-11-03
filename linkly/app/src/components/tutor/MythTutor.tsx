"use client";
import { useEffect, useRef, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { callAi, notesContext } from "@/lib/ai/client";
import { applyMythReview } from "@/lib/notebook";
import type { ChatMessage } from "@/lib/types";
import { isLowEffort, recordStudy } from "@/lib/util";
import { useToast } from "../Toast";
import { Button } from "../ui";
import { AnswerBox } from "./AnswerBox";
import { Bubble, Typing } from "./Bubbles";

export interface MythResult {
  correct: boolean;
  busted: boolean;
}

/** Bust a myth card: explain why a wrong belief is wrong. Two correct sessions (different days) bust it. */
export function MythTutor({ nbId, mythId, onFinished, onSkip }: { nbId: string; mythId: string; onFinished?: (r: MythResult) => void; onSkip?: () => void }) {
  const { getNotebook, updateNotebook, updateProfile } = useLinkly();
  const toast = useToast();
  const nb = getNotebook(nbId);
  const myth = nb?.myths.find((m) => m.id === mythId);
  const question = myth ? `Some students believe: “${myth.statement}”. What's wrong with that idea?` : "";
  const [messages, setMessages] = useState<ChatMessage[]>(question ? [{ role: "lin", text: question, kind: "question" }] : []);
  const [busy, setBusy] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [result, setResult] = useState<MythResult | null>(null);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  if (!nb || !myth) return <p className="p-4 text-text-2">This myth card no longer exists.</p>;

  const finish = (correct: boolean) => {
    let busted = false;
    updateNotebook(nbId, (cur) => {
      const r = applyMythReview(cur, mythId, correct);
      busted = r.busted;
      return r.nb;
    });
    updateProfile((p) => recordStudy(p, { reviews: 1, correct: correct ? 1 : 0, mythsBusted: busted ? 1 : 0 }));
    if (busted) toast(`Myth busted: “${myth.title}”!`, "good");
    setResult({ correct, busted });
  };

  const submit = async (answer: string) => {
    setMessages((m) => [...m, { role: "student", text: answer }]);
    if (isLowEffort(answer)) {
      setMessages((m) => [...m, { role: "lin", text: "Take a guess! What would you say to a friend who believed this?", kind: "nudge" }]);
      return;
    }
    const attempt = attempts + 1;
    setAttempts(attempt);
    setBusy(true);
    try {
      const out = await callAi("grade", {
        mode: "myth",
        myth: { statement: myth.statement, correction: myth.correction },
        question,
        answer,
        attempt: Math.min(3, attempt),
        mustReveal: attempt >= 2,
        notes: notesContext(nb.notes, [myth.title]),
        recentWrong: [],
      });
      if (out.verdict === "correct") {
        setMessages((m) => [...m, { role: "lin", text: out.feedback, kind: "praise", sources: out.sources, outsideNotes: out.outsideNotes }]);
        finish(true);
      } else if (attempt >= 2) {
        setMessages((m) => [...m, { role: "lin", text: `Here's the real story: ${myth.correction}`, kind: "reveal", sources: out.sources, outsideNotes: out.outsideNotes }]);
        finish(false);
      } else {
        setMessages((m) => [...m, { role: "lin", text: `${out.feedback} ${out.followUp}`.trim(), kind: "hint" }]);
      }
    } catch (e) {
      setAttempts((a) => a - 1);
      setMessages((m) => [...m, { role: "lin", text: e instanceof Error ? e.message : "Something went wrong.", kind: "nudge" }]);
    } finally {
      setBusy(false);
    }
  };

  const fresh = getNotebook(nbId)?.myths.find((m) => m.id === mythId);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b-2 border-border px-4 py-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-coral-soft"><ShieldAlert className="size-5 text-coral" strokeWidth={2.5} aria-hidden /></span>
        <div className="min-w-0">
          <div className="text-sm font-extrabold text-text-2">Myth card</div>
          <div className="font-black">{myth.title}</div>
        </div>
        <span className="ml-auto shrink-0 rounded-full bg-surface-2 px-3 py-1 text-sm font-extrabold text-text-2">{fresh?.bustCount ?? 0}/2 to bust</span>
      </div>
      <div ref={logRef} role="log" aria-live="polite" className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.map((m, i) => (
          <Bubble key={i} msg={m} />
        ))}
        {busy && <Typing />}
        {result && (
          <div className={result.correct ? "animate-pop rounded-3xl border-2 border-green/25 bg-green-soft p-4" : "animate-pop rounded-3xl border-2 border-border bg-surface-2 p-4"}>
            <div className="text-lg font-black">{result.busted ? "Myth busted for good!" : result.correct ? "Nice! One more time on another day to bust it." : "This myth is still standing. We'll try again soon."}</div>
            {onFinished && (
              <Button className="mt-3 w-full" onClick={() => onFinished(result)} autoFocus>
                Continue
              </Button>
            )}
          </div>
        )}
      </div>
      {!result && (
        <AnswerBox onSubmit={submit} disabled={busy} autoFocus placeholder="Explain what's wrong with it…" chips={onSkip ? [{ label: "Skip for now", onClick: onSkip }] : []} />
      )}
    </div>
  );
}
