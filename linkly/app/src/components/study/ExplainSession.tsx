"use client";
// Explain it back (the Feynman technique): teach a topic from memory, then see exactly what was missing.
import { useState } from "react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { callAi, notesContext } from "@/lib/ai/client";
import { linkStatement } from "@/lib/lesson";
import { updateMap } from "@/lib/notebook";
import type { ExplainResult } from "@/lib/types";
import { recordStudy } from "@/lib/util";
import { DiagramView } from "../learn/DiagramView";
import { topicDiagram } from "@/lib/diagram";
import { Button, ButtonLink, EmptyState, Label, Spinner } from "../ui";
import { AnswerField } from "./AnswerField";

export function ExplainSession({ nbId, mapId }: { nbId: string; mapId: string }) {
  const { getNotebook, updateNotebook, updateProfile } = useLinkly();
  const nb = getNotebook(nbId);
  const map = nb?.maps.find((m) => m.id === mapId);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExplainResult | null>(null);
  const [showDiagram, setShowDiagram] = useState(false);
  const [round, setRound] = useState(1);

  if (!nb || !map) {
    return (
      <EmptyState title="Topic not found" body="It may have been deleted.">
        <ButtonLink href="/home">Back to the library</ButtonLink>
      </EmptyState>
    );
  }

  const submit = async () => {
    if (text.trim().length < 20) return setError("Write or say a few sentences first: enough to teach someone who has never seen this.");
    setBusy(true);
    setError(null);
    try {
      const out = await callAi("explain", {
        notes: notesContext(nb.notes, map.concepts.map((c) => c.label)),
        topic: map.title,
        concepts: map.concepts.slice(0, 15).map((c) => ({ label: c.label, description: c.description })),
        links: map.links.slice(0, 24).map((l) => linkStatement(map, l)),
        explanation: text.trim(),
      });
      const r: ExplainResult = { ...out, score: Math.round(out.score), at: new Date().toISOString(), text: text.trim() };
      updateNotebook(nbId, (cur) => updateMap(cur, mapId, (m) => ({ ...m, explain: r })));
      updateProfile((p) => recordStudy(p, { reviews: 1, correct: r.score >= 70 ? 1 : 0 }));
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  if (result) {
    const gaps = result.missing.length + result.incorrect.length;
    return (
      <div className="prose-page mx-auto space-y-8">
        <header className="space-y-2">
          <Label>Explain it back · {map.title}{round > 1 ? ` · attempt ${round}` : ""}</Label>
          <h1 className="text-3xl">{gaps === 0 ? "Nothing missing." : `${gaps} ${gaps === 1 ? "gap" : "gaps"} to close.`}</h1>
          <p className="text-text-2">{result.feedback}</p>
          <p className="ui text-[0.8125rem] text-text-2">
            Coverage <span className="font-medium tabular-nums text-text">{result.score}%</span>
          </p>
        </header>

        {result.incorrect.length > 0 && (
          <section>
            <Label className="!text-text">Not quite right</Label>
            <ul className="mt-2 divide-y divide-border border-y border-ink">
              {result.incorrect.map((x, i) => (
                <li key={i} className="py-3">
                  <p className="text-text-2 line-through decoration-1">{x.said}</p>
                  <p className="mt-1">{x.fix}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {result.missing.length > 0 && (
          <section>
            <Label className="!text-text">You left out</Label>
            <ul className="mt-2 divide-y divide-border border-y border-ink">
              {result.missing.map((x, i) => (
                <li key={i} className="grid gap-1 py-3 sm:grid-cols-[11rem_1fr] sm:gap-5">
                  <span className="ui text-[0.875rem] font-medium">{x.idea}</span>
                  <span className="text-text-2">{x.fix}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {result.covered.length > 0 && (
          <section>
            <Label>You explained</Label>
            <p className="mt-1 text-text-2">{result.covered.join(" · ")}</p>
          </section>
        )}

        {result.followUp && (
          <p className="border-l-[2px] border-ink pl-4 text-[1.0625rem]">
            <span className="label mb-1 block">Try this next</span>
            {result.followUp}
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          {gaps > 0 && (
            <Button
              onClick={() => {
                setResult(null);
                setText("");
                setRound((r) => r + 1);
              }}
            >
              Explain it again
            </Button>
          )}
          <ButtonLink href={`/nb/${nbId}/study`} variant={gaps > 0 ? "secondary" : "primary"}>
            Done
          </ButtonLink>
          <ButtonLink href={`/nb/${nbId}/ask?q=${encodeURIComponent(result.missing[0] ? `Explain ${result.missing[0].idea} to me` : `Quiz me on ${map.title}`)}`} variant="ghost">
            Talk it through
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="prose-page mx-auto space-y-6">
      <header className="space-y-2">
        <Label>Explain it back{round > 1 ? ` · attempt ${round}` : ""}</Label>
        <h1 className="text-3xl">{map.title}</h1>
        <p className="text-text-2">
          Teach this topic as if to someone who has never seen it. Don&apos;t look at your notes. Say what each idea is and how the ideas connect. Talking is fine: use the microphone.
        </p>
      </header>
      <AnswerField value={text} onChange={setText} rows={8} autoFocus disabled={busy} label="Your explanation" placeholder="Start with the big idea, then walk through it step by step." />
      {error && (
        <p role="alert" className="border-l-[2px] border-dashed border-ink pl-3 text-[0.9375rem]">
          {error}
        </p>
      )}
      <div className="ui flex flex-wrap items-center gap-x-5 gap-y-3 text-[0.8125rem] text-text-2">
        <Button onClick={() => void submit()} disabled={busy || !text.trim()}>
          {busy ? <Spinner /> : null} Find my gaps
        </Button>
        <span className="tabular-nums">{words} words</span>
        <button type="button" className="link hover:text-text" onClick={() => setShowDiagram((v) => !v)} aria-expanded={showDiagram}>
          {showDiagram ? "Hide the diagram" : "Stuck? Peek at the diagram"}
        </button>
      </div>
      {showDiagram && (
        <div className="border-t border-border pt-5">
          <DiagramView diagram={topicDiagram(map)} compact />
        </div>
      )}
    </div>
  );
}
