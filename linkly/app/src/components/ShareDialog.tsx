"use client";
import { useEffect, useRef, useState } from "react";
import { nanoid } from "nanoid";
import { Button, ButtonLink } from "./ui";
import { getSupabase } from "@/lib/supabase";
import { shareableCopy } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";

export function ShareDialog({ notebookId, open, onClose }: { notebookId: string; open: boolean; onClose: () => void }) {
  const { mode, getNotebook } = useLinkly();
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const t = setTimeout(() => panelRef.current?.querySelector<HTMLElement>("button, a")?.focus(), 0);
    return () => {
      document.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
  }, [open, onClose]);

  if (!open) return null;
  const nb = getNotebook(notebookId);

  async function create() {
    const sb = getSupabase();
    if (!sb || !nb) {
      setError("Sharing isn't available right now.");
      return;
    }
    setBusy(true);
    setError(null);
    const id = nanoid(10);
    const { error } = await sb.from("shares").insert({ id, title: nb.title, data: shareableCopy(nb) });
    setBusy(false);
    if (error) setError(error.message);
    else setUrl(`${location.origin}/s/${id}`);
  }

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Couldn't copy. Select the link and copy it manually.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="share-title" className="w-full max-w-md space-y-4 rounded-[var(--radius-card)] border border-border bg-surface p-6 shadow-[var(--shadow)]">
        <h2 id="share-title" className="font-display text-xl font-bold">Share this notebook</h2>
        {mode === "guest" ? (
          <>
            <p className="text-text-2">Sign in to create share links</p>
            <div className="flex gap-2">
              <ButtonLink href="/login">Sign in</ButtonLink>
              <Button variant="ghost" onClick={onClose}>Close</Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-text-2">Classmates can view and copy this notebook&apos;s maps and notes. Your progress, answers and myth cards stay private.</p>
            {url ? (
              <div className="flex gap-2">
                <input readOnly value={url} aria-label="Share link" onFocus={(e) => e.currentTarget.select()} className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-surface-2 px-3 text-sm" />
                <Button onClick={copy}>{copied ? "Copied!" : "Copy"}</Button>
              </div>
            ) : (
              <Button onClick={create} disabled={busy || !nb}>{busy ? "Creating…" : "Create link"}</Button>
            )}
            {error && <p role="alert" className="text-sm text-coral">{error}</p>}
            {url && <p className="text-xs text-muted">Anyone with this link can view it. Link doesn&apos;t update when you edit.</p>}
            <div className="flex justify-end">
              <Button variant="ghost" onClick={onClose}>Done</Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
