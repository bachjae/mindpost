"use client";
import Link from "next/link";
import { ClipboardCheck, PenLine, Repeat } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { IdeaIcon } from "@/components/learn/icons";
import { TodayCard } from "@/components/TodayCard";
import { ButtonLink, Meter } from "@/components/ui";
import { useLinkly } from "@/lib/store/StoreProvider";
import { notebookMastery, reviewCounts } from "@/lib/srs";
import { cn } from "@/lib/util";

const MODES = [
  { icon: Repeat, title: "Review", body: "Quick questions from memory, spaced so they stick." },
  { icon: PenLine, title: "Explain it back", body: "Teach a topic. See exactly what you missed." },
  { icon: ClipboardCheck, title: "Practice exam", body: "A timed paper, marked for you." },
];

/** Study, across every notebook: today's review, then each notebook's three ways to practise. */
export default function StudyHub() {
  const { notebooks, profile } = useLinkly();
  return (
    <AppShell>
      <div className="space-y-6">
        <header className="animate-rise px-1">
          <p className="label">Practice</p>
          <h1 className="mt-1 text-[2rem] leading-tight sm:text-4xl">
            Make it <span className="squiggle">stick</span>.
          </h1>
        </header>
        <TodayCard notebooks={notebooks} week={false} />
        {notebooks.length === 0 ? (
          <ButtonLink href="/new" size="lg" className="w-full">
            Add notes to start
          </ButtonLink>
        ) : (
          <section>
            <h2 className="mb-3 px-1 text-2xl">By notebook</h2>
            <ul className="space-y-4">
              {notebooks.map((nb, i) => {
                const c = reviewCounts([nb], profile);
                const waiting = c.due + c.freshToday;
                const first = nb.maps[0];
                const mastery = notebookMastery(nb);
                const actions = [
                  { href: `/session?nb=${nb.id}`, label: "Review", icon: Repeat, note: waiting ? `${waiting}` : "" },
                  { href: first ? (nb.maps.length === 1 ? `/session?mode=explain&nb=${nb.id}&map=${first.id}` : `/nb/${nb.id}/study#explain`) : `/nb/${nb.id}/study`, label: "Explain", icon: PenLine, note: "" },
                  { href: `/session?mode=exam&nb=${nb.id}&n=10`, label: "Exam", icon: ClipboardCheck, note: "" },
                ];
                return (
                  <li key={nb.id} className={cn("sheet animate-rise p-4", `delay-${Math.min(5, i + 1)}`)}>
                    <Link href={`/nb/${nb.id}/study`} className="flex items-center gap-3 hover:underline">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-ink bg-surface-2 [&_svg]:size-7">
                        <IdeaIcon item={{ label: `${nb.subject ?? ""} ${nb.title}`, detail: nb.maps.map((m) => m.title).join(" ") }} />
                      </span>
                      <span className="min-w-0 flex-1 truncate font-display text-lg font-bold">{nb.title}</span>
                      <span className="ui shrink-0 text-[0.75rem] font-bold tabular-nums text-text-2">{Math.round(mastery * 100)}%</span>
                    </Link>
                    <Meter value={mastery} className="mt-3" label={`${Math.round(mastery * 100)}% known`} />
                    <div className="mt-4 grid grid-cols-3 gap-2.5">
                      {actions.map(({ href, label, icon: Icon, note }) => (
                        <Link
                          key={label}
                          href={href}
                          className={cn(
                            "ui press relative flex h-[4.5rem] flex-col items-center justify-center gap-1 rounded-xl border-[1.5px] border-ink text-[0.8125rem] font-bold shadow-[var(--print)]",
                            note ? "bg-spot text-on-spot" : "bg-surface",
                          )}
                        >
                          <Icon className="size-5" strokeWidth={2} aria-hidden />
                          {label}
                          {note && <span className="absolute -right-2 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full border-[1.5px] border-ink bg-bg px-1.5 text-[0.6875rem] font-extrabold text-ink">{note}</span>}
                        </Link>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        <section aria-label="Ways to study" className="sheet ruled overflow-hidden p-0">
          <ul className="divide-y divide-border">
            {MODES.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex items-start gap-3 bg-surface/80 p-4">
                <Icon className="mt-0.5 size-5 shrink-0 text-spot" strokeWidth={2} aria-hidden />
                <span>
                  <span className="ui block text-[0.9375rem] font-bold">{title}</span>
                  <span className="ui block text-[0.8125rem] text-text-2">{body}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </AppShell>
  );
}
