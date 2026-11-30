"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiUrl } from "@/lib/api";
import { geminiKey } from "@/lib/ai/key";
import { localAiEnabled } from "@/lib/ai/local/engine";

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
    <p className={`ui rounded-2xl bg-warn-soft px-4 py-3 text-[0.875rem] text-text ${className ?? ""}`} role="note" data-testid="ai-mode-note">
      No AI is connected yet, so notes are only tidied up, not rewritten.{" "}
      <Link href="/settings#gemini" className="font-semibold underline underline-offset-4">
        Add a free Gemini key
      </Link>{" "}
      for the best notes, or{" "}
      <Link href="/settings#local-ai" className="font-semibold underline underline-offset-4">
        download an AI that runs on this device
      </Link>
      .
    </p>
  );
}
