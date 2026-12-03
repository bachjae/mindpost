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

/** Pick which notebook to talk to (or go straight in when there is only one). */
export default function TalkHub() {
  const { notebooks, ready } = useLinkly();
  const router = useRouter();
  useEffect(() => {
    if (ready && notebooks.length === 1) router.replace(`/nb/${notebooks[0].id}/ask`);
  }, [ready, notebooks, router]);

  return (
    <AppShell>
      {notebooks.length === 1 ? null : notebooks.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <Art3D name="bubble" eager className="size-44" />
          <h1 className="text-[2.25rem] sm:text-[3rem]">Talk to your notes</h1>
          <p className="max-w-sm text-text-2">Add some notes first, then ask anything about them.</p>
          <ButtonLink href="/new" size="lg" className="mt-2 rounded-full px-7">
            Add notes
          </ButtonLink>
        </div>
      ) : (
        <>
          <h1 className="text-[2.5rem] sm:text-[3.5rem]">Talk</h1>
          <p className="mt-2 text-text-2">Which notes do you want to ask about?</p>
          <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {notebooks.map((nb) => (
              <li key={nb.id}>
                <Link href={`/nb/${nb.id}/ask`} className="group block rounded-[1.5rem]">
                  <ArtTile art={artFor(nb)} hue={hueFor(nb)} title={nb.title} sub={nb.talk?.length ? "Continue" : "Ask a question"} />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </AppShell>
  );
}
