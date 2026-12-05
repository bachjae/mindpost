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
    <div className="flex h-dvh flex-col bg-bg">
      <div className="flex flex-wrap items-center gap-2.5 border-b border-border bg-side/90 px-3.5 py-2 backdrop-blur-md">
        <Link
          href={`/nb/${nb.id}`}
          className="ui inline-flex h-8 min-w-0 max-w-[14rem] items-center gap-1.5 rounded-lg border border-border bg-surface pl-2 pr-3 text-[0.8125rem] font-medium text-text-2 transition-colors hover:border-border-strong hover:bg-surface-2 hover:text-text"
        >
          <ChevronLeft className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 truncate">{nb.title}</span>
        </Link>
        <h1 className="sr-only">{map.title}</h1>
        <span aria-hidden className="h-4 w-px bg-border" />
        <nav
          aria-label="Maps in this notebook"
          className="inline-flex min-w-0 max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-border bg-surface/70 p-0.5 [scrollbar-width:none]"
        >
          {nb.maps.map((m) => {
            const active = m.id === map.id;
            return (
              <Link
                key={m.id}
                href={`/nb/${nb.id}/map/${m.id}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "ui flex h-7 min-w-0 max-w-[14rem] shrink-0 items-center rounded-lg px-3 text-[0.8125rem] font-medium transition-all",
                  active
                    ? "bg-surface-2 text-text shadow-2xs ring-1 ring-border-strong/60 font-semibold"
                    : "text-text-2 hover:text-text",
                )}
              >
                <span className="truncate">{m.title}</span>
              </Link>
            );
          })}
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
