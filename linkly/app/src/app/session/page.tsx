"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { SessionRunner, type SessionKind } from "@/components/session/SessionRunner";

function SessionInner() {
  const params = useSearchParams();
  const test = params.get("test");
  const nb = params.get("nb");
  const map = params.get("map");
  let session: SessionKind;
  if (test) session = { kind: "test", notebookId: test };
  else if (nb && map) session = { kind: "map", notebookId: nb, mapId: map };
  else {
    // Older links used ?mode=rescue (5 min) and ?mode=deep (25 min).
    const legacy = params.get("mode") === "deep" ? 25 : params.get("mode") === "rescue" ? 5 : null;
    const m = Number(params.get("min")) || legacy || 15;
    const minutes = m <= 5 ? 5 : m >= 25 ? 25 : 15;
    session = { kind: "study", minutes, more: params.get("more") === "1" };
  }
  return <SessionRunner session={session} />;
}

export default function SessionPage() {
  return (
    <AppShell focus>
      <Suspense fallback={null}>
        <SessionInner />
      </Suspense>
    </AppShell>
  );
}
