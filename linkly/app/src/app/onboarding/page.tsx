"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Icon3D } from "@/components/Icon3D";
import { Logo } from "@/components/AppShell";
import { Art3D } from "@/components/Art3D";
import { Button, Spinner } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";

// The key changed when the beta age went from 18 to 13, so devices blocked under the old rule can check again.
const BLOCK_KEY = "linkly:age-blocked-13";
const MIN_AGE = 13;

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
      <div data-hue="1" className="lens page mx-auto flex w-full max-w-md flex-col items-center rounded-[1.75rem] px-6 pb-8 pt-7 text-center sm:px-10">
        <Icon3D name="shield" className="size-24" />
        <h1 className="mt-3 text-balance text-[2rem]">Mindpost is for ages 13 and up</h1>
        <p className="mt-2 text-text-2">You need to be 13 or older to use it.</p>
        <Link href="/" className="mt-6 inline-flex h-12 items-center justify-center rounded-full bg-primary px-7 text-[0.9375rem] font-medium text-on-primary transition-colors hover:bg-primary-hover">
          Back to the home page
        </Link>
      </div>
    );
  }

  return (
    <form
      className="mx-auto grid w-full max-w-[27rem] items-center sm:max-w-[32rem] lg:max-w-[70rem] lg:grid-cols-[1.15fr_1fr] lg:gap-14 xl:gap-20"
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
      <Art3D name="hero" eager className="hidden w-full lg:block lg:max-h-[min(34rem,78dvh)]" />

      <div className="min-w-0">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Mindpost home" className="inline-flex h-10 items-center">
            <Logo />
          </Link>
          <Art3D name="hero" eager className="-my-5 h-24 w-auto min-[24rem]:hidden" />
        </div>
        <Art3D name="hero" eager className="-ml-2 mt-3 hidden h-36 w-auto min-[24rem]:block sm:mt-4 sm:h-72 lg:hidden!" />

        <h1 className="mt-3 text-balance text-[2.25rem] sm:text-[3rem] lg:mt-5 xl:text-[3.25rem] tiny:mt-2 tiny:text-[2.5rem]">Study from your own notes.</h1>
        <p className="mt-2 text-balance text-text-2 lg:text-[1.0625rem] tiny:text-[1rem]">Mindpost turns notes, files and lectures into study notes and quizzes.</p>

        <div
          data-hue={3}
          className="lens page mt-5 rounded-[1.75rem] p-5 sm:p-7 lg:mt-7 tiny:mt-5 tiny:p-6"
        >
          <label htmlFor="birth-year" className="serif text-[1.375rem]">
            When were you born?
          </label>
          <p className="mt-0.5 text-[0.875rem] text-text-2">
            The beta is for 13 and over. Your birth date is never saved.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <select
              aria-label="Birth month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="pick h-12! w-full min-w-0 text-[0.9375rem]!"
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
              className="pick h-12! w-full min-w-0 text-[0.9375rem]!"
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
            className="mt-3 h-12! w-full rounded-full"
            disabled={!year || !month}
          >
            Continue
          </Button>
        </div>

        <p className="mt-3.5 text-center text-[0.8125rem] text-text-2">
          By continuing you agree to our{" "}
          <Link href="/terms" className="text-text underline decoration-border-strong underline-offset-4 hover:decoration-text">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-text underline decoration-border-strong underline-offset-4 hover:decoration-text">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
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
      className="plain bg-bg relative flex min-h-dvh items-center justify-center overflow-x-clip px-5 py-5 lg:px-12 lg:py-8 tiny:py-5"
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
