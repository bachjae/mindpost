"use client";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { studyPlan } from "@/lib/srs";
import { sessionRoute } from "./session/SessionRunner";
import { RouteStrip } from "./RouteStrip";
import { cn } from "@/lib/util";

const LENGTHS = [5, 15, 25] as const;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

/** The one Study button, drawn as today's route: reviews first, then myths, then new links. */
export function StudyLauncher({ className }: { className?: string }) {
  const router = useRouter();
  const { notebooks, profile, updateProfile } = useLinkly();
  const minutes = profile.sessionMinutes ?? 15;
  const plan = studyPlan(notebooks, profile, minutes);
  const nothing = plan.queue.length === 0;
  // Same seed as the session, so this preview is the trip you'll actually ride.
  const route = nothing ? null : sessionRoute({ kind: "study", minutes: minutes as 5 | 15 | 25 }, notebooks, profile.dailyNew, 0);
  const stops = route?.stops ?? [];
  const fadingStations = plan.due;

  const parts = [plan.due > 0 && `${plan.due} to review`, plan.freshAllowed > 0 && `${plan.freshAllowed} new ready`].filter(Boolean);
  const summary = parts.length ? parts.join(" · ") : plan.fresh > 0 ? "Today's new links are done. Nothing is fading." : "Nothing due. Every station is lit.";

  return (
    <section aria-labelledby="route-h" className={cn("flex flex-col gap-4", className)}>
      <div className="sign">
        {greeting()} · Today&apos;s route
      </div>
      <h1 id="route-h" className="text-4xl sm:text-5xl">
        {fadingStations > 0 ? `${fadingStations} ${fadingStations === 1 ? "station is" : "stations are"} fading.` : nothing && plan.fresh === 0 ? "Every station is lit." : "Ready when you are."}
      </h1>

      {stops.length >= 2 && (
        <div className="flex flex-col gap-3">
          <p className="text-lg font-extrabold">
            {stops[0].label} <span className="font-semibold text-text-2">to</span> {stops[stops.length - 1].label}
            <span className="ml-2 whitespace-nowrap font-mono text-xs font-bold uppercase text-text-2">{stops.length - 1} stops</span>
          </p>
          <RouteStrip stops={stops} maxStops={7} label="Today's route" />
        </div>
      )}

      <div role="radiogroup" aria-label="Session length" className="grid max-w-md grid-cols-3 border-[3px] border-ink">
        {LENGTHS.map((m, i) => {
          const active = minutes === m;
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => updateProfile((p) => ({ ...p, sessionMinutes: m }))}
              className={cn("h-12 text-[15px] font-extrabold transition-colors", i < 2 && "border-r-[3px] border-ink", active ? "bg-ink text-bg" : "bg-surface text-text hover:bg-surface-2")}
            >
              {m} min
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => router.push(nothing && plan.fresh > 0 ? `/session?min=${minutes}&more=1` : `/session?min=${minutes}`)}
        disabled={nothing && plan.fresh === 0}
        className="btn-3d flex h-16 max-w-md items-center justify-between rounded-md bg-primary px-5 text-xl font-black text-on-primary hover:bg-primary-hover disabled:opacity-45"
      >
        {nothing && plan.fresh > 0 ? "Learn more anyway" : "Start studying"}
        <ArrowRight className="size-7" aria-hidden />
      </button>
      <p className="font-mono text-sm font-bold text-text-2" aria-live="polite">
        {summary}
      </p>
    </section>
  );
}
