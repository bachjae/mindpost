"use client";
import Link from "next/link";
import { Flame, Plus, Zap, Brain, Cloud, ChevronRight } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Lin } from "@/components/Lin";
import { DoodleStar, Squiggle, Tape } from "@/components/Doodles";
import { Sky } from "@/components/Sky";
import { Badge, ButtonLink, Card, ProgressBar } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { countFading, dueLinks, litStars, notebookMastery } from "@/lib/srs";
import { currentStreak, weekStats, cn } from "@/lib/util";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function HomePage() {
  const { notebooks, profile, mode, syncError } = useLinkly();
  const fading = countFading(notebooks);
  const streak = currentStreak(profile);
  const week = weekStats(profile);
  const totalStars = notebooks.reduce((s, nb) => s + nb.maps.reduce((a, m) => a + m.concepts.length, 0), 0);
  const lit = notebooks.reduce((s, nb) => s + litStars(nb), 0);
  const hasLinks = notebooks.some((nb) => nb.maps.some((m) => m.links.length));

  return (
    <AppShell>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {/* Hero: one primary action */}
          <Card tape="gold" className="flex flex-col gap-5 sm:flex-row sm:items-center sm:p-7">
            <div className="relative shrink-0">
              <Lin size={96} mood={fading ? "curious" : "happy"} className="animate-bob" />
              {fading > 0 && <DoodleStar className="absolute -right-2 -top-1 size-7 rotate-12 opacity-70" />}
            </div>
            <div className="flex-1">
              <p className="font-hand text-2xl leading-none text-primary">{greeting()}!</p>
              {notebooks.length === 0 ? (
                <>
                  <h1 className="mt-1 text-2xl font-bold">Let&apos;s turn your notes into a map.</h1>
                  <p className="mt-1 text-text-2">Paste notes, upload slides, snap a photo of handwriting, or import flashcards.</p>
                  <ButtonLink href="/new" size="lg" className="mt-4">
                    <Plus className="size-5" aria-hidden /> Add my notes
                  </ButtonLink>
                </>
              ) : fading > 0 ? (
                <>
                  <h1 className="mt-1 text-2xl font-bold">
                    {fading} {fading === 1 ? "star is" : "stars are"} fading.
                  </h1>
                  <p className="mt-1 text-text-2">A quick rescue brings them back before you forget.</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <ButtonLink href="/session?mode=rescue" size="lg">
                      <Zap className="size-5" aria-hidden /> 5-min rescue
                    </ButtonLink>
                    <ButtonLink href="/session?mode=deep" size="lg" variant="secondary">
                      <Brain className="size-5" aria-hidden /> Deep session
                    </ButtonLink>
                  </div>
                </>
              ) : !hasLinks ? (
                <>
                  <h1 className="mt-1 text-2xl font-bold">Connect your first ideas.</h1>
                  <p className="mt-1 text-text-2">Open a map, link two concepts, and Lin will ask you why.</p>
                  <ButtonLink href={`/nb/${notebooks[0].id}/map/${notebooks[0].maps[0]?.id}`} size="lg" className="mt-4">
                    Open {notebooks[0].title}
                  </ButtonLink>
                </>
              ) : (
                <>
                  <h1 className="mt-1 text-2xl font-bold">All your stars are bright.</h1>
                  <p className="mt-1 text-text-2">Go deeper: quiz new links, bust myths, and connect more ideas.</p>
                  <ButtonLink href="/session?mode=deep" size="lg" className="mt-4">
                    <Brain className="size-5" aria-hidden /> Deep session (~25 min)
                  </ButtonLink>
                </>
              )}
            </div>
          </Card>

          {mode === "guest" && notebooks.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface-2 px-4 py-3 text-sm">
              <Cloud className="size-5 text-primary" aria-hidden />
              <span className="flex-1">Your notebooks are saved on this device only. Sign in to keep them safe and use them anywhere.</span>
              <Link href="/login" className="font-bold text-primary underline-offset-2 hover:underline">
                Sign in
              </Link>
            </div>
          )}
          {syncError && (
            <div role="alert" className="rounded-2xl border border-coral bg-coral-soft px-4 py-3 text-sm font-semibold text-coral">
              Couldn&apos;t sync: {syncError}. Your latest changes are kept in this tab. Check your connection.
            </div>
          )}

          <section aria-labelledby="nb-h">
            <div className="flex items-center justify-between">
              <h2 id="nb-h" className="relative text-2xl">
                Your notebooks
                <Squiggle className="absolute -bottom-2 left-0 h-2.5 w-full" color="var(--teal)" />
              </h2>
              <ButtonLink href="/new" variant="ghost" size="sm">
                <Plus className="size-4" aria-hidden /> New
              </ButtonLink>
            </div>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {notebooks.map((nb, idx) => {
                const due = dueLinks([nb]).length;
                const m = notebookMastery(nb);
                return (
                  <Link
                    key={nb.id}
                    href={`/nb/${nb.id}`}
                    className={cn("group sheet relative p-4 transition hover:-translate-y-1 hover:rotate-0", idx % 3 === 0 ? "-rotate-[0.6deg]" : idx % 3 === 1 ? "rotate-[0.6deg]" : "")}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        {nb.subject && <div className="text-xs font-bold uppercase tracking-wide text-primary">{nb.subject}</div>}
                        <h3 className="truncate font-bold">{nb.title}</h3>
                      </div>
                      <ChevronRight className="size-5 shrink-0 text-muted group-hover:text-primary" aria-hidden />
                    </div>
                    <p className="mt-1 text-sm text-text-2">
                      {nb.maps.length} maps · {litStars(nb)} stars lit
                    </p>
                    <ProgressBar value={m} className="mt-3" label={`${nb.title} mastery`} />
                    <div className="mt-3 flex gap-1.5">
                      {due > 0 && <Badge tone="warn">{due} fading</Badge>}
                      {nb.myths.some((x) => x.status === "active") && <Badge tone="bad">{nb.myths.filter((x) => x.status === "active").length} myths</Badge>}
                      {nb.isDemo && <Badge>Sample</Badge>}
                    </div>
                  </Link>
                );
              })}
              <Link
                href="/new"
                className="flex min-h-32 flex-col items-center justify-center gap-1 rounded-[var(--radius-card)] border-2 border-dashed border-ink-soft/40 p-4 text-text-2 transition hover:border-primary hover:text-primary"
              >
                <Plus className="size-6" aria-hidden />
                <span className="font-hand text-2xl font-bold">New notebook</span>
              </Link>
            </div>
          </section>
        </div>

        <aside className="space-y-6">
          <Card tape="teal">
            <div className="flex items-center gap-3">
              <span className={cn("flex size-12 items-center justify-center rounded-2xl", streak ? "bg-amber-soft text-amber" : "bg-surface-2 text-muted")}>
                <Flame className="size-7" aria-hidden />
              </span>
              <div>
                <div className="text-2xl font-extrabold">{streak} day{streak === 1 ? "" : "s"}</div>
                <div className="text-sm text-text-2">Study streak · best {profile.longestStreak}</div>
              </div>
            </div>
            <ol className="mt-4 flex justify-between" aria-label="This week">
              {week.dots.map((d, i) => {
                const label = new Date(d.key + "T12:00").toLocaleDateString(undefined, { weekday: "narrow" });
                const today = i === week.dots.length - 1;
                return (
                  <li key={d.key} className="flex flex-col items-center gap-1 text-xs font-bold text-text-2">
                    <span
                      className={cn("flex size-8 items-center justify-center rounded-full border-2", d.active ? "border-amber bg-amber text-white" : "border-border", today && !d.active && "border-primary")}
                      aria-label={`${d.key}${d.active ? ": studied" : ""}`}
                    >
                      {d.active ? "✓" : ""}
                    </span>
                    {label}
                  </li>
                );
              })}
            </ol>
            <div className="mt-4 rounded-xl bg-surface-2 p-3 text-sm">
              <div className="font-bold">This week</div>
              <div className="mt-1 text-text-2">
                {week.reviews} reviews · +{week.starsLit} stars · {week.mythsBusted} myths busted
              </div>
            </div>
          </Card>

          <Link href="/sky" className="relative block rotate-1 rounded-[var(--radius-card)] border-2 border-ink bg-[var(--sky-2)] p-2 pb-0 shadow-[var(--shadow)] transition hover:rotate-0">
            <Tape tone="gold" className="!top-[-12px]" />
            <div className="overflow-hidden rounded-lg">
              <Sky notebooks={notebooks} compact />
            </div>
            <div className="flex items-center justify-between px-4 py-3 text-cream">
              <span className="font-hand text-2xl font-bold">Your sky</span>
              <span className="text-sm opacity-80">
                {lit}/{totalStars} stars lit
              </span>
            </div>
          </Link>
        </aside>
      </div>
    </AppShell>
  );
}
