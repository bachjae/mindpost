"use client";
// Add: one box takes anything. Paste notes, type a topic, record a lecture, or add a file, a recording or a photo.
// Linkly works out what it was given, writes the study notes, and makes the cards and questions from them.
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Camera, Check, FileAudio, FileText, Layers, Mic, Paperclip, Sparkles, Square, TriangleAlert, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ArtImage } from "@/components/NotebookArt";
import { AiModeNote } from "@/components/AiModeNote";
import { useToast } from "@/components/Toast";
import { Button, Spinner } from "@/components/ui";
import { callAi, guideFor } from "@/lib/ai/client";
import { parseAnkiTxt, parseApkg } from "@/lib/import/anki";
import { detectSource, GUESS_LABEL, type SourceGuess } from "@/lib/import/detect";
import { readFileOnDevice } from "@/lib/import/read-file";
import { emptyNotebook, headingOf, sourceInfo, studyCards, type Flashcard } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import { cardsFromGuide, writeGuide } from "@/lib/studyGuide";
import type { Notebook, SourceKind } from "@/lib/types";
import { cn } from "@/lib/util";
import { isAudioFile } from "@/lib/voice/file";
import { transcribeRecording } from "@/lib/voice/recording";
import { dictationSupported, useDictation } from "@/lib/voice/useDictation";

const MIN_CHARS = 20;

const LEVELS = [
  { id: "intro", label: "Just starting" },
  { id: "course", label: "Class level" },
  { id: "deep", label: "Deep dive" },
] as const;
type Level = (typeof LEVELS)[number]["id"];

type Kind = Exclude<SourceGuess, "empty">;

/** Something added besides typing: where it came from, and how far along reading it is. */
interface Attachment {
  id: string;
  name: string;
  kind: SourceKind;
  status: "working" | "done" | "error";
  progress?: number;
  note?: string;
}

const KIND_ICON: Record<Kind, typeof Sparkles> = { topic: Sparkles, cards: Layers, transcript: Mic, notes: FileText };

async function downscaleToJpeg(file: File, maxSide = 1600): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("decode"));
      i.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    return dataUrl.slice(dataUrl.indexOf(",") + 1);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** What is being made right now, as a short list that ticks itself off. */
function Building({ steps, at, detail }: { steps: string[]; at: number; detail?: string }) {
  return (
    <div className="sheet mx-auto flex max-w-md flex-col gap-5 px-6 py-10" role="status" aria-live="polite">
      <h2 className="text-[1.375rem] leading-tight">{steps[Math.min(at, steps.length - 1)]}…</h2>
      <ol className="ui space-y-3 text-[1rem]">
        {steps.map((s, i) => (
          <li key={s} className={cn("flex items-center gap-3", i > at && "text-muted")}>
            <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-pill", i < at ? "bg-hl-green text-ink" : i === at ? "bg-ink text-on-primary" : "bg-surface-2")}>
              {i < at ? <Check className="size-4" strokeWidth={2.5} aria-hidden /> : i === at ? <Spinner className="size-3.5" /> : null}
            </span>
            <span className={cn(i === at && "font-medium")}>{s}</span>
          </li>
        ))}
      </ol>
      <p className="ui text-[0.875rem] text-text-2">{detail ?? "Usually under a minute. Slower with an AI model running on this device."} Keep this screen open.</p>
    </div>
  );
}

function Composer() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const { saveNotebook, profile } = useLinkly();

  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [level, setLevel] = useState<Level>("course");
  const [forced, setForced] = useState<Kind | null>(params.get("tab") === "topic" ? "topic" : null);
  const [files, setFiles] = useState<Attachment[]>([]);
  const [deck, setDeck] = useState<{ cards: Flashcard[]; title: string; kind: "anki" | "quizlet" } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [build, setBuild] = useState<{ steps: string[]; at: number; detail?: string } | null>(null);

  const append = useCallback((t: string) => setText((cur) => (cur.trim() ? `${cur.trimEnd()}\n\n${t.trim()}` : t.trim())), []);
  const patch = useCallback((id: string, v: Partial<Attachment>) => setFiles((f) => f.map((x) => (x.id === id ? { ...x, ...v } : x))), []);

  // ---------- recording ----------
  const [canRecord, setCanRecord] = useState(false);
  const [interim, setInterim] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [spoken, setSpoken] = useState(false);
  const dictation = useDictation({
    mode: "continuous",
    onInterim: setInterim,
    onText: (t) => {
      setSpoken(true);
      // Speech runs on as one passage: sentences join with a space, not a new paragraph.
      setText((cur) => (cur.trim() ? `${cur.trimEnd()} ${t.trim()}` : t.trim()));
    },
  });
  const recording = dictation.status === "listening";
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection must run after mount
    setCanRecord(dictationSupported());
  }, []);
  useEffect(() => {
    if (!recording) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the clock restarts with each recording
    setSeconds(0);
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    // Keep the screen on while a lecture is being recorded.
    let lock: { release: () => Promise<void> } | undefined;
    void (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock
      ?.request("screen")
      .then((l) => (lock = l))
      .catch(() => {});
    return () => {
      clearInterval(t);
      void lock?.release().catch(() => {});
    };
  }, [recording]);

  // ---------- files, recordings, photos ----------
  const busy = files.some((f) => f.status === "working");
  const addFile = useCallback(
    async (file: File) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const start = (kind: SourceKind, note: string) => setFiles((f) => [...f, { id, name: file.name, kind, status: "working", note }]);
      const fail = (e: unknown, fallback: string) => patch(id, { status: "error", note: e instanceof Error && e.message ? e.message : fallback });
      try {
        if (/\.apkg$/i.test(file.name)) {
          start("anki", "Reading the deck");
          const r = await parseApkg(await file.arrayBuffer());
          if (r.cards.length < 2) throw new Error("No cards found in that deck.");
          setDeck({ cards: r.cards, title: r.title || file.name.replace(/\.[^.]+$/, ""), kind: "anki" });
          patch(id, { status: "done", note: `${r.cards.length} cards` });
        } else if (isAudioFile(file)) {
          start("audio", "Getting ready to listen");
          const heard = await transcribeRecording(file, profile.speechModel, (done, note) => patch(id, { progress: done ?? undefined, note }));
          if (!heard.trim()) throw new Error("No speech was heard in this recording.");
          append(heard);
          patch(id, { status: "done", progress: 1, note: `${heard.split(/\s+/).length.toLocaleString()} words` });
        } else if (file.type.startsWith("image/")) {
          start("image", "Reading the photo");
          const b64 = await downscaleToJpeg(file).catch(() => {
            throw new Error("That image couldn't be opened. Try a JPG or PNG.");
          });
          // The AI reads handwriting best; without it (no key, offline), the device reads the print itself.
          let t = "";
          try {
            t = (await callAi("transcribe", { mimeType: "image/jpeg", dataBase64: b64 })).text.trim();
          } catch {
            const { readPhotoOnDevice } = await import("@/lib/import/ocr");
            t = (await readPhotoOnDevice(b64)).trim();
          }
          if (!t) throw new Error("No writing found in this photo. Try better light.");
          append(t);
          patch(id, { status: "done", note: `${t.split(/\s+/).length.toLocaleString()} words` });
        } else if (/\.(pdf|pptx|docx|txt|md)$/i.test(file.name)) {
          start(/\.pptx$/i.test(file.name) ? "slides" : /\.pdf$/i.test(file.name) ? "pdf" : "text", "Reading the file");
          const data = await readFileOnDevice(file);
          if (!data.text.trim()) throw new Error("No text could be read from that file.");
          // A plain-text flashcard export reads as cards when pasted; so does the file.
          const cards = /\.txt$/i.test(file.name) ? parseAnkiTxt(data.text) : [];
          if (cards.length >= 2 && detectSource(data.text).kind === "cards") setDeck({ cards, title: file.name.replace(/\.[^.]+$/, ""), kind: "anki" });
          else append(data.text);
          patch(id, { kind: data.kind, status: "done", note: `${data.text.split(/\s+/).length.toLocaleString()} words` });
        } else {
          start("text", "");
          throw new Error("That kind of file isn't supported. Try a PDF, PowerPoint, Word file, a recording or a photo.");
        }
      } catch (e) {
        fail(e, "That file couldn't be read.");
      }
    },
    [append, patch, profile.speechModel],
  );
  const addFiles = (list: FileList | null) => {
    if (!list) return;
    setError(null);
    for (const f of Array.from(list)) void addFile(f);
  };

  // ---------- what is it? ----------
  const found = useMemo(() => detectSource(text), [text]);
  const hasSpeech = files.some((f) => f.kind === "audio" && f.status === "done") || spoken;
  const hasSlides = files.some((f) => (f.kind === "slides" || f.kind === "pdf") && f.status === "done");
  const guess: Kind | null = deck ? "cards" : found.kind === "empty" ? null : found.kind === "cards" ? "cards" : hasSpeech && found.kind !== "topic" ? "transcript" : found.kind;
  // A flashcard deck can't be read as anything else; other guesses can be overruled.
  const kind: Kind | null = guess === "cards" ? "cards" : guess ? (forced ?? guess) : forced === "topic" && text.trim() ? "topic" : guess;
  const cards = deck?.cards ?? found.cards;
  const valid =
    !busy &&
    !recording &&
    (kind === "cards" ? cards.length >= 2 : kind === "topic" ? text.trim().length >= 3 && text.trim().length <= 500 : kind !== null && text.trim().length >= MIN_CHARS);

  // ---------- make it ----------
  const make = async () => {
    if (!valid || build || !kind) return;
    setError(null);
    const source = text.trim();
    const steps = kind === "cards" ? ["Reading your cards"] : kind === "topic" ? ["Researching the topic", "Writing your notes", "Making flashcards"] : [kind === "transcript" ? "Listening back through it" : "Reading your notes", "Writing your study notes", "Making flashcards"];
    setBuild({ steps, at: 0 });
    try {
      let nb: Notebook;
      if (kind === "cards") {
        const clean = cards.filter((c) => c.term.trim() && c.definition.trim());
        const deckTitle = title.trim() || deck?.title || "Flashcards";
        nb = emptyNotebook(deckTitle);
        nb.notes = clean.map((c) => `${c.term.trim()}: ${c.definition.trim()}`).join("\n");
        nb.sources = [sourceInfo(deck?.kind ?? "quizlet", deckTitle, nb.notes)];
        // The deck reads as a page of key terms; its cards are the flashcards as they are.
        nb.guide = writeGuide({ short: "", sections: [], terms: clean.slice(0, 200).map((c) => ({ term: c.term.trim(), def: c.definition.trim() })), checks: [] });
        nb.flashcards = studyCards(clean.map((c) => ({ front: c.term, back: c.definition })), 500);
        nb.pending = ["quiz", "maps"];
      } else {
        let out: { title: string; subject: string; guide: string };
        if (kind === "topic") {
          setBuild({ steps, at: 1 });
          const set = await callAi("generate", { topic: source, level });
          out = { title: set.title, subject: set.subject, guide: set.notes.trim() };
        } else {
          const aiKind = kind === "transcript" ? "transcript" : hasSlides ? "slides" : "notes";
          out = await guideFor(source, aiKind, title.trim() || headingOf(source), (done, total) =>
            setBuild({ steps, at: 1, detail: total > 1 ? `Long ${kind === "transcript" ? "recordings" : "notes"} are written up in parts: part ${Math.min(done + 1, total)} of ${total}.` : undefined }),
          );
        }
        if (out.guide.trim().length < MIN_CHARS) throw new Error("Couldn't write notes from that. Try adding a bit more detail.");
        setBuild({ steps, at: 2 });
        nb = emptyNotebook(title.trim() || (kind === "topic" ? "" : headingOf(source)) || out.title || source.slice(0, 60));
        nb.subject = out.subject || undefined;
        nb.guide = out.guide;
        // "notes" keeps what came in, word for word (for a topic there is no source: the notes are it).
        nb.notes = kind === "topic" ? out.guide : source;
        const done = files.filter((f) => f.status === "done");
        nb.sources =
          kind === "topic"
            ? [sourceInfo("topic", `AI study set: ${source.slice(0, 80)}`, out.guide)]
            : done.length
              ? done.map((f) => sourceInfo(f.kind, f.name, ""))
              : [sourceInfo(spoken ? "speech" : "text", spoken ? "Recorded" : "Typed notes", source)];
        // The key terms and check questions are flashcards already; more cards, a quiz and the diagrams follow in the background.
        nb.flashcards = studyCards(cardsFromGuide(out.guide), 80);
        nb.pending = ["cards", "quiz", "maps"];
      }
      saveNotebook(nb);
      router.push(`/nb/${nb.id}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Something went wrong. Please try again.";
      setError(msg);
      toast(msg, "bad");
      setBuild(null);
    }
  };

  if (build) return <Building {...build} />;

  const KindIcon = kind ? KIND_ICON[kind] : null;
  const words = found.words;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        addFiles(e.dataTransfer.files);
      }}
    >
      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[2rem] sm:text-[2.75rem]">What are you studying?</h1>
          <p className="mt-2 max-w-xl text-[1.0625rem] text-text-2">Paste notes, name a topic, or record the lecture. Linkly writes clear study notes from it, then flashcards and a quiz.</p>
        </div>
        <ArtImage art="books" className="hidden size-28 shrink-0 sm:block" />
      </header>

      <div className={cn("sheet relative transition-shadow", dragging && "ring-4 ring-nb-5")}>
        <label htmlFor="source" className="sr-only">
          Your notes
        </label>
        <textarea
          id="source"
          value={interim && recording ? `${text}${text ? " " : ""}${interim === "…" ? "" : interim}` : text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          readOnly={recording}
          placeholder={recording ? "Listening… your words appear here." : "Paste or type your notes, or just a topic like “How do vaccines work?”"}
          className="read block min-h-48 w-full resize-none rounded-card bg-transparent px-5 pb-3 pt-5 text-[1.0625rem] leading-relaxed text-text placeholder:text-muted focus:outline-none! sm:min-h-60 sm:px-6"
          style={{ fieldSizing: "content", maxHeight: "60vh" } as React.CSSProperties}
        />

        {recording || dictation.status === "transcribing" ? (
          <div className="ui flex items-center gap-3 border-t border-border px-4 py-3 sm:px-5" role="status">
            <span aria-hidden className="flex h-6 items-end gap-[3px]">
              {[0.55, 1, 0.75, 0.9, 0.6].map((k, i) => (
                <span key={i} className="w-1 rounded-pill bg-bad transition-[height] duration-100" style={{ height: `${Math.max(18, Math.min(100, dictation.level * 100 * k + 18))}%` }} />
              ))}
            </span>
            <span className="min-w-0 flex-1 text-[0.9375rem]">
              <span className="font-medium tabular-nums">{recording ? clock(seconds) : "Finishing"}</span>
              <span className="ml-2 text-text-2">
                {dictation.loading !== null && dictation.loading < 1 ? `Getting the speech model, ${Math.round(dictation.loading * 100)}% (first time only)` : dictation.writing || !recording ? "Writing it down…" : "Recording on this device"}
              </span>
            </span>
            {recording && (
              <Button size="sm" onClick={dictation.stop}>
                <Square className="size-3 fill-current" aria-hidden /> Stop
              </Button>
            )}
          </div>
        ) : (
          <div className="ui flex flex-wrap items-center gap-2 border-t border-border px-3 py-3 sm:px-4">
            {canRecord && (
              <button type="button" onClick={dictation.start} className="flex h-11 items-center gap-2 rounded-pill bg-nb-3 px-4 text-[0.9375rem] font-semibold text-ink transition-transform hover:-translate-y-0.5 active:scale-[0.98]">
                <Mic className="size-[1.125rem]" strokeWidth={2.25} aria-hidden /> Record
              </button>
            )}
            <label className="flex h-11 cursor-pointer items-center gap-2 rounded-pill bg-nb-1 px-4 text-[0.9375rem] font-semibold text-ink transition-transform hover:-translate-y-0.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-pick">
              <Paperclip className="size-[1.125rem]" strokeWidth={1.75} aria-hidden /> File
              <input
                type="file"
                multiple
                accept=".pdf,.pptx,.docx,.txt,.md,.apkg,audio/*,video/mp4,video/quicktime,.mp3,.m4a,.wav,.ogg,.webm,.aac,.flac"
                className="sr-only"
                aria-label="Add a file or recording"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            <label className="flex h-11 cursor-pointer items-center gap-2 rounded-pill bg-nb-2 px-4 text-[0.9375rem] font-semibold text-ink transition-transform hover:-translate-y-0.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-pick">
              <Camera className="size-[1.125rem]" strokeWidth={1.75} aria-hidden /> Photo
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                aria-label="Add photos of notes"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            {words > 0 && <span className="ml-auto pr-1 text-[0.8125rem] tabular-nums text-text-2">{words.toLocaleString()} words</span>}
          </div>
        )}
      </div>

      {dictation.error && <p className="ui mt-2 px-1 text-[0.875rem] text-bad">{dictation.error}</p>}

      {files.length > 0 && (
        <ul className="ui mt-3 flex flex-wrap gap-2" aria-label="Added">
          {files.map((f) => (
            <li key={f.id} className={cn("relative flex max-w-full items-center gap-2 overflow-hidden rounded-pill py-1.5 pl-3 pr-1.5 text-[0.8125rem]", f.status === "error" ? "bg-bad-soft text-bad" : "bg-surface")}>
              {f.status === "working" && f.progress !== undefined && <span aria-hidden className="absolute inset-y-0 left-0 bg-hl-yellow transition-[width]" style={{ width: `${Math.round(f.progress * 100)}%` }} />}
              <span className="relative flex min-w-0 items-center gap-2">
                {f.status === "working" ? <Spinner className="size-3.5 shrink-0" /> : f.status === "error" ? <TriangleAlert className="size-4 shrink-0" aria-hidden /> : f.kind === "audio" ? <FileAudio className="size-4 shrink-0" aria-hidden /> : <FileText className="size-4 shrink-0" aria-hidden />}
                <span className="truncate font-medium">{f.name}</span>
                {f.note && <span className={cn("shrink-0", f.status !== "error" && "text-text-2")}>{f.note}</span>}
              </span>
              {f.status !== "working" && (
                <button
                  type="button"
                  aria-label={`Remove ${f.name}`}
                  onClick={() => {
                    setFiles((x) => x.filter((y) => y.id !== f.id));
                    if (f.kind === "anki") setDeck(null);
                  }}
                  className="relative flex size-7 shrink-0 items-center justify-center rounded-pill hover:bg-surface-2"
                >
                  <X className="size-4" aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {kind && KindIcon && (
        <section aria-label="What this is" className="mt-4 space-y-3 px-1">
          <p className="ui flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.9375rem]" role="status" data-testid="detected">
            <KindIcon className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />
            <span>
              Looks like <span className="hl font-medium">{kind === "cards" ? `${cards.length.toLocaleString()} flashcards` : GUESS_LABEL[kind].toLowerCase()}</span>
            </span>
            {kind !== "cards" &&
              (["notes", "transcript", "topic"] as const)
                .filter((k) => k !== kind && (k !== "topic" || text.trim().length <= 500))
                .map((k) => (
                  <button key={k} type="button" onClick={() => setForced(k)} className="text-text-2 underline decoration-border-strong underline-offset-4 hover:text-text">
                    {k === "notes" ? "it's notes" : k === "transcript" ? "it's a recording" : "it's a topic"}
                  </button>
                ))}
          </p>
          {kind === "topic" && (
            <fieldset>
              <legend className="ui mb-1.5 text-[0.875rem] font-medium">How deep?</legend>
              <div className="flex flex-wrap gap-2">
                {LEVELS.map((l) => (
                  <button key={l.id} type="button" aria-pressed={level === l.id} onClick={() => setLevel(l.id)} className={cn("ui h-10 rounded-pill px-4 text-[0.875rem] font-medium transition-colors", level === l.id ? "bg-ink text-on-primary" : "bg-surface text-text-2 hover:text-text")}>
                    {l.label}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {kind === "cards" && (
            <ul className="sheet divide-y divide-border px-4 text-[0.9375rem]">
              {cards.slice(0, 4).map((c, i) => (
                <li key={i} className="grid gap-0.5 py-2.5 sm:grid-cols-[1fr_2fr] sm:gap-4">
                  <span className="font-medium">{c.term}</span>
                  <span className="text-text-2">{c.definition.length > 140 ? `${c.definition.slice(0, 140)}…` : c.definition}</span>
                </li>
              ))}
              {cards.length > 4 && <li className="ui py-2 text-[0.8125rem] text-muted">and {(cards.length - 4).toLocaleString()} more</li>}
            </ul>
          )}
          {kind === "topic" && <p className="ui text-[0.8125rem] text-text-2">The AI writes these notes from what it knows. It can make mistakes, so check key facts against your class materials.</p>}
        </section>
      )}

      <AiModeNote className="mt-4" />

      {error && (
        <p role="alert" className="ui mt-4 flex items-start gap-2 rounded-2xl bg-bad-soft p-3 text-[0.9375rem] font-medium text-bad">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{error}</span>
        </p>
      )}

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Title</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            placeholder="Name it (optional)"
            className="ui h-12 w-full rounded-pill border border-border bg-surface px-5 text-base placeholder:text-muted focus:border-ink focus:outline-none"
          />
        </label>
        <Button size="lg" onClick={() => void make()} disabled={!valid} className="w-full sm:w-auto">
          {kind === "cards" ? `Import ${cards.length} cards` : kind === "topic" ? "Write my notes" : "Make my notes"}
        </Button>
      </div>

      <p className="ui mt-5 px-1 text-[0.8125rem] text-muted">Files and recordings are turned into text on this device; they aren&apos;t uploaded.</p>
    </div>
  );
}

export default function NewPage() {
  return (
    <AppShell>
      <div className="mx-auto w-full max-w-3xl">
        <Suspense
          fallback={
            <div className="flex h-48 items-center justify-center">
              <Spinner />
            </div>
          }
        >
          <Composer />
        </Suspense>
      </div>
    </AppShell>
  );
}
