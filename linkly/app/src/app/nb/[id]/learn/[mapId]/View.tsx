"use client";
import { useRouteParams } from "@/lib/route-params";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, Square } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { hueFor } from "@/components/Art3D";
import { Volume2 } from "@/components/Icon3D";
import { NotebookMissing } from "@/components/NotebookHeader";
import { DiagramView } from "@/components/learn/DiagramView";
import { Spinner } from "@/components/ui";
import { callAi } from "@/lib/ai/client";
import { topicDiagram } from "@/lib/diagram";
import { linkStatement, walkInput, walkSteps } from "@/lib/lesson";
import { studyText, updateMap } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import { speak, speakSupported, stopSpeaking } from "@/lib/voice/speak";
import { inSentence, linkVerb } from "@/lib/types";
import { cn, typeset } from "@/lib/util";

const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** One screen of the walkthrough: the opening line, one connection, or the closing line. */
interface Page {
  /** Which paragraph is read aloud here. */
  para: number;
  title: string;
  text: string;
  link?: { from: string; to: string };
}

const primary = "inline-flex h-11 items-center justify-center rounded-full bg-primary px-6 text-[0.9375rem] font-medium text-on-primary transition-colors hover:bg-primary-hover";
const soft = "inline-flex h-11 items-center justify-center rounded-full bg-[var(--track)] px-5 text-[0.9375rem] font-medium text-text transition-colors hover:bg-surface-3 disabled:opacity-40";
const quiet = "inline-flex min-h-10 items-center rounded-full px-3 text-[0.9375rem] text-text-2 transition-colors hover:bg-[var(--track)] hover:text-text";

/** A topic walked through one connection at a time, with its picture beside the words and the connection drawn on it. */
export default function WalkthroughPage() {
  const { id, mapId } = useRouteParams();
  return <Walkthrough key={mapId} id={id} mapId={mapId} />;
}

function Walkthrough({ id, mapId }: { id: string; mapId: string }) {
  const { getNotebook, updateNotebook, ready, profile } = useLinkly();
  const nb = getNotebook(id);
  const map = nb?.maps.find((m) => m.id === mapId);
  const asked = useRef(false);
  const [writing, setWriting] = useState(false);
  const [at, setAt] = useState<number | null>(null); // which paragraph is being read aloud
  const [page, setPage] = useState(0);
  const run = useRef(0); // the reading in progress: a newer one, or none, ends it
  const [canSpeak, setCanSpeak] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection must run after mount
    setCanSpeak(speakSupported());
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps -- a counter, not a node: the newest value is the one to move on
      run.current++;
      stopSpeaking();
    };
  }, []);

  // Written once and kept with the topic.
  useEffect(() => {
    if (!nb || !map || map.lesson?.walk || asked.current || !map.links.length) return;
    asked.current = true;
    setWriting(true);
    callAi("walkthrough", walkInput(nb, map, profile))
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
  }, [nb, map, updateNotebook, profile]);

  const steps = useMemo(() => (map ? walkSteps(map, map.lesson?.walk) : []), [map]);
  const notes = useMemo(() => (nb ? studyText(nb) : ""), [nb]);
  const pages = useMemo<Page[]>(() => {
    if (!map) return [];
    const name = (c: string) => map.concepts.find((x) => x.id === c)?.label ?? "";
    const walk = map.lesson?.walk;
    return [
      ...(walk?.intro ? [{ para: 0, title: steps.length === 1 ? "One connection" : `${steps.length} connections`, text: walk.intro }] : []),
      ...steps.map((s, k) => {
        const link = map.links.find((l) => l.id === s.linkId);
        // The heading reads as a sentence ("Condensation produces clouds"), and the words under it don't open by repeating it.
        const title = link ? `${name(link.source)} ${linkVerb(link.type)} ${inSentence(name(link.target), notes)}` : "";
        const said = link ? s.say.replace(new RegExp(`^\\s*${esc(linkStatement(map, link))}\\.\\s*`, "i"), "") : s.say;
        const text = said ? said.charAt(0).toUpperCase() + said.slice(1) : s.say;
        return { para: k + 1, title, text, link: link && { from: name(link.source), to: name(link.target) } };
      }),
      { para: steps.length + 1, title: "Done", text: walk?.outro || "Now say it in your own words." },
    ];
  }, [map, steps, notes]);

  if (!nb || !map) return <AppShell>{ready ? <NotebookMissing /> : null}</AppShell>;

  const here = Math.min(page, pages.length - 1);
  const now = pages[here];
  const last = here === pages.length - 1;

  const read = async (first: number) => {
    const mine = ++run.current;
    for (let k = first; k < pages.length && run.current === mine; k++) {
      setPage(k);
      setAt(k);
      await speak(pages[k].text);
    }
    if (run.current === mine) setAt(null);
  };
  const stop = () => {
    run.current++;
    stopSpeaking();
    setAt(null);
  };
  // Moving on while it is being read: the reading follows.
  const goTo = (k: number) => {
    if (at !== null) void read(k);
    else setPage(k);
  };

  const i = nb.maps.findIndex((m) => m.id === map.id);
  const next = nb.maps[i + 1];
  const explain = `/session?mode=explain&nb=${nb.id}&map=${map.id}`;

  return (
    <AppShell wide>
      <article className="mx-auto max-w-3xl px-5 pb-28 pt-4 sm:px-6 sm:pb-10 lg:max-w-[76rem] lg:px-12 lg:pt-8">
        <header className="mb-4 flex items-center gap-2 lg:mb-5">
          <Link
            href={`/nb/${nb.id}`}
            aria-label="Back to notebook"
            className="-ml-2 flex size-10 shrink-0 items-center justify-center rounded-full text-text-2 transition-colors hover:bg-[var(--track)] hover:text-text"
          >
            <ChevronLeft className="size-5" strokeWidth={1.75} aria-hidden />
          </Link>
          <h1 className="min-w-0 flex-1 break-words text-[1.375rem] sm:text-[2.25rem]">{map.title}</h1>
          {canSpeak && steps.length > 0 && (
            <button
              type="button"
              onClick={() => (at === null ? void read(last ? 0 : here) : stop())}
              aria-pressed={at !== null}
              className={cn(at === null ? soft : primary, "shrink-0 gap-2 px-4! text-[0.875rem]!")}
            >
              {at === null ? <Volume2 className="size-5" aria-hidden /> : <Square className="size-3 fill-current" aria-hidden />}
              {at === null ? "Read aloud" : "Stop"}
            </button>
          )}
        </header>

        <div data-hue={hueFor(nb)} className="lens page overflow-clip! rounded-[1.75rem] p-4 sm:p-5 lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-7">
          <DiagramView diagram={topicDiagram(map)} titled={false} sketch={map.lesson?.sketch} bare link={now?.link} chrome={16} className="min-w-0" />

          <section aria-labelledby="walk-h" className="mt-4 flex min-w-0 flex-col self-start lg:sticky lg:top-5 lg:mt-0 lg:h-full lg:max-h-[calc(100svh-9.5rem)] lg:min-h-96 lg:self-stretch">
            <h2 id="walk-h" className="sr-only">
              Walkthrough
            </h2>
            {steps.length === 0 ? (
              <>
                <p className="text-text-2">
                  No connections yet.{" "}
                  <Link href={`/nb/${nb.id}/map/${map.id}`} className="font-medium text-text underline underline-offset-4">
                    Connect the ideas
                  </Link>
                </p>
                <Link href={explain} className={cn(soft, "mt-5 self-start")}>
                  Now explain it back
                </Link>
              </>
            ) : (
              <>
                <div className="flex h-10 items-center gap-3 px-1">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--track)]" aria-hidden>
                    <div className="h-full rounded-full bg-[var(--orange)] transition-[width] duration-200" style={{ width: `${((here + 1) / pages.length) * 100}%` }} />
                  </div>
                  <p className="text-[0.875rem] tabular-nums text-text-2">
                    {here + 1} of {pages.length}
                  </p>
                </div>

                <div aria-live="polite" className="min-h-32 flex-1 px-1 pt-3 lg:pt-5">
                  <h3 className="serif text-[1.5rem] leading-[1.12] lg:text-[1.875rem]">{now.title}</h3>
                  <p className="mt-2.5 text-[1rem] leading-relaxed text-text lg:mt-4 lg:text-[1.0625rem]">{typeset(now.text)}</p>
                  {writing && (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-[0.875rem] text-text-2" role="status">
                      <Spinner className="size-3" /> Writing more
                    </p>
                  )}
                </div>

                <div className="mt-4 flex gap-2">
                  <button type="button" onClick={() => goTo(here - 1)} disabled={here === 0} className={soft}>
                    Back
                  </button>
                  {last ? (
                    <Link href={explain} className={cn(primary, "flex-1 px-3!")}>
                      Now explain it back
                    </Link>
                  ) : (
                    <button type="button" onClick={() => goTo(here + 1)} className={cn(primary, "flex-1")}>
                      Next
                    </button>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-x-1">
                  {!last && (
                    <Link href={explain} className={quiet}>
                      Now explain it back
                    </Link>
                  )}
                  {map.links.length > 0 && (
                    <Link href={`/session?nb=${nb.id}&map=${map.id}`} className={quiet}>
                      Quiz this topic
                    </Link>
                  )}
                  {last && next && (
                    <Link href={`/nb/${nb.id}/learn/${next.id}`} className={quiet}>
                      Next topic: {next.title}
                    </Link>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </article>
    </AppShell>
  );
}
