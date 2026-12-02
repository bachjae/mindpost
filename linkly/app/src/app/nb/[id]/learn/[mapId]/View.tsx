"use client";
import { useRouteParams } from "@/lib/route-params";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, Play, Square } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { NotebookMissing } from "@/components/NotebookHeader";
import { DiagramView } from "@/components/learn/DiagramView";
import { Button, ButtonLink, Spinner } from "@/components/ui";
import { callAi } from "@/lib/ai/client";
import { topicDiagram } from "@/lib/diagram";
import { linkStatement, walkInput, walkSteps } from "@/lib/lesson";
import { updateMap } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import { speak, speakSupported, stopSpeaking } from "@/lib/voice/speak";
import { cn } from "@/lib/util";

/** Topic walkthrough: interactive diagram + step-by-step connection reasoning with synchronized audio narration. */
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
      .then((w) =>
        updateNotebook(nb.id, (cur) =>
          updateMap(cur, map.id, (m) => ({
            ...m,
            lesson: { ...(m.lesson ?? { createdAt: new Date().toISOString() }), walk: w },
          })),
        ),
      )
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
      <article className="space-y-5">
        <header className="flex items-start gap-3">
          <Link
            href={`/nb/${nb.id}`}
            aria-label="Back to notebook"
            className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-text-2 transition-colors hover:bg-surface-2 hover:text-text"
          >
            <ChevronLeft className="size-5" strokeWidth={1.75} aria-hidden />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="mono text-[0.75rem] font-medium tracking-wide text-muted uppercase">
              Topic {String(i + 1).padStart(2, "0")} / {String(nb.maps.length).padStart(2, "0")}
            </div>
            <h1 className="mt-0.5 text-[1.5rem] font-bold tracking-[-0.03em] text-text sm:text-[1.875rem]">{map.title}</h1>
          </div>
          {canSpeak && steps.length > 0 && (
            <Button
              variant={at === null ? "secondary" : "primary"}
              size="sm"
              onClick={() => (at === null ? void play(0) : stop())}
              aria-pressed={at !== null}
              className={cn("mt-0.5 shrink-0", at !== null && "btn-accent")}
            >
              {at === null ? (
                <Play className="size-3.5 fill-current" aria-hidden />
              ) : (
                <Square className="size-3 fill-current" aria-hidden />
              )}
              {at === null ? "Read aloud" : "Stop"}
            </Button>
          )}
        </header>

        <div className="sheet p-4 sm:p-5">
          <DiagramView diagram={topicDiagram(map)} titled={false} sketch={map.lesson?.sketch} />
        </div>

        <section aria-labelledby="walk-h" className="space-y-3.5">
          <div className="flex items-center justify-between px-1">
            <h2 id="walk-h" className="text-[1.125rem] font-bold tracking-[-0.02em] text-text">
              Walkthrough
            </h2>
            {writing && (
              <span className="ui inline-flex items-center gap-1.5 text-[0.75rem] text-muted" role="status">
                <Spinner className="size-3 text-[var(--accent-text,currentColor)]" /> Writing fuller walkthrough…
              </span>
            )}
          </div>

          {steps.length === 0 ? (
            <div className="sheet p-5 text-[0.9375rem] text-text-2">
              No connections yet.{" "}
              <Link href={`/nb/${nb.id}/map/${map.id}`} className="font-semibold text-text underline underline-offset-4">
                Connect the ideas
              </Link>
            </div>
          ) : (
            <>
              {intro && (
                <p id="para-0" className="read rounded-xl border border-border bg-surface-2/40 px-4 py-3 text-[1.03125rem] text-text">
                  <span className={at === 0 ? "hl rounded-[5px] px-1 py-px text-text" : undefined}>{intro}</span>
                </p>
              )}

              <ol className="relative space-y-3 pl-9 before:absolute before:bottom-5 before:left-[0.875rem] before:top-5 before:border-l before:border-border-strong/60">
                {steps.map((s, k) => {
                  const link = map.links.find((l) => l.id === s.linkId);
                  const active = at === k + 1;
                  return (
                    <li
                      key={s.linkId}
                      id={`para-${k + 1}`}
                      className={cn(
                        "sheet relative p-4 transition-all",
                        active && "border-[var(--accent,var(--ink))] shadow-[0_0_0_3px_var(--accent-soft,rgba(124,102,220,0.18))]",
                      )}
                    >
                      <span
                        className={cn(
                          "mono absolute -left-9 top-4 flex size-7 items-center justify-center rounded-lg border text-[0.75rem] font-bold",
                          active
                            ? "border-[var(--accent,var(--ink))] bg-[var(--accent,var(--ink))] text-[var(--on-accent,var(--on-primary))]"
                            : "border-border-strong bg-surface text-text-2",
                        )}
                      >
                        {k + 1}
                      </span>
                      {link && (
                        <div className="ui text-[0.8125rem] font-semibold text-text-2">{linkStatement(map, link)}</div>
                      )}
                      <p className="read mt-1.5 text-[1.03125rem] leading-relaxed text-text">{s.say}</p>
                    </li>
                  );
                })}
              </ol>

              {outro && (
                <p id={`para-${steps.length + 1}`} className="read px-1 italic text-text-2">
                  <span className={at === steps.length + 1 ? "hl rounded-[5px] px-1 py-px text-text" : undefined}>{outro}</span>
                </p>
              )}
            </>
          )}
        </section>

        <footer className="flex flex-col gap-2.5 border-t border-border pt-4 sm:flex-row sm:flex-wrap">
          <ButtonLink href={`/session?mode=explain&nb=${nb.id}&map=${map.id}`} className="btn-accent">
            Now explain it back <ArrowRight className="size-4" aria-hidden />
          </ButtonLink>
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
