"use client";
// The study guide on the page: an overview, sections to read, key terms, and questions to check yourself.
// The guide is the small Markdown dialect lib/studyGuide.ts describes; this draws just that (no Markdown library).
import { Fragment, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { parseGuide, type Guide } from "@/lib/studyGuide";
import { cn } from "@/lib/util";

/** **bold** is a key term (highlighted), *italic* and `code` as usual. */
export function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|(?<![*\w])\*[^*\s][^*]*\*(?![*\w]))/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("**") && p.endsWith("**") && p.length > 4 ? (
          <strong key={i} className="hl font-semibold">
            {p.slice(2, -2)}
          </strong>
        ) : p.startsWith("`") && p.endsWith("`") && p.length > 2 ? (
          <code key={i} className="rounded bg-surface-2 px-1 font-mono text-[0.9em]">
            {p.slice(1, -1)}
          </code>
        ) : p.startsWith("*") && p.endsWith("*") && p.length > 2 ? (
          <em key={i}>{p.slice(1, -1)}</em>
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
  const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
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
    <div className="read space-y-3 text-[1.0625rem]">
      {blocks.map((b, i) => {
        if (b.type === "list") {
          const List = b.ordered ? "ol" : "ul";
          let n = 0;
          return (
            <List key={i} className="space-y-2">
              {b.items.map((it, k) => {
                if (it.depth === 0) n++;
                return (
                  <li key={k} className={cn("flex gap-3", it.depth > 0 && "ml-7 text-[0.9875rem] text-text-2")}>
                    {b.ordered && it.depth === 0 ? (
                      <span aria-hidden className="ui mt-[0.2rem] flex size-6 shrink-0 items-center justify-center rounded-pill bg-surface-2 text-[0.75rem] font-medium tabular-nums">
                        {n}
                      </span>
                    ) : (
                      <span aria-hidden className={cn("mt-[0.72rem] shrink-0 rounded-pill", it.depth > 0 ? "size-1 bg-muted" : "size-1.5 bg-ink")} />
                    )}
                    <span className="min-w-0">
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
            <div key={i} className="ui -mx-1 overflow-x-auto">
              <table className="w-full min-w-[20rem] border-separate border-spacing-0 text-left text-[0.9375rem]">
                <thead>
                  <tr>
                    {b.head.map((h, k) => (
                      <th key={k} className="border-b border-ink px-3 py-2 font-semibold first:pl-1">
                        <Inline text={h} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.rows.map((r, k) => (
                    <tr key={k}>
                      {b.head.map((_, c) => (
                        <td key={c} className="border-b border-border px-3 py-2 align-top first:pl-1 first:font-medium">
                          <Inline text={r[c] ?? ""} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        if (b.type === "h3")
          return (
            <h3 key={i} className="pt-1 font-sans text-[1.0625rem] font-semibold">
              <Inline text={b.text} />
            </h3>
          );
        if (b.type === "example")
          return (
            <p key={i} className="rounded-2xl bg-surface-2 px-4 py-3 text-[1rem]">
              <span className="ui mr-2 rounded-pill bg-hl-blue px-2 py-0.5 text-[0.75rem] font-semibold">Example</span>
              <Inline text={b.text} />
            </p>
          );
        return (
          <p key={i}>
            <Inline text={b.text} />
          </p>
        );
      })}
    </div>
  );
}

export const sectionId = (i: number) => `sec-${i + 1}`;

/** A question you answer in your head (or out loud) before opening it. */
function Check({ q, a, n }: { q: string; a: string; n: number }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="rounded-2xl bg-surface-2">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-start gap-3 px-4 py-3.5 text-left">
        <span aria-hidden className="ui mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-pill bg-surface text-[0.75rem] font-medium tabular-nums">
          {n}
        </span>
        <span className="min-w-0 flex-1 font-medium leading-snug">{q}</span>
        <ChevronDown className={cn("mt-0.5 size-5 shrink-0 text-muted transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <p className="read animate-pop px-4 pb-4 pl-[3.25rem] text-[1rem]">
          <span className="hl hl-green hl-sweep">{a}</span>
        </p>
      )}
    </li>
  );
}

/** The whole guide. `guide` may be passed already parsed (the page also uses it for the outline). */
export function GuideView({ md, guide, className }: { md?: string; guide?: Guide; className?: string }) {
  const g = useMemo(() => guide ?? parseGuide(md ?? ""), [guide, md]);
  return (
    <div className={cn("space-y-4", className)}>
      {g.short && (
        <section aria-label="In short" className="sheet relative overflow-hidden p-5 pl-7 sm:p-6 sm:pl-8">
          <span aria-hidden className="absolute inset-y-0 left-0 w-2.5 bg-hl-yellow" />
          <h2 className="ui text-[0.8125rem] font-semibold text-text-2">In short</h2>
          <p className="read mt-1.5 text-[1.1875rem] leading-relaxed">
            <Inline text={g.short} />
          </p>
        </section>
      )}
      {g.sections.map((s, i) => (
        <section key={i} id={sectionId(i)} aria-labelledby={s.heading ? `${sectionId(i)}-h` : undefined} className="sheet scroll-mt-24 p-5 sm:p-6">
          {s.heading && (
            <h2 id={`${sectionId(i)}-h`} className="mb-3 text-[1.125rem] leading-tight sm:text-[1.25rem]">
              {s.heading}
            </h2>
          )}
          <Body body={s.body} />
        </section>
      ))}
      {g.terms.length > 0 && (
        <section id="key-terms" aria-labelledby="terms-h" className="sheet scroll-mt-24 p-5 sm:p-6">
          <h2 id="terms-h" className="mb-3 text-[1.125rem] leading-tight sm:text-[1.25rem]">
            Key terms
          </h2>
          <dl className="grid gap-2 sm:grid-cols-2">
            {g.terms.map((t, i) => (
              <div key={i} className="rounded-2xl bg-surface-2 px-4 py-3">
                <dt className="font-semibold leading-snug">
                  <span className="hl">{t.term}</span>
                </dt>
                <dd className="read mt-1 text-[0.9688rem] text-text-2">{t.def}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {g.checks.length > 0 && (
        <section id="check-yourself" aria-labelledby="checks-h" className="sheet scroll-mt-24 p-5 sm:p-6">
          <h2 id="checks-h" className="text-[1.125rem] leading-tight sm:text-[1.25rem]">
            Check yourself
          </h2>
          <p className="ui mb-3 mt-1 text-[0.875rem] text-text-2">Answer in your head first, then open it.</p>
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
