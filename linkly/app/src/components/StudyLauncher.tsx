"use client";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { studyPlan } from "@/lib/srs";
import { Button } from "./ui";
import { cn } from "@/lib/util";

const LENGTHS = [5, 15, 25] as const;

/** The one Study button: pick a length, Lin fills it with reviews first, then new links. */
export function StudyLauncher({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  const router = useRouter();
  const { notebooks, profile, updateProfile } = useLinkly();
  const minutes = profile.sessionMinutes ?? 15;
  const plan = studyPlan(notebooks, profile, minutes);
  const nothing = plan.queue.length === 0;

  const parts = [
    plan.due > 0 && `${plan.due} to review`,
    plan.freshAllowed > 0 && `${plan.freshAllowed} new ready`,
  ].filter(Boolean);
  const summary = parts.length
    ? parts.join(" · ")
    : plan.fresh > 0
      ? "Today's new links are done. Nothing is fading."
      : "Nothing due. Your sky is bright.";

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div role="radiogroup" aria-label="Session length" className="flex gap-2">
        {LENGTHS.map((m) => {
          const active = minutes === m;
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => updateProfile((p) => ({ ...p, sessionMinutes: m }))}
              className={cn(
                "h-11 flex-1 rounded-2xl border-2 text-sm font-extrabold transition-colors",
                active
                  ? "border-primary bg-primary-soft text-primary"
                  : tone === "dark"
                    ? "border-white/25 text-white/80 hover:bg-white/10"
                    : "border-border bg-surface text-text-2 hover:bg-surface-2",
              )}
            >
              {m} min
            </button>
          );
        })}
      </div>
      <Button size="lg" className="w-full" onClick={() => router.push(nothing && plan.fresh > 0 ? `/session?min=${minutes}&more=1` : `/session?min=${minutes}`)} disabled={nothing && plan.fresh === 0}>
        <Play className="size-5" aria-hidden /> {nothing && plan.fresh > 0 ? "Learn more anyway" : "Study"}
      </Button>
      <p className={cn("text-center text-sm font-semibold", tone === "dark" ? "text-white/75" : "text-text-2")} aria-live="polite">
        {summary}
      </p>
    </div>
  );
}
