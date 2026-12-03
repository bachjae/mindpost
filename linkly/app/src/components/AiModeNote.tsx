"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiUrl } from "@/lib/api";
import { geminiKey } from "@/lib/ai/key";
import { localAiEnabled } from "@/lib/ai/local/engine";
import { cn } from "@/lib/util";

/** When no real AI is connected (the notes are only tidied, not rewritten), say so and point to the two free ones. */
export function AiModeNote({ className }: { className?: string }) {
  const [demo, setDemo] = useState(false);
  useEffect(() => {
    if (localAiEnabled() || geminiKey()) return;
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
    <p className={cn("text-[0.875rem] leading-relaxed text-text-2", className)} role="note" data-testid="ai-mode-note">
      No AI is connected, so notes are tidied rather than rewritten.{" "}
      <Link href="/settings#gemini" className="text-text underline decoration-border-strong underline-offset-4 hover:decoration-text">
        Add a free Gemini key
      </Link>{" "}
      or{" "}
      <Link href="/settings#local-ai" className="text-text underline decoration-border-strong underline-offset-4 hover:decoration-text">
        download an AI that runs on this device
      </Link>
      .
    </p>
  );
}
