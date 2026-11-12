"use client";
// Talk: ask the tutor about your notes, by typing or out loud. In conversation mode it listens,
// answers aloud, and listens again, hands-free.
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowUp, Mic, Square, Volume2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { NotebookHeader, NotebookMissing } from "@/components/NotebookHeader";
import { SaveToMap } from "@/components/ask/SaveToMap";
import { useToast } from "@/components/Toast";
import { Button, Spinner } from "@/components/ui";
import { callAi, notesContext } from "@/lib/ai/client";
import { layoutConcepts } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import type { ChatMessage } from "@/lib/types";
import { speak, speakSupported, stopSpeaking } from "@/lib/voice/speak";
import { useDictation } from "@/lib/voice/useDictation";
import { cn, isLowEffort, uid } from "@/lib/util";

function TalkInner() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const { getNotebook, updateNotebook, profile, updateProfile, ready } = useLinkly();
  const toast = useToast();
  const nb = getNotebook(id);

  const [messages, setMessages] = useState<ChatMessage[]>(() => nb?.talk ?? []);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guide, setGuide] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [talking, setTalking] = useState(false); // conversation mode
  const [speaking, setSpeaking] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const live = useRef({ messages, talking, busy, attempts, guide });
  useEffect(() => {
    live.current = { messages, talking, busy, attempts, guide };
  });
  const speakReplies = profile.speakReplies ?? true;

  // The saved conversation arrives with the store, which can be after the first render.
  const restored = useRef(!!nb);
  useEffect(() => {
    if (restored.current || !nb) return;
    restored.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from the store
    if (nb.talk?.length) setMessages(nb.talk);
  }, [nb]);

  const sendRef = useRef<(t: string, spoken?: boolean) => void>(() => {});
  const dictation = useDictation({ mode: "auto", onText: (t) => sendRef.current(t, true) });
  const listen = dictation.start;

  const send = useCallback(
    async (raw: string, spoken = false) => {
      const q = raw.trim();
      const cur = getNotebook(id);
      if (!q || !cur || live.current.busy) return;
      const next: ChatMessage[] = [...live.current.messages, { role: "student", text: q }];
      setMessages(next);
      setText("");
      setBusy(true);
      setError(null);
      stopSpeaking();
      const isGuide = live.current.guide;
      const tries = live.current.attempts;
      try {
        const out = await callAi("chat", {
          notes: notesContext(cur.notes, [q, ...next.slice(-4).map((m) => m.text)]),
          messages: next.slice(-20).map((m) => ({ role: m.role, text: m.text.slice(0, 4000) })),
          realAttempts: tries,
          allowReveal: !isGuide || tries >= 2,
          mode: isGuide ? "guide" : "explain",
          spoken: spoken || live.current.talking,
        });
        const done = out.kind === "reveal" || out.kind === "praise";
        setAttempts(done ? 0 : tries + (out.countsAsAttempt && !isLowEffort(q) ? 1 : 0));
        const all: ChatMessage[] = [...next, { role: "lin", text: out.message, kind: out.kind, sources: out.sources, outsideNotes: out.outsideNotes, saveable: out.saveable ?? undefined }];
        setMessages(all);
        updateNotebook(id, (n) => ({ ...n, talk: all.slice(-40) }));
        setBusy(false);
        if ((spoken || live.current.talking) && (profile.speakReplies ?? true) && speakSupported()) {
          setSpeaking(true);
          await speak(out.message);
          setSpeaking(false);
        }
        if (live.current.talking) listen();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
        setBusy(false);
        setTalking(false);
      }
    },
    [getNotebook, id, listen, profile.speakReplies, updateNotebook],
  );
  useEffect(() => {
    sendRef.current = (t, spoken) => void send(t, spoken);
  }, [send]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection must run after mount
    setCanSpeak(speakSupported());
    return () => stopSpeaking();
  }, []);

  // A question handed over from another screen ("Talk it through").
  const handed = useRef(false);
  useEffect(() => {
    const q = params.get("q");
    if (!q || handed.current || !nb) return;
    handed.current = true;
    void send(q);
  }, [params, nb, send]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, busy]);

  if (!nb) return <AppShell>{ready ? <NotebookMissing /> : null}</AppShell>;

  const startTalking = () => {
    setTalking(true);
    live.current.talking = true;
    stopSpeaking();
    listen();
  };
  const stopTalking = () => {
    setTalking(false);
    live.current.talking = false;
    dictation.stop();
    stopSpeaking();
    setSpeaking(false);
  };

  const save = (mapId: string, s: { label: string; description: string }) => {
    const map = nb.maps.find((m) => m.id === mapId);
    if (!map) return;
    const { x, y } = map.concepts.length ? { x: Math.max(...map.concepts.map((c) => c.x)) + 220, y: 40 + ((map.concepts.length * 90) % 360) } : layoutConcepts([{ label: s.label }])[0];
    updateNotebook(nb.id, (n) => ({ ...n, maps: n.maps.map((m) => (m.id === mapId ? { ...m, concepts: [...m.concepts, { id: uid(8), label: s.label, description: s.description, x, y }] } : m)) }));
    toast(`Saved to ${map.title}`, "good");
  };

  const labels = nb.maps.flatMap((m) => m.concepts.map((c) => c.label));
  const starters = [
    labels.length >= 2 ? `How does ${labels[0]} relate to ${labels[1]}?` : "What are the main ideas in my notes?",
    nb.maps[0] ? `Explain ${nb.maps[0].title} simply` : null,
    labels.length >= 3 ? `What's the difference between ${labels[1]} and ${labels[2]}?` : null,
    "Quiz me on the hardest part",
  ].filter((x): x is string => !!x);

  const state = dictation.status === "listening" ? "Listening" : dictation.status === "transcribing" ? "Writing down what you said" : busy ? "Thinking" : speaking ? "Speaking" : null;
  const downloading = dictation.loading !== null && dictation.loading < 1 && dictation.status !== "idle";

  return (
    <AppShell>
      <NotebookHeader
        nb={nb}
        aside={
          messages.length > 0 ? (
            <button
              type="button"
              className="link ui text-[0.8125rem] text-text-2 hover:text-text"
              onClick={() => {
                stopTalking();
                setMessages([]);
                setAttempts(0);
                updateNotebook(nb.id, (n) => ({ ...n, talk: [] }));
              }}
            >
              Clear conversation
            </button>
          ) : null
        }
      />
      <div className="prose-page mx-auto flex min-h-[55dvh] flex-col">
        <div role="log" aria-live="polite" aria-label="Conversation" className="flex-1 space-y-6 pb-8">
          {messages.length === 0 && (
            <div className="space-y-4">
              <h2 className="text-2xl">Ask anything about these notes.</h2>
              <p className="text-text-2">Type a question, or start a conversation and talk it through out loud. Answers come from your notes; anything beyond them is marked.</p>
              <ul className="divide-y divide-border border-y border-border">
                {starters.map((s) => (
                  <li key={s}>
                    <button type="button" onClick={() => void send(s)} className="block w-full py-2.5 text-left hover:underline">
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className="grid gap-x-5 gap-y-1 sm:grid-cols-[3.5rem_1fr]" data-role={m.role}>
              <div className="label pt-1.5">{m.role === "student" ? "You" : "Tutor"}</div>
              <div className="min-w-0">
                <p className={cn("whitespace-pre-wrap leading-relaxed", m.role === "student" ? "text-text-2" : "text-[1.0625rem]")}>{m.text}</p>
                {m.role === "lin" && (
                  <div className="ui mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.75rem] text-muted">
                    {canSpeak && (
                      <button type="button" className="inline-flex items-center gap-1 hover:text-text" onClick={() => void speak(m.text)} aria-label="Read this reply aloud">
                        <Volume2 className="size-3.5" strokeWidth={1.5} aria-hidden /> Listen
                      </button>
                    )}
                    {!!m.sources?.length && (
                      <details>
                        <summary className="cursor-pointer hover:text-text">From your notes ({m.sources.length})</summary>
                        <ul className="mt-1.5 space-y-1 font-sans text-[0.875rem] italic text-text-2">
                          {m.sources.map((s, k) => (
                            <li key={k}>“{s}”</li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {m.outsideNotes && <span>Goes beyond your notes: check it</span>}
                  </div>
                )}
                {m.saveable && <SaveToMap maps={nb.maps} saveable={m.saveable} onSave={(mapId) => save(mapId, m.saveable!)} />}
              </div>
            </div>
          ))}
          {error && (
            <p role="alert" className="border-l-[2px] border-dashed border-ink pl-3">
              {error}
            </p>
          )}
          <div ref={endRef} />
        </div>

        <div className="sticky bottom-0 -mx-5 border-t border-ink bg-bg px-5 pb-4 pt-3 sm:-mx-8 sm:px-8">
          {talking ? (
            <div className="flex items-center gap-4">
              <Button onClick={stopTalking} aria-label="End conversation">
                <Square className="size-3 fill-current" aria-hidden /> End conversation
              </Button>
              <span role="status" className="ui flex min-w-0 flex-1 items-center gap-2 text-[0.875rem] text-text-2">
                {(busy || dictation.status === "transcribing") && <Spinner />}
                {dictation.status === "listening" && (
                  <span aria-hidden className="flex h-4 items-end gap-px">
                    {[0.5, 1, 0.7, 0.9].map((k, i) => (
                      <span key={i} className="w-[2px] bg-ink" style={{ height: `${Math.max(15, Math.min(100, dictation.level * 100 * k + 15))}%` }} />
                    ))}
                  </span>
                )}
                {downloading ? `Getting the speech model, ${Math.round((dictation.loading ?? 0) * 100)}% (first time only). Keep talking.` : (state ?? "Ready")}
              </span>
              {dictation.status === "idle" && !busy && !speaking && (
                <Button variant="secondary" size="sm" onClick={listen}>
                  <Mic className="size-3.5" strokeWidth={1.5} aria-hidden /> Speak
                </Button>
              )}
            </div>
          ) : (
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void send(text);
              }}
            >
              <label className="min-w-0 flex-1">
                <span className="sr-only">Your question</span>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send(text);
                    }
                  }}
                  rows={1}
                  disabled={busy}
                  placeholder={messages.length ? "Reply, or ask something else" : "Ask about your notes"}
                  className="block max-h-40 min-h-11 w-full resize-none rounded-[3px] border border-border-strong bg-surface px-3.5 py-2.5 leading-normal placeholder:text-muted focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink"
                  style={{ fieldSizing: "content" } as React.CSSProperties}
                />
              </label>
              <Button type="submit" size="icon" disabled={busy || !text.trim()} aria-label="Send" className="size-11">
                {busy ? <Spinner /> : <ArrowUp className="size-4" strokeWidth={1.5} aria-hidden />}
              </Button>
              {dictation.supported && (
                <Button variant="secondary" onClick={startTalking} disabled={busy} className="h-11">
                  <Mic className="size-4" strokeWidth={1.5} aria-hidden /> <span className="hidden sm:inline">Start conversation</span>
                  <span className="sm:hidden">Talk</span>
                </Button>
              )}
            </form>
          )}
          {dictation.error && (
            <p role="alert" className="ui mt-2 text-[0.8125rem]">
              {dictation.error}
            </p>
          )}
          <div className="ui mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[0.8125rem] text-text-2">
            {canSpeak && (
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" className="size-3.5 accent-[var(--ink)]" checked={speakReplies} onChange={(e) => updateProfile((p) => ({ ...p, speakReplies: e.target.checked }))} />
                Read replies aloud
              </label>
            )}
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" className="size-3.5 accent-[var(--ink)]" checked={guide} onChange={(e) => setGuide(e.target.checked)} />
              Don&apos;t tell me, guide me with questions
            </label>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export default function TalkPage() {
  return (
    <Suspense fallback={null}>
      <TalkInner />
    </Suspense>
  );
}
