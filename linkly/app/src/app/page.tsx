import Link from "next/link";
import { Logo } from "@/components/AppShell";
import { Art3D, type Art3DName } from "@/components/Art3D";
import { AppStart } from "@/components/AppStart";
import { NotebookCard, onGlass, ProgressCard } from "@/components/home/Cards";
import { TryQuiz } from "@/components/landing/TryQuiz";
import { APP_BUILD } from "@/lib/api";
import { cn } from "@/lib/util";

const ALSO: { art: Art3DName; hue: number; title: string; body: string }[] = [
  { art: "calendar", hue: 0, title: "Reviews at the right time", body: "Questions come back further apart as you get them right, and sooner when you miss." },
  { art: "diagram", hue: 1, title: "Diagrams", body: "See how ideas connect, then hide the labels and test yourself." },
  { art: "bubble", hue: 3, title: "Explain it back", body: "Teach a topic in your own words and find out what you left out." },
  { art: "cards", hue: 5, title: "Flashcards and matching", body: "Made from your notes, for when you only have a minute." },
];

const GUIDE = [
  ["Evaporation", "The sun heats water in oceans and lakes and turns it into vapor."],
  ["Condensation", "As vapor rises it cools into tiny droplets that form clouds."],
  ["Precipitation", "When droplets grow heavy they fall as rain, snow, sleet or hail."],
  ["Runoff", "Water flows over the land and returns to the ocean."],
];

const ASKS = ["Explain photosynthesis simply", "How does sunlight relate to chlorophyll?", "Quiz me on the hardest part"];

const STEPS: { art: Art3DName; hue: number; title: string; body: string }[] = [
  { art: "notes", hue: 0, title: "Bring your notes", body: "Paste them or a YouTube link, upload a PDF or slides, snap a photo, or record the lecture." },
  { art: "books", hue: 2, title: "Read them, tidied", body: "Headings, key terms and questions to check yourself." },
  { art: "puzzle", hue: 3, title: "Practise a little each day", body: "A few minutes of questions, spaced out so it sticks." },
];

const PRIVACY = [
  "Without an account, your notebooks are stored on your device.",
  "We don’t sell your data.",
  "AI features send the text they need to Google. On its free tier, Google may use that text to improve its models. You can run the AI on your own device instead.",
];

function StartLink({ className }: { className?: string }) {
  return (
    <Link href="/home" className={cn("inline-flex h-13 items-center justify-center rounded-full bg-primary px-7 text-[0.9375rem] font-medium text-on-primary transition-colors hover:bg-primary-hover", className)}>
      Start with your notes
    </Link>
  );
}

/** The real pieces of home, overlapping. Pictures only: nothing in them can be reached. */
function HeroCards() {
  return (
    <div className="relative mx-auto mt-7 w-full max-w-[60rem] sm:mt-12 short:mt-10 short:[zoom:0.86] tiny:mt-8 tiny:[zoom:0.7]">
      <p className="sr-only">A preview of Stickwell: today&rsquo;s progress at 72%, and notebooks for photosynthesis and economics.</p>
      <div aria-hidden>
        <ProgressCard value={0.72} figure="72%" note="18 done, 7 to practise, about 3 min" className="mx-auto hidden max-w-[42rem] sm:block">
          <span className={onGlass}>Keep going</span>
        </ProgressCard>
        <div className="relative z-10 grid grid-cols-2 gap-3 sm:contents">
          <div className="sm:absolute sm:-bottom-6 sm:-left-4 sm:w-44 lg:left-0">
            <NotebookCard art="flask" hue={1} title="Photosynthesis" sub="16 cards" ready="4 ready" className="shadow-[var(--shadow-lift)]" />
          </div>
          <div className="sm:absolute sm:-bottom-2 sm:-right-4 sm:w-44 lg:right-0">
            <NotebookCard art="calculator" hue={3} title="Economics" sub="Exam in 12 days" ready="3 ready" className="shadow-[var(--shadow-lift)]" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Every section fits one screen: on a laptop it fills it, with room left for the bar at the top. */
const SCREEN = "pt-20 sm:pt-28 lg:flex lg:min-h-[min(100svh,60rem)] lg:flex-col lg:justify-center lg:pb-8 lg:pt-28 tiny:pb-6 tiny:pt-24";
const H2 = "serif text-[2.125rem] sm:text-[3.25rem] tiny:text-[2.625rem]";

function Feature({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <section className={SCREEN}>
      <h2 className={H2}>{title}</h2>
      <p className="mt-2 max-w-2xl leading-relaxed text-text-2 sm:mt-3 sm:text-[1.0625rem]">{body}</p>
      <div className="mt-6 sm:mt-10 short:mt-8 tiny:mt-6">{children}</div>
    </section>
  );
}

export default function Landing() {
  if (APP_BUILD) return <AppStart />;

  return (
    <div className="plain min-h-dvh overflow-x-clip bg-bg">
      <header className="sticky top-3 z-40 px-3 sm:top-5">
        <div className="frost dock mx-auto flex h-15 w-full max-w-2xl items-center gap-1 rounded-full pl-4 pr-2">
          <Link href="/" aria-label="Stickwell" className="inline-flex">
            <Logo />
          </Link>
          <span className="flex-1" />
          <a href="#how-h" className="hidden h-10 items-center rounded-full px-3.5 text-[0.875rem] text-text-2 transition-colors hover:bg-[var(--track)] hover:text-text sm:flex">
            How it works
          </a>
          <Link href="/login" className="flex h-10 items-center rounded-full px-3.5 text-[0.875rem] text-text-2 transition-colors hover:bg-[var(--track)] hover:text-text">
            Sign in
          </Link>
          <Link href="/home" className="flex h-11 items-center rounded-full bg-primary px-5 text-[0.875rem] font-medium text-on-primary transition-colors hover:bg-primary-hover">
            Open app
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 sm:px-8">
        <section className="relative pt-9 text-center sm:pt-20 lg:flex lg:min-h-[min(calc(100svh-5rem),56rem)] lg:flex-col lg:items-center lg:justify-center lg:pb-10 lg:pt-14 tiny:pb-5 tiny:pt-9">
          <Art3D name="globe" eager className="absolute -left-6 top-14 hidden size-44 -rotate-6 lg:block short:top-8 short:size-36" />
          <Art3D name="mic" eager className="absolute -right-2 top-32 hidden size-40 rotate-6 lg:block short:top-20 short:size-32" />
          <h1 className="text-[3rem] sm:text-[5rem] short:text-[4.5rem] tiny:text-[3.5rem]">
            <span className="block text-muted">Study from</span> your own notes.
          </h1>
          <p className="mx-auto mt-4 max-w-lg leading-relaxed text-text-2 sm:mt-5 sm:text-[1.125rem] lg:max-w-2xl tiny:mt-3 tiny:text-[1.0625rem]">
            Stickwell turns notes, slides, recordings and YouTube videos into study guides and quick questions, then brings them back until they stick.
          </p>
          <StartLink className="mt-6 w-full sm:w-auto tiny:mt-5" />
          <p className="mt-3 text-[0.875rem] text-muted">Free in beta. No account needed.</p>
          <HeroCards />
        </section>

        <Feature title="Messy notes become a study guide" body="Bring notes in any shape. Stickwell sorts them into clear points and marks the key terms.">
          <div className="relative grid items-start sm:grid-cols-12">
            <span aria-hidden className="disc -right-8 -top-10 hidden size-56 bg-[var(--pop-1)] sm:block" />
            <div data-hue={2} className="lens rounded-[1.75rem] p-5 pb-11 [--d:26rem]! [--x:30%]! [--y:60%]! sm:[grid-column:1/7] sm:row-start-1 sm:mt-10 sm:p-9 sm:pb-20 sm:pr-44 tiny:mt-6 tiny:pb-12">
              <p className="text-[0.8125rem] text-text-2">Your notes</p>
              <p className="mt-2 text-[0.9375rem] leading-relaxed sm:mt-3 sm:text-[1rem]">
                water cycle!! sun heats oceans + lakes, turns to vapor (evaporation). cools higher up, tiny droplets = clouds, condensation. gets heavy, rain/snow. runoff goes back to ocean
              </p>
            </div>
            <div className="-mt-6 ml-4 rounded-[1.75rem] frost relative p-5 sm:[grid-column:5/13] sm:row-start-1 sm:ml-0 sm:mt-0 sm:p-10 tiny:p-8">
              <p className="serif text-[1.75rem]">Water cycle</p>
              <dl className="mt-3 space-y-3 leading-relaxed sm:mt-5 sm:space-y-4 sm:text-[1.0625rem]">
                {GUIDE.map(([term, text], i) => (
                  <div key={term} className={i > 1 ? "hidden sm:block" : undefined}>
                    <dt className="inline rounded-md px-1.5 py-0.5 font-medium" style={{ background: "var(--tint-2)" }}>
                      {term}
                    </dt>
                    <dd className="ml-1.5 inline text-text-2">{text}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </Feature>

        <Feature title="Quiz yourself" body="Every set of notes comes with questions. Try a few here.">
          <TryQuiz />
        </Feature>

        <Feature title="Talk it through" body="Ask about your notes out loud or by typing. Answers point back to the passages they came from.">
          <div data-hue={4} className="lens rounded-[1.75rem] px-5 pb-8 pt-4 text-center [--d:24rem]! [--x:50%]! [--y:20%]! sm:pb-14 sm:pt-6 tiny:pb-9 tiny:pt-3">
            <div className="relative">
            <Art3D name="mic" className="mx-auto size-32 sm:size-56 short:size-48 tiny:size-36" />
            <p className="serif mt-2 text-[1.75rem] leading-tight sm:text-[2.5rem] tiny:mt-0 tiny:text-[2.25rem]">What would you like explained?</p>
            <ul className="mx-auto mt-5 flex max-w-xl flex-wrap justify-center gap-2 sm:mt-7 lg:max-w-none tiny:mt-5">
              {ASKS.map((q) => (
                <li key={q} className="rounded-full frost px-4.5 py-2.5 text-[0.9375rem]">
                  {q}
                </li>
              ))}
            </ul>
            </div>
          </div>
        </Feature>

        <section className={SCREEN} aria-labelledby="also-h">
          <h2 id="also-h" className={H2}>
            Also included
          </h2>
          <ul className="mt-6 grid gap-2.5 sm:mt-8 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            {ALSO.map(({ art, title, body, hue }) => (
              <li key={title} data-hue={hue} className="lens grid grid-cols-[1fr_auto] items-center gap-x-2 rounded-[1.5rem] py-3 pl-5 pr-2 [--d:12rem]! sm:flex sm:flex-col sm:items-start sm:rounded-[1.75rem] sm:p-7 sm:[--d:16rem]! lg:min-h-96 tiny:min-h-80">
                <div>
                  <h3 className="serif relative text-[1.25rem] sm:text-[1.5rem]">{title}</h3>
                  <p className="relative mt-1 text-[0.875rem] leading-snug text-text-2 sm:text-[1rem] sm:leading-normal">{body}</p>
                </div>
                <Art3D name={art} className="relative size-20 sm:-mb-4 sm:-mr-4 sm:ml-auto sm:mt-auto sm:size-40" />
              </li>
            ))}
          </ul>
        </section>

        <section className={SCREEN} aria-labelledby="how-h">
          <h2 id="how-h" className={cn(H2, "scroll-mt-28")}>
            How it works
          </h2>
          <ol className="mt-6 grid gap-4 sm:mt-8 sm:grid-cols-3 sm:gap-8">
            {STEPS.map((st, n) => (
              <li key={st.title} className="grid grid-cols-[6.5rem_1fr] items-center gap-x-4 sm:block">
                <span data-hue={st.hue} className="lens flex h-26 items-end justify-center rounded-[1.5rem] [--x:50%]! [--y:60%]! max-sm:[--d:7rem]! sm:h-44 lg:h-56 tiny:h-48">
                  <Art3D name={st.art} className="relative h-full w-auto" />
                </span>
                <div>
                  <h3 className="text-[1.0625rem] sm:mt-5">
                    {n + 1}. {st.title}
                  </h3>
                  <p className="mt-0.5 text-[0.9375rem] text-text-2 sm:mt-1 sm:text-[1rem]">{st.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="pt-20 sm:pt-28" aria-labelledby="privacy-h">
          <h2 id="privacy-h" className={H2}>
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

        <section data-hue={4} className="mb-12 mt-20 lens rounded-[2rem] px-6 pt-12 text-center [--d:34rem]! [--x:50%]! [--y:78%]! sm:mb-16 sm:mt-28 sm:pt-20 short:pt-16 tiny:pt-12">
          <h2 className="serif text-[2.75rem] sm:text-[4rem] tiny:text-[3.25rem]">
            <span className="block text-muted">Five minutes a day</span> is enough.
          </h2>
          <Link href="/home" className={cn(onGlass, "mt-8 justify-center")}>
            Start with your notes
          </Link>
          <Art3D name="hero" className="mx-auto mt-4 h-60 w-auto sm:h-96 short:h-72 tiny:h-60" />
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-x-6 gap-y-2 px-5 py-8 text-[0.8125rem] text-text-2 sm:px-8">
          <span className="mr-auto">Stickwell · 18+ during the beta</span>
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
