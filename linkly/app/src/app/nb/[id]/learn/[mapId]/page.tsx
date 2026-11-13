"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, ChevronLeft, GraduationCap, Volume2, VolumeX } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Ky, Lin } from "@/components/Lin";
import { DiagramView } from "@/components/learn/DiagramView";
import { WalkMap } from "@/components/learn/WalkMap";
import { useToast } from "@/components/Toast";
import { Button, ButtonLink, EmptyState, Spinner } from "@/components/ui";
import { callAi } from "@/lib/ai/client";
import { diagramInput, sketchInput, walkInput, walkSteps } from "@/lib/lesson";
import { updateMap } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import { linkVerb, type ConceptMap, type Lesson, type Notebook } from "@/lib/types";
import { cn } from "@/lib/util";

type Step = "picture" | "walk";

export default function LearnPage() {
  const { id, mapId } = useParams<{ id: string; mapId: string }>();
  const { getNotebook } = useLinkly();
  const nb = getNotebook(id);
  const map = nb?.maps.find((m) => m.id === mapId);
  return (
    <AppShell focus>
      {nb && map ? (
        <Lesson key={map.id} nb={nb} map={map} />
      ) : (
        <EmptyState title="Map not found" body="It may have been deleted.">
          <ButtonLink href="/home">Back home</ButtonLink>
        </EmptyState>
      )}
    </AppShell>
  );
}

function StepDots({ step }: { step: Step }) {
  const steps: { id: Step | "quiz"; label: string }[] = [
    { id: "picture", label: "Big picture" },
    { id: "walk", label: "Walkthrough" },
    { id: "quiz", label: "Quiz" },
  ];
  const at = steps.findIndex((s) => s.id === step);
  return (
    <ol className="flex items-center gap-1.5 text-xs font-bold" aria-label="Lesson steps">
      {steps.map((s, i) => (
        <li key={s.id} className="flex items-center gap-1.5" aria-current={i === at ? "step" : undefined}>
          <span className={cn("flex size-6 items-center justify-center rounded-full", i < at ? "bg-primary text-on-primary" : i === at ? "bg-primary-soft text-primary-text ring-2 ring-primary" : "bg-surface-2 text-text-2")}>
            {i + 1}
          </span>
          <span className={cn("hidden sm:inline", i === at ? "text-text" : "text-text-2")}>{s.label}</span>
          {i < steps.length - 1 && <span aria-hidden className="mx-1 h-0.5 w-4 rounded bg-border sm:w-6" />}
        </li>
      ))}
    </ol>
  );
}

function Lesson({ nb, map }: { nb: Notebook; map: ConceptMap }) {
  const { updateNotebook } = useLinkly();
  const [step, setStep] = useState<Step>("picture");
  const [diagramError, setDiagramError] = useState<string | null>(null);
  const [walkError, setWalkError] = useState<string | null>(null);
  const [loadingDiagram, setLoadingDiagram] = useState(false);
  const [loadingWalk, setLoadingWalk] = useState(false);
  const lesson = map.lesson;
  const [sketching, setSketching] = useState(false);
  const asked = useRef({ diagram: false, walk: false });
  const toast = useToast();

  const saveLesson = useCallback(
    (fn: (l: Lesson) => Lesson) => updateNotebook(nb.id, (cur) => updateMap(cur, map.id, (m) => ({ ...m, lesson: fn(m.lesson ?? { createdAt: new Date().toISOString() }) }))),
    [nb.id, map.id, updateNotebook],
  );

  const drawPicture = useCallback(async () => {
    setSketching(true);
    try {
      const sk = await callAi("sketch", sketchInput(nb, map));
      saveLesson((l) => ({ ...l, sketch: sk }));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Lin couldn't draw that one. Try again.", "bad");
    } finally {
      setSketching(false);
    }
  }, [nb, map, saveLesson, toast]);

  const drawDiagram = useCallback(async () => {
    setLoadingDiagram(true);
    setDiagramError(null);
    try {
      const d = await callAi("diagram", diagramInput(nb, map));
      saveLesson((l) => ({ ...l, diagram: d }));
    } catch (e) {
      setDiagramError(e instanceof Error ? e.message : "Lin couldn't draw this one.");
    } finally {
      setLoadingDiagram(false);
    }
  }, [nb, map, saveLesson]);

  const writeWalk = useCallback(async () => {
    if (!map.links.length) return;
    setLoadingWalk(true);
    setWalkError(null);
    try {
      const w = await callAi("walkthrough", walkInput(nb, map));
      saveLesson((l) => ({ ...l, walk: w }));
    } catch (e) {
      setWalkError(e instanceof Error ? e.message : "Lin couldn't narrate this one.");
    } finally {
      setLoadingWalk(false);
    }
  }, [nb, map, saveLesson]);

  // Draw the lesson once; it's saved on the map so it isn't redrawn next time.
  useEffect(() => {
    if (!lesson?.diagram && !asked.current.diagram) {
      asked.current.diagram = true;
      void drawDiagram();
    }
    if (!lesson?.walk && !asked.current.walk && map.links.length) {
      asked.current.walk = true;
      void writeWalk();
    }
  }, [lesson, drawDiagram, writeWalk, map.links.length]);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Link href={`/nb/${nb.id}`} className="flex h-9 items-center gap-1 rounded-full pl-1 pr-3 text-sm font-bold text-text-2 hover:bg-surface-2">
          <ChevronLeft className="size-4" aria-hidden /> <span className="max-w-40 truncate">{nb.title}</span>
        </Link>
        <div className="ml-auto">
          <StepDots step={step} />
        </div>
      </div>
      <h1 className="text-3xl leading-tight">
        <span className="text-text-2">Learn:</span> {map.title}
      </h1>

      {step === "picture" ? (
        <section className="mt-5 space-y-4" aria-label="Big picture">
          {lesson?.diagram ? (
            <DiagramView diagram={lesson.diagram} hideTitle sketch={lesson.sketch} onSketch={() => void drawPicture()} sketching={sketching} onRedraw={loadingDiagram ? undefined : () => void drawDiagram()} />
          ) : diagramError ? (
            <div role="alert" className="rounded-3xl border border-coral bg-coral-soft p-5">
              <p className="font-bold text-coral">{diagramError}</p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" onClick={() => void drawDiagram()}>
                  Try again
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setStep("walk")}>
                  Skip the picture
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-3xl border border-border bg-surface px-6 py-14 text-center" role="status">
              <Lin mood="thinking" size={84} />
              <p className="font-bold">Lin is drawing the big picture…</p>
              <p className="max-w-sm text-sm text-text-2">Turning your notes into a diagram. With a local AI this can take a minute.</p>
              <Spinner className="text-primary" />
            </div>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <ButtonLink href={`/session?nb=${nb.id}&map=${map.id}`} variant="ghost">
              Skip to the quiz
            </ButtonLink>
            <Button size="lg" onClick={() => setStep("walk")}>
              {map.links.length ? (
                <>
                  Walk me through the links <ArrowRight className="size-5" aria-hidden />
                </>
              ) : (
                "Continue"
              )}
            </Button>
          </div>
        </section>
      ) : (
        <Walk nb={nb} map={map} loading={loadingWalk} error={walkError} onRetry={() => void writeWalk()} onBack={() => setStep("picture")} />
      )}
    </div>
  );
}

function useSpeech() {
  const [on, setOn] = useState(false);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const say = useCallback(
    (text: string) => {
      if (!on || !supported) return;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
    },
    [on, supported],
  );
  useEffect(() => () => {
    if (supported) window.speechSynthesis.cancel();
  }, [supported]);
  return { on, setOn, say, supported };
}

function Walk({ nb, map, loading, error, onRetry, onBack }: { nb: Notebook; map: ConceptMap; loading: boolean; error: string | null; onRetry: () => void; onBack: () => void }) {
  const steps = useMemo(() => walkSteps(map, map.lesson?.walk), [map]);
  // -1 = intro, steps.length = outro
  const [i, setI] = useState(-1);
  const speech = useSpeech();
  const label = (id: string) => map.concepts.find((c) => c.id === id)?.label ?? "";
  const cur = i >= 0 && i < steps.length ? steps[i] : null;
  const link = cur ? map.links.find((l) => l.id === cur.linkId) : undefined;
  const visited = useMemo(() => new Set(steps.slice(0, Math.max(0, Math.min(i, steps.length))).map((s) => s.linkId)), [steps, i]);
  const text = i < 0 ? (map.lesson?.walk?.intro ?? `Let's walk through ${map.title} one connection at a time.`) : cur ? cur.say : (map.lesson?.walk?.outro ?? "That's the whole picture. Now let's see if you can explain these links yourself.");
  const last = i >= steps.length;

  const { say } = speech;
  useEffect(() => {
    say(text);
  }, [text, say]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input, textarea")) return;
      if (e.key === "ArrowRight") setI((v) => Math.min(steps.length, v + 1));
      if (e.key === "ArrowLeft") setI((v) => Math.max(-1, v - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [steps.length]);

  if (!map.links.length) {
    return (
      <div className="mt-6 rounded-3xl border border-border bg-surface p-6 text-center">
        <p className="font-bold">This map has no links yet.</p>
        <p className="mt-1 text-text-2">Open the map and connect two ideas, then Lin can walk you through them.</p>
        <ButtonLink href={`/nb/${nb.id}/map/${map.id}`} className="mt-4">
          Open the map
        </ButtonLink>
      </div>
    );
  }

  return (
    <section className="mt-5 space-y-4" aria-label="Walkthrough">
      <div className="overflow-hidden rounded-3xl border border-border bg-surface">
        <WalkMap map={map} current={cur?.linkId ?? null} visited={last ? new Set(steps.map((s) => s.linkId)) : visited} className="block h-48 w-full bg-surface-2/40 sm:h-64" />
        <div className="border-t border-border p-4 sm:p-5">
          {link && (
            <div className="mb-3 flex flex-wrap items-center gap-2 text-base font-extrabold sm:text-lg">
              <span className="rounded-xl bg-blue-soft px-3 py-1 text-blue">{label(link.source)}</span>
              <span className="text-sm font-bold text-text-2">{linkVerb(link.type)}</span>
              <ArrowRight className="size-4 text-text-2" aria-hidden />
              <span className="rounded-xl bg-blue-soft px-3 py-1 text-blue">{label(link.target)}</span>
            </div>
          )}
          <div className="flex items-start gap-3">
            {last ? <Ky size={56} mood="celebrate" /> : <Lin size={56} mood="teach" />}
            <p className="min-h-[3.5rem] flex-1 text-[1.0625rem] leading-relaxed" aria-live="polite">
              {loading && !map.lesson?.walk && i === -1 ? (
                <span className="inline-flex items-center gap-2 text-text-2">
                  <Spinner /> Lin is getting ready to explain…
                </span>
              ) : (
                text
              )}
            </p>
            {speech.supported && (
              <button
                type="button"
                onClick={() => speech.setOn((v) => !v)}
                aria-pressed={speech.on}
                aria-label={speech.on ? "Stop reading aloud" : "Read aloud"}
                className="flex size-10 shrink-0 items-center justify-center rounded-full text-text-2 hover:bg-surface-2"
              >
                {speech.on ? <Volume2 className="size-5 text-primary" aria-hidden /> : <VolumeX className="size-5" aria-hidden />}
              </button>
            )}
          </div>
          {error && (
            <p role="alert" className="mt-3 text-sm font-semibold text-coral">
              {error} Lin will use the notes directly instead.{" "}
              <button type="button" className="underline" onClick={onRetry}>
                Try again
              </button>
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button variant="secondary" onClick={() => (i < 0 ? onBack() : setI((v) => v - 1))}>
          <ArrowLeft className="size-4" aria-hidden /> Back
        </Button>
        <span className="mx-auto text-sm font-bold tabular-nums text-text-2" aria-live="polite">
          {i < 0 ? "Intro" : last ? "Done" : `Link ${i + 1} of ${steps.length}`}
        </span>
        {last ? (
          <ButtonLink href={`/session?nb=${nb.id}&map=${map.id}`} size="lg">
            <GraduationCap className="size-5" aria-hidden /> Quiz me
          </ButtonLink>
        ) : (
          <Button size="lg" onClick={() => setI((v) => v + 1)} autoFocus>
            Next <ArrowRight className="size-5" aria-hidden />
          </Button>
        )}
      </div>
      {last && (
        <p className="text-center text-sm text-text-2">
          Lin will ask you to explain each link in your own words.{" "}
          <button type="button" className="font-bold text-primary underline-offset-2 hover:underline" onClick={() => setI(-1)}>
            Watch again
          </button>
        </p>
      )}
    </section>
  );
}
