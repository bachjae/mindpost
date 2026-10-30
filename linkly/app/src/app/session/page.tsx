"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { SessionRunner } from "@/components/session/SessionRunner";

function SessionInner() {
  const params = useSearchParams();
  const mode = params.get("mode") === "deep" ? "deep" : "rescue";
  return <SessionRunner mode={mode} />;
}

export default function SessionPage() {
  return (
    <AppShell>
      <Suspense fallback={null}>
        <SessionInner />
      </Suspense>
    </AppShell>
  );
}
