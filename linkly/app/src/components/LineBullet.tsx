import { Glyph } from "@/components/art/glyphs";
import { glyphFor } from "@/lib/art/match";
import type { Notebook } from "@/lib/types";
import { notebookLine } from "@/lib/lines";
import { cn } from "@/lib/util";

/** The round colored "line" badge for a notebook, like a metro line bullet. */
export function LineBullet({ nb, size = 36, className }: { nb: Pick<Notebook, "id" | "title" | "subject" | "lineColor"> & Partial<Pick<Notebook, "maps">>; size?: number; className?: string }) {
  const line = notebookLine(nb);
  // A drawing of the subject when there is one; the line letter otherwise.
  const art = glyphFor(nb.title, `${nb.subject ?? ""} ${(nb.maps ?? []).map((m) => `${m.title} ${m.concepts.slice(0, 4).map((c) => c.label).join(" ")}`).join(" ")}`);
  if (art) {
    return (
      <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-[35%]", className)} style={{ width: `${size / 16}rem`, height: `${size / 16}rem`, background: `color-mix(in srgb, ${line.color} 24%, var(--surface))`, boxShadow: `inset 0 0 0 2px color-mix(in srgb, ${line.color} 55%, var(--surface))` }}>
        <Glyph name={art} label={nb.title} size={size * 0.74} />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center rounded-[35%] font-black", className)}
      style={{ width: `${size / 16}rem`, height: `${size / 16}rem`, background: line.color, color: line.ink, fontSize: `${(size * 0.48) / 16}rem` }}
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
    <span className="flex items-center" aria-label={`${done} of ${total} ideas learned`} role="img">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className="flex flex-1 items-center last:flex-none">
          <span className="size-3 shrink-0 rounded-full border-[0.1875rem]" style={{ borderColor: i < filled ? color : "var(--border-strong)", background: i < filled ? color : "var(--surface)" }} />
          {i < n - 1 && <span className="h-1 flex-1 rounded-full" style={{ background: i < filled - 1 ? color : "var(--border)" }} />}
        </span>
      ))}
    </span>
  );
}

/** A chunky ring that fills with a notebook's progress. */
export function ProgressRing({ done, total, color, size = 52, label }: { done: number; total: number; color: string; size?: number; label?: string }) {
  const r = 19;
  const c = 2 * Math.PI * r;
  const pct = total ? Math.min(1, done / total) : 0;
  const full = total > 0 && done >= total;
  return (
    <svg width={size} height={size} style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }} viewBox="0 0 48 48" role="img" aria-label={label ?? `${done} of ${total}`}>
      {full ? (
        <>
          <circle cx="24" cy="24" r="21" fill={color} />
          <path d="M15 24.5l6 6L33 18" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <circle cx="24" cy="24" r={r} fill="none" stroke="var(--surface)" strokeWidth="7" />
          {pct > 0 && <circle cx="24" cy="24" r={r} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${pct * c} ${c}`} transform="rotate(-90 24 24)" />}
          <text x="24" y="28.5" textAnchor="middle" fontSize="13" fontWeight="900" fill="var(--text)">
            {done}/{total}
          </text>
        </>
      )}
    </svg>
  );
}
