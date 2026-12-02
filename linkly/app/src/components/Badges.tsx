"use client";
// Milestones & achievements on the Progress hub: unlocked glass/metallic badges vs recessed locked progress tiles.
import {
  Award,
  BookOpen,
  Calendar,
  Check,
  Crosshair,
  Crown,
  Flame,
  GraduationCap,
  Layers,
  Lock,
  Sparkles,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { badges } from "@/lib/badges";
import { useLinkly } from "@/lib/store/StoreProvider";
import { cn } from "@/lib/util";

const BADGE_META: Record<string, { icon: LucideIcon; hue: number }> = {
  "first-notes": { icon: BookOpen, hue: 2 },
  ten: { icon: Zap, hue: 5 },
  hundred: { icon: Trophy, hue: 0 },
  "big-day": { icon: Sparkles, hue: 4 },
  sharp: { icon: Crosshair, hue: 1 },
  "streak-3": { icon: Flame, hue: 4 },
  "streak-7": { icon: Calendar, hue: 4 },
  "streak-30": { icon: Crown, hue: 0 },
  "level-3": { icon: Award, hue: 5 },
  "level-5": { icon: Crown, hue: 5 },
  collector: { icon: Layers, hue: 2 },
  known: { icon: GraduationCap, hue: 1 },
};

export function Badges() {
  const { profile, notebooks } = useLinkly();
  const all = badges(profile, notebooks);
  const earned = all.filter((b) => b.earned).length;
  const overallPct = all.length ? Math.round((earned / all.length) * 100) : 0;

  return (
    <section aria-labelledby="badges-h" data-testid="badges" className="sheet p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 id="badges-h" className="text-[1.0625rem] font-semibold tracking-[-0.02em]">
            Badges
          </h2>
          <p className="ui mt-0.5 text-[0.75rem] text-muted">Milestones unlocked from study activity</p>
        </div>
        <span className="mono rounded-pill border border-border bg-surface-2 px-2.5 py-1 text-[0.75rem] font-semibold text-text">
          {earned} of {all.length}
        </span>
      </div>

      {/* Overall Milestone Bar */}
      <div className="mt-3.5 h-1.5 overflow-hidden rounded-pill bg-surface-3" aria-hidden>
        <div
          className="h-full rounded-pill transition-[width] duration-500"
          style={{
            width: `${Math.max(earned > 0 ? 6 : 0, overallPct)}%`,
            background: "linear-gradient(90deg, var(--accent, #7c66dc), #10b981)",
          }}
        />
      </div>

      <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
        {all.map((b) => {
          const meta = BADGE_META[b.id] ?? { icon: Award, hue: 5 };
          const Icon = meta.icon;
          const pct = Math.round(b.progress * 100);

          return (
            <li
              key={b.id}
              data-earned={b.earned}
              data-hue={meta.hue}
              className={cn(
                "relative flex items-center gap-3 rounded-xl p-3 transition-colors",
                b.earned
                  ? "card-hue border-[color:var(--hue-border,var(--border-strong))]"
                  : "border border-border bg-surface-2/40 opacity-85 hover:opacity-100",
              )}
            >
              {/* Emblem Tile */}
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-lg",
                  b.earned
                    ? "emblem-hue"
                    : "border border-border bg-surface-2 text-muted",
                )}
              >
                <Icon className="size-4" strokeWidth={2} aria-hidden />
              </span>

              {/* Details & Micro-Bar */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className={cn("ui truncate text-[0.8125rem] font-semibold leading-snug", b.earned ? "text-text" : "text-text-2")}>
                    {b.name}
                  </p>
                  {b.earned ? (
                    <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-pill border border-[color:var(--hue-border,var(--border))] bg-[var(--hue-soft,var(--surface-2))] text-[color:var(--hue-accent,var(--good))]">
                      <Check className="size-3" strokeWidth={2.75} aria-hidden />
                    </span>
                  ) : (
                    <span className="mono inline-flex items-center gap-1 text-[0.6875rem] text-muted">
                      {pct > 0 ? `${pct}%` : <Lock className="size-3 opacity-70" strokeWidth={2} aria-hidden />}
                    </span>
                  )}
                </div>
                <p className="ui mt-0.5 truncate text-[0.75rem] leading-snug text-muted">{b.how}</p>
                {!b.earned && (
                  <div
                    className="mt-2 h-1 w-full overflow-hidden rounded-pill bg-surface-3"
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${b.name}: ${pct}%`}
                  >
                    <div
                      className="h-full rounded-pill transition-[width] duration-500"
                      style={{
                        width: `${pct}%`,
                        background: "var(--accent, var(--ink))",
                      }}
                    />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
