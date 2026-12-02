"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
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
    <div
      className={cn(
        "ui flex items-start gap-3 rounded-xl border border-border-strong bg-surface/90 px-4 py-3 text-[0.84375rem] leading-relaxed text-text-2 shadow-[var(--shadow)]",
        className,
      )}
      role="note"
      data-testid="ai-mode-note"
    >
      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent" aria-hidden>
        <Sparkles className="size-3.5" strokeWidth={2} />
      </span>
      <p className="min-w-0 flex-1">
        No AI model is connected yet, so notes are tidied rather than rewritten.{" "}
        <Link href="/settings#gemini" className="font-semibold text-text underline decoration-border-strong underline-offset-3 hover:text-accent">
          Add a free Gemini key
        </Link>{" "}
        for flagship notes, or{" "}
        <Link href="/settings#local-ai" className="font-semibold text-text underline decoration-border-strong underline-offset-3 hover:text-accent">
          download an AI that runs on this device
        </Link>
        .
      </p>
    </div>
  );
}
