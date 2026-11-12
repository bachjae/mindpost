"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Lin, LinKy } from "@/components/Lin";
import { MapWorkspace } from "@/components/map/MapWorkspace";
import { Button, ButtonLink, Spinner } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { demoNotebook, DEMO_FIRST_LINK } from "@/lib/demo";
import { LocalAiSetup, useAiKind } from "@/components/LocalAi";

// A new key: students aged 13-17 who were turned away by the old 18+ gate can now come in.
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
      <div className="mx-auto max-w-md text-center">
        <LinKy size={110} mood="sleepy" className="mx-auto" />
        <h1 className="mt-4 text-2xl">Linkly is for ages 13 and up</h1>
        <p className="mt-2 font-semibold text-text-2">You need to be 13 or older to use Linkly. Come back when you are. We&apos;d love to study with you then!</p>
        <Link href="/" className="mt-6 inline-block font-bold text-primary">
          Back to the home page
        </Link>
      </div>
    );
  }

  return (
    <form
      className="sheet relative mx-auto w-full max-w-md p-8 text-center"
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
      <LinKy size={120} className="mx-auto" />
      <h1 className="mt-4 text-4xl">Hi, we&apos;re Lin and Ky!</h1>
      <p className="mt-2 text-lg font-semibold text-text-2">Lin asks the questions, Ky cheers you on, and together we&apos;ll connect ideas until they really click. First, a quick question.</p>
      <label htmlFor="birth-year" className="mt-8 block text-left font-extrabold">
        When were you born?
      </label>
      <div className="mt-2 flex gap-2">
      <select
        aria-label="Birth month"
        value={month}
        onChange={(e) => setMonth(e.target.value)}
        className="h-12 flex-1 rounded-2xl border-2 border-border bg-surface-2 px-4 text-base font-bold focus:border-primary focus:outline-none"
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
        className="h-12 flex-1 rounded-2xl border-2 border-border bg-surface-2 px-4 text-base font-bold focus:border-primary focus:outline-none"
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
      <p className="mt-4 text-xs font-semibold text-text-2">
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
  const [step, setStep] = useState<"age" | "start" | "demo" | "done">("age");
  const ai = useAiKind();
  const [explaining, setExplaining] = useState(false);
  const demo = demoNotebook();

  useEffect(() => {
    if (!ready) return;
    if (profile.ageConfirmed) {
      if (next && next.startsWith("/")) router.replace(next);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- resume onboarding where the user left off
      else setStep((s) => (s === "age" ? "start" : s));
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
            else setStep("start");
          }}
        />
      </main>
    );
  }

  if (step === "start") {
    const go = (href: string) => {
      updateProfile((p) => ({ ...p, onboarded: true }));
      router.push(href);
    };
    return (
      <main className="flex min-h-dvh items-center justify-center px-5 py-10">
        <div className="mx-auto w-full max-w-lg">
          <LinKy size={110} className="mx-auto" />
          <h1 className="mt-4 text-center text-4xl">How do you want to start?</h1>
          <p className="mt-2 text-center text-lg font-semibold text-text-2">Lin turns notes into questions about how the ideas connect. You explain, Ky cheers.</p>
          <div className="mt-6 flex flex-col gap-3">
            <Button size="lg" onClick={() => go("/new")}>
              Add my own notes
            </Button>
            <Button size="lg" variant="secondary" onClick={() => setStep("demo")}>
              Try a 1-minute sample first
            </Button>
          </div>
          {ai.kind === "demo" && <LocalAiSetup compact className="mt-6" />}
        </div>
      </main>
    );
  }

  if (step === "done") {
    return (
      <main className="flex min-h-dvh items-center justify-center px-5 py-10">
        <div className="animate-pop mx-auto max-w-lg text-center">
          <LinKy size={130} mood="celebrate" className="mx-auto" />
          <h1 className="mt-4 text-4xl">That&apos;s the Linkly way!</h1>
          <p className="mt-3 text-lg font-semibold text-text-2">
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
      <header className="flex items-center gap-3 border-b-2 border-border px-4 py-3">
        <Lin size={40} />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-extrabold text-primary-text">Try it · 1 minute</div>
          <div className="truncate font-black">Photosynthesis (sample notes)</div>
        </div>
        <button
          type="button"
          className="h-10 rounded-full px-3 text-[0.9375rem] font-extrabold text-text-2 hover:bg-surface-2 hover:text-text"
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
                <div className="animate-pop pointer-events-auto flex max-w-md items-start gap-3 rounded-3xl border-2 border-border bg-surface px-4 py-4 shadow-[var(--shadow-lift)]">
                  <Lin size={56} mood="teach" />
                  <div className="text-[0.9375rem] font-semibold">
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
