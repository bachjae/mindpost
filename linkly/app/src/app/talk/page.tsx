"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Mic } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import Link from "next/link";
import { ArtImage, artFor } from "@/components/NotebookArt";
import { ButtonLink } from "@/components/ui";
import { hueOf } from "@/lib/util";
import { useLinkly } from "@/lib/store/StoreProvider";

/** Talk Hub: pick which notebook to converse with (or jump straight in when there is only one). */
export default function TalkHub() {
  const { notebooks, ready } = useLinkly();
  const router = useRouter();
  useEffect(() => {
    if (ready && notebooks.length === 1) router.replace(`/nb/${notebooks[0].id}/ask`);
  }, [ready, notebooks, router]);

  return (
    <AppShell>
      {notebooks.length === 1 ? null : (
        <div className="space-y-6">
          <header className="card-hue flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:p-7" data-hue={5}>
            <div className="emblem-hue flex size-13 shrink-0 items-center justify-center rounded-2xl">
              <ArtImage art="bubble" className="size-7" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="mono text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-text-2">
                Socratic Voice &amp; Chat Studio
              </p>
              <h1 className="mt-1 text-[1.75rem] font-semibold tracking-tight sm:text-[2.125rem]">Talk to your notes</h1>
              <p className="mt-1 text-[0.9375rem] text-text-2">
                Choose a notebook to ask questions out loud or in text — grounded strictly in what you&apos;ve written.
              </p>
            </div>
          </header>

          {notebooks.length === 0 ? (
            <div className="sheet flex flex-col items-center gap-4 px-6 py-12 text-center">
              <p className="max-w-sm text-[0.9375rem] text-text-2">Add study notes first so the tutor has material to discuss with you.</p>
              <ButtonLink href="/new" size="lg" className="btn-accent rounded-xl">
                Add notes first
              </ButtonLink>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {notebooks.map((nb) => {
                const turns = nb.talk?.length ?? 0;
                return (
                  <li key={nb.id}>
                    <Link
                      href={`/nb/${nb.id}/ask`}
                      data-hue={hueOf(nb.id)}
                      className="card-hue group flex items-center gap-4 p-4.5 transition-all hover:-translate-y-0.5"
                    >
                      <span className="emblem-hue flex size-12 shrink-0 items-center justify-center rounded-xl">
                        <ArtImage art={artFor(nb)} className="size-6" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="ui block truncate text-[0.9375rem] font-semibold text-text">{nb.title}</span>
                        <span className="ui mt-0.5 flex items-center gap-2 text-[0.8125rem] text-text-2">
                          <span>{turns ? "Continue session" : "Start session"}</span>
                          {turns > 0 && (
                            <span className="mono rounded-md border border-border bg-surface-2 px-1.5 py-0.5 text-[0.6875rem] text-text-2">
                              {turns}
                            </span>
                          )}
                        </span>
                      </span>
                      <span
                        aria-hidden="true"
                        className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2/80 text-text-2 transition-colors group-hover:border-accent/40 group-hover:bg-accent group-hover:text-on-accent"
                      >
                        {turns ? <ArrowUpRight className="size-4" strokeWidth={2} /> : <Mic className="size-4" strokeWidth={2} />}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </AppShell>
  );
}
