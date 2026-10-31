"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { LineBullet } from "@/components/LineBullet";
import { Metro, MetroLegend, metroLines, type StationState } from "@/components/Metro";
import { Badge, ButtonLink } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { countFading } from "@/lib/srs";

const STATUS: Record<StationState, { label: string; tone: "good" | "info" | "warn" | "neutral" }> = {
  lit: { label: "Mastered", tone: "good" },
  learning: { label: "Learning", tone: "info" },
  fading: { label: "Fading", tone: "warn" },
  loose: { label: "Not connected", tone: "neutral" },
};

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="border-t-4 border-ink pt-2">
      <div className="font-mono text-2xl font-bold tabular-nums">{value}</div>
      <div className="sign">{label}</div>
    </div>
  );
}

export default function MetroPage() {
  const { notebooks, ready } = useLinkly();
  const router = useRouter();
  const [showList, setShowList] = useState(false);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const lines = useMemo(() => metroLines(notebooks), [notebooks]);
  const total = lines.reduce((n, l) => n + l.stations.length, 0);
  const lit = lines.reduce((n, l) => n + l.lit, 0);
  const fading = countFading(notebooks);

  return (
    <AppShell wide>
      <div className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 sm:pb-10">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-4xl sm:text-5xl">Your metro map</h1>
            <p className="mt-2 max-w-xl text-text-2">Every notebook is a line and every idea a station. Stations light up as you master them, and flag when they need a review.</p>
          </div>
          {fading > 0 ? (
            <ButtonLink href="/session?min=5">Review fading stations</ButtonLink>
          ) : lit === 0 && total > 0 ? (
            <ButtonLink href="/session?min=15">Light your first stations</ButtonLink>
          ) : lit > 0 ? (
            <Badge tone="good">Nothing fading</Badge>
          ) : null}
        </header>

        <div className="mt-6 grid grid-cols-3 gap-4">
          <Stat value={`${lit}/${total}`} label="Stations lit" />
          <Stat value={lines.length} label={lines.length === 1 ? "Line" : "Lines"} />
          <Stat value={fading} label="Fading links" />
        </div>

        {narrow && <p className="mt-6 font-mono text-xs font-bold uppercase text-text-2">Scroll sideways to see the whole map →</p>}
        <div className="mt-2 overflow-x-auto rounded-md border-[3px] border-ink bg-surface sm:mt-6">
          <div className={narrow ? "w-[600px]" : "min-w-[720px]"}>
            {ready ? (
              <Metro narrow={narrow} notebooks={notebooks} onStationClick={(nbId, mapId, conceptId) => router.push(`/nb/${nbId}/map/${mapId}?focus=${conceptId}`)} />
            ) : (
              <div className="min-h-[40vh]" aria-busy="true" />
            )}
          </div>
        </div>
        <MetroLegend className="mt-4" />

        <section className="mt-8">
          <button
            type="button"
            className="inline-flex h-11 items-center rounded-md border-[3px] border-ink bg-surface px-4 text-sm font-extrabold hover:bg-surface-2"
            aria-expanded={showList}
            aria-controls="metro-list"
            onClick={() => setShowList((v) => !v)}
          >
            {showList ? "Hide list view" : "List view"}
          </button>
          {showList && (
            <div id="metro-list" className="mt-4 space-y-6">
              {lines.length === 0 && <p className="text-text-2">No stations yet. Add notes to open your first line.</p>}
              {lines.map((line) => (
                <div key={line.nb.id} className="overflow-x-auto">
                  <table className="w-full min-w-[420px] text-left text-sm">
                    <caption className="pb-2 text-left">
                      <span className="flex items-center gap-2 text-lg font-black">
                        <LineBullet nb={line.nb} size={26} />
                        {line.nb.title}
                      </span>
                    </caption>
                    <thead>
                      <tr className="border-b-[3px] border-ink">
                        <th scope="col" className="py-2 pr-3 font-mono text-xs uppercase tracking-wide text-text-2">Concept</th>
                        <th scope="col" className="px-3 py-2 font-mono text-xs uppercase tracking-wide text-text-2">Mastery</th>
                        <th scope="col" className="py-2 pl-3 font-mono text-xs uppercase tracking-wide text-text-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {line.stations.map((s) => (
                        <tr key={s.key} className="border-b border-border">
                          <th scope="row" className="py-2 pr-3 font-semibold">
                            <button type="button" className="text-left underline-offset-2 hover:underline" onClick={() => router.push(`/nb/${s.nbId}/map/${s.mapId}?focus=${s.conceptId}`)}>
                              {s.label}
                            </button>
                          </th>
                          <td className="px-3 py-2 font-mono tabular-nums text-text-2">{s.pct}%</td>
                          <td className="py-2 pl-3">
                            <Badge tone={STATUS[s.state].tone}>{STATUS[s.state].label}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
