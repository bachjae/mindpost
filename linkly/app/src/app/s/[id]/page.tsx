"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Lin } from "@/components/Lin";
import { Badge, Button, Card, EmptyState, Spinner } from "@/components/ui";
import { cloudEnabled, getSupabase } from "@/lib/supabase";
import { copyAsNew } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import { linkVerb, type Notebook } from "@/lib/types";

type State = { status: "loading" } | { status: "missing" } | { status: "ok"; title: string; data: Notebook };

export default function SharedNotebookPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { ready, profile, saveNotebook } = useLinkly();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    const sb = getSupabase();
    if (!sb || !cloudEnabled()) {
      setState({ status: "missing" });
      return;
    }
    let cancelled = false;
    sb.from("shares")
      .select("title,data")
      .eq("id", id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        setState(error || !data ? { status: "missing" } : { status: "ok", title: data.title as string, data: data.data as Notebook });
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  function copy(nb: Notebook) {
    if (!profile.ageConfirmed) {
      router.push(`/onboarding?next=${encodeURIComponent(`/s/${id}`)}`);
      return;
    }
    const copy = copyAsNew(nb);
    saveNotebook(copy);
    router.push(`/nb/${copy.id}`);
  }

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-4">
        <Link href="/" className="flex items-center gap-2 font-display text-xl font-bold">
          <Lin size={32} /> Linkly
        </Link>
      </header>
      <main className="mx-auto max-w-3xl space-y-5 px-4 pb-16">
        {state.status === "loading" && (
          <div className="flex justify-center py-16"><Spinner /></div>
        )}
        {state.status === "missing" && (
          <EmptyState icon={<Lin size={72} mood="curious" />} title="We couldn't find that notebook" body="The link may be wrong, or sharing isn't available right now.">
            <Link href="/" className="font-bold text-primary underline">Go to Linkly</Link>
          </EmptyState>
        )}
        {state.status === "ok" && (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="font-display text-3xl font-bold">{state.title}</h1>
                {state.data.subject && <Badge tone="info" className="mt-1">{state.data.subject}</Badge>}
              </div>
              <Button size="lg" disabled={!ready} onClick={() => copy(state.data)}>Copy to my notebooks</Button>
            </div>
            {state.data.maps.length === 0 && <p className="text-text-2">This notebook has no maps yet.</p>}
            {state.data.maps.map((m) => {
              const label = (cid: string) => m.concepts.find((c) => c.id === cid)?.label ?? "?";
              return (
                <Card key={m.id} className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-bold">{m.title}</h2>
                    <Badge>{m.concepts.length} concepts</Badge>
                  </div>
                  <ul className="flex flex-wrap gap-2">
                    {m.concepts.map((c) => (
                      <li key={c.id} className="rounded-full bg-primary-soft px-3 py-1 text-sm font-semibold text-primary">{c.label}</li>
                    ))}
                  </ul>
                  {m.links.length > 0 && (
                    <ul className="space-y-1 text-sm text-text-2">
                      {m.links.map((l) => (
                        <li key={l.id}>
                          {label(l.source)} <span aria-hidden>→</span> <em>{linkVerb(l.type)}</em> <span aria-hidden>→</span> {label(l.target)}
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              );
            })}
          </>
        )}
      </main>
    </div>
  );
}
