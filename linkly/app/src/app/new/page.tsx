"use client";
import { apiUrl } from "@/lib/api";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Camera, FileUp, Keyboard, Layers, Mic, PenLine, Sparkles, TriangleAlert, Upload, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MicButton, speechSupported } from "@/components/MicButton";
import { useToast } from "@/components/Toast";
import { Badge, Button, Card, Input, Spinner, Textarea } from "@/components/ui";
import { callAi } from "@/lib/ai/client";
import { parseAnkiTxt, parseApkg } from "@/lib/import/anki";
import { parseQuizlet } from "@/lib/import/quizlet";
import { emptyNotebook, headingOf, mapsFromExtract, MAX_NOTES_CHARS, notebookFromFlashcards, sourceInfo, studyCards, withGhostLinks, type Flashcard } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import type { SourceKind } from "@/lib/types";
import { cn } from "@/lib/util";
import { SAMPLES } from "@/lib/samples";
import { tidyMap } from "@/lib/layout";

const TABS = [
  { id: "paste", label: "Type or paste", icon: Keyboard },
  { id: "topic", label: "Just a topic", icon: Sparkles },
  { id: "file", label: "Upload file", icon: FileUp },
  { id: "speak", label: "Speak", icon: Mic },
  { id: "photo", label: "Photo of notes", icon: Camera },
  { id: "import", label: "Import flashcards", icon: Layers },
] as const;
type TabId = (typeof TABS)[number]["id"];

const MIN_CHARS = 20;
const MAX_SEND = 60_000;
const MAX_FILE = 4 * 1024 * 1024;
const MAX_IMAGES = 5;

const MESSAGES = ["Reading your notes…", "Finding the key ideas…", "Sketching your maps…", "Almost there…"];
const TOPIC_MESSAGES = ["Researching your topic…", "Writing your study notes…", "Making flashcards…", "Sketching your maps…", "Almost there…"];

const LEVELS = [
  { id: "intro", label: "Just starting" },
  { id: "course", label: "Class level" },
  { id: "deep", label: "Deep dive" },
] as const;
type Level = (typeof LEVELS)[number]["id"];
const TOPIC_IDEAS = ["How does photosynthesis work?", "Supply and demand", "Causes of World War I", "Big O notation"];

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

function NewNotebook() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const { saveNotebook } = useLinkly();

  const initial = params.get("tab");
  const [tab, setTab] = useState<TabId>(TABS.some((t) => t.id === initial) ? (initial as TabId) : "paste");
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [pasteText, setPasteText] = useState("");

  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState<Level>("course");

  const [fileText, setFileText] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileKind, setFileKind] = useState<SourceKind>("text");
  const [fileBusy, setFileBusy] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const [speechText, setSpeechText] = useState("");
  const [interim, setInterim] = useState("");
  const [canSpeak, setCanSpeak] = useState(true);

  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [photoText, setPhotoText] = useState("");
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

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection must run after mount
    setCanSpeak(speechSupported());
  }, []);

  useEffect(() => {
    if (!building) return;
    const n = tab === "topic" ? TOPIC_MESSAGES.length : MESSAGES.length;
    const t = setInterval(() => setMsgIdx((i) => Math.min(i + 1, n - 1)), 3500);
    return () => clearInterval(t);
  }, [building, tab]);

  const quizletCards = useMemo(() => parseQuizlet(quizletText), [quizletText]);

  const textFor = (t: TabId): string =>
    t === "paste" ? pasteText : t === "file" ? fileText : t === "speak" ? speechText : t === "photo" ? photoText : "";
  const text = textFor(tab).trim();
  const cards = importMode === "quizlet" ? quizletCards : ankiCards;

  const valid =
    tab === "import"
      ? cards.length >= 2
      : tab === "topic"
        ? topic.trim().length >= 3 && topic.trim().length <= 500
        : text.length >= MIN_CHARS && text.length <= (tab === "paste" ? MAX_SEND : MAX_NOTES_CHARS) && !(tab === "file" && fileBusy) && !(tab === "photo" && photoBusy);

  // ---------- tabs ----------
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    let next = -1;
    if (e.key === "ArrowRight") next = (i + 1) % TABS.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TABS.length - 1;
    if (next < 0) return;
    e.preventDefault();
    setTab(TABS[next].id);
    setError(null);
    tabRefs.current[next]?.focus();
  };

  // ---------- file upload ----------
  const handleFile = useCallback(async (file: File | undefined) => {
    if (!file) return;
    setFileError(null);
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
      const res = await fetch(apiUrl("/api/extract-file"), { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { text?: string; name?: string; kind?: string; error?: string };
      if (!res.ok || !data.text) throw new Error(data.error ?? "We couldn't read any text from that file.");
      setFileText(data.text.slice(0, MAX_SEND));
      setFileName(data.name ?? file.name);
      setFileKind(data.kind === "pdf" ? "pdf" : data.kind === "slides" ? "slides" : "text");
    } catch (e) {
      setFileError(e instanceof Error ? e.message : "We couldn't read that file. Please try again.");
    } finally {
      setFileBusy(false);
    }
  }, []);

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
        // The AI reads handwriting best; without it (no key, offline), the device reads the print itself.
        let t = "";
        try {
          t = (await callAi("transcribe", { mimeType: "image/jpeg", dataBase64: b64 })).text.trim();
        } catch {
          const { readPhotoOnDevice } = await import("@/lib/import/ocr");
          t = (await readPhotoOnDevice(b64)).trim();
        }
        if (!t) throw new Error("No writing found in this photo. Try better light.");
        setPhotoText((prev) => (prev ? prev + "\n\n" : "") + t);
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
    setBuilding(true);
    try {
      let nb;
      if (tab === "topic") {
        // No notes: the AI writes study notes and flashcards, then the notes become maps like any others.
        const set = await callAi("generate", { topic: topic.trim(), level });
        const notes = set.notes.trim();
        const t = title.trim() || set.title || topic.trim().slice(0, 60);
        nb = emptyNotebook(t);
        nb.subject = set.subject;
        nb.notes = notes.slice(0, MAX_NOTES_CHARS);
        nb.sources = [sourceInfo("topic", `AI study set: ${topic.trim().slice(0, 80)}`, notes)];
        nb.flashcards = studyCards(set.flashcards);
        if (notes.length >= MIN_CHARS) {
          try {
            const out = await callAi("extract", { notes: notes.slice(0, MAX_SEND), title: t });
            nb.maps = mapsFromExtract(out);
          } catch {
            nb.maps = []; // flashcards still work; maps can be retried by adding notes
          }
        }
        if (!nb.maps.length && !nb.flashcards.length) throw new Error("Couldn't build a study set for that. Try wording the topic differently.");
      } else if (tab === "import") {
        const deckTitle = title.trim() || (importMode === "anki" ? ankiTitle : "Quizlet set") || "Flashcards";
        nb = notebookFromFlashcards(deckTitle, cards, importMode);
        // Links are proposed between the cards; they show up as dashed links to explain.
        nb.maps = await Promise.all(
          nb.maps.map(async (map) => {
            if (map.concepts.length < 2) return map;
            try {
              const { links } = await callAi("suggest", {
                concepts: map.concepts.slice(0, 15).map((c) => ({ id: c.id, label: c.label, description: c.description?.slice(0, 500) })),
              });
              return tidyMap(withGhostLinks(map, links));
            } catch {
              return map; // links are optional; the student can draw their own
            }
          }),
        );
      } else {
        const notes = text;
        const t = title.trim();
        const heading = t || headingOf(notes);
        const out = await callAi("extract", { notes: notes.slice(0, MAX_SEND), ...(heading ? { title: heading } : {}) });
        nb = emptyNotebook(heading || out.title);
        nb.subject = out.subject;
        nb.notes = notes.slice(0, MAX_NOTES_CHARS);
        const kind: SourceKind = tab === "file" ? fileKind : tab === "speak" ? "speech" : tab === "photo" ? "image" : "text";
        const name = tab === "file" ? fileName : tab === "speak" ? "Spoken notes" : tab === "photo" ? `Photo notes (${photos.filter((p) => p.status === "done").length})` : "Typed notes";
        nb.sources = [sourceInfo(kind, name, notes)];
        nb.maps = mapsFromExtract(out);
        if (!nb.maps.length) throw new Error("No clear ideas were found in these notes. Try adding a bit more detail.");
      }
      saveNotebook(nb);
      // The notebook opens on its diagrams.
      router.push(`/nb/${nb.id}`);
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
        <span className="relative flex size-20 items-center justify-center">
          <span className="absolute inset-0 animate-spin rounded-full border-[3px] border-surface-3 border-t-ink" aria-hidden />
          <PenLine className="size-7 animate-pulse" strokeWidth={2} aria-hidden />
        </span>
        <h2 className="text-2xl">{(tab === "topic" ? TOPIC_MESSAGES : MESSAGES)[msgIdx]}</h2>
        <p className="max-w-sm text-text-2">This usually takes under a minute (a few minutes with a local AI on a laptop). Your notes are safe.</p>
      </Card>
    );
  }

  return (
    <>
      <div className="mb-5">
        <h1 className="text-4xl">
          <span className="text-muted">New</span> notebook
        </h1>
        <p className="mt-1 text-text-2">Bring in your notes, or just name a topic. Linkly finds the ideas, draws how they connect, and builds your study material from them.</p>
      </div>

      <div className="mb-4">
        <label htmlFor="nb-title" className="mb-1.5 block px-1 text-[0.9375rem] font-medium">
          Title <span className="font-medium text-muted">(optional)</span>
        </label>
        <Input id="nb-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="e.g. Photosynthesis, Chapter 4" />
      </div>

      <div role="tablist" aria-label="How do you want to add notes?" className="mb-3 flex flex-wrap gap-2">
        {TABS.map((t, i) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={active}
              aria-controls={`panel-${t.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => {
                setTab(t.id);
                setError(null);
              }}
              onKeyDown={(e) => onTabKey(e, i)}
              className={cn(
                "flex h-11 items-center gap-2 rounded-full px-4 text-[0.875rem] font-medium transition-colors",
                active ? "bg-ink text-on-primary" : "bg-surface text-text-2 hover:text-text",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {t.label}
            </button>
          );
        })}
      </div>

      <Card role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "paste" && (
          <div>
            <label htmlFor="paste-text" className="sr-only">
              Your notes
            </label>
            <Textarea id="paste-text" className="min-h-72" value={pasteText} onChange={(e) => setPasteText(e.target.value)} placeholder="Paste or type your notes here…" />
            <CharCount n={pasteText.trim().length} />
            {!pasteText.trim() && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold text-text-2">No notes handy? Try a sample:</span>
                {SAMPLES.map((sm) => (
                  <button
                    key={sm.id}
                    type="button"
                    onClick={() => {
                      setPasteText(sm.notes);
                      if (!title.trim()) setTitle(sm.title);
                    }}
                    className="h-9 rounded-full bg-surface px-4 font-medium hover:bg-surface-3 active:scale-[0.98]"
                  >
                    {sm.title} <span className="font-semibold text-text-2">({sm.subject})</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "topic" && (
          <div>
            <label htmlFor="topic-text" className="mb-1.5 block text-sm font-bold">
              What do you want to learn?
            </label>
            <Textarea
              id="topic-text"
              className="min-h-28"
              value={topic}
              maxLength={500}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="A topic or a question, e.g. “How do vaccines work?”"
            />
            {!topic.trim() && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold text-text-2">Ideas:</span>
                {TOPIC_IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => setTopic(idea)}
                    className="h-9 rounded-full bg-surface px-4 font-medium hover:bg-surface-3 active:scale-[0.98]"
                  >
                    {idea}
                  </button>
                ))}
              </div>
            )}
            <fieldset className="mt-4">
              <legend className="mb-1.5 text-sm font-bold">How deep?</legend>
              <div className="flex flex-wrap gap-2">
                {LEVELS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    aria-pressed={level === l.id}
                    onClick={() => setLevel(l.id)}
                    className={cn(
                      "h-9 rounded-full border px-4 text-sm font-semibold transition-colors",
                      level === l.id ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-text-2 hover:bg-surface-2",
                    )}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </fieldset>
            <p className="ui mt-4 rounded-[22px] bg-surface-2 p-3 text-[0.8125rem] text-text-2">
              Linkly writes study notes and flashcards, then draws diagrams from the notes. AI can make mistakes, so check key facts against your class materials.
            </p>
          </div>
        )}

        {tab === "file" && (
          <div>
            <label
              htmlFor="file-input"
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                void handleFile(e.dataTransfer.files[0]);
              }}
              className={cn(
                "flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-10 text-center transition-colors focus-within:border-primary",
                dragging ? "border-ink bg-surface-2" : "border-ink/30 bg-surface hover:border-ink",
              )}
            >
              {fileBusy ? <Spinner className="size-6 text-primary" /> : <Upload className="size-7 text-primary" aria-hidden />}
              <span className="font-bold">{fileBusy ? "Reading your file…" : "Drop a file here, or tap to choose"}</span>
              <span className="text-sm text-text-2">PDF, PowerPoint, Word, .txt or .md. Up to 4 MB.</span>
              <input
                id="file-input"
                type="file"
                accept=".pdf,.pptx,.docx,.txt,.md"
                className="sr-only"
                onChange={(e) => {
                  void handleFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            {fileError && <InlineError>{fileError}</InlineError>}
            {fileText && (
              <div className="mt-4">
                <div className="mb-1.5 flex items-center gap-2 text-sm font-bold">
                  Text from {fileName} <Badge tone="info">Editable</Badge>
                </div>
                <Textarea className="min-h-64" aria-label="Text from your file" value={fileText} onChange={(e) => setFileText(e.target.value)} />
                <CharCount n={fileText.trim().length} />
              </div>
            )}
          </div>
        )}

        {tab === "speak" && (
          <div>
            {canSpeak ? (
              <div className="flex flex-col items-center gap-2 py-3">
                <MicButton continuous size="lg" label="Start dictating" onText={(t) => setSpeechText((p) => (p ? p + " " : "") + t)} onInterim={setInterim} />
                <p className="text-sm font-semibold text-text-2" aria-live="polite">
                  {interim ? "Listening…" : "Tap the mic and start talking. Tap again to stop."}
                </p>
                {interim && <p className="max-w-md text-center text-sm italic text-muted">{interim}</p>}
              </div>
            ) : (
              <p className="rounded-xl bg-amber-soft p-3 text-sm font-semibold text-amber">Speech-to-text works in Chrome, Edge and Safari. You can type instead.</p>
            )}
            <label htmlFor="speech-text" className="sr-only">
              Dictated notes
            </label>
            <Textarea
              id="speech-text"
              className="mt-3 min-h-56"
              value={speechText}
              onChange={(e) => setSpeechText(e.target.value)}
              placeholder="Your words will appear here. You can edit them."
            />
            <CharCount n={speechText.trim().length} />
          </div>
        )}

        {tab === "photo" && (
          <div>
            <label
              htmlFor="photo-input"
              className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-ink/40 bg-surface px-4 py-8 text-center transition-colors focus-within:border-ink hover:border-ink"
            >
              <Camera className="size-7 text-primary" aria-hidden />
              <span className="font-bold">Take or choose photos of your notes</span>
              <span className="text-sm text-text-2">Up to {MAX_IMAGES} photos. Handwriting works best with good light and dark ink.</span>
              <input
                id="photo-input"
                type="file"
                accept="image/*"
                multiple
                capture="environment"
                className="sr-only"
                onChange={(e) => {
                  void addPhotos(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            {photoError && <InlineError>{photoError}</InlineError>}
            {photos.length > 0 && (
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photos.map((p) => (
                  <li key={p.id} className="relative overflow-hidden rounded-xl border border-border bg-surface-2">
                    {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
                    <img src={p.url} alt={`Photo: ${p.name}`} className="h-28 w-full object-cover" />
                    <div className="flex items-center gap-1.5 p-2 text-xs font-semibold">
                      {(p.status === "working" || p.status === "queued") && <Spinner className="size-3 text-primary" />}
                      <span className={p.status === "error" ? "text-coral" : p.status === "done" ? "text-green" : "text-text-2"}>
                        {p.status === "queued" ? "Waiting…" : p.status === "working" ? "Reading…" : p.status === "done" ? "Done" : (p.error ?? "Failed")}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removePhoto(p.id)}
                      aria-label={`Remove ${p.name}`}
                      className="absolute right-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-surface/90 text-text shadow-sm hover:bg-surface"
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {(photoText || photos.some((p) => p.status === "done")) && (
              <div className="mt-4">
                <div className="mb-1.5 flex items-center gap-2 text-sm font-bold">
                  What was read <Badge tone="info">Editable</Badge>
                </div>
                <Textarea className="min-h-56" aria-label="Text read from your photos" value={photoText} onChange={(e) => setPhotoText(e.target.value)} />
                <CharCount n={photoText.trim().length} />
              </div>
            )}
          </div>
        )}

        {tab === "import" && (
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
                  className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-ink/40 bg-surface px-4 py-8 text-center transition-colors focus-within:border-ink hover:border-ink"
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

      <div className="mt-5 flex justify-end">
        <Button size="lg" onClick={() => void build()} disabled={!valid} className="w-full sm:w-auto">
          {tab === "topic" ? "Make my study set" : "Build my notebook"}
        </Button>
      </div>

      <p className="mt-6 text-center text-xs text-muted">Files are read to pull out text and aren&apos;t stored. Notes stay private.</p>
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
