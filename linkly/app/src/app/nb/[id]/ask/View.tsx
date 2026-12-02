"use client";
import { useRouteParams } from "@/lib/route-params";
// Socratic Voice & Chat Tutor Studio: ask about your notes by typing or hands-free voice,
// with optional Socratic "Guide me" mode and grounded note citations.
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUp, ArrowUpRight, Compass, Mic, Sparkles, Square, Trash2, Volume2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AiModeNote } from "@/components/AiModeNote";
import { NotebookHeader, NotebookMissing } from "@/components/NotebookHeader";
import { SaveToMap } from "@/components/ask/SaveToMap";
import { useToast } from "@/components/Toast";
import { ArtImage } from "@/components/NotebookArt";
import { Spinner } from "@/components/ui";
import { callAi, notesContext } from "@/lib/ai/client";
import { layoutConcepts, studyText } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import type { ChatMessage } from "@/lib/types";
import { speak, speakSupported, stopSpeaking } from "@/lib/voice/speak";
import { useDictation } from "@/lib/voice/useDictation";
import { cn, hueOf, isLowEffort, uid } from "@/lib/util";

const KIND_BADGE: Record<NonNullable<ChatMessage["kind"]>, string> = {
  question: "Socratic prompt",
  hint: "Hint",
  check: "Understanding check",
  nudge: "Guidance",
  reveal: "Grounded answer",
  praise: "Spot on",
};

function TalkInner() {
  const { id } = useRouteParams();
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
  const [goal, setGoal] = useState("");
  const [talking, setTalking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const live = useRef({ messages, talking, busy, attempts, guide, goal });
  useEffect(() => {
    live.current = { messages, talking, busy, attempts, guide, goal };
  });
  const speakReplies = profile.speakReplies ?? true;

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
      const working = isGuide ? live.current.goal : "";
      try {
        const out = await callAi("chat", {
          notes: notesContext(studyText(cur), [q, ...next.slice(-4).map((m) => m.text)]),
          messages: next.slice(-20).map((m) => ({ role: m.role, text: m.text.slice(0, 4000) })),
          realAttempts: tries,
          allowReveal: !isGuide || tries >= 2,
          mode: isGuide ? "guide" : "explain",
          spoken: spoken || live.current.talking,
          goal: (isGuide ? working || q : "").slice(0, 2000),
        });
        const done = out.kind === "reveal" || out.kind === "praise";
        setAttempts(done ? 0 : tries + (out.countsAsAttempt && !isLowEffort(q) ? 1 : 0));
        if (isGuide) setGoal(done ? "" : working || q);
        const all: ChatMessage[] = [
          ...next,
          { role: "lin", text: out.message, kind: out.kind, sources: out.sources, outsideNotes: out.outsideNotes, saveable: out.saveable ?? undefined },
        ];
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
    const { x, y } = map.concepts.length
      ? { x: Math.max(...map.concepts.map((c) => c.x)) + 220, y: 40 + ((map.concepts.length * 90) % 360) }
      : layoutConcepts([{ label: s.label }])[0];
    updateNotebook(nb.id, (n) => ({
      ...n,
      maps: n.maps.map((m) => (m.id === mapId ? { ...m, concepts: [...m.concepts, { id: uid(8), label: s.label, description: s.description, x, y }] } : m)),
    }));
    toast(`Saved to ${map.title}`, "good");
  };

  const labels = nb.maps.flatMap((m) => m.concepts.map((c) => c.label));
  const starters = [
    labels.length >= 2 ? `How does ${labels[0]} relate to ${labels[1]}?` : "What are the main ideas in my notes?",
    nb.maps[0] ? `Explain ${nb.maps[0].title} simply` : null,
    labels.length >= 3 ? `What's the difference between ${labels[1]} and ${labels[2]}?` : null,
    "Quiz me on the hardest part",
  ].filter((x): x is string => !!x);

  const state =
    dictation.status === "listening"
      ? "Listening"
      : dictation.status === "transcribing"
        ? "Transcribing speech"
        : busy
          ? "Synthesising"
          : speaking
            ? "Speaking reply"
            : null;
  const downloading = dictation.loading !== null && dictation.loading < 1 && dictation.status !== "idle";

  const clear = () => {
    stopTalking();
    setMessages([]);
    setAttempts(0);
    updateNotebook(nb.id, (n) => ({ ...n, talk: [] }));
  };

  return (
    <AppShell>
      <NotebookHeader
        nb={nb}
        aside={
          messages.length > 0 ? (
            <button
              type="button"
              onClick={clear}
              aria-label="Clear conversation"
              title="Clear conversation"
              className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-text-2 transition-colors hover:border-border-strong hover:bg-surface-2 hover:text-text"
            >
              <Trash2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          ) : null
        }
      />

      <div className="flex min-h-[54dvh] max-w-3xl flex-col">
        <div role="log" aria-live="polite" aria-label="Conversation" className="flex-1 space-y-4 pb-6">
          {messages.length === 0 && (
            <div className="space-y-4 pt-1">
              <div className="card-hue flex flex-col items-center px-5 py-5 text-center sm:px-6 sm:py-8" data-hue={hueOf(nb.id)}>
                <div className="emblem-hue flex size-13 items-center justify-center rounded-2xl">
                  <ArtImage art="bubble" className="size-7" />
                </div>
                <h2 className="mt-4 text-[1.5rem] font-semibold leading-tight tracking-tight">Ask anything</h2>
                <p className="ui mt-1.5 max-w-md text-[0.875rem] leading-relaxed text-text-2">
                  Start a hands-free voice session or type a question below. Every answer cites passages from your own notes.
                </p>
              </div>
              <ul className="grid gap-2 sm:grid-cols-2">
                {starters.map((s) => (
                  <li key={s}>
                    <button
                      type="button"
                      onClick={() => void send(s)}
                      className="sheet group flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-[0.875rem] font-medium text-text transition-all hover:border-border-strong hover:bg-surface-2"
                    >
                      <span className="line-clamp-2 leading-snug">{s}</span>
                      <ArrowUpRight
                        className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {messages.map((m, i) =>
            m.role === "student" ? (
              <div key={i} data-role="student" className="flex justify-end">
                <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-accent px-4 py-3 text-[0.9375rem] font-medium leading-relaxed text-on-accent shadow-xs">
                  {m.text}
                </p>
              </div>
            ) : (
              <div key={i} data-role="lin" className="max-w-[94%] space-y-1.5">
                <div className="ui flex items-center gap-2 px-1 text-[0.75rem] text-text-2">
                  <span className="inline-flex items-center gap-1 font-semibold text-text">
                    <Sparkles className="size-3 text-accent" aria-hidden="true" />
                    Tutor
                  </span>
                  {m.kind && KIND_BADGE[m.kind] && (
                    <span className="mono rounded-md border border-border bg-surface-2 px-1.5 py-0.5 text-[0.6875rem] text-text-2">
                      {KIND_BADGE[m.kind]}
                    </span>
                  )}
                </div>
                <div className="sheet px-5 py-4">
                  <p className="read whitespace-pre-wrap text-[0.96875rem] leading-relaxed text-text">{m.text}</p>
                  {m.outsideNotes && (
                    <p className="ui mt-2.5 rounded-lg border border-[#f59e0b]/25 bg-[#f59e0b]/10 px-2.5 py-1.5 text-[0.75rem] font-medium text-warn">
                      Beyond your notes: double-check this.
                    </p>
                  )}
                  {!!m.sources?.length && (
                    <details className="ui mt-3 border-t border-border pt-2.5 text-[0.75rem] text-text-2">
                      <summary className="cursor-pointer font-medium transition-colors hover:text-text">
                        From your notes ({m.sources.length})
                      </summary>
                      <ul className="read mt-2 space-y-1.5 text-[0.8125rem] italic">
                        {m.sources.map((s, k) => (
                          <li key={k} className="border-l-2 border-accent/50 pl-3 text-text-2">
                            &ldquo;{s}&rdquo;
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 px-0.5">
                  {canSpeak && (
                    <button
                      type="button"
                      className="ui inline-flex h-8 items-center gap-1.5 rounded-lg border border-transparent px-2.5 text-[0.75rem] font-medium text-text-2 transition-colors hover:border-border hover:bg-surface hover:text-text"
                      onClick={() => void speak(m.text)}
                      aria-label="Read this reply aloud"
                    >
                      <Volume2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" /> Listen
                    </button>
                  )}
                </div>
                {m.saveable && <SaveToMap maps={nb.maps} saveable={m.saveable} onSave={(mapId) => save(mapId, m.saveable!)} />}
              </div>
            ),
          )}

          {busy && (
            <div className="sheet flex w-fit items-center gap-1.5 px-4 py-3.5" aria-label="Thinking">
              {[0, 1, 2].map((k) => (
                <span key={k} className="size-1.5 animate-blink rounded-pill bg-accent" style={{ animationDelay: `${k * 180}ms` }} />
              ))}
            </div>
          )}

          {error && (
            <p role="alert" className="ui rounded-xl border border-[#f43f5e]/35 bg-[#f43f5e]/10 p-3.5 text-[0.875rem] text-miss-text">
              {error}
            </p>
          )}
          <AiModeNote />
          <div ref={endRef} />
        </div>

        {/* Frosted-glass bottom composer & voice orb bar */}
        <div className="sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 -mx-2 pt-2 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-28 after:bg-bg after:content-[''] sm:bottom-3 sm:mx-0 sm:after:hidden">
          <div className="rounded-2xl border border-border bg-surface p-2.5 shadow-[var(--shadow-lift)]">
            {talking ? (
              <div className="flex items-center gap-2.5">
                <span
                  role="status"
                  className={cn(
                    "ui flex min-w-0 flex-1 items-center gap-3 rounded-xl border px-3.5 py-2.5 text-[0.875rem] font-medium",
                    dictation.status === "listening"
                      ? "border-[#10b981]/40 bg-[#10b981]/10 text-duo-text"
                      : "border-accent/40 bg-accent-soft text-text",
                  )}
                >
                  {busy || dictation.status === "transcribing" ? (
                    <Spinner className="text-accent" />
                  ) : (
                    <span aria-hidden="true" className="flex h-5 items-center gap-[3px]">
                      {[0.45, 1, 0.7, 0.95, 0.55].map((k, i) => (
                        <span
                          key={i}
                          className="w-[3px] rounded-pill bg-current transition-[height] duration-75"
                          style={{ height: `${dictation.status === "listening" ? Math.max(20, Math.min(100, dictation.level * 100 * k + 20)) : 22}%` }}
                        />
                      ))}
                    </span>
                  )}
                  <span className="min-w-0 truncate">
                    {downloading ? `Loading speech model ${Math.round((dictation.loading ?? 0) * 100)}%` : (state ?? "Tap mic to speak")}
                  </span>
                </span>
                {dictation.status === "idle" && !busy && !speaking && (
                  <button
                    type="button"
                    onClick={listen}
                    aria-label="Speak"
                    className="btn-soft flex size-11 shrink-0 items-center justify-center rounded-xl text-text"
                  >
                    <Mic className="size-5" strokeWidth={1.85} aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={stopTalking}
                  aria-label="End conversation"
                  className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#e11d48] text-white transition-all hover:brightness-105 active:scale-[0.97]"
                >
                  <Square className="size-3.5 fill-current" aria-hidden="true" />
                </button>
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
                    placeholder="Ask about your notes"
                    className="block max-h-36 min-h-11 w-full resize-none rounded-xl border border-transparent bg-transparent px-3 py-2.5 text-[0.9375rem] leading-normal text-text placeholder:text-muted focus:outline-none!"
                    style={{ fieldSizing: "content" } as React.CSSProperties}
                  />
                </label>
                {text.trim() || !dictation.supported ? (
                  <button
                    type="submit"
                    disabled={busy || !text.trim()}
                    aria-label="Send"
                    className="btn-accent flex size-11 shrink-0 items-center justify-center rounded-xl transition-all active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40"
                  >
                    {busy ? <Spinner /> : <ArrowUp className="size-5" strokeWidth={2.25} aria-hidden="true" />}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startTalking}
                    disabled={busy}
                    aria-label="Start conversation"
                    title="Start a hands-free voice conversation"
                    className="btn-accent relative flex size-11 shrink-0 items-center justify-center rounded-xl shadow-[0_0_20px_-2px_var(--accent-glow)] transition-all active:scale-[0.97] disabled:opacity-40"
                  >
                    <Mic className="size-5" strokeWidth={1.9} aria-hidden="true" />
                  </button>
                )}
              </form>
            )}

            {dictation.error && (
              <p role="alert" className="ui mt-2 px-2 text-[0.8125rem] text-miss-text">
                {dictation.error}
              </p>
            )}

            <div className="ui mt-2 flex items-center justify-between gap-2 border-t border-border/70 pt-2 text-[0.75rem]">
              <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
                {canSpeak && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={speakReplies}
                    onClick={() => updateProfile((p) => ({ ...p, speakReplies: !speakReplies }))}
                    className={cn(
                      "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 font-medium transition-colors",
                      speakReplies
                        ? "border-accent/40 bg-accent-soft text-accent"
                        : "border-border bg-surface/60 text-text-2 hover:text-text",
                    )}
                  >
                    <Volume2 className="size-3.5" aria-hidden="true" /> Read replies aloud
                  </button>
                )}
                <button
                  type="button"
                  role="switch"
                  aria-checked={guide}
                  onClick={() => {
                    setGuide((g) => !g);
                    setGoal("");
                    setAttempts(0);
                  }}
                  className={cn(
                    "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 font-medium transition-colors",
                    guide
                      ? "border-accent/40 bg-accent-soft text-accent"
                      : "border-border bg-surface/60 text-text-2 hover:text-text",
                  )}
                >
                  <Compass className="size-3.5" aria-hidden="true" /> Guide me, don&apos;t tell me
                </button>
              </div>
              <span aria-hidden="true" className="hidden shrink-0 items-center gap-1 pr-1 text-muted sm:inline-flex">
                <kbd className="kbd">↵</kbd> send
              </span>
            </div>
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
