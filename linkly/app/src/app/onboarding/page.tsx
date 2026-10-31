"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Lin } from "@/components/Lin";
import { MapWorkspace } from "@/components/map/MapWorkspace";
import { Button, ButtonLink, Spinner } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { demoNotebook, DEMO_FIRST_LINK } from "@/lib/demo";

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
        <Lin size={96} mood="sleepy" className="mx-auto" />
        <h1 className="mt-4 text-2xl font-bold">Linkly is for adults during our beta</h1>
        <p className="mt-2 text-text-2">You need to be 18 or older to use Linkly right now. We hope to welcome younger students later!</p>
        <Link href="/" className="mt-6 inline-block font-bold text-primary">
          Back to the home page
        </Link>
      </div>
    );
  }

  return (
    <form
      className="sheet relative mx-auto w-full max-w-md -rotate-[0.4deg] p-8 text-center"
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
      <span aria-hidden className="tape" style={{ background: "var(--tape-gold)" }} />
      <Lin size={110} className="animate-bob mx-auto" />
      <h1 className="mt-4 text-4xl">
        Hi, I&apos;m <span className="marker">Lin!</span>
      </h1>
      <p className="mt-2 text-lg text-text-2">I&apos;ll help you connect ideas until they really click. First, a quick question.</p>
      <label htmlFor="birth-year" className="mt-8 block text-left font-bold">
        When were you born?
      </label>
      <div className="mt-2 flex gap-2">
      <select
        aria-label="Birth month"
        value={month}
        onChange={(e) => setMonth(e.target.value)}
        className="h-12 flex-1 rounded-xl border border-border bg-surface px-4 text-base font-semibold"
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
        className="h-12 flex-1 rounded-xl border border-border bg-surface px-4 text-base font-semibold"
      >
        <option value="">Year</option>
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
      </div>
      <Button type="submit" size="lg" className="mt-6 w-full" disabled={!year || !month}>
        Continue
      </Button>
      <p className="mt-4 text-xs text-text-2">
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
  const { ready, profile, updateProfile, getNotebook, saveNotebook } = useLinkly();
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [step, setStep] = useState<"age" | "demo" | "done">("age");
  const [explaining, setExplaining] = useState(false);
  const demo = demoNotebook();

  useEffect(() => {
    if (!ready) return;
    if (profile.ageConfirmed) {
      if (next && next.startsWith("/")) router.replace(next);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- resume onboarding where the user left off
      else setStep((s) => (s === "age" ? "demo" : s));
    }
  }, [ready, profile.ageConfirmed, next, router]);

  useEffect(() => {
    if (step === "demo" && ready && !getNotebook(demo.id)) saveNotebook(demo);
  }, [step, ready, getNotebook, saveNotebook, demo]);

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (step === "age") {
    return (
      <main className="flex min-h-dvh items-center justify-center px-5 py-10">
        <AgeGate
          onPass={() => {
            updateProfile((p) => ({ ...p, ageConfirmed: true }));
            if (next && next.startsWith("/")) router.replace(next);
            else setStep("demo");
          }}
        />
      </main>
    );
  }

  if (step === "done") {
    return (
      <main className="flex min-h-dvh items-center justify-center px-5 py-10">
        <div className="animate-pop mx-auto max-w-lg text-center">
          <Lin size={120} mood="celebrate" className="mx-auto" />
          <h1 className="mt-4 text-4xl">
            That&apos;s the <span className="marker">Linkly way!</span>
          </h1>
          <p className="mt-3 text-lg text-text-2">
            You explained <i>why</i> two ideas connect. That&apos;s active recall, and it sticks far better than rereading. Lin will bring this link back right before you&apos;d forget it.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <ButtonLink href="/new" size="lg" onClick={() => updateProfile((p) => ({ ...p, onboarded: true }))}>
              Now try your own notes
            </ButtonLink>
            <ButtonLink href="/home" size="lg" variant="secondary" onClick={() => updateProfile((p) => ({ ...p, onboarded: true }))}>
              Look around first
            </ButtonLink>
          </div>
        </div>
      </main>
    );
  }

  const nb = getNotebook(demo.id);
  return (
    <main className="flex h-dvh flex-col">
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        <Lin size={36} />
        <div className="min-w-0 flex-1">
          <div className="font-hand text-lg font-bold leading-none text-primary">try it, 1 minute</div>
          <div className="truncate font-bold">Photosynthesis (sample notes)</div>
        </div>
        <button
          type="button"
          className="text-sm font-bold text-text-2 hover:text-text"
          onClick={() => {
            updateProfile((p) => ({ ...p, onboarded: true }));
            router.push("/home");
          }}
        >
          Skip
        </button>
      </header>
      <div className="min-h-0 flex-1">
        {nb ? (
          <MapWorkspace
            nbId={nb.id}
            mapId={nb.maps[0].id}
            allowEditConcepts={false}
            openTutorFor={explaining ? DEMO_FIRST_LINK : null}
            onQuizFinished={() => setStep("done")}
            coach={
              explaining ? undefined : (
                <div className="animate-pop pointer-events-auto flex max-w-md -rotate-1 items-start gap-3 rounded-md border-2 border-ink bg-[#fff0b3] px-4 py-3 text-navy shadow-[3px_3px_0_var(--ink)]">
                  <Lin size={36} mood="curious" className="shrink-0" />
                  <div className="text-sm font-semibold">
                    <p>
                      I read the notes and drew <b>dashed links</b> where I think ideas connect. Your job: explain them. Let&apos;s start with{" "}
                      <b>Sunlight → Glucose</b>.
                    </p>
                    <Button size="sm" className="mt-2" onClick={() => setExplaining(true)}>
                      Explain it
                    </Button>
                  </div>
                </div>
              )
            }
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <Spinner />
          </div>
        )}
      </div>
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
