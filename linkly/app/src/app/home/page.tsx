"use client";
import { APP_BUILD } from "@/lib/api";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { Art3D, hueFor, type Art3DName } from "@/components/Art3D";
import { Icon3D } from "@/components/Icon3D";
import { ArtTile, NotebookCard } from "@/components/home/Cards";
import { contents } from "@/components/NotebookHeader";
import { artFor } from "@/components/NotebookArt";
import { TodayCard } from "@/components/TodayCard";
import { PENDING_LABEL } from "@/lib/enrich";
import { useLinkly } from "@/lib/store/StoreProvider";
import { standing } from "@/lib/learner";
import { daysUntilExam, practiceCounts } from "@/lib/srs";
import type { Notebook, Profile } from "@/lib/types";

function NotebookLink({ nb, profile }: { nb: Notebook; profile: Profile }) {
  const waiting = practiceCounts([nb], profile).waiting;
  const days = daysUntilExam(nb);
  const making = nb.pending?.[0];
  const exam = days === null || days < 0 ? null : days === 0 ? "Exam today" : days === 1 ? "Exam tomorrow" : `Exam in ${days} days`;
  const sub = [exam, making ? `${PENDING_LABEL[making]}\u2026` : standing(nb) || contents(nb) || "Notes"].filter(Boolean).join(" \u00b7 ");

  return (
    <Link href={`/nb/${nb.id}`} className="group block h-full rounded-[1.5rem]">
      <NotebookCard art={artFor(nb)} hue={hueFor(nb)} title={nb.title} sub={sub} ready={waiting > 0 ? `${waiting} ready` : "Up to date"} />
    </Link>
  );
}

function Tile({ href, ...tile }: { href: string; art: Art3DName; title: string; sub: string; hue: number }) {
  return (
    <Link href={href} aria-label={tile.title} className="group block rounded-[1.5rem]">
      <ArtTile {...tile} />
    </Link>
  );
}

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

const WAYS: { hue: number; art: Art3DName; title: string; body: string; href: string }[] = [
  { hue: 0, art: "notes", title: "Paste your notes", body: "Messy is fine. They come back clear, with key terms marked.", href: "/new" },
  { hue: 3, art: "video", title: "Paste a YouTube link", body: "The video becomes notes you can study.", href: "/new?tab=youtube" },
  { hue: 4, art: "mic", title: "Record a lecture", body: "It\u2019s written down, then written up.", href: "/new" },
  { hue: 2, art: "books", title: "Name a topic", body: "No notes yet? Start from a topic instead.", href: "/new?tab=topic" },
];

export default function HomePage() {
  const { notebooks, profile, mode, syncError } = useLinkly();
  const name = profile.displayName?.split(" ")[0];

  if (notebooks.length === 0) {
    return (
      <AppShell>
        <div className="py-4 sm:py-10">
          <h1 className="text-[2.75rem] sm:text-[3.75rem]">What are you studying?</h1>
          <p className="mt-4 max-w-lg text-[1.0625rem] leading-relaxed text-text-2">Bring it in any way you have it. Stickwell writes the study notes, then quizzes you on them until they stick.</p>
          <ul className="mt-9 grid gap-3 sm:grid-cols-2 xl:grid-cols-4 sm:gap-4">
            {WAYS.map(({ art, title, body, href, hue }) => (
              <li key={title}>
                <Link href={href} data-hue={hue} className="lens group flex h-full items-center gap-4 rounded-[1.5rem] p-5 [--x:50%]! [--y:30%]! sm:min-h-48 sm:flex-col sm:items-start sm:justify-between">
                  <Art3D name={art} eager className="relative size-24 shrink-0 transition-transform duration-300 group-hover:scale-105 sm:mx-auto sm:size-44" />
                  <span className="relative sm:min-h-[4.25rem]">
                    <span className="block font-medium">{title}</span>
                    <span className="mt-0.5 block text-[0.875rem] text-text-2">{body}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/new" className="mt-8 flex h-12 w-full items-center justify-center rounded-full bg-primary px-8 text-[0.9375rem] font-medium text-on-primary transition-colors hover:bg-primary-hover sm:inline-flex sm:w-auto">
            Add notes
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <header className="mb-7 flex items-start justify-between gap-6 sm:mb-9">
        <h1 className="text-[2.5rem] sm:text-[3.5rem]">
          <span className="block text-muted">
            {greeting()}
            {name ? `, ${name}` : ""}.
          </span>{" "}
          Ready to study?
        </h1>
        <Link href="/talk" aria-label="Ask Stickwell about your notes" title="Ask about your notes" className="hidden h-12 shrink-0 items-center gap-2 rounded-full frost pl-3.5 pr-5 text-[0.9375rem] font-semibold text-text transition-transform hover:scale-[1.03] sm:flex">
          <Icon3D name="spark" className="size-7" />
          Ask Stickwell
        </Link>
      </header>

      <TodayCard notebooks={notebooks} />

      <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-5 sm:grid-cols-4 sm:gap-4">
        <Tile href="/new" art="notes" title="Add notes" sub="Paste, upload, record or a YouTube link" hue={0} />
        <Tile href="/feed" art="cards" title="Flashcards" sub="A quick flip through" hue={1} />
        <Tile href="/play" art="puzzle" title="Match" sub="Pair terms and meanings" hue={3} />
        <Tile href="/study" art="chart" title="Progress" sub="See what’s sticking" hue={2} />
      </div>

      {syncError && (
        <p role="alert" className="mt-5 rounded-md bg-bad-soft px-4 py-3 text-[0.875rem] text-bad">
          Couldn&apos;t sync: {syncError}. Changes are kept in this tab.
        </p>
      )}

      <section className="relative mt-11 sm:mt-14" aria-labelledby="notebooks-heading">
        <h2 id="notebooks-heading" className="serif text-[1.75rem]">
          Your notebooks
        </h2>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
          {notebooks.map((nb) => (
            <li key={nb.id}>
              <NotebookLink nb={nb} profile={profile} />
            </li>
          ))}
        </ul>
      </section>

      {mode === "guest" && (
        <p className="ui mt-10 text-[0.8125rem] text-muted">
          Saved locally on this device.{" "}
          {!APP_BUILD && (
            <Link href="/login" className="font-medium text-text-2 underline underline-offset-4 hover:text-text">
              Sign in to sync
            </Link>
          )}
        </p>
      )}
    </AppShell>
  );
}
