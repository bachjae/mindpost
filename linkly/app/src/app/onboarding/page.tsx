"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Lock, ShieldAlert } from "lucide-react";
import { Logo } from "@/components/AppShell";
import { ArtImage } from "@/components/NotebookArt";
import { Button, Spinner } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";

const BLOCK_KEY = "linkly:age-blocked";
const MIN_AGE = 18;

function AgeGate({ onPass }: { onPass: () => void }) {
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read a device flag after mount
      if (localStorage.getItem(BLOCK_KEY)) setBlocked(true);
    } catch {
      /* storage unavailable */
    }
  }, []);

  const now = new Date().getFullYear();
  const years = Array.from({ length: 100 }, (_, i) => now - i);

  if (blocked) {
    return (
      <div className="sheet mx-auto w-full max-w-md p-7 text-center">
        <span className="mx-auto mb-4 flex size-11 items-center justify-center rounded-xl border border-border bg-surface-2 text-text-2">
          <ShieldAlert className="size-5" strokeWidth={1.85} aria-hidden />
        </span>
        <h1 className="text-[1.375rem] tracking-[-0.025em]">Linkly is for adults during the beta</h1>
        <p className="mt-2 text-[0.9375rem] text-text-2">You need to be 18 or older to use Linkly right now.</p>
        <Link
          href="/"
          className="ui mt-6 inline-flex h-9.5 items-center justify-center rounded-xl border border-border bg-surface-2 px-4 text-[0.8125rem] font-medium text-text transition-colors hover:border-border-strong hover:bg-surface-3"
        >
          Back to the home page
        </Link>
      </div>
    );
  }

  return (
    <form
      className="mx-auto w-full max-w-[27rem]"
      onSubmit={(e) => {
        e.preventDefault();
        const y = Number(year);
        const m = Number(month);
        if (!y || !m) return;
        // Neutral age screen: we only keep the yes/no result, not the birth date.
        const today = new Date();
        const age = today.getFullYear() - y - (today.getMonth() + 1 < m ? 1 : 0);
        if (age >= MIN_AGE) onPass();
        else {
          try {
            localStorage.setItem(BLOCK_KEY, "1");
          } catch {
            /* ignore */
          }
          setBlocked(true);
        }
      }}
    >
      <div className="flex items-center justify-between">
        <Link href="/" aria-label="Linkly home">
          <Logo />
        </Link>
        <span className="mono rounded-full border border-border bg-surface/80 px-2.5 py-1 text-[0.6875rem] font-medium uppercase tracking-[0.06em] text-muted">
          Setup · 01
        </span>
      </div>

      {/* Subject Emblem Triad */}
      <div aria-hidden className="mt-7 flex items-center gap-2.5">
        <span data-hue="5" className="emblem-hue flex size-11 items-center justify-center rounded-xl">
          <ArtImage art="books" className="size-6" />
        </span>
        <span className="h-px w-4 bg-border-strong" />
        <span data-hue="1" className="emblem-hue flex size-11 items-center justify-center rounded-xl">
          <ArtImage art="flask" className="size-6" />
        </span>
        <span className="h-px w-4 bg-border-strong" />
        <span data-hue="2" className="emblem-hue flex size-11 items-center justify-center rounded-xl">
          <ArtImage art="brain" className="size-6" />
        </span>
      </div>

      <h1 className="mt-5 text-[2rem] leading-[1.08] tracking-[-0.035em] sm:text-[2.375rem]">
        Study from your own notes.
      </h1>
      <p className="mt-2.5 text-[0.96875rem] leading-relaxed text-text-2">
        Linkly turns lecture notes, PDFs, and recordings into structured study guides, spaced recall cards, and interactive diagrams.
      </p>

      <div
        className="sheet mt-6 p-6"
        style={{
          backgroundImage: "radial-gradient(110% 90% at 100% 0%, var(--accent-soft), transparent 65%)",
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="birth-year" className="ui text-[0.875rem] font-semibold text-text">
            When were you born?
          </label>
          <span className="mono text-[0.6875rem] text-muted">18+ beta</span>
        </div>
        <p className="ui mt-1 text-[0.8125rem] text-text-2">
          Checked once on your device to confirm beta eligibility.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <select
            aria-label="Birth month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="ui h-10.5 min-w-0 w-full rounded-xl border border-border bg-surface-2 px-3.5 text-[0.875rem] font-medium text-text transition-colors hover:border-border-strong focus:border-accent focus:outline-none"
          >
            <option value="">Month</option>
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i + 1}>
                {new Date(2000, i, 1).toLocaleDateString(undefined, { month: "long" })}
              </option>
            ))}
          </select>

          <select
            id="birth-year"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            aria-label="Birth year"
            className="ui mono h-10.5 min-w-0 w-full rounded-xl border border-border bg-surface-2 px-3.5 text-[0.875rem] font-medium text-text transition-colors hover:border-border-strong focus:border-accent focus:outline-none"
          >
            <option value="">Year</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <Button
          type="submit"
          variant="accent"
          size="lg"
          className="mt-5 h-11 w-full rounded-xl font-semibold"
          disabled={!year || !month}
        >
          Continue
          <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
        </Button>

        <div className="mt-4 flex items-center gap-2 border-t border-border pt-3.5 text-[0.75rem] text-muted">
          <Lock className="size-3.5 shrink-0 text-muted" strokeWidth={1.85} aria-hidden />
          <span>Your birth date is never saved or transmitted.</span>
        </div>
      </div>

      <p className="ui mt-4 text-center text-[0.75rem] text-muted">
        By continuing you agree to our{" "}
        <Link href="/terms" className="text-text-2 underline underline-offset-3 hover:text-text">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="text-text-2 underline underline-offset-3 hover:text-text">
          Privacy Policy
        </Link>
        .
      </p>
    </form>
  );
}

function Onboarding() {
  const { ready, profile, updateProfile } = useLinkly();
  const router = useRouter();
  const next = useSearchParams().get("next");

  // Past the age question: first-timers go straight to adding their own notes.
  const sent = useRef(false);
  useEffect(() => {
    if (!ready || !profile.ageConfirmed || sent.current) return;
    sent.current = true;
    if (next && next.startsWith("/")) return router.replace(next);
    if (!profile.onboarded) {
      updateProfile((p) => ({ ...p, onboarded: true }));
      router.replace("/new");
    } else router.replace("/home");
  }, [ready, profile.ageConfirmed, profile.onboarded, next, router, updateProfile]);

  if (!ready || profile.ageConfirmed) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <main
      className="relative flex min-h-dvh items-center justify-center overflow-hidden px-5 py-10"
      style={{
        backgroundImage: "radial-gradient(60% 45% at 50% 0%, var(--accent-soft), transparent 70%)",
      }}
    >
      <AgeGate onPass={() => updateProfile((p) => ({ ...p, ageConfirmed: true }))} />
    </main>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense>
      <Onboarding />
    </Suspense>
  );
}
