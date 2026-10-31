"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MapWorkspace, useDefaultView, type MapView } from "@/components/map/MapWorkspace";
import { EmptyState, ButtonLink } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { cn } from "@/lib/util";

function MapPageInner() {
  const { id, mapId } = useParams<{ id: string; mapId: string }>();
  const params = useSearchParams();
  const focus = params.get("focus");
  const { getNotebook } = useLinkly();
  const nb = getNotebook(id);
  const map = nb?.maps.find((m) => m.id === mapId);
  const defaultView = useDefaultView();
  const [chosen, setChosen] = useState<MapView | null>(null);
  // A station tapped on the Metro map should show that concept on the map, even on a phone.
  const view = chosen ?? (focus ? "canvas" : defaultView);

  if (!nb || !map) {
    return (
      <EmptyState title="Map not found" body="It may have been deleted.">
        <ButtonLink href="/home">Back home</ButtonLink>
      </EmptyState>
    );
  }
  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col">
      <div className="flex items-center gap-2 overflow-x-auto border-b border-border px-3 py-2 [scrollbar-width:none]">
        <Link href={`/nb/${nb.id}`} className="flex h-9 shrink-0 items-center gap-1 rounded-xl px-2 text-sm font-bold text-text-2 hover:bg-surface-2">
          <ChevronLeft className="size-4" aria-hidden /> <span className="max-w-40 truncate">{nb.title}</span>
        </Link>
        <h1 className="sr-only">{map.title}</h1>
        <nav aria-label="Maps in this notebook" className="flex gap-1">
          {nb.maps.map((m) => (
            <Link
              key={m.id}
              href={`/nb/${nb.id}/map/${m.id}`}
              aria-current={m.id === map.id ? "page" : undefined}
              className={cn(
                "h-9 shrink-0 rounded-xl px-3 text-sm font-extrabold leading-9",
                m.id === map.id ? "bg-primary-soft text-primary" : "text-text-2 hover:bg-surface-2",
              )}
            >
              {m.title}
            </Link>
          ))}
        </nav>
      </div>
      <div className="min-h-0 flex-1">
        <MapWorkspace key={map.id} nbId={nb.id} mapId={map.id} focusConceptId={focus} view={view} onViewChange={setChosen} />
      </div>
    </div>
  );
}

export default function MapPage() {
  return (
    <AppShell wide focus>
      <Suspense>
        <MapPageInner />
      </Suspense>
    </AppShell>
  );
}
