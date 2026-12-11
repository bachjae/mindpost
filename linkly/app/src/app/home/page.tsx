"use client";
import { APP_BUILD } from "@/lib/api";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { Art3D, hueFor, type Art3DName } from "@/components/Art3D";
import { Icon3D } from "@/components/Icon3D";
import { CaretRight } from "@phosphor-icons/react";
import { NotebookCard } from "@/components/home/Cards";
import { contents } from "@/components/NotebookHeader";
import { artFor } from "@/components/NotebookArt";
import { TodayCard } from "@/components/TodayCard";
import { PENDING_LABEL } from "@/lib/enrich";
import { useLinkly } from "@/lib/store/StoreProvider";
import { standing } from "@/lib/learner";
import { daysUntilExam } from "@/lib/srs";
import { practiceCounts } from "@/lib/pop";
import type { Notebook, Profile } from "@/lib/types";
import { cn } from "@/lib/util";

function NotebookLink({ nb, profile, roomy }: { nb: Notebook; profile: Profile; roomy: boolean }) {
  const waiting = practiceCounts([nb], profile).waiting;
  const days = daysUntilExam(nb);
  const making = nb.pending?.[0];
  const exam = days === null || days < 0 ? null : days === 0 ? "Exam today" : days === 1 ? "Exam tomorrow" : `Exam in ${days} days`;
  // One quiet line: the first of what's being made, the exam, where you stand, what's inside.
  const sub = (making ? `${PENDING_LABEL[making]}\u2026` : exam || standing(nb) || contents(nb).split(", ").slice(0, 2).join(", ")) || "Notes";

  return (
    <Link href={`/nb/${nb.id}`} className="group block h-full rounded-[1.5rem]">
      <NotebookCard compact roomy={roomy} art={artFor(nb)} hue={hueFor(nb)} title={nb.title} sub={sub} ready={waiting > 0 ? `${waiting} today` : "Up to date"} />
    </Link>
  );
}

const QUICK: { href: string; art: Art3DName; title: string; sub: string }[] = [
  { href: "/new", art: "notes", title: "Add notes", sub: "Paste, upload or record" },
  { href: "/feed", art: "cards", title: "Flashcards", sub: "A minute at a time" },
  { href: "/play", art: "puzzle", title: "Match", sub: "Terms to meanings" },
  { href: "/study", art: "chart", title: "Progress", sub: "Levels and history" },
];

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

const WAYS: { hue: number; art: Art3DName; title: string; body: string; href: string }[] = [
  { hue: 0, art: "notes", title: "Paste your notes", body: "Messy is fine. They come back clear.", href: "/new" },
  { hue: 3, art: "video", title: "Paste a YouTube link", body: "The video becomes notes you can study.", href: "/new?tab=youtube" },
  { hue: 4, art: "mic", title: "Record a lecture", body: "It\u2019s written down, then written up.", href: "/new" },
  { hue: 2, art: "books", title: "Name a topic", body: "No notes yet? Start here.", href: "/new?tab=topic" },
];

export default function HomePage() {
  const { notebooks, profile, mode, syncError } = useLinkly();
  const name = profile.displayName?.split(" ")[0];

  if (notebooks.length === 0) {
    return (
      <AppShell>
        <div className="sm:py-8">
          <h1 className="text-[clamp(1.875rem,8.3vw,2.5rem)] sm:text-[3.75rem]">What are you studying?</h1>
          <p className="mt-2.5 max-w-lg text-[0.9375rem] leading-relaxed text-text-2 sm:mt-4 sm:text-[1.0625rem]">Mindpost writes the study notes, then quizzes you on them until they stick.</p>
          <ul className="mt-5 grid gap-2.5 sm:mt-9 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
            {WAYS.map(({ art, title, body, href, hue }) => (
              <li key={title}>
                <Link
                  href={href}
                  data-hue={hue}
                  className="lens group flex h-full items-center gap-4 rounded-[1.5rem] px-4 py-1.5 [--d:10rem]! [--x:3.5rem]! [--y:50%]! sm:min-h-48 sm:flex-col sm:items-start sm:justify-between sm:p-5 sm:[--d:15rem]! sm:[--x:50%]! sm:[--y:30%]!"
                >
                  <Art3D name={art} eager className="relative size-18 shrink-0 transition-transform duration-300 group-hover:scale-105 sm:mx-auto sm:size-44" />
                  <span className="relative sm:min-h-[3.75rem]">
                    <span className="block font-medium">{title}</span>
                    <span className="mt-0.5 block text-balance text-[0.875rem] text-text-2">{body}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href="/new"
            className="mt-5 flex h-12 w-full items-center justify-center rounded-full bg-primary px-8 text-[0.9375rem] font-medium text-on-primary transition-colors hover:bg-primary-hover sm:mt-8 sm:inline-flex sm:w-auto"
          >
            Add notes
          </Link>
        </div>
      </AppShell>
    );
  }

  // Two or four sit in pairs, so no row ends in a hole. A short shelf gets bigger cards.
  const pairs = notebooks.length <= 2 || notebooks.length === 4;
  const roomy = notebooks.length <= 2;

  return (
    <AppShell>
      {/* On wide screens the page is as tall as the window, and the Today row takes up the slack (4.5rem is the shell's padding). */}
      <div className="flex flex-col xl:min-h-[calc(100svh-4.5rem)]">
        <header className="mb-4 flex items-center justify-between gap-4 sm:mb-6">
          <h1 className={cn("text-[clamp(1.75rem,8.2vw,2.125rem)] sm:text-[2.5rem]", (name?.length ?? 0) < 6 && "xl:text-[2.75rem]")}>
            <span className="inline-block sm:text-muted">
              {greeting()}
              {name ? `, ${name}` : ""}.
            </span>{" "}
            <span className="hidden sm:inline-block">Ready to study?</span>
          </h1>
          <Link
            href="/talk"
            aria-label="Ask Memo about your notes"
            title="Ask about your notes"
            className="hidden h-11 shrink-0 items-center gap-2 rounded-full frost pl-3 pr-5 text-[0.9375rem] font-semibold text-text transition-transform hover:scale-[1.03] sm:flex"
          >
            <Icon3D name="spark" className="size-7" />
            Ask Memo
          </Link>
        </header>

        <div className="animate-rise grid gap-3 [animation-delay:40ms] sm:gap-4 xl:max-h-[max(22rem,40svh)] xl:min-h-[15.5rem] xl:flex-1 xl:grid-cols-3">
          <TodayCard notebooks={notebooks} className="sm:h-72 lg:h-[17rem] xl:col-span-2 xl:h-full" />
          {/* The other ways in, as one quiet list: a small object, a name and a line. On a phone the dock already has Add,
              so the other three sit in one ruled row. */}
          <ul className="divide-y divide-border overflow-hidden rounded-[1.75rem] border border-border bg-surface max-sm:grid max-sm:grid-cols-3 max-sm:divide-y-0 max-sm:[&>li]:border-border max-sm:[&>li:not(:last-child)]:border-r xl:flex xl:flex-col">
            {QUICK.map(({ href, art, title, sub }) => (
              <li key={href} className={cn("xl:flex-1", href === "/new" && "max-sm:hidden")}>
                <Link href={href} className="group flex h-full items-center gap-3.5 px-4 py-3 transition-colors hover:bg-[var(--bg)] max-sm:flex-col max-sm:gap-1.5 max-sm:px-2 max-sm:py-3.5 max-sm:text-center sm:px-5 sm:py-3.5">
                  <Art3D name={art} eager className="size-9 shrink-0 transition-transform duration-300 group-hover:scale-110 sm:size-10" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.9375rem] font-medium">{title}</span>
                    <span className="block truncate text-[0.8125rem] text-text-2 max-sm:hidden">{sub}</span>
                  </span>
                  <CaretRight aria-hidden className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 max-sm:hidden" />
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {syncError && (
          <p role="alert" className="mt-4 rounded-2xl bg-bad-soft px-4 py-3 text-[0.875rem] text-bad">
            Couldn’t sync: {syncError}. Changes are kept in this tab.
          </p>
        )}

        <section className="animate-rise relative mt-5 [animation-delay:110ms] sm:mt-8" aria-labelledby="notebooks-heading">
          <h2 id="notebooks-heading" className="serif text-[1.5rem] sm:text-[1.75rem]">
            Your notebooks
          </h2>
          <ul className={cn("mt-3 grid gap-2.5 sm:mt-3.5 sm:grid-cols-2 sm:gap-3", !pairs && "xl:grid-cols-3")}>
            {notebooks.map((nb) => (
              <li key={nb.id}>
                <NotebookLink nb={nb} profile={profile} roomy={roomy} />
              </li>
            ))}
          </ul>
        </section>

        {mode === "guest" && (
          <p className="ui mt-5 text-[0.8125rem] text-muted">
            Saved locally on this device.{" "}
            {!APP_BUILD && (
              <Link href="/login" className="font-medium text-text-2 underline underline-offset-4 hover:text-text">
                Sign in to sync
              </Link>
            )}
          </p>
        )}
      </div>
    </AppShell>
  );
}
