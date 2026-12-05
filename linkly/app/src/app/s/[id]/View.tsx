"use client";
import { useRouteParams } from "@/lib/route-params";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Copy, Share2 } from "lucide-react";
import { Logo } from "@/components/AppShell";
import { ArtImage, artFor } from "@/components/NotebookArt";
import { Badge, Button, Card, EmptyState, Spinner } from "@/components/ui";
import { cloudEnabled, getSupabase } from "@/lib/supabase";
import { copyAsNew } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import { linkVerb, type Notebook } from "@/lib/types";
import { hueOf } from "@/lib/util";

type State = { status: "loading" } | { status: "missing" } | { status: "ok"; title: string; data: Notebook };

export default function SharedNotebookPage() {
  const { id } = useRouteParams();
  const router = useRouter();
  const { ready, profile, saveNotebook } = useLinkly();
  const [state, setState] = useState<State>(() => (!cloudEnabled() || !getSupabase() ? { status: "missing" } : { status: "loading" }));

  useEffect(() => {
    const sb = getSupabase();
    if (!sb || !cloudEnabled()) return;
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
    const duplicated = copyAsNew(nb);
    saveNotebook(duplicated);
    router.push(`/nb/${duplicated.id}`);
  }

  const totalConcepts = state.status === "ok" ? state.data.maps.reduce((n, m) => n + m.concepts.length, 0) : 0;
  const totalCards = state.status === "ok" ? (state.data.flashcards?.length ?? 0) : 0;

  return (
    <div className="min-h-dvh bg-bg text-text">
      {/* Precision Frosted Header */}
      <header className="glass sticky top-0 z-20 border-b border-border">
        <div className="mx-auto flex h-15 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" aria-label="Stickwell home">
            <Logo />
          </Link>
          <Link
            href="/home"
            className="btn-soft ui inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[0.8125rem] font-medium text-text-2 hover:text-text"
          >
            Open workspace <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 py-8 pb-16 sm:px-6 sm:py-10">
        {state.status === "loading" && (
          <div className="flex justify-center py-20">
            <Spinner />
          </div>
        )}

        {state.status === "missing" && (
          <Card className="py-6">
            <EmptyState
              title="We couldn't find that notebook"
              body="The share link may have expired, or cloud sharing isn't available right now."
            >
              <Link href="/" className="btn-accent ui mt-2 inline-flex h-10 items-center gap-2 rounded-xl px-5 text-[0.875rem] font-semibold">
                Go to Stickwell
              </Link>
            </EmptyState>
          </Card>
        )}

        {state.status === "ok" && (
          <>
            {/* Shared Notebook Hero Banner */}
            <section data-hue={hueOf(state.data.id)} className="card-hue relative overflow-hidden p-6 sm:p-7">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-4">
                  <span className="emblem-hue flex size-13 shrink-0 items-center justify-center rounded-2xl">
                    <ArtImage art={artFor(state.data)} className="size-7" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="ui inline-flex items-center gap-1 text-[0.8125rem] font-medium text-muted">
                        <Share2 className="size-3.5" strokeWidth={2} aria-hidden />
                        Shared notebook
                      </span>
                      {state.data.subject && <Badge tone="info">{state.data.subject}</Badge>}
                    </div>
                    <h1 className="mt-1.5 text-[1.625rem] font-bold tracking-[-0.03em] sm:text-[2rem]">{state.title}</h1>
                    <div className="mono mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem] text-text-2">
                      <span>{state.data.maps.length} {state.data.maps.length === 1 ? "map" : "maps"}</span>
                      <span aria-hidden className="text-border-strong">&middot;</span>
                      <span>{totalConcepts} concepts</span>
                      {totalCards > 0 && (
                        <>
                          <span aria-hidden className="text-border-strong">&middot;</span>
                          <span>{totalCards} flashcards</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <Button
                  size="lg"
                  disabled={!ready}
                  onClick={() => copy(state.data)}
                  className="btn-accent shrink-0 rounded-xl"
                >
                  <Copy className="size-4" strokeWidth={2} aria-hidden />
                  Copy to my notebooks
                </Button>
              </div>
            </section>

            {state.data.maps.length === 0 && (
              <Card className="text-center text-[0.9375rem] text-text-2">
                This notebook has no concept maps yet.
              </Card>
            )}

            {state.data.maps.map((m) => {
              const label = (cid: string) => m.concepts.find((c) => c.id === cid)?.label ?? "?";
              return (
                <Card key={m.id} className="space-y-4 p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                    <h2 className="text-[1.0625rem] font-semibold tracking-[-0.02em]">{m.title}</h2>
                    <span className="mono rounded-md border border-border bg-surface-2 px-2.5 py-1 text-[0.8125rem] font-medium text-text-2">
                      {m.concepts.length} concepts
                    </span>
                  </div>

                  <ul className="flex flex-wrap gap-1.5">
                    {m.concepts.map((c) => (
                      <li
                        key={c.id}
                        className="ui rounded-lg border border-border bg-surface-2 px-2.5 py-1 text-[0.8125rem] font-medium text-text"
                      >
                        {c.label}
                      </li>
                    ))}
                  </ul>

                  {m.links.length > 0 && (
                    <ul className="space-y-1.5 border-t border-border pt-3.5 text-[0.8125rem] text-text-2">
                      {m.links.map((l) => (
                        <li key={l.id} className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-text">{label(l.source)}</span>
                          <span aria-hidden className="text-muted">&rarr;</span>
                          <span className="rounded-md border border-border bg-surface-2 px-1.5 py-0.5 text-[0.8125rem] italic text-text-2">
                            {linkVerb(l.type)}
                          </span>
                          <span aria-hidden className="text-muted">&rarr;</span>
                          <span className="font-medium text-text">{label(l.target)}</span>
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
