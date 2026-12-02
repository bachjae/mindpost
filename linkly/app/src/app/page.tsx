import Link from "next/link";
import { Logo } from "@/components/AppShell";
import { AppStart } from "@/components/AppStart";
import { TryQuiz } from "@/components/landing/TryQuiz";
import { APP_BUILD } from "@/lib/api";
import { cn } from "@/lib/util";

const ALSO = [
  { title: "Reviews at the right time", body: "Questions come back further apart as you get them right, and sooner when you miss." },
  { title: "Diagrams", body: "See how ideas connect, then hide the labels and test yourself." },
  { title: "Explain it back", body: "Teach a topic in your own words and find out what you left out." },
  { title: "Flashcards and matching", body: "Made from your notes, for when you only have a minute." },
];

const STEPS = [
  { title: "Bring your notes", body: "Paste them, upload a PDF or slides, snap a photo, or record the lecture." },
  { title: "Read them, tidied", body: "Headings, key terms and questions to check yourself." },
  { title: "Practise a little each day", body: "A few minutes of questions, spaced out so it sticks." },
];

const PRIVACY = [
  "Without an account, your notebooks are stored on your device.",
  "We don’t sell your data.",
  "AI features send the text they need to Google. On its free tier, Google may use that text to improve its models. You can run the AI on your own device instead.",
];

/** A real screen of the app, in the visitor's theme, with its own picture for phones. */
function Screen({ name, alt, w, h, mw, mh, eager }: { name: string; alt: string; w: number; h: number; mw: number; mh: number; eager?: boolean }) {
  return (["light", "dark"] as const).map((theme) => (
    <picture key={theme} className={theme === "light" ? "dark:hidden" : "hidden dark:block"}>
      <source media="(max-width: 639px)" srcSet={`/landing/${name}-${theme}-mobile.webp`} width={mw} height={mh} />
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed; also works in the static build */}
      <img src={`/landing/${name}-${theme}.webp`} alt={alt} width={w} height={h} loading={eager && theme === "light" ? "eager" : "lazy"} className="h-auto w-full rounded-xl border border-border" />
    </picture>
  ));
}

function StartLink({ className }: { className?: string }) {
  return (
    <Link href="/home" className={cn("inline-flex h-11 items-center justify-center rounded-md bg-primary px-5 text-[0.9375rem] font-medium text-on-primary transition-colors hover:bg-primary-hover", className)}>
      Start with your notes
    </Link>
  );
}

/** A close-up, shown near its real size on a quiet ground. */
function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-surface-2 p-4 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-2xl">{children}</div>
    </div>
  );
}

function Feature({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <section className="pt-24 sm:pt-36">
      <h2 className="max-w-xl text-[1.75rem] sm:text-[2.25rem]">{title}</h2>
      <p className="mt-3 max-w-xl text-[1.0625rem] leading-relaxed text-text-2">{body}</p>
      <div className="mt-8 sm:mt-12">{children}</div>
    </section>
  );
}

export default function Landing() {
  if (APP_BUILD) return <AppStart />;

  return (
    <div className="plain min-h-dvh bg-bg">
      <header className="sticky top-0 z-40 border-b border-border bg-bg">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-1 px-5 sm:px-8">
          <Link href="/" aria-label="Linkly" className="inline-flex">
            <Logo />
          </Link>
          <span className="ml-1.5 text-[0.75rem] text-muted">Beta</span>
          <span className="flex-1" />
          <Link href="/login" className="flex h-9 items-center rounded-md px-3 text-[0.875rem] text-text-2 transition-colors hover:bg-surface-2 hover:text-text">
            Sign in
          </Link>
          <Link href="/home" className="flex h-9 items-center rounded-md bg-primary px-3.5 text-[0.875rem] font-medium text-on-primary transition-colors hover:bg-primary-hover">
            Open app
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 sm:px-8">
        <section className="pt-16 text-center sm:pt-28">
          <h1 className="mx-auto max-w-3xl text-[2.5rem] sm:text-[4rem]">Study from your own notes.</h1>
          <p className="mx-auto mt-5 max-w-xl text-[1.0625rem] leading-relaxed text-text-2 sm:text-[1.1875rem]">
            Linkly turns notes, slides and recordings into study guides and quick questions, then brings them back until they stick.
          </p>
          <StartLink className="mt-8 w-full sm:w-auto" />
          <p className="mt-4 text-[0.875rem] text-muted">Free in beta. No account needed.</p>
          <div className="mt-14 sm:mt-20">
            <Screen name="home" alt="Linkly’s home screen: what to practise today, and a list of notebooks" w={1280} h={760} mw={390} mh={640} eager />
          </div>
        </section>

        <Feature title="Messy notes become a study guide" body="Bring notes in any shape. Linkly sorts them into clear points and marks the terms worth knowing.">
          <Panel>
            <Screen name="guide" alt="A study guide about the water cycle with key terms marked" w={604} h={480} mw={350} mh={440} />
          </Panel>
        </Feature>

        <Feature title="Quiz yourself" body="Every set of notes comes with questions. Try a few here.">
          <TryQuiz />
        </Feature>

        <Feature title="Talk it through" body="Ask about your notes out loud or by typing. Answers point back to the passages they came from.">
          <Panel>
            <Screen name="talk" alt="Suggested questions about photosynthesis above a box for asking your own" w={816} h={278} mw={390} mh={420} />
          </Panel>
        </Feature>

        <section className="pt-24 sm:pt-36" aria-labelledby="also-h">
          <h2 id="also-h" className="text-[1.75rem] sm:text-[2.25rem]">
            Also included
          </h2>
          <ul className="mt-8 divide-y divide-border border-y border-border">
            {ALSO.map((f) => (
              <li key={f.title} className="grid gap-1 py-5 sm:grid-cols-[18rem_1fr] sm:gap-8">
                <h3 className="text-[1rem]">{f.title}</h3>
                <p className="text-text-2">{f.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="pt-24 sm:pt-36" aria-labelledby="how-h">
          <h2 id="how-h" className="text-[1.75rem] sm:text-[2.25rem]">
            How it works
          </h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-3">
            {STEPS.map((st, n) => (
              <li key={st.title}>
                <span className="text-[0.875rem] text-muted">{n + 1}</span>
                <h3 className="mt-2 text-[1rem]">{st.title}</h3>
                <p className="mt-1 text-text-2">{st.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="pt-24 sm:pt-36" aria-labelledby="privacy-h">
          <h2 id="privacy-h" className="text-[1.75rem] sm:text-[2.25rem]">
            Your notes, your business
          </h2>
          <ul className="mt-6 max-w-2xl space-y-3 text-[1.0625rem] leading-relaxed text-text-2">
            {PRIVACY.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <Link href="/privacy" className="mt-5 inline-block text-[0.9375rem] font-medium underline decoration-border-strong underline-offset-4 hover:decoration-text">
            Read the privacy policy
          </Link>
        </section>

        <section className="py-28 text-center sm:py-40">
          <h2 className="text-[2rem] sm:text-[2.75rem]">Five minutes a day is enough.</h2>
          <StartLink className="mt-7 w-full sm:w-auto" />
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-x-6 gap-y-2 px-5 py-8 text-[0.8125rem] text-text-2 sm:px-8">
          <span className="mr-auto">Linkly · 18+ during the beta</span>
          <Link href="/privacy" className="hover:text-text">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-text">
            Terms
          </Link>
        </div>
      </footer>
    </div>
  );
}
