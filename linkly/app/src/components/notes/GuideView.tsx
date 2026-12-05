"use client";
// The study guide as one readable page: the gist, sections, key terms, and questions to check yourself.
// Renders the Markdown dialect from lib/studyGuide.ts.
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { linkTerms, parseGuide, type Guide } from "@/lib/studyGuide";
import { cn, typeset } from "@/lib/util";

/** **bold** is a key term (highlighted), *italic* and `code` as usual. */
export function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|(?<![*\w])\*[^*\s][^*]*\*(?![*\w]))/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("**") && p.endsWith("**") && p.length > 4 ? (
          <strong key={i} className="font-semibold text-text">
            {typeset(p.slice(2, -2))}
          </strong>
        ) : p.startsWith("`") && p.endsWith("`") && p.length > 2 ? (
          <code key={i} className="mono rounded-md border border-border bg-surface-2 px-1.5 py-0.5 text-[0.875em] text-text">
            {p.slice(1, -1)}
          </code>
        ) : p.startsWith("*") && p.endsWith("*") && p.length > 2 ? (
          <em key={i} className="text-text/90 italic">
            {typeset(p.slice(1, -1))}
          </em>
        ) : (
          <Fragment key={i}>{typeset(p)}</Fragment>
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
    <div className="space-y-3 text-[1rem] leading-[1.62] text-text sm:text-[1.0625rem]">
      {blocks.map((b, i) => {
        if (b.type === "list") {
          const List = b.ordered ? "ol" : "ul";
          let n = 0;
          return (
            <List key={i} className="space-y-2">
              {b.items.map((it, k) => {
                if (it.depth === 0) n++;
                return (
                  <li key={k} className={cn("flex gap-3", it.depth > 0 && "ml-5 text-[0.9375rem] text-text-2 sm:ml-7")}>
                    {b.ordered && it.depth === 0 ? (
                      <span aria-hidden className="w-5 shrink-0 tabular-nums text-text-2">
                        {n}.
                      </span>
                    ) : (
                      <span aria-hidden className="mt-[0.62em] size-1.5 shrink-0 rounded-full bg-border-strong" />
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
            <div key={i} className="overflow-hidden">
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
            <h3 key={i} className="pt-1.5 font-sans text-[1rem] font-semibold tracking-[-0.015em] text-text">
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

/** Clear of the window's edge, or of the glass that floats over the top of a phone. */
const JUMP = "scroll-mt-20 lg:scroll-mt-8";

const SHOWN = 12;

/** Where you are in the notes. A long guide shows the few sections around you, so the list always fits beside the page. */
export function GuideOutline({ guide, className }: { guide: Guide; className?: string }) {
  const sections = useMemo(() => guide.sections.map((s, i) => ({ id: sectionId(i), label: s.heading })).filter((s) => s.label), [guide]);
  const ends = useMemo(() => [...(guide.terms.length ? [{ id: "key-terms", label: "Key terms" }] : []), ...(guide.checks.length ? [{ id: "check-yourself", label: "Check yourself" }] : [])], [guide]);
  const [here, setHere] = useState("");
  const jumped = useRef(0);

  useEffect(() => {
    const ids = [...sections, ...ends].map((x) => x.id);
    let frame = 0;
    const look = () => {
      frame = 0;
      if (Date.now() < jumped.current) return;
      const line = Math.min(260, window.innerHeight * 0.3);
      let at = ids[0] ?? "";
      for (const id of ids) if ((document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= line) at = id;
      setHere(at);
    };
    const queue = () => (frame ||= requestAnimationFrame(look));
    queue();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, [sections, ends]);

  if (sections.length + ends.length < 3) return null;
  const at = sections.findIndex((s) => s.id === here);
  const last = at < 0 ? (ends.some((e) => e.id === here) ? sections.length - 1 : 0) : at;
  const from = Math.max(0, Math.min(last - 2, sections.length - SHOWN));
  return (
    <nav aria-label="On this page" className={className}>
      <p className="flex items-baseline justify-between px-3 pb-1 text-[0.8125rem] text-muted">
        On this page
        {sections.length > SHOWN && at >= 0 && (
          <span className="tabular-nums">
            {at + 1} of {sections.length}
          </span>
        )}
      </p>
      <ol>
        {[...sections.slice(from, from + SHOWN), ...ends].map(({ id, label }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={here === id ? "location" : undefined}
              onClick={() => {
                // What was asked for stays marked, even when the page is too short to bring it to the top.
                jumped.current = Date.now() + 700;
                setHere(id);
              }}
              className={cn(
                "relative flex h-9 items-center rounded-xl px-3 text-[0.875rem] transition-colors",
                here === id
                  ? "font-semibold text-text before:absolute before:left-0 before:h-4 before:w-[3px] before:rounded-full before:bg-[var(--orange)]"
                  : "text-text-2 hover:bg-[var(--track)] hover:text-text",
              )}
            >
              <span className="truncate">{label}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** A question to think about, then open for the answer. */
function Check({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-12 w-full items-center gap-4 py-2.5 text-left">
        <span className="min-w-0 flex-1 font-medium leading-snug">{typeset(q)}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && <p className="animate-pop pb-4 pr-8 leading-relaxed text-text-2">{typeset(a)}</p>}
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
          <Fragment key={i}>{typeset(p.text)}</Fragment>
        ) : (
          <a key={i} href={`#term-${p.to}`} className="text-text underline decoration-border-strong decoration-1 underline-offset-4 hover:decoration-text">
            {p.text}
          </a>
        ),
      )}
    </>
  );
}

const H2 = "serif text-[1.5rem] sm:text-[1.75rem]";

/**
 * The whole guide, on one page. `guide` may be passed already parsed (the page also uses it for the outline).
 * `title` is what the page is already called, so a first heading that only repeats it is not shown twice. `corner` sits in the top corner.
 */
export function GuideView({ md, guide, hue, title, corner, className }: { md?: string; guide?: Guide; hue?: number; title?: string; corner?: React.ReactNode; className?: string }) {
  const g = useMemo(() => guide ?? parseGuide(md ?? ""), [guide, md]);
  const repeats = (h: string, i: number) => i === 0 && !!g.short && h.trim().toLowerCase() === title?.trim().toLowerCase();
  const top = corner && <div className="float-right -mr-2 -mt-2 ml-3 sm:-mr-4 sm:-mt-3 sm:ml-5">{corner}</div>;
  return (
    <div data-hue={hue} className={cn("lens page rounded-[1.75rem] px-5 py-6 sm:px-10 sm:py-9", className)}>
      <div className="mx-auto max-w-[42rem] space-y-7 sm:space-y-8">
        {g.short && (
          <section aria-label="In short">
            {top}
            <p className="serif text-[1.25rem] leading-[1.4] tracking-[-0.015em] sm:text-[1.5rem]">
              <Inline text={g.short} />
            </p>
          </section>
        )}

        {g.sections.map((s, i) => (
          <section key={i} id={sectionId(i)} aria-labelledby={s.heading ? `${sectionId(i)}-h` : undefined} className={JUMP}>
            {i === 0 && !g.short && top}
            {s.heading && (
              <h2 id={`${sectionId(i)}-h`} className={repeats(s.heading, i) ? "sr-only" : cn(H2, "mb-3")}>
                {s.heading}
              </h2>
            )}
            <Body body={s.body} />
          </section>
        ))}

        {g.terms.length > 0 && (
          <section id="key-terms" aria-labelledby="terms-h" className={JUMP}>
            <h2 id="terms-h" className={cn(H2, "mb-3")}>
              Key terms
            </h2>
            {/* Read down one column, then the next. */}
            <dl className={cn("gap-x-10", g.terms.length > 2 && "sm:columns-2")}>
              {g.terms.map((t, i) => (
                <div key={i} id={`term-${i}`} className={cn("group/term break-inside-avoid border-t border-border py-3", JUMP)}>
                  <dt className="font-semibold leading-snug [overflow-wrap:anywhere]">
                    <span className="group-target/term:bg-[var(--badge)] group-target/term:text-[var(--badge-text)] -mx-1 rounded-md px-1 transition-colors">{t.term}</span>
                  </dt>
                  <dd className="mt-0.5 text-[0.9375rem] leading-normal text-text-2">
                    <Linked text={t.def} self={i} terms={g.terms} />
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {g.checks.length > 0 && (
          <section id="check-yourself" aria-labelledby="checks-h" className={JUMP}>
            <h2 id="checks-h" className={cn(H2, "mb-1")}>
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
