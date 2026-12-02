"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ExamSession } from "@/components/study/ExamSession";
import { ExplainSession } from "@/components/study/ExplainSession";
import { LessonSession } from "@/components/study/LessonSession";
import { ReviewSession } from "@/components/study/ReviewSession";
import { Spinner } from "@/components/ui";

/**
 * One address for every way to study:
 *   /session                      review everything that's due
 *   /session?nb=ID                review one notebook (&map=ID: one topic, &more=1: lift today's cap)
 *   /session?mode=explain&nb=ID&map=ID   explain a topic back
 *   /session?mode=exam&nb=ID&n=10        practice exam
 *   /session?mode=lesson&nb=ID           learn the notes a section at a time
 */
function SessionInner() {
  const params = useSearchParams();
  const nb = params.get("nb") ?? params.get("test") ?? undefined;
  const map = params.get("map") ?? undefined;
  const mode = params.get("mode") ?? (params.get("test") ? "exam" : "review");
  if (mode === "exam" && nb) {
    const n = Number(params.get("n")) || 10;
    return <ExamSession nbId={nb} count={Math.max(3, Math.min(20, n))} />;
  }
  if (mode === "explain" && nb && map) return <ExplainSession nbId={nb} mapId={map} />;
  if (mode === "lesson" && nb) return <LessonSession nbId={nb} />;
  return <ReviewSession nbId={nb} mapId={map} more={params.get("more") === "1"} />;
}

export default function SessionPage() {
  return (
    <AppShell focus>
      <Suspense
        fallback={
          <div className="flex min-h-[50dvh] items-center justify-center">
            <Spinner />
          </div>
        }
      >
        <SessionInner />
      </Suspense>
    </AppShell>
  );
}
