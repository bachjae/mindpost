"use client";
import { useId, useState } from "react";
import { Check } from "lucide-react";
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
  const id = useId(); // one per reply, so each picker keeps its own label
  if (!maps.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 text-[0.875rem]">
      <span className="px-1 text-text-2">
        Save <strong className="font-semibold text-text">{saveable.label}</strong> to
      </span>
      <label className="sr-only" htmlFor={id}>
        Map to save into
      </label>
      <select id={id} value={mapId} onChange={(e) => setMapId(e.target.value)} disabled={saved} className="pick max-w-56 truncate disabled:opacity-60">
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
        className={cn("inline-flex h-10 items-center gap-1.5 rounded-full px-4 font-medium transition-colors", saved ? "text-text-2" : "bg-[var(--track)] text-text hover:bg-surface-3")}
      >
        {saved && <Check className="size-4" aria-hidden />}
        {saved ? "Saved" : "Save to map"}
      </button>
    </div>
  );
}
