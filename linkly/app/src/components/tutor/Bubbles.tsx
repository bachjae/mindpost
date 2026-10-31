"use client";
import { useState } from "react";
import { BookOpen, Globe } from "lucide-react";
import type { ChatMessage } from "@/lib/types";
import { Lin } from "../Lin";
import { cn } from "@/lib/util";
import { DiagramView } from "../learn/DiagramView";

const KIND_LABEL: Partial<Record<NonNullable<ChatMessage["kind"]>, string>> = {
  hint: "Hint",
  reveal: "Answer",
  check: "Check",
};

export function Sources({ sources, outsideNotes }: { sources?: string[]; outsideNotes?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!sources?.length && !outsideNotes) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
      {!!sources?.length && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-1 font-bold text-primary hover:opacity-90"
        >
          <BookOpen className="size-3.5" aria-hidden /> From your notes ({sources.length})
        </button>
      )}
      {outsideNotes && (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-soft px-2.5 py-1 font-bold text-amber" title="Lin used general knowledge here. Double-check with your course material.">
          <Globe className="size-3.5" aria-hidden /> Not in your notes
        </span>
      )}
      {open && (
        <ul className="mt-1 w-full space-y-1">
          {sources?.map((s, i) => (
            <li key={i} className="rounded-lg border-l-4 border-primary bg-surface px-3 py-1.5 italic text-text-2">
              “{s}”
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Bubble({ msg, hintLabel }: { msg: ChatMessage; hintLabel?: string }) {
  if (msg.role === "student") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rotate-[0.6deg] whitespace-pre-wrap rounded-md rounded-br-sm border-2 border-ink bg-[#fff0b3] px-4 py-2.5 text-[15px] font-semibold text-navy shadow-[2px_2px_0_var(--ink)]">
          {msg.text}
        </div>
      </div>
    );
  }
  const label = msg.diagram ? "Picture" : (hintLabel ?? (msg.kind ? KIND_LABEL[msg.kind] : undefined));
  return (
    <div className="flex items-end gap-2">
      <Lin size={32} mood={msg.kind === "praise" ? "celebrate" : msg.kind === "hint" ? "thinking" : "happy"} className="shrink-0" />
      <div
        className={cn(
          "max-w-[88%] rounded-xl rounded-bl-sm border-2 px-4 py-2.5 text-[15px] shadow-[2px_2px_0_var(--ink)]",
          msg.diagram && "w-full",
          msg.kind === "reveal" ? "border-ink bg-amber-soft" : msg.kind === "praise" ? "border-ink bg-green-soft" : "border-ink bg-surface",
        )}
      >
        {label && <div className="-mt-0.5 mb-0.5 font-hand text-lg font-bold leading-none text-primary">{label}</div>}
        <div className="whitespace-pre-wrap">{msg.text}</div>
        {msg.diagram && <DiagramView diagram={msg.diagram} compact className="mt-2 border-0 bg-surface-2/40 !p-2 sm:!p-3" />}
        <Sources sources={msg.sources} outsideNotes={msg.outsideNotes} />
      </div>
    </div>
  );
}

export function Typing({ label }: { label?: string }) {
  return (
    <div className="flex items-end gap-2" aria-label={label ?? "Lin is thinking"}>
      <Lin size={32} mood="thinking" className="shrink-0" />
      <div className="flex gap-1 rounded-xl rounded-bl-sm border-2 border-ink bg-surface px-4 py-3.5 shadow-[2px_2px_0_var(--ink)]">
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-2 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${i * 120}ms` }} />
        ))}
        {label && <span className="ml-1.5 text-sm font-semibold text-text-2">{label}</span>}
      </div>
    </div>
  );
}
