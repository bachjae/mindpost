"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiUrl } from "@/lib/api";
import { localAiEnabled } from "@/lib/ai/local/engine";

/** When no real AI is connected (demo word matching), say so and point to the free on-device AI. */
export function AiModeNote({ className }: { className?: string }) {
  const [demo, setDemo] = useState(false);
  useEffect(() => {
    if (localAiEnabled()) return;
    let cancelled = false;
    fetch(apiUrl("/api/ai/status"))
      .then((r) => r.json())
      .then((d: { mode?: string }) => !cancelled && setDemo(d.mode === "demo"))
      // Offline (e.g. the Android app with no connection): the built-in simple AI answers.
      .catch(() => !cancelled && setDemo(true));
    return () => {
      cancelled = true;
    };
  }, []);
  if (!demo) return null;
  return (
    <p className={`ui rounded-[22px] border border-dashed border-ink/50 px-4 py-2.5 text-[0.8125rem] text-text-2 ${className ?? ""}`} role="note" data-testid="ai-mode-note">
      Answers are basic right now (simple matching, no AI model).{" "}
      <Link href="/settings#local-ai" className="font-semibold text-text underline underline-offset-4">
        Turn on the free AI
      </Link>{" "}
      (Gemma or Qwen, runs on your device) for real tutoring.
    </p>
  );
}
