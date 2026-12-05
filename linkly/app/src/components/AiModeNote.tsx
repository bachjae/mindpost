"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiUrl } from "@/lib/api";
import { geminiKey } from "@/lib/ai/key";
import { localAiEnabled } from "@/lib/ai/local/engine";
import { cn } from "@/lib/util";

/** When no real AI is connected (the notes are only tidied, not rewritten), say so and point to the two free ones. */
/** `about` says what the simple built-in AI does on this screen. */
export function AiModeNote({ className, about = "notes are only tidied" }: { className?: string; about?: string }) {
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
    <p className={cn("text-[0.8125rem] text-text-2", className)} role="note" data-testid="ai-mode-note">
      No AI yet<span className="hidden sm:inline">, so {about}</span>.{" "}
      <Link href="/settings#gemini" className="text-text underline decoration-border-strong underline-offset-4 hover:decoration-text">
        Add a free Gemini key
      </Link>{" "}
      or{" "}
      <Link href="/settings#local-ai" className="text-text underline decoration-border-strong underline-offset-4 hover:decoration-text">
        download an AI<span className="sr-only"> that runs on this device</span>
      </Link>
      .
    </p>
  );
}
