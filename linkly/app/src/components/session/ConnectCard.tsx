"use client";
import { Link2 } from "lucide-react";
import { ButtonLink, Button } from "../ui";
import type { Notebook } from "@/lib/types";

export function ConnectCard({ nb, mapId, onOpen, onSkip }: { nb: Notebook | undefined; mapId: string; onOpen: () => void; onSkip: () => void }) {
  const map = nb?.maps.find((m) => m.id === mapId);
  const linked = new Set((map?.links ?? []).flatMap((l) => [l.source, l.target]));
  const loose = (map?.concepts ?? []).filter((c) => !linked.has(c.id)).slice(0, 4);
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Link2 className="size-7" aria-hidden />
      </span>
      <div>
        <h2 className="font-display text-2xl">Make a new connection</h2>
        <p className="mt-1 text-text-2">
          In <strong>{map?.title ?? "your map"}</strong>, these ideas aren&apos;t linked to anything yet:
        </p>
      </div>
      <ul className="flex flex-wrap justify-center gap-2">
        {loose.map((c) => (
          <li key={c.id} className="rounded-full border border-border bg-surface-2 px-3 py-1.5 text-sm font-semibold">
            {c.label}
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2 sm:flex-row">
        <ButtonLink href={`/nb/${nb?.id}/map/${mapId}`} onClick={onOpen} autoFocus>
          Open map to connect
        </ButtonLink>
        <Button variant="ghost" onClick={onSkip}>
          Skip
        </Button>
      </div>
    </div>
  );
}
