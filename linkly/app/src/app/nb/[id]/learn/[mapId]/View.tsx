"use client";
import { useRouteParams } from "@/lib/route-params";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, Play, Square } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { NotebookMissing } from "@/components/NotebookHeader";
import { DiagramView } from "@/components/learn/DiagramView";
import { Button, ButtonLink } from "@/components/ui";
import { callAi } from "@/lib/ai/client";
import { topicDiagram } from "@/lib/diagram";
import { linkStatement, walkInput, walkSteps } from "@/lib/lesson";
import { updateMap } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import { speak, speakSupported, stopSpeaking } from "@/lib/voice/speak";
import { cn } from "@/lib/util";

/** A topic read as a page: its diagram, then the reasoning behind each connection, which can be read aloud. */
export default function WalkthroughPage() {
  const { id, mapId } = useRouteParams();
  const { getNotebook, updateNotebook, ready } = useLinkly();
  const nb = getNotebook(id);
  const map = nb?.maps.find((m) => m.id === mapId);
  const asked = useRef(false);
  const [writing, setWriting] = useState(false);
  const [at, setAt] = useState<number | null>(null); // which paragraph is being read aloud
  const playing = useRef(false);
  const [canSpeak, setCanSpeak] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection must run after mount
    setCanSpeak(speakSupported());
    return () => {
      playing.current = false;
      stopSpeaking();
    };
  }, []);

  // Written once and kept with the topic.
  useEffect(() => {
    if (!nb || !map || map.lesson?.walk || asked.current || !map.links.length) return;
    asked.current = true;
    setWriting(true);
    callAi("walkthrough", walkInput(nb, map))
      .then((w) => updateNotebook(nb.id, (cur) => updateMap(cur, map.id, (m) => ({ ...m, lesson: { ...(m.lesson ?? { createdAt: new Date().toISOString() }), walk: w } }))))
      .catch(() => {})
      .finally(() => setWriting(false));
  }, [nb, map, updateNotebook]);

  const steps = useMemo(() => (map ? walkSteps(map, map.lesson?.walk) : []), [map]);

  if (!nb || !map) return <AppShell>{ready ? <NotebookMissing /> : null}</AppShell>;

  const intro = map.lesson?.walk?.intro ?? "";
  const outro = map.lesson?.walk?.outro ?? "";
  const paragraphs = [intro, ...steps.map((s) => s.say), outro];

  const play = async (from = 0) => {
    playing.current = true;
    for (let i = from; i < paragraphs.length && playing.current; i++) {
      if (!paragraphs[i]) continue;
      setAt(i);
      document.getElementById(`para-${i}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
      await speak(paragraphs[i]);
    }
    playing.current = false;
    setAt(null);
  };
  const stop = () => {
    playing.current = false;
    stopSpeaking();
    setAt(null);
  };

  const i = nb.maps.findIndex((m) => m.id === map.id);
  const next = nb.maps[i + 1];

  return (
    <AppShell narrow>
      <article className="space-y-4">
        <header className="flex items-start gap-1">
          <Link href={`/nb/${nb.id}`} aria-label="Back to notebook" className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-pill hover:bg-surface-2">
            <ChevronLeft className="size-6" strokeWidth={1.75} aria-hidden />
          </Link>
          <div className="min-w-0 flex-1 pt-1">
            <div className="label">
              Topic {i + 1} of {nb.maps.length}
            </div>
            <h1 className="text-[1.5rem] leading-tight sm:text-[2rem]">{map.title}</h1>
          </div>
          {canSpeak && steps.length > 0 && (
            <Button variant={at === null ? "secondary" : "primary"} onClick={() => (at === null ? void play(0) : stop())} aria-pressed={at !== null} className={cn("mt-1 shrink-0 px-5", at === null && "bg-surface")}>
              {at === null ? <Play className="size-4 fill-current" aria-hidden /> : <Square className="size-3.5 fill-current" aria-hidden />}
              {at === null ? "Read aloud" : "Stop"}
            </Button>
          )}
        </header>

        <div className="sheet p-3 sm:p-5">
          <DiagramView diagram={topicDiagram(map)} titled={false} sketch={map.lesson?.sketch} />
        </div>

        <section aria-labelledby="walk-h" className="space-y-3">
          <h2 id="walk-h" className="px-1 text-[1.25rem]">
            Walkthrough
          </h2>
          {steps.length === 0 ? (
            <p className="sheet p-4 text-text-2">
              No connections yet.{" "}
              <Link href={`/nb/${nb.id}/map/${map.id}`} className="font-semibold text-text underline underline-offset-4">
                Connect the ideas
              </Link>
            </p>
          ) : (
            <>
              {intro && (
                <p id="para-0" className="read px-1 text-[1.0625rem]">
                  <span className={at === 0 ? "marker" : undefined}>{intro}</span>
                </p>
              )}
              <ol className="relative space-y-3 pl-10 before:absolute before:bottom-6 before:left-[0.9rem] before:top-6 before:border-l before:border-dashed before:border-ink/30">
                {steps.map((s, k) => {
                  const link = map.links.find((l) => l.id === s.linkId);
                  return (
                    <li key={s.linkId} id={`para-${k + 1}`} className={cn("sheet relative p-4 transition-colors", at === k + 1 && "ring-2 ring-ink")}>
                      <span className={cn("absolute -left-10 top-4 flex size-7 items-center justify-center rounded-pill border border-ink font-display text-[0.875rem] font-bold", at === k + 1 ? "bg-hl-yellow" : "bg-surface")}>{k + 1}</span>
                      <div className="ui text-[0.875rem] font-medium text-text-2">
                        {link && linkStatement(map, link)}
                      </div>
                      <p className="read mt-2 text-[1.0625rem]">{s.say}</p>
                    </li>
                  );
                })}
              </ol>
              {outro && (
                <p id={`para-${steps.length + 1}`} className="read px-1 italic text-text-2">
                  <span className={at === steps.length + 1 ? "marker" : undefined}>{outro}</span>
                </p>
              )}
              {writing && <p className="ui text-center text-[0.75rem] text-muted" role="status">Writing a fuller walkthrough…</p>}
            </>
          )}
        </section>

        <footer className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap">
          <ButtonLink href={`/session?mode=explain&nb=${nb.id}&map=${map.id}`}>Now explain it back</ButtonLink>
          {map.links.length > 0 && (
            <ButtonLink href={`/session?nb=${nb.id}&map=${map.id}`} variant="secondary">
              Quiz this topic
            </ButtonLink>
          )}
          {next && (
            <ButtonLink href={`/nb/${nb.id}/learn/${next.id}`} variant="ghost">
              Next topic: {next.title}
            </ButtonLink>
          )}
        </footer>
      </article>
    </AppShell>
  );
}
