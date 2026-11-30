"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Mic } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import Link from "next/link";
import { ArtImage, artFor } from "@/components/NotebookArt";
import { ButtonLink } from "@/components/ui";
import { hueOf } from "@/lib/util";
import { useLinkly } from "@/lib/store/StoreProvider";

/** Talk: pick which notes to talk to (or go straight there when there is only one notebook). */
export default function TalkHub() {
  const { notebooks, ready } = useLinkly();
  const router = useRouter();
  useEffect(() => {
    if (ready && notebooks.length === 1) router.replace(`/nb/${notebooks[0].id}/ask`);
  }, [ready, notebooks, router]);

  return (
    <AppShell>
      {notebooks.length === 1 ? null : (
        <div className="space-y-5">
          <header className="flex items-center gap-4">
            <ArtImage art="bubble" className="size-20 shrink-0" />
            <div>
              <h1 className="text-[2rem] sm:text-[2.5rem]">Talk to your notes</h1>
              <p className="mt-1 text-text-2">Pick a notebook, then ask out loud and hear the answer.</p>
            </div>
          </header>
          {notebooks.length === 0 ? (
            <ButtonLink href="/new" size="lg" className="w-full">
              Add notes first
            </ButtonLink>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {notebooks.map((nb) => (
                <li key={nb.id}>
                  <Link href={`/nb/${nb.id}/ask`} data-hue={hueOf(nb.id)} className="flex items-center gap-4 rounded-card p-4 text-ink transition-transform hover:-translate-y-0.5" style={{ background: "var(--hue)" }}>
                    <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-surface/60">
                      <ArtImage art={artFor(nb)} className="size-11" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="ui block truncate text-[1rem] font-bold">{nb.title}</span>
                      <span className="ui block text-[0.8125rem] font-medium text-ink/60">{nb.talk?.length ? "Continue conversation" : "Start a conversation"}</span>
                    </span>
                    <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-pill bg-ink text-on-primary">
                      <Mic className="size-5" strokeWidth={2} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </AppShell>
  );
}
