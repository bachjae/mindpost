"use client";
// New notes: one sheet to paste or type into, with four other ways in along its foot. It always fills the window, so the
// text box gives up height (never below its minimum) as attachments, questions and errors appear.
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Square, TriangleAlert, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Art3D } from "@/components/Art3D";
import { AiModeNote } from "@/components/AiModeNote";
import { Icon3D, type Icon3DName } from "@/components/Icon3D";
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

const KIND_ICON: Record<Kind, Icon3DName> = { topic: "spark", cards: "cards", transcript: "mic", notes: "notes" };

/** A way in: icon over word on phones, side by side above. */
const way =
  "flex h-16 min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl bg-surface text-[0.8125rem] font-medium text-text shadow-[var(--shadow)] transition-colors hover:bg-surface-2 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-text aria-expanded:bg-surface-3 sm:h-12 sm:flex-row sm:gap-2 sm:rounded-full sm:pl-3 sm:pr-4.5 sm:text-[0.875rem]";
/** A strip of the sheet, between the words and the ways in. */
const strip = "shrink-0 px-4 pb-3 sm:px-6";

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

/** While the notes are being written: which step it is on. */
function Building({ steps, at, detail }: { steps: string[]; at: number; detail?: string }) {
  const step = Math.min(at, steps.length - 1);
  const pct = Math.round(((step + 0.5) / steps.length) * 100);
  return (
    <div className="flex min-h-[calc(100dvh-11.75rem)] items-center justify-center sm:min-h-[calc(100dvh-7.25rem)] lg:min-h-[calc(100dvh-4.5rem)]">
      <div data-hue="2" className="lens page flex w-full max-w-lg flex-col items-center rounded-[1.75rem] px-6 pb-7 pt-4 text-center sm:px-10 sm:pb-9" role="status" aria-live="polite">
        <Art3D name="notes" eager className="size-36 sm:size-44" />
        <h2 className="serif mt-2 text-[1.75rem] sm:text-[2rem]">{steps[step]}…</h2>
        <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--track)]" aria-hidden>
          <div className="h-full rounded-full bg-[var(--orange)] transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }} />
        </div>
        {steps.length > 1 && (
          <ol className="mt-5 w-full space-y-1.5 text-left text-[0.9375rem]">
            {steps.map((s, i) => (
              <li key={s} className={cn("flex items-center gap-3", i === at ? "font-medium text-text" : "text-text-2")}>
                <span className="flex size-5 shrink-0 items-center justify-center" aria-hidden>
                  {i < at ? <Check className="size-4 text-good" strokeWidth={2.5} /> : i === at ? <Spinner className="size-4" /> : <span className="size-1.5 rounded-full bg-border-strong" />}
                </span>
                {s}
                {i < at && <span className="sr-only">, done</span>}
              </li>
            ))}
          </ol>
        )}
        <p className="mt-5 text-balance text-[0.875rem] text-text-2">{detail ?? "Usually under a minute, longer with an AI on this device."} Keep this screen open.</p>
      </div>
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
            throw new Error("That image couldn’t be opened. Try a JPG or PNG.");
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
          throw new Error("That kind of file isn’t supported. Try a PDF, PowerPoint, Word file, a recording or a photo.");
        }
      } catch (e) {
        fail(e, "That file couldn’t be read.");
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
  const guess: Kind | null = deck ? "cards" : found.kind === "empty" ? null : found.kind === "cards" ? "cards" : hasSpeech && found.kind !== "topic" ? "transcript" : found.kind;
  // A flashcard deck can't be read as anything else; other guesses can be overruled.
  const kind: Kind | null = guess === "cards" ? "cards" : guess ? (forced ?? guess) : forced === "topic" && text.trim() ? "topic" : guess;
  const cards = deck?.cards ?? found.cards;
  const valid =
    !busy && !recording && (kind === "cards" ? cards.length >= 2 : kind === "topic" ? text.trim().length >= 3 && text.trim().length <= 500 : kind !== null && text.trim().length >= MIN_CHARS);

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
          : [kind === "transcript" ? "Listening back through it" : "Reading your notes", "Writing your study notes", "Making flashcards"];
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
          out = await guideFor(
            source,
            aiKind,
            title.trim() || headingOf(source),
            (done, total) =>
              setBuild({
                steps,
                at: 1,
                detail: total > 1 ? `Long ${kind === "transcript" ? "recordings" : "notes"} are written up in parts: part ${Math.min(done + 1, total)} of ${total}.` : undefined,
              }),
            profile.level,
          );
        }
        if (out.guide.trim().length < MIN_CHARS) throw new Error("Couldn’t write notes from that. Try adding a bit more detail.");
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

  const words = found.words;
  const submitLabel = kind === "cards" ? `Import ${cards.length} cards` : kind === "topic" ? "Write my notes" : "Make my notes";
  const listening = recording || dictation.status === "transcribing";
  const problem = error ?? dictation.error;

  return (
    <div
      className="flex min-h-[calc(100dvh-11.75rem)] flex-col sm:min-h-[calc(100dvh-7.25rem)] lg:min-h-[calc(100dvh-4.5rem)]"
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
      <header className="flex items-end justify-between gap-4">
        <div className="min-w-0 pb-3.5 sm:pb-5">
          <h1 className="whitespace-nowrap text-[min(2.125rem,9vw)] sm:text-[3rem] lg:text-[3.25rem] tiny:text-[2.5rem]">What are you studying?</h1>
          <p className="mt-1 text-[0.9375rem] text-text-2 sm:mt-1.5 sm:text-[1.0625rem]">Get notes, flashcards, quizzes and diagrams.</p>
        </div>
        <Art3D name="notes" eager className="relative z-10 -mb-4 -mt-6 hidden size-40 shrink-0 sm:block tiny:size-28" />
      </header>

      <div
        data-hue="0"
        className={cn(
          "lens flex min-h-72 flex-1 flex-col rounded-[1.75rem] has-[textarea:focus]:outline has-[textarea:focus]:outline-1 has-[textarea:focus]:outline-border-strong",
          dragging && "outline-2! outline-text!",
        )}
      >
        {dragging && (
          <div aria-hidden className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-surface/85 backdrop-blur-sm">
            <Icon3D name="folder" className="size-16" />
            <span className="font-semibold">Drop files, recordings or photos</span>
          </div>
        )}

        <label className="shrink-0">
          <span className="sr-only">Title</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            placeholder="Title (optional)"
            className="serif h-12 w-full bg-transparent px-4 pt-2 text-[1.375rem] text-text placeholder:text-muted focus:outline-none! sm:h-16 sm:px-6 sm:pt-3 sm:text-[1.625rem] tiny:h-12 tiny:pt-1"
          />
        </label>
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
              : forced === "topic"
                ? "Name a topic, like “How do vaccines work?”"
                : "Paste or type your notes, or name a topic like “How do vaccines work?”"
          }
          className="block min-h-24 w-full flex-1 basis-0 mb-2.5 resize-none bg-transparent px-4 pt-1 text-[1.0625rem] leading-relaxed text-text placeholder:text-muted focus:outline-none! sm:px-6"
        />

        {files.length > 0 && (
          <ul className={cn(strip, "flex flex-wrap gap-2")} aria-label="Added">
            {files.map((f) => (
              <li
                key={f.id}
                className={cn(
                  "relative flex min-h-11 max-w-full items-center gap-2 overflow-hidden rounded-[1.375rem] bg-surface py-1 pl-3 text-[0.875rem] shadow-[var(--shadow)]",
                  f.status === "working" ? "pr-4" : "pr-1",
                )}
              >
                {f.status === "working" && f.progress !== undefined && (
                  <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--orange)] transition-[width]" style={{ width: `${Math.round(f.progress * 100)}%` }} />
                )}
                {f.status === "working" ? (
                  <Spinner className="size-4 shrink-0" />
                ) : f.status === "error" ? (
                  <TriangleAlert className="size-4 shrink-0 text-bad" aria-hidden />
                ) : (
                  <Icon3D name={f.kind === "youtube" ? "play" : f.kind === "audio" ? "mic" : f.kind === "image" ? "camera" : f.kind === "anki" ? "cards" : "notes"} className="size-6" />
                )}
                {f.status === "error" ? (
                  <span className="min-w-0 py-1 text-[0.8125rem] text-bad">
                    <span className="font-semibold">{f.name}</span> {f.note}
                  </span>
                ) : (
                  <>
                    <span className="min-w-0 truncate font-medium">{f.name}</span>
                    {f.note && <span className="shrink-0 text-[0.8125rem] text-text-2">{f.note}</span>}
                  </>
                )}
                {f.status !== "working" && (
                  <button
                    type="button"
                    aria-label={`Remove ${f.name}`}
                    onClick={() => {
                      setFiles((x) => x.filter((y) => y.id !== f.id));
                      if (f.kind === "anki") setDeck(null);
                    }}
                    className="flex size-10 shrink-0 items-center justify-center rounded-full text-text-2 transition-colors hover:text-text"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {kind && (
          <section aria-label="What this is" className={cn(strip, "space-y-2.5")}>
            <div className="flex items-center gap-2 text-[0.875rem] sm:text-[0.9375rem]" role="status" data-testid="detected">
              <Icon3D name={KIND_ICON[kind]} className="hidden size-7 sm:block" />
              <span className="mr-auto min-w-0 text-text-2">
                Looks like <span className="font-semibold text-text">{kind === "cards" ? `${cards.length.toLocaleString()} flashcards` : GUESS_LABEL[kind].toLowerCase()}</span>
                {kind !== "cards" && kind !== "topic" && words > 0 && <span className="hidden min-[26rem]:inline">, {words.toLocaleString()} words</span>}
              </span>
              {kind !== "cards" && (
                <select
                  aria-label="Treat it as"
                  value={kind}
                  onChange={(e) => setForced(e.target.value as Kind)}
                  className="pick shrink-0 max-sm:bg-[position:right_0.625rem_center]! max-sm:pl-3.5! max-sm:pr-7!"
                >
                  <option value="notes">Notes</option>
                  <option value="transcript">Recording</option>
                  {(kind === "topic" || text.trim().length <= 500) && <option value="topic">Topic</option>}
                </select>
              )}
            </div>

            {kind === "topic" && (
              <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <legend className="sr-only">Study depth</legend>
                <div className="flex max-w-full grow rounded-full bg-[var(--track)] p-0.5 sm:grow-0">
                  {LEVELS.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      aria-pressed={level === l.id}
                      onClick={() => setLevel(l.id)}
                      className={cn(
                        "h-10 grow whitespace-nowrap rounded-full px-2.5 text-[0.875rem] transition-colors sm:px-4",
                        level === l.id ? "bg-surface font-semibold text-text shadow-[var(--shadow)] dark:bg-border-strong" : "text-text-2 hover:text-text",
                      )}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
                <p className="text-[0.8125rem] text-text-2">AI can be wrong, so check key facts.</p>
              </fieldset>
            )}

            {kind === "cards" && (
              <ul className="divide-y divide-border text-[0.875rem]">
                {cards.slice(0, 3).map((c, i) => (
                  <li key={i} className="flex gap-3 py-1.5">
                    <span className="max-w-[40%] shrink-0 truncate font-semibold">{c.term}</span>
                    <span className="min-w-0 flex-1 truncate text-text-2">{c.definition}</span>
                  </li>
                ))}
                {cards.length > 3 && <li className="py-1.5 text-[0.8125rem] text-text-2">and {(cards.length - 3).toLocaleString()} more</li>}
              </ul>
            )}
          </section>
        )}

        {linkOpen && (
          <form
            className={cn(strip, "flex gap-2")}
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
              className="h-12 min-w-0 flex-1 rounded-full bg-[var(--track)] px-5 text-[0.9375rem] text-text placeholder:text-muted"
            />
            <Button type="submit" disabled={!link.trim()} className="h-12! shrink-0 rounded-full px-5! sm:px-7!">
              Add video
            </Button>
          </form>
        )}

        {problem && (
          <p role="alert" className={cn(strip, "flex items-start gap-2 text-[0.875rem] text-bad")}>
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{problem}</span>
          </p>
        )}

        <div className="flex shrink-0 flex-col gap-2.5 px-3 pb-3 sm:flex-row sm:flex-wrap sm:items-center sm:px-4 sm:pb-4">
          {listening ? (
            <div className="flex h-16 min-w-0 flex-1 items-center gap-3 rounded-2xl bg-surface pl-4 pr-3 shadow-[var(--shadow)] sm:h-12 sm:rounded-full sm:pr-1" role="status">
              <span aria-hidden className="flex h-5 items-end gap-[3px]">
                {[0.55, 1, 0.75, 0.9, 0.6].map((k, i) => (
                  <span key={i} className="w-1 rounded-full bg-bad transition-[height] duration-100" style={{ height: `${Math.max(20, Math.min(100, dictation.level * 100 * k + 20))}%` }} />
                ))}
              </span>
              <span className="min-w-0 flex-1 text-[0.875rem]">
                {recording && <span className="mr-2 font-semibold tabular-nums">{clock(seconds)}</span>}
                <span className="text-text-2">
                  {dictation.loading !== null && dictation.loading < 1
                    ? `Getting ready, ${Math.round(dictation.loading * 100)}% (first time only)`
                    : dictation.writing || !recording
                      ? "Writing it down…"
                      : "Recording on this device"}
                </span>
              </span>
              {recording && (
                <button
                  type="button"
                  onClick={dictation.stop}
                  className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-primary px-5 text-[0.875rem] font-medium text-on-primary transition-colors hover:bg-primary-hover"
                >
                  <Square className="size-3 fill-current" aria-hidden /> Stop
                </button>
              )}
            </div>
          ) : (
            <div className="grid auto-cols-fr grid-flow-col gap-2 sm:flex">
              {canRecord && (
                <button type="button" onClick={dictation.start} className={way}>
                  <Icon3D name="mic" className="size-7" /> Record
                </button>
              )}
              <label className={way}>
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
              <label className={way}>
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
              <button type="button" onClick={() => setLinkOpen((o) => !o)} aria-expanded={linkOpen} className={way}>
                <Icon3D name="play" className="size-7" /> YouTube
              </button>
            </div>
          )}
          <Button onClick={() => void make()} disabled={!valid} className="h-12! w-full rounded-full px-7! text-[0.9375rem]! sm:ml-auto sm:w-auto">
            {submitLabel}
          </Button>
        </div>
      </div>

      <div className="mt-3 space-y-1 px-1 text-[0.8125rem] leading-snug text-text-2 sm:mt-4 sm:px-2">
        <p>PDF, PowerPoint, Word, Anki and recordings are read on this device. YouTube links are read by Google’s Gemini.</p>
        <AiModeNote />
      </div>
    </div>
  );
}

export default function NewPage() {
  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[52rem]">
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
