"use client";
import Link from "next/link";
import { Mic, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { IdeaIcon } from "@/components/learn/icons";
import { TodayCard } from "@/components/TodayCard";
import { Badge, ButtonLink, IconTile, RowLink, Section } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { daysUntilExam, reviewCounts } from "@/lib/srs";

export default function HomePage() {
  const { notebooks, profile, mode, syncError } = useLinkly();

  if (notebooks.length === 0) {
    return (
      <AppShell>
        <div className="flex flex-col items-center gap-5 px-2 py-16 text-center">
          <IconTile ink className="size-16 rounded-3xl [&>svg]:size-8">
            <Plus strokeWidth={1.75} />
          </IconTile>
          <h1 className="text-3xl">Add your first notes</h1>
          <p className="max-w-xs text-text-2">Paste, upload, photograph or just talk. Linkly turns them into diagrams and practice.</p>
          <ButtonLink href="/new" size="lg" className="w-full max-w-xs">
            Add notes
          </ButtonLink>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <TodayCard notebooks={notebooks} />

        <div className="grid grid-cols-2 gap-3">
          <Link href="/talk" className="sheet flex flex-col gap-3 p-4 hover:bg-surface-2 active:scale-[0.99]">
            <Mic className="size-6" strokeWidth={1.75} aria-hidden />
            <span className="ui text-[0.9375rem] font-semibold leading-tight">Talk to your notes</span>
          </Link>
          <Link href="/new" className="sheet flex flex-col gap-3 p-4 hover:bg-surface-2 active:scale-[0.99]">
            <Plus className="size-6" strokeWidth={1.75} aria-hidden />
            <span className="ui text-[0.9375rem] font-semibold leading-tight">Add notes</span>
          </Link>
        </div>

        {syncError && (
          <p role="alert" className="ui rounded-xl border-[1.5px] border-dashed border-ink p-3 text-[0.8125rem]">
            Couldn&apos;t sync: {syncError}. Changes are kept in this tab.
          </p>
        )}

        <Section label="Notebooks" aside={`${notebooks.length}`}>
          <ul className="space-y-3">
            {notebooks.map((nb) => {
              const c = reviewCounts([nb], profile);
              const days = daysUntilExam(nb);
              const meta = [`${nb.maps.length} ${nb.maps.length === 1 ? "topic" : "topics"}`, days !== null && days >= 0 ? (days === 0 ? "exam today" : `exam in ${days}d`) : null, nb.isDemo ? "sample" : null].filter(Boolean).join(" · ");
              return (
                <li key={nb.id}>
                  <RowLink
                    href={`/nb/${nb.id}`}
                    icon={<IdeaIcon item={{ label: `${nb.subject ?? ""} ${nb.title}`, detail: nb.maps.map((m) => m.title).join(" ") }} />}
                    title={nb.title}
                    meta={meta}
                    aside={c.due > 0 ? <Badge tone="good">{c.due} due</Badge> : c.fresh > 0 ? <Badge>{c.fresh} new</Badge> : null}
                  />
                </li>
              );
            })}
          </ul>
        </Section>

        {mode === "guest" && (
          <p className="ui px-1 text-center text-[0.8125rem] text-text-2">
            Saved on this device only.{" "}
            <Link href="/login" className="font-semibold text-text underline underline-offset-4">
              Sign in to sync
            </Link>
          </p>
        )}
      </div>
    </AppShell>
  );
}
