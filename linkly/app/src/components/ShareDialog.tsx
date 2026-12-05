"use client";
import { useEffect, useRef, useState } from "react";
import { nanoid } from "nanoid";
import { Check, Copy, Link2, Share2, X } from "lucide-react";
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        className="sheet animate-pop-in w-full max-w-md space-y-4 border border-border-strong/60 p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="emblem-hue flex size-9 shrink-0 items-center justify-center rounded-xl">
              <Share2 className="size-4" strokeWidth={2} aria-hidden />
            </span>
            <div>
              <h2 id="share-title" className="text-[1.125rem] font-bold tracking-[-0.02em] text-text">
                Share this notebook
              </h2>
              {nb && <p className="ui max-w-[16rem] truncate text-[0.8125rem] text-muted">{nb.title}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-text"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        {mode === "guest" ? (
          <>
            <p className="text-[0.9375rem] leading-relaxed text-text-2">
              Sign in to generate a read-only share snapshot for classmates.
            </p>
            <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
              <Button variant="ghost" onClick={onClose}>
                Close
              </Button>
              <ButtonLink href="/login" className="btn-accent">
                Sign in
              </ButtonLink>
            </div>
          </>
        ) : (
          <>
            <p className="text-[0.9375rem] leading-relaxed text-text-2">
              Classmates can view and copy this notebook&apos;s maps and notes. Your progress, answers and review schedule stay private.
            </p>
            {url ? (
              <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-2/70 p-1.5 pl-3">
                <Link2 className="size-4 shrink-0 text-muted" aria-hidden />
                <input
                  readOnly
                  value={url}
                  aria-label="Share link"
                  onFocus={(e) => e.currentTarget.select()}
                  className="mono min-w-0 flex-1 bg-transparent text-[0.8125rem] text-text focus:outline-none"
                />
                <Button size="sm" onClick={copy} className={copied ? "bg-good text-white hover:bg-good" : "btn-accent"}>
                  {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                  {copied ? "Copied!" : "Copy"}
                </Button>
              </div>
            ) : (
              <Button onClick={create} disabled={busy || !nb} className="btn-accent w-full">
                {busy ? "Creating…" : "Create link"}
              </Button>
            )}
            {error && (
              <p role="alert" className="ui rounded-lg border border-bad/30 bg-bad-soft px-3 py-2 text-[0.8125rem] font-medium text-bad">
                {error}
              </p>
            )}
            {url && (
              <p className="ui text-[0.8125rem] text-muted">
                Anyone with this link can view this snapshot. Subsequent edits stay private unless shared again.
              </p>
            )}
            <div className="flex justify-end border-t border-border pt-3">
              <Button variant="ghost" size="sm" onClick={onClose}>
                Done
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
