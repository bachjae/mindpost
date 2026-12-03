"use client";
// The study guide as one readable page: the gist, sections, key terms, and questions to check yourself.
// Renders the Markdown dialect from lib/studyGuide.ts.
import { Fragment, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { linkTerms, parseGuide, type Guide } from "@/lib/studyGuide";
import { cn } from "@/lib/util";

/** **bold** is a key term (highlighted), *italic* and `code` as usual. */
export function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|(?<![*\w])\*[^*\s][^*]*\*(?![*\w]))/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("**") && p.endsWith("**") && p.length > 4 ? (
          <strong key={i} className="font-semibold text-text">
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
    <div className="space-y-3.5 text-[1.0625rem] leading-[1.7] text-text">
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
                        className="w-5 shrink-0 tabular-nums text-text-2"
                      >
                        {n}.
                      </span>
                    ) : (
                      <span
                        aria-hidden
                        className={cn(
                          "mt-[0.7rem] shrink-0 rounded-full",
                          "size-1.5 bg-border-strong",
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
            <div key={i} className="my-4 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[20rem] border-collapse text-left text-[0.875rem]">
                  <thead>
                    <tr className="border-b border-border-strong">
                      {b.head.map((h, k) => (
                        <th key={k} className="py-2.5 pr-5 text-[0.875rem] font-semibold">
                          <Inline text={h} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {b.rows.map((r, k) => (
                      <tr key={k}>
                        {b.head.map((_, c) => (
                          <td key={c} className="py-2.5 pr-5 align-top text-text first:font-medium">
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
            <p key={i} className="border-l-2 border-[var(--orange)] pl-4 text-text-2">
              <span className="font-medium text-text">For example: </span>
              <Inline text={b.text} />
            </p>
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

/** A question to think about, then open for the answer. */
function Check({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-start gap-4 py-4 text-left">
        <span className="min-w-0 flex-1 font-medium leading-snug">{q}</span>
        <ChevronDown className={cn("mt-0.5 size-4 shrink-0 text-muted transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && <p className="animate-pop pb-5 pr-8 leading-relaxed text-text-2">{a}</p>}
    </li>
  );
}

/** A definition whose other key terms lead to their own line (so one idea opens onto the next). */
function Linked({ text, self, terms }: { text: string; self: number; terms: Guide["terms"] }) {
  const parts = useMemo(() => linkTerms(text, self, terms), [text, self, terms]);
  return (
    <>
      {parts.map((p, i) =>
        p.to === undefined ? (
          <Fragment key={i}>{p.text}</Fragment>
        ) : (
          <a key={i} href={`#term-${p.to}`} className="text-text underline decoration-border-strong decoration-1 underline-offset-4 hover:decoration-text">
            {p.text}
          </a>
        ),
      )}
    </>
  );
}

/** The whole guide, on one page. `guide` may be passed already parsed (the page also uses it for the outline). */
export function GuideView({ md, guide, hue, className }: { md?: string; guide?: Guide; hue?: number; className?: string }) {
  const g = useMemo(() => guide ?? parseGuide(md ?? ""), [guide, md]);
  return (
    <div data-hue={hue} className={cn("lens page rounded-[1.75rem] px-6 py-8 sm:px-12 sm:py-12", className)}>
      <div className="mx-auto max-w-[42rem] space-y-10">
        {g.short && (
          <section aria-label="In short">
            <p className="serif text-[1.375rem] leading-[1.45] tracking-[-0.015em] sm:text-[1.5rem]">
              <Inline text={g.short} />
            </p>
          </section>
        )}

        {g.sections.map((s, i) => (
          <section key={i} id={sectionId(i)} aria-labelledby={s.heading ? `${sectionId(i)}-h` : undefined} className="scroll-mt-24">
            {s.heading && (
              <h2 id={`${sectionId(i)}-h`} className="serif mb-4 text-[1.75rem]">
                {s.heading}
              </h2>
            )}
            <Body body={s.body} />
          </section>
        ))}

        {g.terms.length > 0 && (
          <section id="key-terms" aria-labelledby="terms-h" className="scroll-mt-24">
            <h2 id="terms-h" className="serif mb-2 text-[1.75rem]">
              Key terms
            </h2>
            <dl className="divide-y divide-border">
              {g.terms.map((t, i) => (
                <div key={i} id={`term-${i}`} className="grid scroll-mt-24 gap-x-6 gap-y-1 rounded-xl py-3.5 target:bg-[var(--track)] target:px-3 sm:grid-cols-[11rem_1fr]">
                  <dt className="font-semibold [overflow-wrap:anywhere]">{t.term}</dt>
                  <dd className="leading-relaxed text-text-2">
                    <Linked text={t.def} self={i} terms={g.terms} />
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {g.checks.length > 0 && (
          <section id="check-yourself" aria-labelledby="checks-h" className="scroll-mt-24">
            <h2 id="checks-h" className="serif mb-2 text-[1.75rem]">
              Check yourself
            </h2>
            <ol className="divide-y divide-border">
              {g.checks.map((c, i) => (
                <Check key={i} q={c.q} a={c.a} />
              ))}
            </ol>
          </section>
        )}
      </div>
    </div>
  );
}
