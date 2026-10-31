import type { Notebook } from "@/lib/types";
import { notebookLine } from "@/lib/lines";
import { cn } from "@/lib/util";

/** The round colored "line" badge for a notebook, like a metro line bullet. */
export function LineBullet({ nb, size = 36, className }: { nb: Pick<Notebook, "id" | "title" | "subject" | "lineColor">; size?: number; className?: string }) {
  const line = notebookLine(nb);
  return (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center rounded-full font-black", className)}
      style={{ width: size, height: size, background: line.color, color: line.ink, fontSize: Math.round(size * 0.48) }}
    >
      {line.letter}
    </span>
  );
}

/** A small run of stations along a line: filled up to `done` of `total`. */
export function StationRun({ done, total, color, max = 8 }: { done: number; total: number; color: string; max?: number }) {
  const n = Math.max(1, Math.min(total, max));
  const filled = total ? Math.round((done / total) * n) : 0;
  return (
    <span className="flex items-center" aria-label={`${done} of ${total} stations lit`} role="img">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className="flex flex-1 items-center last:flex-none">
          <span className="size-2.5 shrink-0 rounded-full border-2" style={{ borderColor: i < filled ? color : "var(--border)", background: i < filled ? color : "var(--surface)" }} />
          {i < n - 1 && <span className="h-[3px] flex-1" style={{ background: i < filled - 1 ? color : "var(--border)" }} />}
        </span>
      ))}
    </span>
  );
}
