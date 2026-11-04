"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, RotateCcw } from "lucide-react";
import { NotebookTabs } from "@/components/NotebookTabs";
import { AppShell } from "@/components/AppShell";
import { Lin } from "@/components/Lin";
import { useToast } from "@/components/Toast";
import { Bubble, Typing } from "@/components/tutor/Bubbles";
import { AnswerBox } from "@/components/tutor/AnswerBox";
import { SaveToMap } from "@/components/ask/SaveToMap";
import { ButtonLink, EmptyState } from "@/components/ui";
import { callAi } from "@/lib/ai/client";
import { notesContext } from "@/lib/ai/client";
import { useLinkly } from "@/lib/store/StoreProvider";
import { layoutConcepts } from "@/lib/notebook";
import { isLowEffort, uid } from "@/lib/util";
import type { ChatMessage } from "@/lib/types";

const NEEDED = 3;

export default function AskPage() {
  const { id } = useParams<{ id: string }>();
  const { getNotebook, updateNotebook } = useLinkly();
  const toast = useToast();
  const nb = getNotebook(id);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [attempts, setAttempts] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  if (!nb) {
    return (
      <AppShell>
        <EmptyState title="Notebook not found" body="It may have been deleted, or the link is wrong.">
          <ButtonLink href="/home">Back to home</ButtonLink>
        </EmptyState>
      </AppShell>
    );
  }

  const labels = nb.maps.flatMap((m) => m.concepts.map((c) => c.label));
  const starters: string[] = [];
  if (labels.length >= 2) starters.push(`How does ${labels[0]} relate to ${labels[1]}?`);
  if (labels.length >= 1) starters.push(`Why does ${labels[labels.length > 2 ? 2 : 0]} matter?`);
  if (labels.length >= 3) starters.push(`What's the difference between ${labels[1]} and ${labels[2]}?`);
  if (labels.length === 0) starters.push("What are the main ideas in my notes?");
  const chips = starters.slice(0, 3);

  const lastLin = [...messages].reverse().find((m) => m.role === "lin");
  const threadOver = lastLin?.kind === "reveal" || lastLin?.kind === "praise";
  const active = messages.length > 0 && !threadOver;

  const reset = () => {
    setMessages([]);
    setAttempts(0);
    setError(null);
  };

  const send = async (text: string) => {
    if (busy) return;
    const fresh = messages.length === 0 || threadOver;
    const thread: ChatMessage[] = fresh ? [] : messages;
    const prevAttempts = fresh ? 0 : attempts;
    const next = [...thread, { role: "student", text } as ChatMessage];
    setMessages(next);
    setAttempts(prevAttempts);
    setBusy(true);
    setError(null);
    try {
      const firstQ = next[0].text;
      const out = await callAi("chat", {
        notes: notesContext(nb.notes, [firstQ]),
        messages: next.slice(-20).map((m) => ({ role: m.role, text: m.text.slice(0, 4000) })),
        realAttempts: prevAttempts,
        allowReveal: prevAttempts >= NEEDED,
      });
      // The first message is the question itself, not an attempt at answering.
      const counted = thread.length > 0 && out.countsAsAttempt && !isLowEffort(text);
      setAttempts(prevAttempts + (counted ? 1 : 0));
      setMessages([
        ...next,
        { role: "lin", text: out.message, kind: out.kind, sources: out.sources, outsideNotes: out.outsideNotes, saveable: out.saveable ?? undefined },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const save = (mapId: string, s: { label: string; description: string }) => {
    const map = nb.maps.find((m) => m.id === mapId);
    if (!map) return;
    let x: number;
    let y: number;
    if (map.concepts.length) {
      x = Math.max(...map.concepts.map((c) => c.x)) + 220;
      y = 40 + ((map.concepts.length * 90) % 360);
    } else {
      ({ x, y } = layoutConcepts([{ label: s.label }])[0]);
    }
    updateNotebook(nb.id, (n) => ({
      ...n,
      updatedAt: new Date().toISOString(),
      maps: n.maps.map((m) =>
        m.id === mapId ? { ...m, concepts: [...m.concepts, { id: uid(8), label: s.label, description: s.description, x, y }] } : m,
      ),
    }));
    toast(`Saved to ${map.title}`, "good");
  };

  return (
    <AppShell wide focus>
      <div className="mx-auto flex h-[calc(100dvh-4rem)] max-w-5xl flex-col">
        <div className="space-y-3 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <Link href={`/nb/${id}`} className="-ml-2 flex h-9 shrink-0 items-center gap-1 rounded-xl px-2 text-sm font-bold text-text-2 hover:bg-surface-2">
              <ChevronLeft className="size-4" aria-hidden /> <span className="max-w-40 truncate">{nb.title}</span>
            </Link>
            <h1 className="sr-only">Ask Lin about {nb.title}</h1>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={reset}
                className="ml-auto flex h-9 items-center gap-1.5 rounded-xl border-2 border-border bg-surface px-3 text-sm font-bold hover:bg-surface-2"
              >
                <RotateCcw className="size-4" aria-hidden /> New question
              </button>
            )}
          </div>
          <NotebookTabs nbId={id} />
        </div>

        <div role="log" aria-live="polite" aria-label="Conversation with Lin" className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.length === 0 && (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <Lin size={88} mood="curious" />
              <p className="max-w-md text-lg font-semibold">
                Ask me anything about {nb.title}. I won&apos;t just hand you answers — we&apos;ll figure it out together.
              </p>
              <p className="text-xs text-muted">Chats aren&apos;t saved.</p>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className="space-y-2">
              <Bubble msg={m} />
              {m.saveable && i === messages.length - 1 && (
                <SaveToMap maps={nb.maps} saveable={m.saveable} onSave={(mapId) => save(mapId, m.saveable!)} />
              )}
            </div>
          ))}
          {busy && <Typing />}
          {error && (
            <p role="alert" className="rounded-2xl bg-coral-soft px-3 py-2 text-sm font-semibold text-coral">
              {error}
            </p>
          )}
          <div ref={endRef} />
        </div>

        <div className="shrink-0">
          {active && (
            <p className="px-4 pb-1 text-xs font-bold text-text-2">
              Attempts: {Math.min(attempts, NEEDED)}/{NEEDED} before Lin can reveal
              {attempts >= NEEDED ? " — Lin can reveal now" : ""}
            </p>
          )}
          <AnswerBox
            onSubmit={send}
            disabled={busy}
            placeholder={active ? "Give it a try…" : "Ask a question about your notes…"}
            chips={messages.length === 0 ? chips.map((label) => ({ label, onClick: () => send(label) })) : undefined}
          />
        </div>
      </div>
    </AppShell>
  );
}
