"use client";
import { useState } from "react";
import { BookmarkPlus } from "lucide-react";
import { Button } from "@/components/ui";
import type { ConceptMap } from "@/lib/types";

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
    <div className="ui mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface p-2.5 text-[0.8125rem]">
      <span className="font-semibold">Save “{saveable.label}” as a concept?</span>
      <label className="sr-only" htmlFor="save-map">
        Map to save into
      </label>
      <select
        id="save-map"
        value={mapId}
        onChange={(e) => setMapId(e.target.value)}
        disabled={saved}
        className="h-9 rounded-lg border border-border bg-bg px-2 text-sm"
      >
        {maps.map((m) => (
          <option key={m.id} value={m.id}>
            {m.title}
          </option>
        ))}
      </select>
      <Button
        size="sm"
        variant="secondary"
        disabled={saved || !mapId}
        onClick={() => {
          onSave(mapId);
          setSaved(true);
        }}
      >
        <BookmarkPlus className="size-4" aria-hidden />
        {saved ? "Saved" : "Save to map"}
      </Button>
    </div>
  );
}
