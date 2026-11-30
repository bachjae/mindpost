"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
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
      <div className="mx-auto max-w-md text-center">
        <h1 className="text-[1.5rem]">Linkly is for adults during the beta</h1>
        <p className="mt-2 text-text-2">You need to be 18 or older to use Linkly right now.</p>
        <Link href="/" className="link ui mt-6 inline-block text-[0.875rem]">
          Back to the home page
        </Link>
      </div>
    );
  }

  return (
    <form
      className="mx-auto w-full max-w-md"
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
      <Logo />
      <div aria-hidden className="relative mt-8 h-32">
        <span className="absolute left-0 top-4 flex size-24 items-center justify-center rounded-[1.75rem] bg-nb-5"><ArtImage art="books" className="size-20" /></span>
        <span className="absolute left-20 top-0 flex size-20 rotate-6 items-center justify-center rounded-[1.5rem] bg-nb-1"><ArtImage art="flask" className="size-16" /></span>
        <span className="absolute left-36 top-8 flex size-20 -rotate-6 items-center justify-center rounded-[1.5rem] bg-nb-3"><ArtImage art="brain" className="size-16" /></span>
      </div>
      <h1 className="mt-6 text-[2.25rem] sm:text-[2.75rem]">
        Study from your own notes.
      </h1>
      <p className="mt-3 text-lg text-text-2">Linkly rewrites your notes so they are clear, quizzes you until they stick, and draws the parts that are easier to see than to read.</p>
      <div className="sheet mt-8 p-6">
      <label htmlFor="birth-year" className="label block !text-text">
        One question first: when were you born?
      </label>
      <div className="mt-2 flex gap-2">
      <select
        aria-label="Birth month"
        value={month}
        onChange={(e) => setMonth(e.target.value)}
        className="ui h-10 min-w-0 flex-1 rounded-pill border border-transparent bg-surface-2 px-4 text-[0.9375rem] font-medium focus:border-ink focus:outline-none!"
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
        className="ui h-10 min-w-0 flex-1 rounded-pill border border-transparent bg-surface-2 px-4 text-[0.9375rem] font-medium focus:border-ink focus:outline-none!"
      >
        <option value="">Year</option>
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
      </div>
      <Button type="submit" size="lg" className="mt-5 w-full" disabled={!year || !month}>
        Continue
      </Button>
      </div>
      <p className="ui mt-5 text-[0.75rem] text-text-2">
        We don&apos;t store your birth date. By continuing you agree to our{" "}
        <Link href="/terms" className="underline">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline">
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
    <main className="flex min-h-dvh items-center justify-center px-6 py-10">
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
