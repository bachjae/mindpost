"use client";
import { useState } from "react";
import { BookmarkPlus, Check } from "lucide-react";
import type { ConceptMap } from "@/lib/types";
import { cn } from "@/lib/util";

/** Lets the student save a concept the tutor suggested into one of the notebook's maps. */
export function SaveToMap({
  maps,
  saveable,
  onSave,
}: {
  maps: ConceptMap[];
  saveable: { label: string; description: string };
  onSave: (mapId: string) => void;
}) {
  const [mapId, setMapId] = useState(maps[0]?.id ?? "");
  const [saved, setSaved] = useState(false);
  if (!maps.length) return null;

  return (
    <div className="ui mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface-2/70 px-3 py-2 text-[0.8125rem]">
      <span className="font-medium text-text">
        Save <strong className="font-semibold text-accent">&ldquo;{saveable.label}&rdquo;</strong> as a concept?
      </span>
      <label className="sr-only" htmlFor="save-map">
        Map to save into
      </label>
      <select
        id="save-map"
        value={mapId}
        onChange={(e) => setMapId(e.target.value)}
        disabled={saved}
        className="h-8 rounded-lg border border-border bg-surface px-2.5 text-[0.8125rem] text-text transition-colors focus:border-accent focus:outline-none! disabled:opacity-60"
      >
        {maps.map((m) => (
          <option key={m.id} value={m.id}>
            {m.title}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={saved || !mapId}
        onClick={() => {
          onSave(mapId);
          setSaved(true);
        }}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[0.75rem] font-semibold transition-all active:scale-[0.98] disabled:pointer-events-none",
          saved
            ? "border-[#10b981]/35 bg-[#10b981]/12 text-[#10b981]"
            : "border-border bg-surface text-text hover:border-border-strong hover:bg-surface-2",
        )}
      >
        {saved ? <Check className="size-3.5" strokeWidth={2.5} aria-hidden="true" /> : <BookmarkPlus className="size-3.5 text-accent" aria-hidden="true" />}
        {saved ? "Saved" : "Save to map"}
      </button>
    </div>
  );
}
