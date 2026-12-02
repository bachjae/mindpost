"use client";
// Study guide renderer: executive overview, structured sections, highlighted key terms, and self-check disclosures.
// Renders the Markdown dialect from lib/studyGuide.ts with Linear Docs / Raycast Notes typography and surface craft.
import { Fragment, useMemo, useState } from "react";
import { BookMarked, CheckCircle2, ChevronDown, HelpCircle, Lightbulb, Sparkles } from "lucide-react";
import { parseGuide, type Guide } from "@/lib/studyGuide";
import { cn } from "@/lib/util";

/** **bold** is a key term (highlighted), *italic* and `code` as usual. */
export function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|(?<![*\w])\*[^*\s][^*]*\*(?![*\w]))/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("**") && p.endsWith("**") && p.length > 4 ? (
          <strong key={i} className="hl rounded-[5px] px-1.5 py-px font-semibold text-text">
            {p.slice(2, -2)}
          </strong>
        ) : p.startsWith("`") && p.endsWith("`") && p.length > 2 ? (
          <code key={i} className="mono rounded-md border border-border bg-surface-2 px-1.5 py-0.5 text-[0.875em] text-text">
            {p.slice(1, -1)}
          </code>
        ) : p.startsWith("*") && p.endsWith("*") && p.length > 2 ? (
          <em key={i} className="text-text/90 italic">
            {p.slice(1, -1)}
          </em>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

type Block =
  | { type: "list"; ordered: boolean; items: { text: string; depth: number }[] }
  | { type: "table"; head: string[]; rows: string[][] }
  | { type: "h3"; text: string }
  | { type: "example"; text: string }
  | { type: "p"; text: string };

/** A section's body as blocks: lists (with one level of nesting), tables, sub-headings, examples, paragraphs. */
export function blocksOf(body: string): Block[] {
  const out: Block[] = [];
  const lines = body.split("\n");
  const cells = (l: string) =>
    l
      .trim()
      .replace(/^\||\|$/g, "")
      .split("|")
      .map((c) => c.trim());
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const li = line.match(/^(\s*)(?:([-*+])|(\d+)[.)])\s+(.*)$/);
    if (li) {
      const ordered = !!li[3];
      const depth = li[1].replace(/\t/g, "  ").length >= 2 ? 1 : 0;
      const last = out[out.length - 1];
      // A nested list sits inside the list above it, whatever its own marks are.
      if (last?.type === "list" && (last.ordered === ordered || depth > 0)) last.items.push({ text: li[4], depth });
      else out.push({ type: "list", ordered, items: [{ text: li[4], depth: 0 }] });
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line) && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1] ?? "")) {
      const head = cells(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
      i--;
      out.push({ type: "table", head, rows });
      continue;
    }
    const h3 = line.match(/^###\s+(.+)$/);
    if (h3) {
      out.push({ type: "h3", text: h3[1] });
      continue;
    }
    const ex = line.match(/^\s*\**(?:example|e\.g\.)\**\s*:\s*\**\s*(.+)$/i);
    if (ex) {
      out.push({ type: "example", text: ex[1] });
      continue;
    }
    // A wrapped line carries on the bullet or paragraph before it.
    const last = out[out.length - 1];
    if (last?.type === "list" && /^\s{2,}\S/.test(line)) last.items[last.items.length - 1].text += ` ${line.trim()}`;
    else if (last?.type === "p" && lines[i - 1]?.trim()) last.text += ` ${line.trim()}`;
    else out.push({ type: "p", text: line.replace(/^>\s*/, "").trim() });
  }
  return out;
}

function Body({ body }: { body: string }) {
  const blocks = useMemo(() => blocksOf(body), [body]);
  return (
    <div className="read space-y-3.5 text-[1.03125rem] leading-[1.75] text-text">
      {blocks.map((b, i) => {
        if (b.type === "list") {
          const List = b.ordered ? "ol" : "ul";
          let n = 0;
          return (
            <List key={i} className="space-y-2.5">
              {b.items.map((it, k) => {
                if (it.depth === 0) n++;
                return (
                  <li key={k} className={cn("flex gap-3", it.depth > 0 && "ml-7 text-[0.96875rem] text-text-2")}>
                    {b.ordered && it.depth === 0 ? (
                      <span
                        aria-hidden
                        className="mono mt-[0.22rem] flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-[0.6875rem] font-semibold text-text-2"
                      >
                        {n}
                      </span>
                    ) : (
                      <span
                        aria-hidden
                        className={cn(
                          "mt-[0.7rem] shrink-0 rounded-full",
                          it.depth > 0 ? "size-1.5 bg-muted" : "size-1.5 bg-[var(--accent,var(--ink))]",
                        )}
                      />
                    )}
                    <span className="min-w-0 flex-1">
                      <Inline text={it.text} />
                    </span>
                  </li>
                );
              })}
            </List>
          );
        }
        if (b.type === "table")
          return (
            <div key={i} className="ui my-4 overflow-hidden rounded-xl border border-border bg-surface-2/25">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[20rem] border-collapse text-left text-[0.875rem]">
                  <thead>
                    <tr className="border-b border-border bg-surface-2/80">
                      {b.head.map((h, k) => (
                        <th key={k} className="px-3.5 py-2.5 text-[0.75rem] font-semibold tracking-wide text-text-2 uppercase">
                          <Inline text={h} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {b.rows.map((r, k) => (
                      <tr key={k} className="transition-colors hover:bg-surface-2/40">
                        {b.head.map((_, c) => (
                          <td key={c} className="px-3.5 py-2.5 align-top text-text first:font-medium">
                            <Inline text={r[c] ?? ""} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        if (b.type === "h3")
          return (
            <h3 key={i} className="pt-2 font-sans text-[1rem] font-semibold tracking-[-0.015em] text-text">
              <Inline text={b.text} />
            </h3>
          );
        if (b.type === "example")
          return (
            <div
              key={i}
              className="flex items-start gap-3 rounded-xl border border-border bg-surface-2/55 px-4 py-3.5 text-[0.96875rem]"
            >
              <span
                aria-hidden
                className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-[var(--accent-text,var(--text-2))]"
              >
                <Lightbulb className="size-3.5" strokeWidth={2} />
              </span>
              <p className="min-w-0 flex-1 leading-relaxed text-text">
                <span className="ui mr-2 inline-flex items-center rounded-md border border-border bg-surface px-1.5 py-0.5 text-[0.6875rem] font-semibold tracking-wide text-text-2 uppercase">
                  Example
                </span>
                <Inline text={b.text} />
              </p>
            </div>
          );
        return (
          <p key={i} className="text-text/95">
            <Inline text={b.text} />
          </p>
        );
      })}
    </div>
  );
}

export const sectionId = (i: number) => `sec-${i + 1}`;

/** Self-check question disclosure: think first, then reveal the answer. */
function Check({ q, a, n }: { q: string; a: string; n: number }) {
  const [open, setOpen] = useState(false);
  return (
    <li
      className={cn(
        "overflow-hidden rounded-xl border transition-colors",
        open ? "border-border-strong bg-surface-2/70" : "border-border bg-surface-2/35 hover:border-border-strong/60 hover:bg-surface-2/55",
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-start gap-3 px-4 py-3.5 text-left"
      >
        <span
          aria-hidden
          className="mono mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-[0.6875rem] font-semibold text-text-2"
        >
          {String(n).padStart(2, "0")}
        </span>
        <span className="min-w-0 flex-1 text-[0.96875rem] font-medium leading-snug text-text">{q}</span>
        <ChevronDown
          className={cn("mt-0.5 size-4 shrink-0 text-muted transition-transform duration-150", open && "rotate-180 text-text")}
          aria-hidden
        />
      </button>
      {open && (
        <div className="animate-pop border-t border-border/70 bg-surface/50 px-4 py-3.5 pl-[3.25rem]">
          <div className="ui mb-1 flex items-center gap-1.5 text-[0.6875rem] font-semibold tracking-wide text-good uppercase">
            <CheckCircle2 className="size-3.5" aria-hidden /> Answer
          </div>
          <p className="read text-[0.96875rem] leading-relaxed text-text">
            <span className="hl hl-green hl-sweep rounded-[5px] px-1 py-px text-text">{a}</span>
          </p>
        </div>
      )}
    </li>
  );
}

/** The whole guide. `guide` may be passed already parsed (the page also uses it for the outline). */
export function GuideView({ md, guide, className }: { md?: string; guide?: Guide; className?: string }) {
  const g = useMemo(() => guide ?? parseGuide(md ?? ""), [guide, md]);
  const showIndices = g.sections.length > 1;

  return (
    <div className={cn("space-y-4", className)}>
      {g.short && (
        <section aria-label="In short" className="card-hue relative overflow-hidden p-5 pl-6 sm:p-6 sm:pl-7">
          <span
            aria-hidden
            className="absolute inset-y-4 left-0 w-[3px] rounded-r-pill"
            style={{ background: "var(--accent, var(--ink))" }}
          />
          <div className="mb-2 flex items-center gap-1.5">
            <Sparkles className="size-3.5 text-[var(--accent-text,var(--text-2))]" strokeWidth={2} aria-hidden />
            <h2 className="ui text-[0.75rem] font-semibold tracking-[0.06em] text-text-2 uppercase">In short</h2>
          </div>
          <p className="read text-[1.09375rem] leading-[1.72] text-text">
            <Inline text={g.short} />
          </p>
        </section>
      )}

      {g.sections.map((s, i) => (
        <section
          key={i}
          id={sectionId(i)}
          aria-labelledby={s.heading ? `${sectionId(i)}-h` : undefined}
          className="sheet scroll-mt-24 p-5 sm:p-6"
        >
          {s.heading && (
            <div className="mb-4 flex items-center gap-3 border-b border-border/70 pb-3">
              {showIndices && (
                <span
                  aria-hidden
                  className="mono flex h-6 shrink-0 items-center rounded-md border border-border bg-surface-2 px-2 text-[0.6875rem] font-semibold text-muted"
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
              )}
              <h2 id={`${sectionId(i)}-h`} className="text-[1.125rem] font-bold tracking-[-0.02em] text-text sm:text-[1.25rem]">
                {s.heading}
              </h2>
            </div>
          )}
          <Body body={s.body} />
        </section>
      ))}

      {g.terms.length > 0 && (
        <section id="key-terms" aria-labelledby="terms-h" className="sheet scroll-mt-24 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3 border-b border-border/70 pb-3">
            <div className="flex items-center gap-2">
              <BookMarked className="size-4 text-[var(--accent-text,var(--text-2))]" strokeWidth={2} aria-hidden />
              <h2 id="terms-h" className="text-[1.125rem] font-bold tracking-[-0.02em] text-text sm:text-[1.25rem]">
                Key terms
              </h2>
            </div>
            <span className="mono rounded-md border border-border bg-surface-2 px-2 py-0.5 text-[0.75rem] font-medium text-text-2">
              {g.terms.length}
            </span>
          </div>
          <dl className="grid gap-2.5 sm:grid-cols-2">
            {g.terms.map((t, i) => (
              <div
                key={i}
                className="rounded-xl border border-border bg-surface-2/40 px-4 py-3 transition-colors hover:border-border-strong/60 hover:bg-surface-2/65"
              >
                <dt className="font-semibold leading-snug text-text">
                  <span className="hl rounded-[5px] px-1.5 py-px text-text">{t.term}</span>
                </dt>
                <dd className="read mt-1.5 text-[0.9375rem] leading-relaxed text-text-2">{t.def}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {g.checks.length > 0 && (
        <section id="check-yourself" aria-labelledby="checks-h" className="sheet scroll-mt-24 p-5 sm:p-6">
          <div className="mb-1 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <HelpCircle className="size-4 text-[var(--accent-text,var(--text-2))]" strokeWidth={2} aria-hidden />
              <h2 id="checks-h" className="text-[1.125rem] font-bold tracking-[-0.02em] text-text sm:text-[1.25rem]">
                Check yourself
              </h2>
            </div>
            <span className="mono rounded-md border border-border bg-surface-2 px-2 py-0.5 text-[0.75rem] font-medium text-text-2">
              {g.checks.length}
            </span>
          </div>
          <p className="ui mb-4 text-[0.8125rem] text-text-2">Recall the answer in your head first, then click to verify.</p>
          <ol className="space-y-2">
            {g.checks.map((c, i) => (
              <Check key={i} q={c.q} a={c.a} n={i + 1} />
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
