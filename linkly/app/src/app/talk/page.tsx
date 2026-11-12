"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Mic } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ButtonLink, RowLink } from "@/components/ui";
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
          <header>
            <h1 className="text-3xl">Talk to your notes</h1>
            <p className="mt-1 text-text-2">Ask out loud. Hear the answer.</p>
          </header>
          {notebooks.length === 0 ? (
            <ButtonLink href="/new" size="lg" className="w-full">
              Add notes first
            </ButtonLink>
          ) : (
            <ul className="space-y-3">
              {notebooks.map((nb) => (
                <li key={nb.id}>
                  <RowLink href={`/nb/${nb.id}/ask`} icon={<Mic strokeWidth={1.75} />} title={nb.title} meta={nb.talk?.length ? "Continue conversation" : "Start a conversation"} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </AppShell>
  );
}
