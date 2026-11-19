"use client";
import { useRouteParams } from "@/lib/route-params";
// Talk: ask the tutor about your notes, by typing or out loud. In conversation mode it listens,
// answers aloud, and listens again, hands-free.
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUp, Mic, Square, Trash2, Volume2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AiModeNote } from "@/components/AiModeNote";
import { NotebookHeader, NotebookMissing } from "@/components/NotebookHeader";
import { SaveToMap } from "@/components/ask/SaveToMap";
import { useToast } from "@/components/Toast";
import { Button, IconTile, Spinner } from "@/components/ui";
import { callAi, notesContext } from "@/lib/ai/client";
import { layoutConcepts } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import type { ChatMessage } from "@/lib/types";
import { speak, speakSupported, stopSpeaking } from "@/lib/voice/speak";
import { useDictation } from "@/lib/voice/useDictation";
import { cn, isLowEffort, uid } from "@/lib/util";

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
  // Guide me: the question being worked towards, kept across turns until it's answered.
  const [goal, setGoal] = useState("");
  const [talking, setTalking] = useState(false); // conversation mode
  const [speaking, setSpeaking] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const live = useRef({ messages, talking, busy, attempts, guide, goal });
  useEffect(() => {
    live.current = { messages, talking, busy, attempts, guide, goal };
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
      const working = isGuide ? live.current.goal : "";
      try {
        const out = await callAi("chat", {
          notes: notesContext(cur.notes, [q, ...next.slice(-4).map((m) => m.text)]),
          messages: next.slice(-20).map((m) => ({ role: m.role, text: m.text.slice(0, 4000) })),
          realAttempts: tries,
          allowReveal: !isGuide || tries >= 2,
          mode: isGuide ? "guide" : "explain",
          spoken: spoken || live.current.talking,
          goal: (isGuide ? working || q : "").slice(0, 2000),
        });
        const done = out.kind === "reveal" || out.kind === "praise";
        setAttempts(done ? 0 : tries + (out.countsAsAttempt && !isLowEffort(q) ? 1 : 0));
        // A new question starts a new goal; reaching or being shown the answer ends it.
        if (isGuide) setGoal(done ? "" : working || q);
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
        // Nothing was answered: take the question back off the screen and put it in the box, ready to send again.
        setMessages(next.slice(0, -1));
        setText((t) => t || q);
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

  const clear = () => {
    stopTalking();
    setMessages([]);
    setAttempts(0);
    setGoal("");
    setError(null);
    updateNotebook(nb.id, (n) => ({ ...n, talk: [] }));
  };

  return (
    <AppShell>
      <NotebookHeader
        nb={nb}
        aside={
          messages.length > 0 ? (
            <button type="button" onClick={clear} aria-label="Clear conversation" title="Clear conversation" className="flex size-12 shrink-0 items-center justify-center rounded-full bg-surface text-text hover:bg-surface-2">
              <Trash2 className="size-5" strokeWidth={1.5} aria-hidden />
            </button>
          ) : null
        }
      />
      <div className="flex min-h-[50dvh] flex-col">
        <div role="log" aria-live="polite" aria-label="Conversation" className="flex-1 space-y-3 pb-6">
          {messages.length === 0 && (
            <div className="space-y-4 pt-2">
              <div className="flex flex-col items-center gap-3 py-4 text-center">
                <span className="relative flex size-24 items-center justify-center">
                  <span className="absolute inset-0 rounded-full bg-surface" aria-hidden />
                  <IconTile ink className="relative size-14 rounded-full [&>svg]:size-6">
                    <Mic strokeWidth={2} />
                  </IconTile>
                </span>
                <h2 className="text-[1.75rem]">
                  <span className="text-muted">Ask</span> anything
                </h2>
                <p className="ui text-[0.875rem] text-text-2">Tap the mic and talk, or type. Answers come from your notes.</p>
              </div>
              <ul className="space-y-2">
                {starters.map((s) => (
                  <li key={s}>
                    <button type="button" onClick={() => void send(s)} className="ui press group flex min-h-14 w-full items-center gap-3 rounded-[22px] bg-surface py-2.5 pl-5 pr-2.5 text-left text-[0.9375rem] font-medium">
                      <span className="min-w-0 flex-1">{s}</span>
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-2 group-hover:bg-ink group-hover:text-on-primary"><ArrowUp className="size-4 rotate-45" aria-hidden /></span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {messages.map((m, i) =>
            m.role === "student" ? (
              <div key={i} data-role="student" className="flex justify-end">
                <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-ink px-4 py-3 text-[0.9375rem] text-on-primary">{m.text}</p>
              </div>
            ) : (
              <div key={i} data-role="lin" className="max-w-[92%]">
                <div className="rounded-[22px] rounded-bl-md bg-surface px-4 py-3">
                  <p className="read whitespace-pre-wrap text-base">{m.text}</p>
                  {m.outsideNotes && <p className="ui mt-2 text-[0.75rem] font-medium text-text-2">Beyond your notes: double-check this.</p>}
                  {!!m.sources?.length && (
                    <details className="ui mt-2 text-[0.75rem] text-text-2">
                      <summary className="cursor-pointer font-semibold hover:text-text">From your notes ({m.sources.length})</summary>
                      <ul className="read mt-1.5 space-y-1 text-[0.8125rem] italic">
                        {m.sources.map((s, k) => (
                          <li key={k}>“{s}”</li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
                {canSpeak && (
                  <button type="button" className="ui mt-1 inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] font-semibold text-text-2 hover:bg-surface-2 hover:text-text" onClick={() => void speak(m.text)} aria-label="Read this reply aloud">
                    <Volume2 className="size-4" strokeWidth={1.5} aria-hidden /> Listen
                  </button>
                )}
                {m.saveable && <SaveToMap maps={nb.maps} saveable={m.saveable} onSave={(mapId) => save(mapId, m.saveable!)} />}
              </div>
            ),
          )}
          {busy && (
            <div className="flex w-fit items-center gap-1.5 rounded-2xl rounded-bl-md border border-ink bg-surface px-4 py-3.5" aria-label="Thinking">
              {[0, 1, 2].map((k) => (
                <span key={k} className="size-1.5 animate-blink rounded-full bg-ink" style={{ animationDelay: `${k * 180}ms` }} />
              ))}
            </div>
          )}
          {error && (
            <p role="alert" className="ui rounded-xl border border-dashed border-ink p-3 text-[0.875rem]">
              {error}
            </p>
          )}
          {/* Scrolled to after each message: the margin keeps the newest reply above the input bar. */}
          <div ref={endRef} className="scroll-mb-80 sm:scroll-mb-56" />
        </div>

        <div className="sticky bottom-16 z-20 -mx-4 border-t border-border bg-bg px-4 pb-3 pt-3 sm:bottom-0 sm:-mx-6 sm:px-6">
          {talking ? (
            <div className="flex items-center gap-3">
              <span role="status" className="ui flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-ink px-4 py-3 text-[0.9375rem] font-semibold">
                {busy || dictation.status === "transcribing" ? (
                  <Spinner />
                ) : (
                  <span aria-hidden className="flex h-5 items-center gap-[3px]">
                    {[0.5, 1, 0.7, 0.9, 0.6].map((k, i) => (
                      <span key={i} className="w-[3px] rounded-full bg-ink transition-[height]" style={{ height: `${dictation.status === "listening" ? Math.max(18, Math.min(100, dictation.level * 100 * k + 18)) : 18}%` }} />
                    ))}
                  </span>
                )}
                <span className="min-w-0 truncate">{downloading ? `Getting speech model ${Math.round((dictation.loading ?? 0) * 100)}%` : (state ?? "Tap the mic to speak")}</span>
              </span>
              {dictation.status === "idle" && !busy && !speaking && (
                <Button size="icon" variant="secondary" onClick={listen} aria-label="Speak" className="size-14 rounded-full">
                  <Mic className="size-6" strokeWidth={1.75} aria-hidden />
                </Button>
              )}
              <Button size="icon" onClick={stopTalking} aria-label="End conversation" className="size-14 rounded-full">
                <Square className="size-4 fill-current" aria-hidden />
              </Button>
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
                  className="block max-h-36 min-h-14 w-full resize-none rounded-2xl border border-ink/40 bg-surface px-4 py-3.5 text-base leading-normal placeholder:text-muted focus:border-ink focus:outline-none"
                  style={{ fieldSizing: "content" } as React.CSSProperties}
                />
              </label>
              {text.trim() || !dictation.supported ? (
                <Button type="submit" size="icon" disabled={busy || !text.trim()} aria-label="Send" className="size-14 rounded-full">
                  {busy ? <Spinner /> : <ArrowUp className="size-6" strokeWidth={2} aria-hidden />}
                </Button>
              ) : (
                <Button size="icon" onClick={startTalking} disabled={busy} aria-label="Start conversation" title="Start a voice conversation" className="size-14 rounded-full">
                  <Mic className="size-6" strokeWidth={1.75} aria-hidden />
                </Button>
              )}
            </form>
          )}
          {dictation.error && (
            <p role="alert" className="ui mt-2 text-[0.8125rem]">
              {dictation.error}
            </p>
          )}
          <div className="ui mt-2.5 flex flex-wrap gap-2 text-[0.75rem]">
            {canSpeak && (
              <button type="button" role="switch" aria-checked={speakReplies} onClick={() => updateProfile((p) => ({ ...p, speakReplies: !speakReplies }))} className={cn("flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 font-semibold", speakReplies ? "border-ink bg-ink text-on-primary" : "border-ink/30 text-text-2")}>
                <Volume2 className="size-3.5" aria-hidden /> Read replies aloud
              </button>
            )}
            <button type="button" role="switch" aria-checked={guide} onClick={() => { setGuide((g) => !g); setGoal(""); setAttempts(0); }} className={cn("flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 font-semibold", guide ? "border-ink bg-ink text-on-primary" : "border-ink/30 text-text-2")}>
              Guide me, don&apos;t tell me
            </button>
          </div>
          <AiModeNote className="mt-2.5" />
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
