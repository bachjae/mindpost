"use client";
import { useRouteParams } from "@/lib/route-params";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MapWorkspace, useDefaultView, type MapView } from "@/components/map/MapWorkspace";
import { EmptyState, ButtonLink } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { cn } from "@/lib/util";

function MapPageInner() {
  const { id, mapId } = useRouteParams();
  const params = useSearchParams();
  const focus = params.get("focus");
  const { getNotebook } = useLinkly();
  const nb = getNotebook(id);
  const map = nb?.maps.find((m) => m.id === mapId);
  const defaultView = useDefaultView();
  const [chosen, setChosen] = useState<MapView | null>(null);
    const view = chosen ?? (focus ? "canvas" : defaultView);

  if (!nb || !map) {
    return (
      <EmptyState title="Map not found" body="It may have been deleted.">
        <ButtonLink href="/home">Back home</ButtonLink>
      </EmptyState>
    );
  }
  return (
    <div className="flex h-dvh flex-col">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
        <Link href={`/nb/${nb.id}`} className="flex h-10 min-w-0 max-w-full items-center gap-1 rounded-pill border border-border bg-surface pl-2 pr-4 text-[0.875rem] font-medium hover:bg-surface-2">
          <ChevronLeft className="size-4 shrink-0" aria-hidden /> <span className="min-w-0 truncate">{nb.title}</span>
        </Link>
        <h1 className="sr-only">{map.title}</h1>
        <nav aria-label="Maps in this notebook" className="flex min-w-0 flex-wrap gap-1.5">
          {nb.maps.map((m) => (
            <Link
              key={m.id}
              href={`/nb/${nb.id}/map/${m.id}`}
              aria-current={m.id === map.id ? "page" : undefined}
              className={cn(
                "flex h-10 min-w-0 max-w-full items-center rounded-pill px-4 text-[0.875rem] font-medium",
                m.id === map.id ? "bg-ink text-on-primary" : "bg-surface text-text-2 hover:text-text",
              )}
            >
              <span className="truncate">{m.title}</span>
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
