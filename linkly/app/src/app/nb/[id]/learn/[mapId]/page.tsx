"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Play, Square } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { NotebookMissing } from "@/components/NotebookHeader";
import { DiagramView } from "@/components/learn/DiagramView";
import { Button, ButtonLink, Label } from "@/components/ui";
import { callAi } from "@/lib/ai/client";
import { topicDiagram } from "@/lib/diagram";
import { linkStatement, walkInput, walkSteps } from "@/lib/lesson";
import { updateMap } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import { speak, speakSupported, stopSpeaking } from "@/lib/voice/speak";
import { cn } from "@/lib/util";

/** A topic read as a page: its diagram, then the reasoning behind each connection, which can be read aloud. */
export default function WalkthroughPage() {
  const { id, mapId } = useParams<{ id: string; mapId: string }>();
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
    <AppShell>
      <article className="prose-page mx-auto">
        <header className="mb-8 space-y-2">
          <div className="label">
            <Link href={`/nb/${nb.id}`} className="hover:text-text">
              {nb.title}
            </Link>{" "}
            / Topic {i + 1} of {nb.maps.length}
          </div>
          <h1 className="text-3xl sm:text-4xl">{map.title}</h1>
        </header>

        <DiagramView diagram={topicDiagram(map)} titled={false} />

        <section className="mt-10 border-t border-ink pt-4" aria-labelledby="walk-h">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 id="walk-h" className="label !text-text">
              Walkthrough
            </h2>
            {canSpeak && steps.length > 0 && (
              <Button variant="secondary" size="sm" onClick={() => (at === null ? void play(0) : stop())} aria-pressed={at !== null}>
                {at === null ? <Play className="size-3.5" strokeWidth={1.5} aria-hidden /> : <Square className="size-3 fill-current" aria-hidden />}
                {at === null ? "Read aloud" : "Stop"}
              </Button>
            )}
          </div>
          {steps.length === 0 ? (
            <p className="text-text-2">
              This topic has ideas but no connections yet.{" "}
              <Link href={`/nb/${nb.id}/map/${map.id}`} className="link">
                Connect them
              </Link>{" "}
              to get a walkthrough.
            </p>
          ) : (
            <>
              {intro && (
                <p id="para-0" className={cn("text-[1.125rem] leading-relaxed", at === 0 && "marker")}>
                  {intro}
                </p>
              )}
              <ol className="mt-5 space-y-5">
                {steps.map((s, k) => {
                  const link = map.links.find((l) => l.id === s.linkId);
                  return (
                    <li key={s.linkId} id={`para-${k + 1}`} className="grid grid-cols-[1.75rem_1fr] gap-x-2">
                      <span className="ui pt-1 text-[0.8125rem] tabular-nums text-muted">{k + 1}</span>
                      <div>
                        {link && <Label className="!text-text">{linkStatement(map, link)}</Label>}
                        <p className="mt-1 text-[1.0625rem] leading-relaxed">
                          <span className={at === k + 1 ? "marker" : undefined}>{s.say}</span>
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
              {outro && (
                <p id={`para-${steps.length + 1}`} className="mt-6 italic text-text-2">
                  <span className={at === steps.length + 1 ? "marker" : undefined}>{outro}</span>
                </p>
              )}
              {writing && <p className="ui mt-4 text-[0.75rem] text-muted" role="status">Writing a fuller walkthrough</p>}
            </>
          )}
        </section>

        <footer className="mt-10 flex flex-wrap gap-3 border-t border-border pt-6">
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
