"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Check, ChevronLeft, Lock, RotateCcw, Sparkles } from "lucide-react";
import { NotebookTabs } from "@/components/NotebookTabs";
import { AppShell } from "@/components/AppShell";
import { Lin } from "@/components/Lin";
import { MicButton } from "@/components/MicButton";
import { Badge, Button, ButtonLink, Card, EmptyState, ProgressBar, Spinner, Textarea } from "@/components/ui";
import { callAi, notesContext } from "@/lib/ai/client";
import { useLinkly } from "@/lib/store/StoreProvider";
import { recordStudy } from "@/lib/util";
import type { Notebook, SummaryState } from "@/lib/types";

const MIN_WORDS = 40;
const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export default function SummaryPage() {
  const { id } = useParams<{ id: string }>();
  const { getNotebook } = useLinkly();
  const nb = getNotebook(id);
  return (
    <AppShell>
      {nb ? (
        <SummaryView key={nb.id} nb={nb} />
      ) : (
        <EmptyState title="Notebook not found" body="It may have been deleted, or the link is wrong.">
          <ButtonLink href="/home">Back to home</ButtonLink>
        </EmptyState>
      )}
    </AppShell>
  );
}

function SummaryView({ nb }: { nb: Notebook }) {
  const { updateNotebook, updateProfile } = useLinkly();
  const [text, setText] = useState(nb.summary?.studentText ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savedText = useRef(nb.summary?.studentText ?? "");

  const summary = nb.summary;
  const feedback = summary?.feedback;
  const words = wordCount(text);

  const patch = (fn: (s: SummaryState) => SummaryState) =>
    updateNotebook(nb.id, (n) => ({ ...n, updatedAt: new Date().toISOString(), summary: fn(n.summary ?? { studentText: "" }) }));

  // Debounced draft save (only while writing).
  useEffect(() => {
    if (feedback || text === savedText.current) return;
    const t = setTimeout(() => {
      savedText.current = text;
      patch((s) => ({ ...s, studentText: text }));
    }, 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- patch is stable enough; re-run only on text/feedback
  }, [text, feedback]);

  const concepts = useMemo(() => nb.maps.flatMap((m) => m.concepts.map((c) => c.label)).slice(0, 120), [nb.maps]);

  const unlock = async () => {
    const out = await callAi("summary", { notes: notesContext(nb.notes, []), title: nb.title });
    patch((s) => ({ ...s, aiSummary: out.summary, unlockedAt: new Date().toISOString() }));
  };

  const submit = async () => {
    if (busy || words < MIN_WORDS) return;
    setBusy(true);
    setError(null);
    const summaryText = text.trim().slice(0, 8000);
    try {
      savedText.current = text;
      const fb = await callAi("summaryFeedback", { notes: notesContext(nb.notes, []), concepts, summary: summaryText });
      patch((s) => ({ ...s, studentText: text, feedback: fb }));
      updateProfile((p) => recordStudy(p, { reviews: 1, correct: 0 }));
      await unlock();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const retryUnlock = async () => {
    setBusy(true);
    setError(null);
    try {
      await unlock();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const tryAgain = () => {
    setText(summary?.studentText ?? text);
    patch((s) => ({ studentText: s.studentText }));
  };

  const header = (
    <div className="mb-6 space-y-3">
      <Link href={`/nb/${nb.id}`} className="-ml-2 inline-flex h-9 items-center gap-1 rounded-xl px-2 text-sm font-bold text-text-2 hover:bg-surface-2">
        <ChevronLeft className="size-4" aria-hidden /> <span className="max-w-48 truncate">{nb.title}</span>
      </Link>
      <h1 className="text-3xl">Earned summary</h1>
      <NotebookTabs nbId={nb.id} className="max-w-md" />
    </div>
  );

  if (!feedback) {
    return (
      <div className="mx-auto max-w-3xl">
        {header}
        <Card className="space-y-4">
          <div className="flex items-start gap-3">
            <Lin size={56} mood="curious" />
            <div>
              <h2 className="text-lg font-extrabold">Write your own summary first</h2>
              <p className="text-text-2">Pull what you remember out of your head, no peeking. Writing it yourself is what makes it stick.</p>
            </div>
          </div>
          <label htmlFor="summary-text" className="sr-only">
            Your summary
          </label>
          <Textarea
            id="summary-text"
            rows={10}
            maxLength={8000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={busy}
            placeholder="In my own words, this notebook is about…"
          />
          <div className="flex flex-wrap items-center gap-3">
            <MicButton continuous label="Dictate your summary" onText={(t) => setText((cur) => (cur ? cur + " " : "") + t)} />
            <span className={words >= MIN_WORDS ? "text-sm font-bold text-green" : "text-sm font-semibold text-text-2"} aria-live="polite">
              {words} / {MIN_WORDS} words
              {words >= MIN_WORDS ? " — ready" : ""}
            </span>
            <Button className="ml-auto" onClick={submit} disabled={busy || words < MIN_WORDS}>
              {busy ? <Spinner /> : <Check className="size-4" aria-hidden />}
              {busy ? "Lin is reading…" : "Check my summary"}
            </Button>
          </div>
          {error && (
            <p role="alert" className="rounded-xl border border-coral bg-coral-soft px-3 py-2 text-sm font-semibold text-coral">
              {error}
            </p>
          )}
          <p className="flex items-center gap-1.5 text-sm text-text-2">
            <Lock className="size-4" aria-hidden /> Lin&apos;s summary unlocks after you try.
          </p>
        </Card>
      </div>
    );
  }

  const pct = Math.round(feedback.score);
  const lines = (summary?.aiSummary ?? "").split("\n").map((l) => l.trim()).filter(Boolean);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {header}
      <Card className="flex flex-wrap items-center gap-4">
        <div
          className="grid size-20 shrink-0 place-items-center rounded-full"
          style={{ background: `conic-gradient(var(--color-primary) ${pct * 3.6}deg, var(--color-surface-2) 0)` }}
          role="img"
          aria-label={`Score ${pct} percent`}
        >
          <div className="grid size-15 place-items-center rounded-full bg-surface text-lg font-extrabold">{pct}%</div>
        </div>
        <div className="min-w-48 flex-1">
          <div className="text-sm font-bold text-text-2">Coverage score: {pct}%</div>
          <ProgressBar value={pct / 100} label="Summary score" className="mt-1.5" />
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <ChipGroup title="You covered" items={feedback.covered} tone="good" />
        <ChipGroup title="You missed" items={feedback.missing} tone="warn" />
        <ChipGroup title="Check these" items={feedback.incorrect} tone="bad" />
      </div>

      <div className="flex items-start gap-2">
        <Lin size={36} mood="happy" className="shrink-0" />
        <div className="rounded-2xl rounded-bl-md border border-border bg-surface-2 px-4 py-2.5 text-[15px]">{feedback.feedback}</div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="mb-2 text-sm font-extrabold uppercase tracking-wide text-text-2">Your summary</h2>
          <p className="whitespace-pre-wrap text-[15px]">{summary?.studentText}</p>
        </Card>
        {summary?.aiSummary ? (
          <Card>
            <h2 className="mb-2 flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wide text-text-2">
              <Sparkles className="size-4" aria-hidden /> Lin&apos;s summary
            </h2>
            <ul className="space-y-1.5 text-[15px]">
              {lines.map((l, i) =>
                /^big idea:/i.test(l) ? (
                  <li key={i} className="list-none rounded-xl border border-amber bg-amber-soft px-3 py-2 font-bold">
                    {l}
                  </li>
                ) : (
                  <li key={i} className="ml-5 list-disc">
                    {l.replace(/^[-*•]\s*/, "")}
                  </li>
                ),
              )}
            </ul>
          </Card>
        ) : (
          <Card className="relative overflow-hidden">
            <div aria-hidden className="space-y-2 blur-sm select-none">
              {[90, 75, 85, 60].map((w) => (
                <div key={w} className="h-4 rounded bg-surface-2" style={{ width: `${w}%` }} />
              ))}
            </div>
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface/60 text-center">
              <Lock className="size-6" aria-hidden />
              <p className="font-bold">Unlocks after your attempt</p>
              <Button size="sm" onClick={retryUnlock} disabled={busy}>
                {busy ? <Spinner /> : null} Unlock now
              </Button>
              {error && <p role="alert" className="px-3 text-sm font-semibold text-coral">{error}</p>}
            </div>
          </Card>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={tryAgain}>
          <RotateCcw className="size-4" aria-hidden /> Try again
        </Button>
        <ButtonLink href={`/nb/${nb.id}`} variant="ghost">
          Back to notebook
        </ButtonLink>
      </div>
    </div>
  );
}

function ChipGroup({ title, items, tone }: { title: string; items: string[]; tone: "good" | "warn" | "bad" }) {
  return (
    <Card>
      <h2 className="mb-2 text-sm font-extrabold uppercase tracking-wide text-text-2">{title}</h2>
      {items.length ? (
        <div className="flex flex-wrap gap-1.5">
          {items.map((t, i) => (
            <Badge key={i} tone={tone} className="text-left whitespace-normal">
              {t}
            </Badge>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted">Nothing here.</p>
      )}
    </Card>
  );
}
