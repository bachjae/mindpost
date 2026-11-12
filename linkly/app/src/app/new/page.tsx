"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Camera, FileUp, Keyboard, Layers, Sparkles, TriangleAlert, Upload, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { LinKy } from "@/components/Lin";
import { MicButton } from "@/components/MicButton";
import { AudioNotes } from "@/components/AudioNotes";
import { LocalAiSetup, useAiKind } from "@/components/LocalAi";
import { useToast } from "@/components/Toast";
import { Button, Card, Input, ProgressBar, Spinner, Textarea } from "@/components/ui";
import { callAi } from "@/lib/ai/client";
import { parseAnkiTxt, parseApkg } from "@/lib/import/anki";
import { parseQuizlet } from "@/lib/import/quizlet";
import { emptyNotebook, mapsFromExtract, MAX_NOTES_CHARS, notebookFromFlashcards, sourceInfo, withGhostLinks, type Flashcard } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import type { SourceKind } from "@/lib/types";
import { cn } from "@/lib/util";
import { SAMPLES } from "@/lib/samples";
import { tidyMap } from "@/lib/layout";
import { cleanNotes } from "@/lib/notes";

const MIN_CHARS = 20;
const MAX_SEND = 60_000;
const MAX_FILE = 4 * 1024 * 1024;
const MAX_IMAGES = 5;

const ADD_BTN =
  "btn-3d inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-border bg-surface px-4 text-sm font-black hover:bg-surface-2 [--lip:var(--border)] focus-within:border-primary";

const MESSAGES = ["Reading your notes…", "Finding the key ideas…", "Sketching your maps…", "Almost there…"];

interface PhotoItem {
  id: string;
  name: string;
  url: string;
  status: "queued" | "working" | "done" | "error";
  error?: string;
}

function fmtCount(n: number) {
  return n.toLocaleString("en-US");
}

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

function CharCount({ n, min = MIN_CHARS }: { n: number; min?: number }) {
  const over = n > MAX_SEND;
  return (
    <p className={cn("mt-1.5 text-right text-xs font-semibold", over ? "text-coral" : n > 0 && n < min ? "text-amber" : "text-muted")} aria-live="polite">
      {fmtCount(n)} / {fmtCount(MAX_SEND)} characters{n > 0 && n < min ? ` (at least ${min} needed)` : ""}
    </p>
  );
}

function InlineError({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="mt-3 flex items-start gap-2 rounded-xl bg-coral-soft p-3 text-sm font-semibold text-coral">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

type Mode = "notes" | "cards";

function NewNotebook() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const { saveNotebook } = useLinkly();
  const ai = useAiKind();

  const [mode, setMode] = useState<Mode>(params.get("tab") === "import" ? "cards" : "notes");
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);

  // One box for everything: typing, files, photos, dictation and recordings all land here.
  const [notesText, setNotesText] = useState("");
  const [kinds, setKinds] = useState<SourceKind[]>([]);
  const [sourceName, setSourceName] = useState("");
  const textRef = useRef<HTMLTextAreaElement>(null);

  const [fileBusy, setFileBusy] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const [interim, setInterim] = useState("");
  const [dictating, setDictating] = useState(false);
  const [audioBusy, setAudioBusy] = useState(false);
  const [tidying, setTidying] = useState(false);

  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoBusy = photos.some((p) => p.status === "queued" || p.status === "working");

  const [importMode, setImportMode] = useState<"quizlet" | "anki">("quizlet");
  const [quizletText, setQuizletText] = useState("");
  const [ankiCards, setAnkiCards] = useState<Flashcard[]>([]);
  const [ankiTitle, setAnkiTitle] = useState("");
  const [ankiBusy, setAnkiBusy] = useState(false);
  const [ankiError, setAnkiError] = useState<string | null>(null);

  const [building, setBuilding] = useState(false);
  const [msgIdx, setMsgIdx] = useState(0);
  const [progress, setProgress] = useState<{ label: string; fraction?: number } | null>(null);

  useEffect(() => {
    if (!building) return;
    const t = setInterval(() => setMsgIdx((i) => Math.min(i + 1, MESSAGES.length - 1)), 3500);
    return () => clearInterval(t);
  }, [building]);

  const quizletCards = useMemo(() => parseQuizlet(quizletText), [quizletText]);
  const text = notesText.trim();
  const cards = importMode === "quizlet" ? quizletCards : ankiCards;
  const spoken = kinds.includes("speech");
  const busy = fileBusy || photoBusy || audioBusy || tidying;

  const valid = mode === "cards" ? cards.length >= 2 : text.length >= MIN_CHARS && text.length <= MAX_NOTES_CHARS && !busy;

  /** Add text from any source to the end of the notes. */
  const append = useCallback((more: string, kind: SourceKind, name?: string, sep = "\n\n") => {
    const t = more.trim();
    if (!t) return;
    setNotesText((prev) => (prev.trim() ? prev.replace(/\s+$/, "") + sep : "") + t);
    setKinds((k) => (k.includes(kind) ? k : [...k, kind]));
    if (name) setSourceName((n) => n || name);
    setError(null);
  }, []);

  // ---------- file upload ----------
  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setFileError(null);
      if (/\.(mp3|m4a|wav|ogg|aac|flac|webm|mp4)$/i.test(file.name) || file.type.startsWith("audio/")) {
        setFileError("That's an audio file. Use the Audio file button so Lin can write down what was said.");
        return;
      }
      if (file.type.startsWith("image/")) {
        setFileError("That's a picture. Use the Photo button so Lin can read it.");
        return;
      }
      if (!/\.(pdf|pptx|docx|txt|md)$/i.test(file.name)) {
        setFileError("That file type isn't supported yet. Try a PDF, PowerPoint (.pptx), Word (.docx), .txt or .md file.");
        return;
      }
      if (file.size > MAX_FILE) {
        setFileError("That file is bigger than 4 MB. Try a smaller file, or paste the important parts instead.");
        return;
      }
      setFileBusy(true);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/extract-file", { method: "POST", body: fd });
        const data = (await res.json().catch(() => ({}))) as { text?: string; name?: string; kind?: string; error?: string };
        if (!res.ok || !data.text) throw new Error(data.error ?? "We couldn't read any text from that file.");
        append(cleanNotes(data.text), data.kind === "pdf" ? "pdf" : data.kind === "slides" ? "slides" : "text", data.name ?? file.name);
        toast(`Added the text from ${data.name ?? file.name}.`, "good");
      } catch (e) {
        setFileError(e instanceof Error ? e.message : "We couldn't read that file. Please try again.");
      } finally {
        setFileBusy(false);
      }
    },
    [append, toast],
  );

  // ---------- photos ----------
  const addPhotos = async (list: FileList | null) => {
    if (!list || !list.length) return;
    setPhotoError(null);
    const room = MAX_IMAGES - photos.length;
    if (room <= 0) {
      setPhotoError(`You can add up to ${MAX_IMAGES} photos at a time.`);
      return;
    }
    const files = Array.from(list).filter((f) => f.type.startsWith("image/")).slice(0, room);
    if (list.length > room) setPhotoError(`Only ${MAX_IMAGES} photos fit at once, so the extras were skipped.`);
    if (!files.length) return;
    const items: PhotoItem[] = files.map((f, i) => ({ id: `${Date.now()}-${i}`, name: f.name, url: URL.createObjectURL(f), status: "queued" }));
    setPhotos((p) => [...p, ...items]);
    const patch = (id: string, v: Partial<PhotoItem>) => setPhotos((p) => p.map((x) => (x.id === id ? { ...x, ...v } : x)));
    for (let i = 0; i < files.length; i++) {
      const id = items[i].id;
      patch(id, { status: "working" });
      try {
        const b64 = await downscaleToJpeg(files[i]).catch(() => {
          throw new Error("We couldn't open that image. Try a JPG or PNG.");
        });
        const out = await callAi("transcribe", { mimeType: "image/jpeg", dataBase64: b64 });
        const t = out.text.trim();
        if (!t) throw new Error("No writing found in this photo. Try better light.");
        append(t, "image", "Photo notes");
        patch(id, { status: "done" });
      } catch (e) {
        patch(id, { status: "error", error: e instanceof Error ? e.message : "Couldn't read this photo." });
      }
    }
  };
  const removePhoto = (id: string) => {
    setPhotos((p) => {
      const x = p.find((q) => q.id === id);
      if (x) URL.revokeObjectURL(x.url);
      return p.filter((q) => q.id !== id);
    });
  };

  // ---------- spoken notes ----------
  const tidy = async () => {
    if (tidying || text.length < MIN_CHARS) return;
    setTidying(true);
    try {
      const out = await callAi("tidy", { transcript: text.slice(0, 24_000) }, { onProgress: (label, fraction) => setProgress({ label, fraction }) });
      if (out.notes.trim().length >= MIN_CHARS) {
        // Anything past the part that was tidied is kept as it was.
        setNotesText(out.notes.trim() + (text.length > 24_000 ? "\n\n" + text.slice(24_000) : ""));
        toast("Tidied into notes. Check it over before you build.", "good");
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't tidy the notes. They're unchanged.", "bad");
    } finally {
      setTidying(false);
      setProgress(null);
    }
  };

  // ---------- anki ----------
  const handleAnki = async (file: File | undefined) => {
    if (!file) return;
    setAnkiError(null);
    setAnkiCards([]);
    if (!/\.(apkg|txt)$/i.test(file.name)) {
      setAnkiError("Please choose an Anki deck (.apkg) or a plain-text export (.txt).");
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setAnkiError("That deck is very large. Try exporting a smaller deck.");
      return;
    }
    setAnkiBusy(true);
    try {
      let parsed: Flashcard[];
      let t = file.name.replace(/\.[^.]+$/, "");
      if (/\.apkg$/i.test(file.name)) {
        const r = await parseApkg(await file.arrayBuffer());
        parsed = r.cards;
        t = r.title || t;
      } else {
        parsed = parseAnkiTxt(await file.text());
      }
      if (parsed.length < 2) {
        setAnkiError("We couldn't find at least 2 term/definition cards in that file.");
      } else {
        setAnkiCards(parsed);
        setAnkiTitle(t);
      }
    } catch (e) {
      setAnkiError(e instanceof Error ? e.message : "We couldn't read that deck.");
    } finally {
      setAnkiBusy(false);
    }
  };

  // ---------- build ----------
  const build = async () => {
    if (!valid || building) return;
    setError(null);
    setMsgIdx(0);
    setProgress(null);
    setBuilding(true);
    const onProgress = (label: string, fraction?: number) => setProgress({ label, fraction });
    try {
      let nb;
      if (mode === "cards") {
        const deckTitle = title.trim() || (importMode === "anki" ? ankiTitle : "Quizlet set") || "Flashcards";
        nb = notebookFromFlashcards(deckTitle, cards, importMode);
        // Lin proposes links between the cards; they show up as dashed links to explain.
        const linked = [];
        for (const map of nb.maps) {
          if (map.concepts.length < 2) {
            linked.push(map);
            continue;
          }
          try {
            const { links } = await callAi("suggest", {
              concepts: map.concepts.slice(0, 15).map((c) => ({ id: c.id, label: c.label, description: c.description?.slice(0, 500) })),
            });
            linked.push(tidyMap(withGhostLinks(map, links)));
          } catch {
            linked.push(map); // links are optional; the student can draw their own
          }
        }
        nb.maps = linked;
      } else {
        const notes = text;
        const t = title.trim();
        const out = await callAi("extract", { notes: notes.slice(0, MAX_SEND), ...(t ? { title: t } : {}) }, { onProgress });
        nb = emptyNotebook(t || out.title);
        nb.subject = out.subject;
        nb.notes = notes.slice(0, MAX_NOTES_CHARS);
        const kind: SourceKind = kinds.length === 1 ? kinds[0] : "text";
        const name = kinds.length === 1 && sourceName ? sourceName : kind === "speech" ? "Spoken notes" : "Typed notes";
        nb.sources = [sourceInfo(kind, name, notes)];
        nb.maps = mapsFromExtract(out, notes);
        if (!nb.maps.length) throw new Error("Lin couldn't find clear ideas in these notes. Try adding a bit more detail.");
      }
      saveNotebook(nb);
      // Learn first: Lin explains the first map visually, then the quiz starts.
      router.push(nb.maps[0]?.links.length ? `/nb/${nb.id}/learn/${nb.maps[0].id}` : `/nb/${nb.id}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Something went wrong. Please try again.";
      setError(msg);
      toast(msg, "bad");
      setBuilding(false);
    }
  };

  if (building) {
    return (
      <Card className="flex flex-col items-center gap-4 px-6 py-16 text-center" role="status" aria-live="polite">
        <LinKy mood="thinking" size={110} />
        <h2 className="text-xl">{progress?.label ?? MESSAGES[msgIdx]}</h2>
        {progress?.fraction !== undefined && <ProgressBar className="max-w-xs" value={progress.fraction} label="Progress" />}
        <p className="max-w-sm text-text-2">{ai.kind === "device" ? "Lin is thinking on this device. This can take a minute or two. Keep this tab open." : "This usually takes under a minute. Your notes are safe."}</p>
      </Card>
    );
  }

  return (
    <>
      <div className="mb-5">
        <h1 className="text-4xl">Add notes</h1>
        <p className="mt-1 text-text-2">Paste, upload, snap or record. Lin finds the key ideas and how they connect, then quizzes you on them.</p>
      </div>

      {ai.kind === "demo" && <LocalAiSetup compact className="mb-5" />}

      <div role="tablist" aria-label="What are you adding?" className="mb-3 inline-flex rounded-2xl bg-surface-2 p-1">
        {(
          [
            ["notes", "Notes", Keyboard],
            ["cards", "Flashcards", Layers],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={mode === id}
            aria-controls={`panel-${id}`}
            onClick={() => {
              setMode(id);
              setError(null);
            }}
            className={cn("flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-extrabold transition-colors", mode === id ? "bg-surface text-text shadow-sm" : "text-text-2 hover:text-text")}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      <Card
        role="tabpanel"
        id={`panel-${mode}`}
        aria-labelledby={`tab-${mode}`}
        className={cn(dragging && "border-primary bg-primary-soft")}
        onDragOver={(e) => {
          if (mode !== "notes") return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          if (mode !== "notes") return;
          e.preventDefault();
          setDragging(false);
          void handleFile(e.dataTransfer.files[0]);
        }}
      >
        {mode === "notes" && (
          <div>
            <label htmlFor="paste-text" className="sr-only">
              Your notes
            </label>
            <Textarea
              id="paste-text"
              ref={textRef}
              className="min-h-64"
              value={notesText}
              onChange={(e) => setNotesText(e.target.value)}
              placeholder="Paste or type your notes here, or add them with the buttons below…"
            />
            {interim && <p className="mt-1.5 text-sm font-semibold italic text-muted">{interim}…</p>}
            <CharCount n={text.length} />

            <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Add notes from">
              <label className={cn(ADD_BTN, fileBusy && "pointer-events-none opacity-60")}>
                {fileBusy ? <Spinner className="size-4 text-primary" /> : <FileUp className="size-4" strokeWidth={2.6} aria-hidden />}
                {fileBusy ? "Reading…" : "File"}
                <input
                  id="file-input"
                  type="file"
                  accept=".pdf,.pptx,.docx,.txt,.md"
                  className="sr-only"
                  aria-label="Upload a file (PDF, PowerPoint, Word or text)"
                  onChange={(e) => {
                    void handleFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              <label className={ADD_BTN}>
                <Camera className="size-4" strokeWidth={2.6} aria-hidden /> Photo
                <input
                  id="photo-input"
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  aria-label="Add photos of handwriting or pages"
                  onChange={(e) => {
                    void addPhotos(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
              <AudioNotes onText={(t) => append(t, "speech", "Recorded audio")} onBusy={setAudioBusy} />
              <span className="flex items-center gap-2">
                <MicButton continuous punctuate label="Dictate" onText={(t) => append(t, "speech", "Spoken notes", " ")} onInterim={setInterim} onListening={setDictating} className="size-10 rounded-2xl" />
                <span className={cn("text-sm font-extrabold", dictating ? "text-coral" : "text-text-2")}>{dictating ? "Listening… tap the mic to stop" : "Dictate"}</span>
              </span>
            </div>
            <p className="mt-2 text-xs font-semibold text-muted">Files: PDF, PowerPoint, Word, .txt or .md up to 4 MB. Audio and photos are read on the spot and never stored.</p>

            {fileError && <InlineError>{fileError}</InlineError>}
            {photoError && <InlineError>{photoError}</InlineError>}
            {photos.length > 0 && (
              <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                {photos.map((p) => (
                  <li key={p.id} className="relative overflow-hidden rounded-xl border border-border bg-surface-2">
                    {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
                    <img src={p.url} alt={`Photo: ${p.name}`} className="h-20 w-full object-cover" />
                    <div className="flex items-center gap-1.5 p-1.5 text-xs font-semibold">
                      {(p.status === "working" || p.status === "queued") && <Spinner className="size-3 text-primary" />}
                      <span className={p.status === "error" ? "text-coral" : p.status === "done" ? "text-green" : "text-text-2"}>
                        {p.status === "queued" ? "Waiting…" : p.status === "working" ? "Reading…" : p.status === "done" ? "Added" : (p.error ?? "Failed")}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removePhoto(p.id)}
                      aria-label={`Remove ${p.name}`}
                      className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-surface/90 text-text shadow-sm hover:bg-surface"
                    >
                      <X className="size-3.5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {spoken && text.length >= MIN_CHARS && (
              <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl bg-blue-soft p-3">
                <span className="min-w-0 flex-1 text-sm font-bold">Spoken words come out as one long ramble. Lin can tidy them into clean notes.</span>
                <Button size="sm" variant="secondary" disabled={tidying || audioBusy} onClick={() => void tidy()}>
                  {tidying ? <Spinner /> : <Sparkles className="size-4" strokeWidth={2.6} aria-hidden />}
                  {tidying ? (progress?.label ?? "Tidying…") : "Tidy into notes"}
                </Button>
              </div>
            )}

            {!text && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold text-text-2">No notes handy? Try a sample:</span>
                {SAMPLES.map((sm) => (
                  <button
                    key={sm.id}
                    type="button"
                    onClick={() => {
                      setNotesText(sm.notes);
                      if (!title.trim()) setTitle(sm.title);
                    }}
                    className="h-8 rounded-full border border-border bg-surface px-3 font-bold text-primary hover:bg-surface-2"
                  >
                    {sm.title} <span className="font-semibold text-text-2">({sm.subject})</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {mode === "cards" && (
          <div>
            <div className="mb-4 flex gap-2" role="group" aria-label="Import source">
              {(["quizlet", "anki"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={importMode === m}
                  onClick={() => setImportMode(m)}
                  className={cn(
                    "h-9 rounded-full border px-4 text-sm font-semibold transition-colors",
                    importMode === m ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-text-2 hover:bg-surface-2",
                  )}
                >
                  {m === "quizlet" ? "Quizlet" : "Anki"}
                </button>
              ))}
            </div>

            {importMode === "quizlet" ? (
              <div>
                <p className="mb-2 text-sm text-text-2">In Quizlet: ⋯ menu &gt; Export &gt; Copy text, then paste here.</p>
                <label htmlFor="quizlet-text" className="sr-only">
                  Quizlet export
                </label>
                <Textarea id="quizlet-text" className="min-h-48" value={quizletText} onChange={(e) => setQuizletText(e.target.value)} placeholder={"term\tdefinition\nterm\tdefinition"} />
              </div>
            ) : (
              <div>
                <label
                  htmlFor="anki-input"
                  className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-border px-4 py-8 text-center transition-colors focus-within:border-primary hover:bg-surface-2"
                >
                  {ankiBusy ? <Spinner className="size-6 text-primary" /> : <Upload className="size-7 text-primary" aria-hidden />}
                  <span className="font-bold">{ankiBusy ? "Reading your deck…" : "Choose an Anki deck (.apkg) or text export (.txt)"}</span>
                  <input
                    id="anki-input"
                    type="file"
                    accept=".apkg,.txt"
                    className="sr-only"
                    onChange={(e) => {
                      void handleAnki(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                {ankiError && <InlineError>{ankiError}</InlineError>}
              </div>
            )}

            {cards.length > 0 ? (
              <div className="mt-4">
                <p className="mb-2 text-sm font-bold">
                  Found {fmtCount(cards.length)} card{cards.length === 1 ? "" : "s"}
                  {cards.length > 240 ? " (the first 240 will be used)" : ""}
                </p>
                <ul className="divide-y divide-border rounded-xl border border-border">
                  {cards.slice(0, 5).map((c, i) => (
                    <li key={i} className="grid gap-1 p-3 text-sm sm:grid-cols-[1fr_2fr] sm:gap-4">
                      <span className="font-bold">{c.term}</span>
                      <span className="text-text-2">{c.definition.length > 140 ? c.definition.slice(0, 140) + "…" : c.definition}</span>
                    </li>
                  ))}
                </ul>
                {cards.length > 5 && <p className="mt-1.5 text-xs text-muted">and {fmtCount(cards.length - 5)} more</p>}
              </div>
            ) : (
              importMode === "quizlet" &&
              quizletText.trim() && <p className="mt-3 text-sm font-semibold text-amber">We can&apos;t find any cards yet. Each line should look like &quot;term, definition&quot;.</p>
            )}
          </div>
        )}
      </Card>

      {error && <InlineError>{error}</InlineError>}

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor="nb-title" className="mb-1.5 block text-sm font-bold">
            Title <span className="font-medium text-muted">(optional, Lin can name it)</span>
          </label>
          <Input id="nb-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="e.g. Photosynthesis, Chapter 4" />
        </div>
        <Button size="lg" onClick={() => void build()} disabled={!valid} className="w-full sm:w-auto">
          Build my study set
        </Button>
      </div>

      <p className="mt-6 text-center text-xs text-muted">Files, photos and audio are read to pull out text and aren&apos;t stored. Notes stay private.</p>
    </>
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
          <NewNotebook />
        </Suspense>
      </div>
    </AppShell>
  );
}
