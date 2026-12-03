"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ShieldAlert } from "@/components/Icon3D";
import { Logo } from "@/components/AppShell";
import { Art3D } from "@/components/Art3D";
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
        <span className="mx-auto mb-4 flex size-12 items-center justify-center">
          <ShieldAlert className="size-12" strokeWidth={1.85} aria-hidden />
        </span>
        <h1 className="text-[1.375rem] tracking-[-0.025em]">Stickwell is for adults during the beta</h1>
        <p className="mt-2 text-[0.9375rem] text-text-2">You need to be 18 or older to use Stickwell right now.</p>
        <Link
          href="/"
          className="ui mt-6 inline-flex h-9.5 items-center justify-center rounded-full bg-[var(--track)] px-5 text-[0.9375rem] font-medium text-text"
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
        <Link href="/" aria-label="Stickwell home">
          <Logo />
        </Link>
      </div>

      <Art3D name="hero" eager className="-ml-3 mt-6 size-40" />

      <h1 className="mt-2 text-[2.5rem] sm:text-[3rem]">
        Study from your own notes.
      </h1>
      <p className="mt-2 text-text-2">
        Bring notes, a PDF, a recording or a YouTube link. Stickwell writes the study notes and quizzes you on them.
      </p>

      <div
        data-hue={3}
        className="lens page mt-6 rounded-[1.75rem] p-6"
      >
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="birth-year" className="ui text-[0.875rem] font-semibold text-text">
            When were you born?
          </label>
        </div>
        <p className="ui mt-1 text-[0.8125rem] text-text-2">
          The beta is for 18 and over. Your birth date is checked here and never saved.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <select
            aria-label="Birth month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="pick w-full min-w-0"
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
            className="pick w-full min-w-0"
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
          size="lg"
          className="mt-5 h-12 w-full rounded-full"
          disabled={!year || !month}
        >
          Continue
        </Button>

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
      className="plain bg-bg relative flex min-h-dvh items-center justify-center overflow-hidden px-5 py-10"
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
