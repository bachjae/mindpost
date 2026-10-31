"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { Sky } from "@/components/Sky";
import { Badge, ButtonLink, Card } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { isGhost } from "@/lib/types";
import { conceptMastery, countFading, isDue, LIT_THRESHOLD } from "@/lib/srs";

type Status = "Mastered" | "Learning" | "Weak" | "Not connected";

interface Row {
  id: string;
  label: string;
  mapId: string;
  mapTitle: string;
  pct: number;
  status: Status;
  fading: boolean;
}

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface px-4 py-3">
      <div className="text-2xl font-black tabular-nums text-text">{value}</div>
      <div className="text-xs font-semibold text-text-2">{label}</div>
    </div>
  );
}

function LegendDot({ kind, label }: { kind: "gold" | "dim" | "gray"; label: string }) {
  return (
    <li className="flex items-center gap-2">
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
        {kind === "gold" && (
          <>
            <circle cx="9" cy="9" r="6" fill="#f2b84b" opacity="0.35" />
            <circle cx="9" cy="9" r="3.5" fill="#f2b84b" />
          </>
        )}
        {kind === "dim" && (
          <>
            <circle cx="9" cy="9" r="7" fill="none" stroke="#f7e9d2" strokeOpacity="0.6" strokeDasharray="2 2" />
            <circle cx="9" cy="9" r="3" fill="#f7e9d2" opacity="0.35" />
          </>
        )}
        {kind === "gray" && <circle cx="9" cy="9" r="1.8" fill="#9aa3b5" opacity="0.7" />}
      </svg>
      <span>{label}</span>
    </li>
  );
}

export default function SkyPage() {
  const { notebooks, ready } = useLinkly();
  const router = useRouter();
  const [showList, setShowList] = useState(false);

  const data = useMemo(() => {
    const now = new Date();
    let total = 0;
    let lit = 0;
    const tables = notebooks.map((nb) => {
      const rows: Row[] = [];
      for (const m of nb.maps) {
        for (const c of m.concepts) {
          const touching = m.links.filter((l) => !isGhost(l) && (l.source === c.id || l.target === c.id));
          const mastery = conceptMastery(m, c.id, now);
          const connected = touching.length > 0;
          const status: Status = !connected ? "Not connected" : mastery >= LIT_THRESHOLD ? "Mastered" : mastery >= 0.25 ? "Learning" : "Weak";
          rows.push({
            id: `${m.id}:${c.id}`,
            label: c.label,
            mapId: m.id,
            mapTitle: m.title,
            pct: Math.round(mastery * 100),
            status,
            fading: touching.some((l) => isDue(l.card, now)),
          });
          total++;
          if (status === "Mastered") lit++;
        }
      }
      return { nb, rows };
    });
    return { tables: tables.filter((t) => t.rows.length > 0), total, lit, fading: countFading(notebooks, now) };
  }, [notebooks]);

  const constellations = data.tables.length;

  return (
    <AppShell wide night>
      <div className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 sm:pb-10">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-4xl text-text">Your sky</h1>
            <p className="mt-1 max-w-xl text-text-2">
              Every notebook is a constellation. Stars glow as you remember your links, and dim as they come due.
            </p>
          </div>
          {data.fading > 0 ? (
            <ButtonLink href="/session?min=5">Rescue fading stars</ButtonLink>
          ) : data.lit > 0 ? (
            <Badge tone="good">Nothing fading</Badge>
          ) : data.total > 0 ? (
            <ButtonLink href="/session?min=15">Light your first stars</ButtonLink>
          ) : null}
        </header>

        <div className="mt-5 grid grid-cols-3 gap-3">
          <Stat value={`${data.lit} / ${data.total}`} label="Stars lit" />
          <Stat value={constellations} label={constellations === 1 ? "Constellation" : "Constellations"} />
          <Stat value={data.fading} label="Fading links" />
        </div>

        <div className="mt-5 overflow-hidden rounded-[var(--radius-card)] border border-border md:min-h-[60vh]" style={{ background: "#0e1830" }}>
          {ready ? (
            <Sky
              notebooks={notebooks}
              className="md:min-h-[60vh]"
              onStarClick={(nbId, mapId, conceptId) => router.push(`/nb/${nbId}/map/${mapId}?focus=${conceptId}`)}
            />
          ) : (
            <div className="min-h-[40vh]" aria-busy="true" />
          )}
        </div>

        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-text-2" aria-label="Legend">
          <LegendDot kind="gold" label="Bright gold: mastered" />
          <LegendDot kind="dim" label="Dim with dashed ring: fading, due for review" />
          <LegendDot kind="gray" label="Small gray: not connected yet" />
        </ul>

        <section className="mt-8">
          <button
            type="button"
            className="inline-flex h-11 items-center rounded-2xl border-2 border-border bg-surface px-4 text-sm font-bold text-text hover:bg-surface-2"
            aria-expanded={showList}
            aria-controls="sky-list"
            onClick={() => setShowList((v) => !v)}
          >
            {showList ? "Hide list view" : "List view"}
          </button>
          {showList && (
            <div id="sky-list" className="mt-4 space-y-5">
              {data.tables.length === 0 && <p className="text-text-2">No stars yet. Connect ideas to light your first stars.</p>}
              {data.tables.map(({ nb, rows }) => (
                <Card key={nb.id} className="overflow-x-auto p-0">
                  <table className="w-full min-w-[420px] text-left text-sm">
                    <caption className="px-5 pt-4 pb-2 text-left font-display text-lg text-text">{nb.title}</caption>
                    <thead>
                      <tr className="text-text-2">
                        <th scope="col" className="px-5 py-2 font-bold">Concept</th>
                        <th scope="col" className="px-3 py-2 font-bold">Mastery</th>
                        <th scope="col" className="px-5 py-2 font-bold">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.id} className="border-t border-border">
                          <th scope="row" className="px-5 py-2 font-semibold text-text">
                            <button
                              type="button"
                              className="text-left underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                              onClick={() => router.push(`/nb/${nb.id}/map/${r.mapId}?focus=${r.id.split(":").slice(1).join(":")}`)}
                            >
                              {r.label}
                            </button>
                          </th>
                          <td className="px-3 py-2 text-text-2">{r.pct}%</td>
                          <td className="px-5 py-2">
                            <span className="inline-flex flex-wrap gap-1.5">
                              <Badge tone={r.status === "Mastered" ? "good" : r.status === "Weak" ? "bad" : r.status === "Learning" ? "info" : "neutral"}>
                                {r.status}
                              </Badge>
                              {r.fading && <Badge tone="warn">Fading</Badge>}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
