"use client";
import { useRouteParams } from "@/lib/route-params";
// Talk: ask about your notes by typing or out loud, with sources from the notes themselves.
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUp, Square, Trash2, VolumeX } from "lucide-react";
import { Art3D } from "@/components/Art3D";
import { Mic, Volume2 } from "@/components/Icon3D";
import { AppShell } from "@/components/AppShell";
import { AiModeNote } from "@/components/AiModeNote";
import { NotebookHeader, NotebookMissing, quietButton } from "@/components/NotebookHeader";
import { RecapCard } from "@/components/ask/RecapCard";
import { SaveToMap } from "@/components/ask/SaveToMap";
import { useToast } from "@/components/Toast";
import { Spinner } from "@/components/ui";
import { callAi, notesContext } from "@/lib/ai/client";
import type { ChatMode } from "@/lib/ai/schemas";
import { addRecap, learnerFor, recapInput, styleFor, weakIdeas } from "@/lib/learner";
import { addStudyCards, layoutConcepts, studyText } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import { inSentence, type ChatMessage, type Recap, type Rephrase } from "@/lib/types";
import { speak, speakSupported, stopSpeaking } from "@/lib/voice/speak";
import { useDictation } from "@/lib/voice/useDictation";
import { cn, isLowEffort, uid } from "@/lib/util";

const MODES: { id: ChatMode; name: string; label: string; title: string; sub: string; placeholder: string }[] = [
  { id: "explain", name: "Explain", label: "Explain it to me", title: "Ask anything", sub: "Answers come from your own notes.", placeholder: "Ask Memo about your notes" },
  { id: "guide", name: "Guide", label: "Guide me, don't tell me", title: "Work it out", sub: "Hints and questions. The answer comes only when you need it.", placeholder: "Ask Memo about your notes" },
  { id: "drill", name: "Drill", label: "Drill me", title: "Test what you know", sub: "Questions that push back until you can say why.", placeholder: "Answer, or name a topic" },
  { id: "challenge", name: "Challenge", label: "Challenge me", title: "Defend it", sub: "Bring a claim or a plan. Every weak point gets a question.", placeholder: "State your claim or plan" },
];

const WAYS: { id: Rephrase; name: string; ask: string }[] = [
  { id: "simpler", name: "Simpler", ask: "Say that more simply." },
  { id: "compare", name: "A comparison", ask: "Compare it with something I know." },
  { id: "example", name: "An example", ask: "Give me an example." },
  { id: "steps", name: "Step by step", ask: "Take me through it step by step." },
];

/** Answers it takes before a talk is worth wrapping up. */
const WRAP_AFTER = 2;

interface SendOptions {
  spoken?: boolean;
  rephrase?: Rephrase;
  mode?: ChatMode;
}

/** A term set inside a sentence: "The mitochondrion" reads as "the mitochondrion" there. */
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
  const [mode, setMode] = useState<ChatMode>("explain");
  // Where this stretch of talk starts: changing the mode or wrapping up begins a new one.
  const [from, setFrom] = useState(0);
  const [ways, setWays] = useState(false);
  const [wrapping, setWrapping] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [goal, setGoal] = useState("");
  const [talking, setTalking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const live = useRef({ messages, talking, busy, attempts, mode, goal, from });
  useEffect(() => {
    live.current = { messages, talking, busy, attempts, mode, goal, from };
  });
  const speakReplies = profile.speakReplies ?? true;

  const restored = useRef(!!nb);
  useEffect(() => {
    if (restored.current || !nb) return;
    restored.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from the store
    if (nb.talk?.length) setMessages(nb.talk);
  }, [nb]);

  const pick = useCallback((m: ChatMode) => {
    if (m === live.current.mode) return;
    const at = live.current.messages.length;
    setMode(m);
    setGoal("");
    setAttempts(0);
    setFrom(at);
    setWays(false);
    live.current = { ...live.current, mode: m, goal: "", attempts: 0, from: at };
  }, []);

  const sendRef = useRef<(t: string, o?: SendOptions) => void>(() => {});
  const dictation = useDictation({ mode: "auto", onText: (t) => sendRef.current(t, { spoken: true }) });
  const listen = dictation.start;

  const send = useCallback(
    async (raw: string, { spoken = false, rephrase, mode: into }: SendOptions = {}) => {
      const q = raw.trim();
      const cur = getNotebook(id);
      if (!q || !cur || live.current.busy) return;
      if (into) pick(into);
      const next: ChatMessage[] = [...live.current.messages, { role: "student", text: q }];
      setMessages(next);
      setText("");
      setBusy(true);
      setError(null);
      setWays(false);
      stopSpeaking();
      const how = live.current.mode;
      const tries = live.current.attempts;
      // The question being worked on: theirs in Guide, none in the modes where the tutor asks.
      const working = how === "guide" ? live.current.goal || q : how === "explain" ? q : "";
      if (rephrase) updateProfile((p) => ({ ...p, asked: { ...p.asked, [rephrase]: (p.asked?.[rephrase] ?? 0) + 1 } }));
      const talk = (rephrase ? next.slice(-6) : next.slice(live.current.from)).filter((m) => !m.recap);
      try {
        const out = await callAi("chat", {
          notes: notesContext(studyText(cur), [q, ...next.slice(-4).map((m) => m.text)]),
          messages: talk.slice(-20).map((m) => ({ role: m.role, text: m.text.slice(0, 4000) })),
          realAttempts: tries,
          allowReveal: how === "explain" || tries >= 2,
          mode: how,
          spoken: spoken || live.current.talking,
          goal: working.slice(0, 2000),
          ...learnerFor(cur, profile),
          style: styleFor(profile),
          rephrase: rephrase ?? "",
        });
        // Another way of saying it changes nothing about where the student stands.
        if (!rephrase) {
          const done = out.kind === "reveal" || out.kind === "praise";
          setAttempts(done ? 0 : tries + (out.countsAsAttempt && !isLowEffort(q) ? 1 : 0));
          if (how === "guide") setGoal(done ? "" : working);
        }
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
    [getNotebook, id, listen, pick, profile, updateNotebook, updateProfile],
  );
  useEffect(() => {
    sendRef.current = (t, o) => void send(t, o);
  }, [send]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection must run after mount
    setCanSpeak(speakSupported());
    return () => stopSpeaking();
  }, []);

  const handed = useRef(false);
  useEffect(() => {
    const q = params.get("q");
    const m = MODES.find((x) => x.id === params.get("mode"))?.id;
    if ((!q && !m) || handed.current || !nb) return;
    handed.current = true;
    if (q) void send(m === "drill" ? `Drill me on ${q}` : q, { mode: m });
    else if (m) pick(m);
  }, [params, nb, send, pick]);

  // On arrival the page jumps straight to the newest message; after that it glides.
  const arrived = useRef(false);
  useEffect(() => {
    if (!messages.length) return;
    const behavior: ScrollBehavior = arrived.current ? "smooth" : "instant";
    arrived.current = true;
    // A takeaway card is read from its top; anything else ends in view above the composer.
    if (messages.at(-1)?.recap) document.querySelector("[data-recap=last]")?.scrollIntoView({ behavior, block: "start" });
    else endRef.current?.scrollIntoView({ behavior, block: "nearest" });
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
    updateNotebook(nb.id, (n) => ({
      ...n,
      maps: n.maps.map((m) => (m.id === mapId ? { ...m, concepts: [...m.concepts, { id: uid(8), label: s.label, description: s.description, x, y }] } : m)),
    }));
    toast(`Saved to ${map.title}`, "good");
  };

  /** The end of a talk: the card that stays in the notebook. */
  const wrapUp = async () => {
    const said = messages.slice(from).filter((m) => !m.recap);
    if (!said.length || busy || wrapping) return;
    setWrapping(true);
    setError(null);
    setWays(false);
    try {
      const out = await callAi(
        "recap",
        recapInput(
          nb,
          notesContext(
            studyText(nb),
            said.slice(-8).map((m) => m.text),
          ),
          said,
          profile,
        ),
      );
      const r: Recap = { ...out, at: new Date().toISOString(), from: "talk" };
      const all: ChatMessage[] = [...messages, { role: "lin", text: "", recap: r }];
      setMessages(all);
      setFrom(all.length);
      setGoal("");
      setAttempts(0);
      updateNotebook(nb.id, (n) => ({ ...addRecap(n, r), talk: all.slice(-40) }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't wrap that up. Please try again.");
    } finally {
      setWrapping(false);
    }
  };

  const keep = (r: Recap) => {
    const kept = { ...r, kept: true };
    const all = messages.map((m) => (m.recap?.at === r.at ? { ...m, recap: kept } : m));
    setMessages(all);
    updateNotebook(nb.id, (n) => ({ ...addStudyCards({ ...n, recaps: (n.recaps ?? []).map((x) => (x.at === r.at ? kept : x)) }, r.cards), talk: all.slice(-40) }));
    toast(r.cards.length === 1 ? "Card added." : `${r.cards.length} cards added.`, "good");
  };
  const carryOn = (next: string) => void send(next, { mode: /^drill/i.test(next) ? "drill" : undefined });

  const labels = nb.maps.flatMap((m) => m.concepts.map((c) => c.label));
  const notesText = studyText(nb);
  const now = MODES.find((m) => m.id === mode) ?? MODES[0];
  const weak = weakIdeas(nb, 2);
  // "Drill me on Evaporation" from an older recap reads as "Drill me on evaporation", like the other starters.
  const left = nb.recaps?.at(-1)?.next?.replace(/^(Drill me on )(.+)$/, (_, a: string, b: string) => a + inSentence(b, notesText));
  const stretch = messages.slice(from);
  const canWrap = stretch.filter((m) => m.role === "student").length >= WRAP_AFTER;
  const starters =
    mode === "challenge"
      ? []
      : mode === "drill"
        ? ["Start anywhere", ...weak.map((w) => `Drill me on ${inSentence(w, notesText)}`), ...(weak.length < 2 && nb.maps[0] ? [`Drill me on ${inSentence(nb.maps[0].title, notesText)}`] : [])]
        : [
            left ?? null,
            labels.length >= 2 ? `How do ${inSentence(labels[0], notesText)} and ${inSentence(labels[1], notesText)} connect?` : "What are the main ideas in my notes?",
            nb.maps[0] ? `Explain ${inSentence(nb.maps[0].title, notesText)} simply` : null,
            labels.length >= 3 ? `What’s the difference between ${inSentence(labels[1], notesText)} and ${inSentence(labels[2], notesText)}?` : null,
            "Quiz me on the hardest part",
          ].filter((x): x is string => !!x);

  const state = dictation.status === "listening" ? "Listening" : dictation.status === "transcribing" ? "Writing it down" : busy ? "Thinking" : speaking ? "Speaking" : null;
  const downloading = dictation.loading !== null && dictation.loading < 1 && dictation.status !== "idle";

  const clear = () => {
    stopTalking();
    setMessages([]);
    setAttempts(0);
    setGoal("");
    setFrom(0);
    updateNotebook(nb.id, (n) => ({ ...n, talk: [] }));
  };

  return (
    <AppShell>
      {/* As tall as the window leaves room for, so the composer rests at its foot: above the dock on a phone. */}
      <div className="-mb-7 flex min-h-[calc(100svh-10rem)] flex-col pb-[env(safe-area-inset-bottom)] sm:-mb-6 sm:min-h-[calc(100svh-5.75rem)] sm:pb-0 lg:min-h-[calc(100svh-3rem)]">
        <NotebookHeader
          nb={nb}
          practise={false}
          aside={
            messages.length > 0 ? (
              <button type="button" onClick={clear} aria-label="Clear conversation" title="Clear conversation" className={quietButton}>
                <Trash2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : null
          }
        />

        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col">
          <div role="log" aria-live="polite" aria-label="Conversation" className="flex flex-1 flex-col gap-4 pb-4">
            {messages.length === 0 ? (
              <div className="my-auto flex flex-col items-center text-center">
                <Art3D name="bubble" eager className="size-[clamp(3.5rem,100svh-40rem,8rem)] sm:size-[clamp(4rem,100svh-35rem,13rem)]" />
                <h2 className="serif mt-1 text-[1.875rem] sm:text-[2.5rem]">{now.title}</h2>
                <p className="mt-1 text-text-2">{now.sub}</p>
                <ul className="mt-4 flex max-w-2xl flex-wrap justify-center gap-2 sm:mt-5">
                  {starters.slice(0, 3).map((s, i) => (
                    <li key={s} className={i > 1 ? "hidden sm:block" : undefined}>
                      <button
                        type="button"
                        onClick={() => carryOn(s)}
                        className="frost min-h-11 rounded-[1.375rem] px-4 py-2 text-[0.875rem] leading-snug transition-transform hover:scale-[1.02] sm:text-[0.9375rem]"
                      >
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <AiModeNote className="text-center" about="answers quote your notes" />
            )}

            {messages.map((m, i) =>
              m.recap ? (
                <RecapCard key={i} last={i === messages.length - 1} recap={m.recap} onKeep={() => keep(m.recap!)} onNext={busy ? undefined : () => carryOn(m.recap!.next)} />
              ) : m.role === "student" ? (
                <div key={i} data-role="student" className="flex justify-end">
                  <p className="max-w-[85%] whitespace-pre-wrap rounded-[1.25rem] bg-primary px-5 py-3 text-[0.9375rem] leading-relaxed text-on-primary">{m.text}</p>
                </div>
              ) : (
                <div key={i} data-role="lin" className="max-w-[94%] space-y-1">
                  <div className="px-1">
                    <p className="read whitespace-pre-wrap text-[0.96875rem] leading-relaxed text-text">{m.text}</p>
                    {m.outsideNotes && <p className="mt-2 text-[0.8125rem] text-warn">This goes beyond your notes, so double-check it.</p>}
                    {!!m.sources?.length && (
                      <details className="mt-2 text-[0.8125rem] text-text-2">
                        <summary className="cursor-pointer font-medium transition-colors hover:text-text">From your notes ({m.sources.length})</summary>
                        <ul className="read mt-2 space-y-1.5 text-[0.8125rem] italic">
                          {m.sources.map((s, k) => (
                            <li key={k} className="border-l-2 border-border-strong pl-3 text-text-2">
                              &ldquo;{s}&rdquo;
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 px-0.5">
                    {canSpeak && (
                      <button
                        type="button"
                        className="inline-flex h-10 items-center gap-2 rounded-full px-1 text-[0.875rem] text-text-2 transition-colors hover:text-text"
                        onClick={() => void speak(m.text)}
                        aria-label="Read this reply aloud"
                      >
                        <Volume2 className="size-5" aria-hidden="true" /> Listen
                      </button>
                    )}
                    {i === messages.length - 1 && !busy && (
                      <button
                        type="button"
                        aria-expanded={ways}
                        onClick={() => setWays((w) => !w)}
                        className="inline-flex h-10 items-center rounded-full px-1 text-[0.875rem] text-text-2 transition-colors hover:text-text"
                      >
                        Say it another way
                      </button>
                    )}
                    {i === messages.length - 1 && !busy && canWrap && (
                      <button
                        type="button"
                        disabled={wrapping}
                        onClick={() => void wrapUp()}
                        className="inline-flex h-10 items-center gap-2 rounded-full px-1 text-[0.875rem] text-text-2 transition-colors hover:text-text"
                      >
                        {wrapping && <Spinner className="size-3.5" />} {wrapping ? "Wrapping up" : "Wrap up"}
                      </button>
                    )}
                  </div>
                  {ways && i === messages.length - 1 && !busy && (
                    <ul aria-label="Ways to say it" className="flex flex-wrap gap-2">
                      {WAYS.map((w) => (
                        <li key={w.id}>
                          <button
                            type="button"
                            onClick={() => void send(w.ask, { rephrase: w.id })}
                            className="h-10 rounded-full bg-[var(--track)] px-4 text-[0.875rem] transition-colors hover:bg-surface-3"
                          >
                            {w.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {m.saveable && <SaveToMap maps={nb.maps} saveable={m.saveable} onSave={(mapId) => save(mapId, m.saveable!)} />}
                </div>
              ),
            )}

            {busy && (
              <div className="flex w-fit items-center gap-1.5 px-1 py-3.5" aria-label="Thinking">
                {[0, 1, 2].map((k) => (
                  <span key={k} className="size-1.5 animate-blink rounded-pill bg-text-2" style={{ animationDelay: `${k * 180}ms` }} />
                ))}
              </div>
            )}

            {error && (
              <p role="alert" className="px-1 text-[0.9375rem] text-bad">
                {error}
              </p>
            )}
          </div>

          {/* Composer */}
          <div
            className={cn(
              "sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 -mx-2 sm:bottom-4 sm:mx-0",
              messages.length > 0 &&
                "after:pointer-events-none after:absolute after:-inset-x-4.5 after:top-full after:h-[calc(5.25rem+env(safe-area-inset-bottom))] after:bg-bg after:content-[''] sm:after:inset-x-0 sm:after:h-4",
            )}
          >
            <div className="frost dock rounded-[1.75rem] p-2.5 pb-1.5">
              {talking ? (
                <div className="flex items-center gap-2.5">
                  <span
                    role="status"
                    className={cn(
                      "flex min-w-0 flex-1 items-center gap-3 rounded-full px-4 py-2.5 text-[0.9375rem]",
                      dictation.status === "listening" ? "bg-good-soft text-good" : "bg-[var(--track)] text-text",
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
                    <span className="min-w-0 truncate">{downloading ? `Loading speech model ${Math.round((dictation.loading ?? 0) * 100)}%` : (state ?? "Tap mic to speak")}</span>
                  </span>
                  {dictation.status === "idle" && !busy && !speaking && (
                    <button type="button" onClick={listen} aria-label="Speak" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--track)]">
                      <Mic className="size-5" strokeWidth={1.85} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={stopTalking}
                    aria-label="End conversation"
                    className="flex size-11 shrink-0 items-center justify-center rounded-full bg-bad text-bg transition-all hover:brightness-105 active:scale-[0.97]"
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
                      placeholder={now.placeholder}
                      className="block max-h-36 min-h-11 w-full resize-none rounded-xl border border-transparent bg-transparent px-3 py-2.5 text-[0.9375rem] leading-normal text-text placeholder:text-muted focus:outline-none!"
                      style={{ fieldSizing: "content" } as React.CSSProperties}
                    />
                  </label>
                  {text.trim() || !dictation.supported ? (
                    <button
                      type="submit"
                      disabled={busy || !text.trim()}
                      aria-label="Send"
                      className="btn-accent flex size-11 shrink-0 items-center justify-center rounded-full transition-all active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40"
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
                      className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--deep)] transition-all active:scale-[0.97] disabled:opacity-40"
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

              <div className="flex items-center justify-between gap-1 px-1">
                <div role="radiogroup" aria-label="How Memo talks" className="flex min-w-0 gap-0.5 sm:gap-1.5">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      role="radio"
                      aria-checked={mode === m.id}
                      aria-label={m.label}
                      title={m.label}
                      disabled={busy}
                      onClick={() => pick(m.id)}
                      className={cn(
                        "h-10 rounded-full px-2.5 text-[0.875rem] transition-colors sm:px-3.5",
                        mode === m.id ? "bg-[var(--track)] font-semibold text-text" : "text-text-2 hover:text-text",
                      )}
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
                {canSpeak && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={speakReplies}
                    aria-label="Read replies aloud"
                    title={speakReplies ? "Replies are read aloud when you talk" : "Replies are silent"}
                    onClick={() => updateProfile((p) => ({ ...p, speakReplies: !speakReplies }))}
                    className="flex size-10 shrink-0 items-center justify-center rounded-full text-text-2 transition-colors hover:bg-[var(--track)] hover:text-text"
                  >
                    {speakReplies ? <Volume2 className="size-5" aria-hidden="true" /> : <VolumeX className="size-4" strokeWidth={1.75} aria-hidden="true" />}
                  </button>
                )}
              </div>
            </div>
          </div>
          {messages.length === 0 && (
            <div className="min-h-5 pt-2.5">
              <AiModeNote className="text-center" about="answers quote your notes" />
            </div>
          )}
          <div ref={endRef} className="scroll-mb-[calc(5.25rem+env(safe-area-inset-bottom))] sm:scroll-mb-4" />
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
