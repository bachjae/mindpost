"use client";
import Link from "next/link";
import { ClipboardCheck, PenLine, Repeat } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { TodayCard } from "@/components/TodayCard";
import { ButtonLink, Section } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { reviewCounts } from "@/lib/srs";

/** Study, across every notebook: today's review, then each notebook's three ways to practise. */
export default function StudyHub() {
  const { notebooks, profile } = useLinkly();
  return (
    <AppShell>
      <div className="space-y-6">
        <TodayCard notebooks={notebooks} week={false} />
        {notebooks.length === 0 ? (
          <ButtonLink href="/new" size="lg" className="w-full">
            Add notes to start
          </ButtonLink>
        ) : (
          <Section label="By notebook">
            <ul className="space-y-3">
              {notebooks.map((nb) => {
                const c = reviewCounts([nb], profile);
                const first = nb.maps[0];
                const actions = [
                  { href: `/session?nb=${nb.id}`, label: "Review", icon: Repeat, note: c.due + c.freshToday ? `${c.due + c.freshToday}` : "" },
                  { href: first ? (nb.maps.length === 1 ? `/session?mode=explain&nb=${nb.id}&map=${first.id}` : `/nb/${nb.id}/study#explain`) : `/nb/${nb.id}/study`, label: "Explain", icon: PenLine, note: "" },
                  { href: `/session?mode=exam&nb=${nb.id}&n=10`, label: "Exam", icon: ClipboardCheck, note: "" },
                ];
                return (
                  <li key={nb.id} className="sheet p-4">
                    <Link href={`/nb/${nb.id}/study`} className="ui block truncate text-base font-semibold hover:underline">
                      {nb.title}
                    </Link>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {actions.map(({ href, label, icon: Icon, note }) => (
                        <Link key={label} href={href} className="ui relative flex h-[4.25rem] flex-col items-center justify-center gap-1 rounded-xl border-[1.5px] border-ink/25 text-[0.8125rem] font-semibold hover:border-ink hover:bg-surface-2 active:scale-[0.98]">
                          <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                          {label}
                          {note && <span className="absolute right-1.5 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[0.625rem] font-bold text-on-primary">{note}</span>}
                        </Link>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Section>
        )}
      </div>
    </AppShell>
  );
}
