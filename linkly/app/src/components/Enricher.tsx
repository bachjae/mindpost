"use client";
// Makes the rest of a notebook's study material in the background (see lib/enrich.ts), wherever the student is in the app.
import { useEffect, useRef, useState } from "react";
import { runPending, withoutPending } from "@/lib/enrich";
import { useLinkly } from "@/lib/store/StoreProvider";

// One job at a time across the whole app (pages remount; the work shouldn't start twice).
let working = false;

export function Enricher() {
  const { ready, notebooks, profile, updateNotebook } = useLinkly();
  const [tick, setTick] = useState(0);
  const latest = useRef(notebooks);
  useEffect(() => {
    latest.current = notebooks;
  });
  useEffect(() => {
    if (!ready || working) return;
    const nb = notebooks.find((n) => n.pending?.length);
    if (!nb) return;
    const job = nb.pending![0];
    working = true;
    runPending(nb, job, profile)
      // A page change can start the same job again from a list that isn't up to date: only the first result counts.
      .then((apply) => updateNotebook(nb.id, (cur) => (cur.pending?.includes(job) ? withoutPending(apply(cur), job) : cur)))
      // A job that fails is dropped (each tab has its own "make it" button); the notes are already there.
      .catch(() => updateNotebook(nb.id, (cur) => withoutPending(cur, job)))
      .finally(() => {
        working = false;
        setTick((t) => t + 1);
      });
    // Only a change in what is pending should start work, not every edit to a notebook.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, tick, notebooks.map((n) => `${n.id}:${n.pending?.join(",") ?? ""}`).join("|")]);
  return null;
}
