"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { LineBullet } from "@/components/LineBullet";
import { Ky } from "@/components/Lin";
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

function Stat({ value, label, tone = "neutral" }: { value: string | number; label: string; tone?: "neutral" | "warn" }) {
  return (
    <div className={tone === "warn" ? "rounded-2xl bg-amber-soft px-4 py-3" : "rounded-2xl bg-surface-2 px-4 py-3"}>
      <div className={tone === "warn" ? "text-2xl font-black tabular-nums text-amber" : "text-2xl font-black tabular-nums"}>{value}</div>
      <div className="text-sm font-extrabold text-text-2">{label}</div>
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
      <div className="mx-auto w-full max-w-none px-4 pb-28 pt-6 sm:px-8 xl:px-12 sm:pb-10">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-end gap-4">
            <div className="min-w-0">
              <h1 className="text-3xl sm:text-5xl">Your metro map</h1>
              <p className="mt-2 max-w-xl text-[0.9375rem] font-semibold text-text-2">Every notebook is a line and every idea a station. Stations light up as you master them, and flag when they need a review.</p>
            </div>
            <Ky size={76} mood={lit > 0 && fading === 0 ? "celebrate" : fading > 0 ? "thinking" : "happy"} className="shrink-0 sm:hidden" />
          </div>
          {fading > 0 ? (
            <ButtonLink href="/session?min=5">Review fading stations</ButtonLink>
          ) : lit === 0 && total > 0 ? (
            <ButtonLink href="/session?min=15">Light your first stations</ButtonLink>
          ) : lit > 0 ? (
            <Badge tone="good" className="self-start sm:self-auto">Nothing fading</Badge>
          ) : null}
        </header>

        <div className="mt-6 grid grid-cols-3 gap-3">
          <Stat value={`${lit}/${total}`} label="Stations lit" />
          <Stat value={lines.length} label={lines.length === 1 ? "Line" : "Lines"} />
          <Stat value={fading} label="Fading links" tone={fading > 0 ? "warn" : "neutral"} />
        </div>

        {narrow && <p className="mt-6 text-sm font-extrabold text-text-2">Scroll sideways to see the whole map →</p>}
        <div className="mt-2 overflow-x-auto rounded-3xl border-2 border-border bg-surface shadow-[0_4px_0_var(--border)] sm:mt-6">
          <div className={narrow ? "w-[37.5rem]" : "min-w-[45rem]"}>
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
            className="btn-3d inline-flex h-11 items-center rounded-2xl border-2 border-border bg-surface px-4 text-[0.9375rem] font-black hover:bg-surface-2"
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
                  <table className="w-full min-w-[26.25rem] text-left text-sm">
                    <caption className="pb-2 text-left">
                      <span className="flex items-center gap-2 text-lg font-black">
                        <LineBullet nb={line.nb} size={26} />
                        {line.nb.title}
                      </span>
                    </caption>
                    <thead>
                      <tr className="border-b-2 border-border">
                        <th scope="col" className="py-2 pr-3 text-sm font-extrabold text-text-2">Concept</th>
                        <th scope="col" className="px-3 py-2 text-sm font-extrabold text-text-2">Mastery</th>
                        <th scope="col" className="py-2 pl-3 text-sm font-extrabold text-text-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {line.stations.map((s) => (
                        <tr key={s.key} className="border-b border-border">
                          <th scope="row" className="py-2 pr-3 font-bold">
                            <button type="button" className="text-left underline-offset-2 hover:underline" onClick={() => router.push(`/nb/${s.nbId}/map/${s.mapId}?focus=${s.conceptId}`)}>
                              {s.label}
                            </button>
                          </th>
                          <td className="px-3 py-2 font-bold tabular-nums text-text-2">{s.pct}%</td>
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
