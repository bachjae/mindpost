"use client";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { studyPlan } from "@/lib/srs";
import { LinKy } from "./Lin";
import { cn } from "@/lib/util";

const LENGTHS = [5, 15, 25] as const;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

/** The one Study button: reviews first, then myths, then new links. */
export function StudyLauncher({ className }: { className?: string }) {
  const router = useRouter();
  const { notebooks, profile, updateProfile } = useLinkly();
  const minutes = profile.sessionMinutes ?? 15;
  const plan = studyPlan(notebooks, profile, minutes);
  const nothing = plan.queue.length === 0;
  const toReview = plan.due;

  const parts = [plan.due > 0 && `${plan.due} to review`, plan.freshAllowed > 0 && `${plan.freshAllowed} new to learn`].filter(Boolean);
  const summary = parts.length ? `Today: ${parts.join(" · ")}` : plan.fresh > 0 ? "Today's new ideas are done. Nothing needs a review." : "Nothing to review. You know it all for now.";

  const headline =
    toReview > 0 ? `${toReview} ${toReview === 1 ? "idea needs" : "ideas need"} a quick review.` : nothing && plan.fresh === 0 ? "You're all caught up." : "Ready when you are.";

  return (
    <section aria-labelledby="route-h" className={cn("grid gap-5", className)}>
      <div className="flex items-end gap-2 sm:gap-4">
        <LinKy size={112} mood={nothing && plan.fresh === 0 ? "celebrate" : "happy"} moodKy={toReview > 0 ? "thinking" : undefined} />
        <div className="relative mb-8 min-w-0 flex-1 rounded-3xl border-2 border-border bg-surface px-4 py-3 sm:px-5">
          <span aria-hidden className="absolute -left-[0.5625rem] bottom-6 size-4 rotate-45 border-b-2 border-l-2 border-border bg-surface" />
          <p className="text-sm font-extrabold text-text-2">{greeting()}</p>
          <h1 id="route-h" className="text-[1.375rem] leading-7 sm:text-3xl sm:leading-9">
            {headline}
          </h1>
        </div>
      </div>

      <div className="flex max-w-3xl flex-col gap-3">
        <button
          type="button"
          onClick={() => router.push(nothing && plan.fresh > 0 ? `/session?min=${minutes}&more=1` : `/session?min=${minutes}`)}
          disabled={nothing && plan.fresh === 0}
          className="btn-3d flex h-[3.75rem] items-center justify-center gap-3 rounded-2xl bg-primary px-5 text-xl font-black text-on-primary [--lip:var(--primary-lip)] hover:bg-primary-hover disabled:opacity-45"
        >
          {nothing && plan.fresh > 0 ? "Learn more anyway" : "Start studying"}
          <ArrowRight className="size-6" strokeWidth={3} aria-hidden />
        </button>
        <div role="radiogroup" aria-label="Session length" className="flex justify-center gap-2">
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
                  "h-10 rounded-full border-2 px-4 text-[0.9375rem] font-extrabold transition-colors",
                  active ? "border-primary bg-primary-soft text-primary-text" : "border-border bg-surface text-text-2 hover:border-border-strong",
                )}
              >
                {m} min
              </button>
            );
          })}
        </div>
        <p className="text-center text-[0.9375rem] font-bold text-text-2" aria-live="polite">
          {summary}
        </p>
      </div>
    </section>
  );
}
