"use client";
// Flagship AI Note Composer (/new): unified Raycast/Linear input studio.
// Paste notes, type a topic, dictate live, or drop PDFs, slides, audio recordings, photos, or Anki decks.
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Check, Square, TriangleAlert, UploadCloud, X } from "lucide-react";
import { FileAudio, FileText, Layers, Lock, Mic, Sparkles, type FeatureIcon } from "@/components/Icon3D";
import { AppShell } from "@/components/AppShell";
import { Art3D } from "@/components/Art3D";
import { AiModeNote } from "@/components/AiModeNote";
import { Icon3D } from "@/components/Icon3D";
import { useToast } from "@/components/Toast";
import { Button, Spinner } from "@/components/ui";
import { callAi, guideFor } from "@/lib/ai/client";
import { parseAnkiTxt, parseApkg } from "@/lib/import/anki";
import { detectSource, GUESS_LABEL, type SourceGuess } from "@/lib/import/detect";
import { cleanTranscript, readYoutube, youtubeId, youtubeTitle } from "@/lib/import/youtube";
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

const KIND_ICON: Record<Kind, FeatureIcon> = {
  topic: Sparkles,
  cards: Layers,
  transcript: Mic,
  notes: FileText,
};

const KIND_BADGE: Record<Kind, string> = {
  notes: "Notes",
  topic: "Topic",
  transcript: "Transcript",
  cards: "Cards",
};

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

/** High-craft synthesis step-progress card shown while building the study guide & flashcards. */
function Building({ steps, at, detail }: { steps: string[]; at: number; detail?: string }) {
  const activeStep = Math.min(at, steps.length - 1);
  const pct = Math.round(((activeStep + 0.5) / steps.length) * 100);
  return (
    <div
      data-hue="5"
      className="card-hue relative mx-auto my-8 flex max-w-lg flex-col gap-6 overflow-hidden p-6 sm:p-8"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="ui inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2.5 py-1 text-[0.6875rem] font-semibold tracking-[0.06em] text-[var(--accent-text,var(--text))] uppercase">
          <Sparkles className="size-3.5" aria-hidden /> Synthesizing Notebook
        </span>
        <span className="mono text-[0.75rem] font-medium text-muted">
          {activeStep + 1} / {steps.length}
        </span>
      </div>

      <div>
        <h2 className="text-[1.375rem] font-bold tracking-[-0.025em] text-text">{steps[activeStep]}…</h2>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-pill bg-surface-3" aria-hidden>
          <div
            className="h-full rounded-pill transition-[width] duration-500 ease-out"
            style={{ width: `${pct}%`, background: "var(--accent, var(--ink))" }}
          />
        </div>
      </div>

      <ol className="ui space-y-2.5 text-[0.9375rem]">
        {steps.map((s, i) => {
          const done = i < at;
          const active = i === at;
          return (
            <li
              key={s}
              className={cn(
                "flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors",
                active
                  ? "border-border-strong bg-surface-2/80 text-text"
                  : done
                    ? "border-border/60 bg-surface-2/35 text-text-2"
                    : "border-transparent text-muted",
              )}
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full text-xs",
                  done
                    ? "bg-good/15 text-good ring-1 ring-good/30"
                    : active
                      ? "bg-[var(--accent,var(--ink))] text-[var(--on-accent,var(--on-primary))]"
                      : "border border-border bg-surface-2 text-muted",
                )}
              >
                {done ? (
                  <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
                ) : active ? (
                  <Spinner className="size-3.5" />
                ) : (
                  <span className="mono text-[0.6875rem]">{i + 1}</span>
                )}
              </span>
              <span className={cn("min-w-0 flex-1", active && "font-semibold")}>{s}</span>
              {done && <span className="mono text-[0.6875rem] text-good">Done</span>}
            </li>
          );
        })}
      </ol>

      <p className="ui border-t border-border pt-4 text-[0.8125rem] leading-relaxed text-text-2">
        {detail ?? "Usually under a minute. Slower with an AI model running on this device."} Keep this screen open.
      </p>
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
  const patch = useCallback(
    (id: string, v: Partial<Attachment>) => setFiles((f) => f.map((x) => (x.id === id ? { ...x, ...v } : x))),
    [],
  );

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
      const fail = (e: unknown, fallback: string) =>
        patch(id, { status: "error", note: e instanceof Error && e.message ? e.message : fallback });
      try {
        if (/\.apkg$/i.test(file.name)) {
          start("anki", "Reading the deck");
          const r = await parseApkg(await file.arrayBuffer());
          if (r.cards.length < 2) throw new Error("No cards found in that deck.");
          setDeck({ cards: r.cards, title: r.title || file.name.replace(/\.[^.]+$/, ""), kind: "anki" });
          patch(id, { status: "done", note: `${r.cards.length} cards` });
        } else if (isAudioFile(file)) {
          start("audio", "Getting ready to listen");
          const heard = await transcribeRecording(file, profile.speechModel, (done, note) =>
            patch(id, { progress: done ?? undefined, note }),
          );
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
          if (cards.length >= 2 && detectSource(data.text).kind === "cards")
            setDeck({ cards, title: file.name.replace(/\.[^.]+$/, ""), kind: "anki" });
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
  // ---------- YouTube ----------
  const [linkOpen, setLinkOpen] = useState(params.get("tab") === "youtube");
  const [link, setLink] = useState("");
  const addVideo = useCallback(
    async (vid: string) => {
      const id = `yt-${vid}-${Date.now()}`;
      setError(null);
      setFiles((f) => [...f, { id, name: "YouTube video", kind: "youtube", status: "working", note: "Watching the video" }]);
      void youtubeTitle(vid).then((t) => t && patch(id, { name: t }));
      try {
        const said = await readYoutube(vid);
        append(said);
        patch(id, { status: "done", note: `${said.split(/\s+/).length.toLocaleString()} words` });
      } catch (e) {
        patch(id, { status: "error", note: e instanceof Error ? e.message : "That video couldn’t be read." });
      }
    },
    [append, patch],
  );
  const submitLink = () => {
    const vid = youtubeId(link);
    if (!vid) return setError("That isn’t a YouTube video link. Copy it from the video’s Share button.");
    setLink("");
    setLinkOpen(false);
    void addVideo(vid);
  };
  const addFiles = (list: FileList | null) => {
    if (!list) return;
    setError(null);
    for (const f of Array.from(list)) void addFile(f);
  };

  // ---------- what is it? ----------
  const found = useMemo(() => detectSource(text), [text]);
  const hasSpeech = files.some((f) => (f.kind === "audio" || f.kind === "youtube") && f.status === "done") || spoken;
  const hasSlides = files.some((f) => (f.kind === "slides" || f.kind === "pdf") && f.status === "done");
  const guess: Kind | null = deck
    ? "cards"
    : found.kind === "empty"
      ? null
      : found.kind === "cards"
        ? "cards"
        : hasSpeech && found.kind !== "topic"
          ? "transcript"
          : found.kind;
  // A flashcard deck can't be read as anything else; other guesses can be overruled.
  const kind: Kind | null =
    guess === "cards" ? "cards" : guess ? (forced ?? guess) : forced === "topic" && text.trim() ? "topic" : guess;
  const cards = deck?.cards ?? found.cards;
  const valid =
    !busy &&
    !recording &&
    (kind === "cards"
      ? cards.length >= 2
      : kind === "topic"
        ? text.trim().length >= 3 && text.trim().length <= 500
        : kind !== null && text.trim().length >= MIN_CHARS);

  // ---------- make it ----------
  const make = async () => {
    if (!valid || build || !kind) return;
    setError(null);
    const source = text.trim();
    const steps =
      kind === "cards"
        ? ["Reading your cards"]
        : kind === "topic"
          ? ["Researching the topic", "Writing your notes", "Making flashcards"]
          : [
              kind === "transcript" ? "Listening back through it" : "Reading your notes",
              "Writing your study notes",
              "Making flashcards",
            ];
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
        nb.guide = writeGuide({
          short: "",
          sections: [],
          terms: clean.slice(0, 200).map((c) => ({ term: c.term.trim(), def: c.definition.trim() })),
          checks: [],
        });
        nb.flashcards = studyCards(
          clean.map((c) => ({ front: c.term, back: c.definition })),
          500,
        );
        nb.pending = ["quiz", "maps"];
      } else {
        let out: { title: string; subject: string; guide: string };
        if (kind === "topic") {
          setBuild({ steps, at: 1 });
          const set = await callAi("generate", { topic: source, level, reading: profile.level });
          out = { title: set.title, subject: set.subject, guide: set.notes.trim() };
        } else {
          const aiKind = kind === "transcript" ? "transcript" : hasSlides ? "slides" : "notes";
          out = await guideFor(source, aiKind, title.trim() || headingOf(source), (done, total) =>
            setBuild({
              steps,
              at: 1,
              detail:
                total > 1
                  ? `Long ${kind === "transcript" ? "recordings" : "notes"} are written up in parts: part ${Math.min(done + 1, total)} of ${total}.`
                  : undefined,
            }),
            profile.level,
          );
        }
        if (out.guide.trim().length < MIN_CHARS)
          throw new Error("Couldn't write notes from that. Try adding a bit more detail.");
        setBuild({ steps, at: 2 });
        const videos = files.filter((f) => f.kind === "youtube" && f.status === "done");
        const videoName = videos.length === 1 && videos[0].name !== "YouTube video" ? videos[0].name : "";
        nb = emptyNotebook(title.trim() || (kind === "topic" ? "" : headingOf(source)) || videoName || out.title || source.slice(0, 60));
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
  const submitLabel = kind === "cards" ? `Import ${cards.length} cards` : kind === "topic" ? "Write my notes" : "Make my notes";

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
      <header className="mb-6 flex items-start justify-between gap-4" data-hue="5">
        <div className="min-w-0">
          <h1 className="text-[2.5rem] sm:text-[3.5rem]">
            What are you studying?
          </h1>
          <p className="mt-2 max-w-xl text-[0.96875rem] leading-relaxed text-text-2">
            Paste notes, name a topic, drop files, paste a YouTube link, or record a lecture. Stickwell turns it into a structured study guide, flashcards, quizzes, and visual diagrams.
          </p>
        </div>
        <Art3D name="notes" eager className="-my-4 hidden size-36 shrink-0 sm:block" />
      </header>

      <div
        className={cn(
          "sheet relative overflow-hidden transition-all duration-150 focus-within:border-[var(--accent,var(--border-strong))] focus-within:shadow-[0_0_0_3px_var(--accent-soft,rgba(124,102,220,0.16))]",
          dragging &&
            "border-[var(--accent,var(--ink))] bg-surface-2/50 shadow-[0_0_0_4px_var(--accent-glow,rgba(124,102,220,0.28))]",
        )}
      >
        {dragging && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-surface/85 backdrop-blur-sm"
          >
            <UploadCloud className="size-8 text-[var(--accent-text,var(--ink))]" strokeWidth={1.75} />
            <span className="ui text-sm font-semibold text-text">Drop PDFs, slides, recordings, photos or Anki decks</span>
          </div>
        )}

        <label htmlFor="source" className="sr-only">
          Your notes
        </label>
        <textarea
          id="source"
          value={interim && recording ? `${text}${text ? " " : ""}${interim === "…" ? "" : interim}` : text}
          onChange={(e) => {
            const v = e.target.value;
            setError(null);
            // A whole link arriving at once (some keyboards and share sheets don't send a paste).
            const vid = v.length - text.length > 10 ? youtubeId(v) : null;
            if (vid) {
              setText("");
              void addVideo(vid);
            } else setText(v);
          }}
          onPaste={(e) => {
            const raw = e.clipboardData.getData("text/plain");
            const vid = youtubeId(raw);
            if (vid) {
              e.preventDefault();
              void addVideo(vid);
              return;
            }
            const clean = cleanTranscript(raw);
            if (clean !== raw) {
              e.preventDefault();
              setSpoken(true);
              append(clean);
            }
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && valid) {
              e.preventDefault();
              void make();
            }
          }}
          readOnly={recording}
          placeholder={
            recording
              ? "Listening… your words appear here."
              : "Paste or type your notes, paste a YouTube link, or enter a topic like “How do vaccines work?”"
          }
          className="read block min-h-52 w-full resize-none bg-transparent px-5 pb-4 pt-5 text-[1.03125rem] leading-relaxed text-text placeholder:text-muted focus:outline-none! sm:min-h-60 sm:px-6"
          style={{ fieldSizing: "content", maxHeight: "58vh" } as React.CSSProperties}
        />

        {recording || dictation.status === "transcribing" ? (
          <div
            className="ui flex items-center gap-3 border-t border-border bg-surface-2/60 px-4 py-3 sm:px-5"
            role="status"
          >
            <span aria-hidden className="flex h-5 items-end gap-[3px]">
              {[0.55, 1, 0.75, 0.9, 0.6].map((k, i) => (
                <span
                  key={i}
                  className="w-1 rounded-pill bg-bad transition-[height] duration-100"
                  style={{ height: `${Math.max(20, Math.min(100, dictation.level * 100 * k + 20))}%` }}
                />
              ))}
            </span>
            <span className="min-w-0 flex-1 text-[0.875rem]">
              <span className="mono rounded-md bg-bad/15 px-2 py-0.5 text-[0.75rem] font-semibold text-bad">
                {recording ? clock(seconds) : "Finishing"}
              </span>
              <span className="ml-2.5 text-text-2">
                {dictation.loading !== null && dictation.loading < 1
                  ? `Loading speech model (${Math.round(dictation.loading * 100)}%, first time only)`
                  : dictation.writing || !recording
                    ? "Transcribing…"
                    : "Recording locally on this device"}
              </span>
            </span>
            {recording && (
              <Button size="sm" variant="danger" onClick={dictation.stop}>
                <Square className="size-3 fill-current" aria-hidden /> Stop
              </Button>
            )}
          </div>
        ) : (
          <div className="ui flex flex-wrap items-center gap-2 border-t border-border bg-surface-2/35 px-3.5 py-2.5 sm:px-4">
            {canRecord && (
              <button
                type="button"
                onClick={dictation.start}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-surface pl-2 pr-3.5 shadow-[var(--shadow)] text-[0.8125rem] font-medium text-text transition-colors hover:bg-surface-2 active:scale-[0.98]"
              >
                <Icon3D name="mic" className="size-7" /> Record
              </button>
            )}
            <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-surface pl-2 pr-3.5 shadow-[var(--shadow)] text-[0.8125rem] font-medium text-text transition-colors hover:border-border-strong hover:bg-surface-2 focus-within:ring-2 focus-within:ring-[var(--accent,var(--ink))]">
              <Icon3D name="folder" className="size-7" /> File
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
            <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-surface pl-2 pr-3.5 shadow-[var(--shadow)] text-[0.8125rem] font-medium text-text transition-colors hover:border-border-strong hover:bg-surface-2 focus-within:ring-2 focus-within:ring-[var(--accent,var(--ink))]">
              <Icon3D name="camera" className="size-7" /> Photo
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

            <button
              type="button"
              onClick={() => setLinkOpen((o) => !o)}
              aria-expanded={linkOpen}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-surface pl-2 pr-3.5 text-[0.8125rem] font-medium text-text shadow-[var(--shadow)] transition-colors hover:bg-surface-2 active:scale-[0.98]"
            >
              <Icon3D name="play" className="size-7" /> YouTube
            </button>

            <div className="ml-auto flex items-center gap-2.5 pr-1">
              {words > 0 ? (
                <span className="mono text-[0.75rem] font-medium text-text-2">{words.toLocaleString()} words</span>
              ) : (
                <span className="hidden text-[0.75rem] text-muted sm:inline">PDF · PPTX · DOCX · Audio · Anki</span>
              )}
            </div>
          </div>
        )}
      </div>

      {linkOpen && (
        <form
          className="ui mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            submitLink();
          }}
        >
          <input
            value={link}
            onChange={(e) => {
              setLink(e.target.value);
              setError(null);
            }}
            autoFocus
            inputMode="url"
            autoComplete="off"
            aria-label="YouTube link"
            placeholder="Paste a YouTube link"
            className="h-12 min-w-0 flex-1 rounded-xl border border-border bg-surface px-4 text-[0.9375rem] text-text placeholder:text-muted focus:border-border-strong focus:outline-none"
          />
          <Button type="submit" size="lg" disabled={!link.trim()} className="h-12 rounded-xl px-5">
            Add video
          </Button>
        </form>
      )}

      {dictation.error && <p className="ui mt-2 px-1 text-[0.8125rem] text-bad">{dictation.error}</p>}

      {files.length > 0 && (
        <ul className="ui mt-3 flex flex-wrap gap-2" aria-label="Added">
          {files.map((f) => (
            <li
              key={f.id}
              className={cn(
                "relative flex max-w-full items-center gap-2 overflow-hidden rounded-lg border py-1.5 pl-3 pr-1.5 text-[0.8125rem]",
                f.status === "error"
                  ? "border-bad/30 bg-bad-soft text-bad"
                  : "border-border bg-surface text-text",
              )}
            >
              {f.status === "working" && f.progress !== undefined && (
                <span
                  aria-hidden
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--accent,var(--ink))] transition-[width]"
                  style={{ width: `${Math.round(f.progress * 100)}%` }}
                />
              )}
              <span className="relative flex min-w-0 items-center gap-2">
                {f.status === "working" ? (
                  <Spinner className="size-3.5 shrink-0 text-[var(--accent-text,currentColor)]" />
                ) : f.status === "error" ? (
                  <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
                ) : f.kind === "youtube" ? (
                  <Icon3D name="play" className="size-5" />
                ) : f.kind === "audio" ? (
                  <FileAudio className="size-3.5 shrink-0 text-[var(--accent-text,currentColor)]" aria-hidden />
                ) : (
                  <FileText className="size-3.5 shrink-0 text-[var(--accent-text,currentColor)]" aria-hidden />
                )}
                <span className={cn("truncate font-medium", f.kind === "youtube" && f.status === "error" && "shrink-0")}>{f.name}</span>
                {f.note && (
                  <span className={cn("text-[0.75rem]", f.status === "error" ? "min-w-0" : "shrink-0 text-muted")}>
                    {f.note}
                  </span>
                )}
              </span>
              {f.status !== "working" && (
                <button
                  type="button"
                  aria-label={`Remove ${f.name}`}
                  onClick={() => {
                    setFiles((x) => x.filter((y) => y.id !== f.id));
                    if (f.kind === "anki") setDeck(null);
                  }}
                  className="relative flex size-6 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-text"
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {kind && KindIcon && (
        <section aria-label="What this is" className="sheet mt-4 space-y-3.5 p-4">
          <div className="ui flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[0.875rem]" role="status" data-testid="detected">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent,var(--border))] bg-[var(--accent-soft,var(--surface-2))] px-2 py-0.5 text-[0.75rem] font-semibold text-[var(--accent-text,var(--text))]">
              <KindIcon className="size-3.5" strokeWidth={2} aria-hidden />
              {KIND_BADGE[kind]}
            </span>
            <span className="text-text-2">
              Looks like{" "}
              <span className="font-semibold text-text">
                {kind === "cards" ? `${cards.length.toLocaleString()} flashcards` : GUESS_LABEL[kind].toLowerCase()}
              </span>
            </span>
            {kind !== "cards" && (
              <span className="ml-auto flex flex-wrap items-center gap-1.5">
                {(["notes", "transcript", "topic"] as const)
                  .filter((k) => k !== kind && (k !== "topic" || text.trim().length <= 500))
                  .map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setForced(k)}
                      className="rounded-md border border-border bg-surface-2 px-2 py-0.5 text-[0.75rem] font-medium text-text-2 transition-colors hover:border-border-strong hover:text-text"
                    >
                      {k === "notes" ? "Treat as notes" : k === "transcript" ? "Treat as recording" : "Treat as topic"}
                    </button>
                  ))}
              </span>
            )}
          </div>

          {kind === "topic" && (
            <fieldset className="border-t border-border/70 pt-3">
              <legend className="ui mb-2 text-[0.75rem] font-semibold tracking-[0.05em] text-muted uppercase">
                Study depth
              </legend>
              <div className="inline-flex flex-wrap gap-1 rounded-xl border border-border bg-surface-2/60 p-1">
                {LEVELS.map((l) => {
                  const active = level === l.id;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setLevel(l.id)}
                      className={cn(
                        "ui h-8 rounded-lg px-3.5 text-[0.8125rem] font-medium transition-all",
                        active
                          ? "bg-surface text-text shadow-xs ring-1 ring-border-strong/60 font-semibold"
                          : "text-text-2 hover:text-text",
                      )}
                    >
                      {l.label}
                    </button>
                  );
                })}
              </div>
              <p className="ui mt-2.5 text-[0.75rem] text-muted">
                AI-generated study notes can contain mistakes — verify critical facts against your syllabus.
              </p>
            </fieldset>
          )}

          {kind === "cards" && (
            <ul className="divide-y divide-border rounded-xl border border-border bg-surface-2/30 px-3.5 text-[0.875rem]">
              {cards.slice(0, 4).map((c, i) => (
                <li key={i} className="grid gap-0.5 py-2.5 sm:grid-cols-[1fr_2fr] sm:gap-4">
                  <span className="font-semibold text-text">{c.term}</span>
                  <span className="text-text-2">
                    {c.definition.length > 140 ? `${c.definition.slice(0, 140)}…` : c.definition}
                  </span>
                </li>
              ))}
              {cards.length > 4 && (
                <li className="mono py-2 text-[0.75rem] text-muted">+{(cards.length - 4).toLocaleString()} more cards</li>
              )}
            </ul>
          )}
        </section>
      )}

      <AiModeNote className="mt-4" />

      {error && (
        <p
          role="alert"
          className="ui mt-4 flex items-start gap-2.5 rounded-xl border border-bad/30 bg-bad-soft p-3.5 text-[0.875rem] font-medium text-bad"
        >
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
            placeholder="Notebook title (optional)"
            className="ui h-11 w-full rounded-xl border border-border bg-surface px-4 text-[0.9375rem] text-text placeholder:text-muted transition-colors focus:border-[var(--accent,var(--ink))] focus:outline-none"
          />
        </label>
        <Button
          size="lg"
          onClick={() => void make()}
          disabled={!valid}
          className={cn("h-11 w-full rounded-xl px-6 sm:w-auto", valid && "btn-accent")}
        >
          <span>{submitLabel}</span>
          <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
        </Button>
      </div>

      <p className="ui mt-4 flex items-center gap-1.5 px-1 text-[0.75rem] text-muted">
        <Lock className="size-3.5 shrink-0" aria-hidden />
        <span>Files and recordings are parsed locally on your device — raw files are never uploaded. YouTube links are read by Google’s Gemini.</span>
      </p>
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
