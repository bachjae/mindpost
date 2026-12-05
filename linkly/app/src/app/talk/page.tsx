"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { Art3D, hueFor } from "@/components/Art3D";
import { artFor } from "@/components/NotebookArt";
import { ArtTile } from "@/components/home/Cards";
import { ButtonLink } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { cn } from "@/lib/util";

/** Pick which notebook to talk to (or go straight in when there is only one). */
export default function TalkHub() {
  const { notebooks, ready } = useLinkly();
  const router = useRouter();
  useEffect(() => {
    if (ready && notebooks.length === 1) router.replace(`/nb/${notebooks[0].id}/ask`);
  }, [ready, notebooks, router]);

  const few = notebooks.length <= 4;

  return (
    <AppShell>
      {notebooks.length === 1 ? null : (
        <div className="flex min-h-[calc(100svh-11.75rem)] flex-col items-center justify-center text-center sm:min-h-[calc(100svh-7.25rem)] lg:min-h-[calc(100svh-4.5rem)]">
          <Art3D name="bubble" eager className={few ? "size-[clamp(6rem,26svh,14rem)]" : "size-[clamp(4.5rem,15svh,9rem)]"} />
          {notebooks.length === 0 ? (
            <>
              <h1 className="mt-2 text-[2.25rem] sm:text-[3rem]">Talk to your notes</h1>
              <p className="mt-2 max-w-sm text-text-2">Add some notes first, then ask anything about them.</p>
              <ButtonLink href="/new" size="lg" className="mt-5 rounded-full px-7">
                Add notes
              </ButtonLink>
            </>
          ) : (
            <>
              <h1 className="mt-1 text-[2.25rem] sm:text-[3rem]">Ask Memo</h1>
              <p className="mt-1.5 text-text-2">Pick the notes you want to talk through.</p>
              {/* A handful are tiles; a shelf of them are rows. */}
              <ul className={few ? "mt-6 flex w-full flex-wrap justify-center gap-3 sm:mt-8 sm:gap-4" : "mt-6 grid w-full grid-cols-2 gap-2.5 sm:grid-cols-3 lg:gap-3"}>
                {notebooks.map((nb) => (
                  <li key={nb.id} className={few ? cn("w-[calc(50%-0.375rem)] text-left", notebooks.length > 3 ? "sm:w-[12.5rem]" : "sm:w-[15rem]") : "min-w-0 text-left"}>
                    <Link href={`/nb/${nb.id}/ask`} className="group block h-full rounded-[1.5rem]">
                      {few ? (
                        <ArtTile art={artFor(nb)} hue={hueFor(nb)} title={nb.title} sub={nb.talk?.length ? "Continue" : "Ask a question"} />
                      ) : (
                        <span
                          data-hue={hueFor(nb)}
                          className="lens flex h-full min-h-17 items-center gap-2 rounded-[1.25rem] py-2 pl-1.5 pr-2 sm:pl-2 sm:pr-3 [--d:6rem]! [--x:0%]! [--y:50%]! sm:gap-3"
                        >
                          <Art3D name={artFor(nb)} className="size-9 shrink-0 transition-transform duration-300 group-hover:scale-110 sm:size-13" />
                          <span className="min-w-0">
                            <span className="line-clamp-2 text-[0.875rem] font-semibold leading-tight [overflow-wrap:anywhere] sm:text-[0.9375rem]">{nb.title}</span>
                            {!!nb.talk?.length && <span className="block text-[0.8125rem] text-text-2">Continue</span>}
                          </span>
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </AppShell>
  );
}
