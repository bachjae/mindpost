"use client";
import { useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { LINK_TYPES, type ConceptMap, type LinkType } from "@/lib/types";
import { Modal } from "../Modal";
import { Button, Chip, Input, Textarea, buttonClass } from "../ui";
import { MicButton } from "../MicButton";

export function LinkDialog({
  open,
  map,
  initial,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean;
  map: ConceptMap;
  initial: { source?: string; target?: string; type?: LinkType; explanation?: string; editing?: boolean };
  onClose: () => void;
  onSave: (v: { source: string; target: string; type: LinkType; explanation: string }) => void;
  onDelete?: () => void;
}) {
  const [source, setSource] = useState(initial.source ?? "");
  const [target, setTarget] = useState(initial.target ?? "");
  const [type, setType] = useState<LinkType | null>(initial.type ?? null);
  const [explanation, setExplanation] = useState(initial.explanation ?? "");
  const label = (id: string) => map.concepts.find((c) => c.id === id)?.label ?? "…";
  const valid = source && target && source !== target && type;

  return (
    <Modal open={open} onClose={onClose} title={initial.editing ? "Edit link" : "How are these connected?"}>
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <select
            aria-label="From concept"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="h-12 min-w-0 flex-1 rounded-2xl border-2 border-border bg-surface-2 px-3 font-bold focus:border-primary focus:outline-none"
          >
            <option value="">Choose…</option>
            {map.concepts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label="Swap direction"
            onClick={() => {
              setSource(target);
              setTarget(source);
            }}
            className="flex size-11 shrink-0 items-center justify-center rounded-2xl border-2 border-border hover:bg-surface-2"
          >
            <ArrowLeftRight className="size-4" />
          </button>
          <select
            aria-label="To concept"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="h-12 min-w-0 flex-1 rounded-2xl border-2 border-border bg-surface-2 px-3 font-bold focus:border-primary focus:outline-none"
          >
            <option value="">Choose…</option>
            {map.concepts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-bold text-text-2">
            {source && target ? (
              <>
                <span className="text-text">{label(source)}</span> … <span className="text-text">{label(target)}</span>
              </>
            ) : (
              "Pick the relationship"
            )}
          </legend>
          <div className="flex flex-wrap gap-2">
            {LINK_TYPES.map((t) => (
              <Chip key={t.id} active={type === t.id} onClick={() => setType(t.id)} title={t.hint}>
                {t.label}
              </Chip>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="link-why" className="mb-1.5 block text-sm font-bold text-text-2">
            Why? <span className="font-normal">(optional, Lin will ask anyway)</span>
          </label>
          <div className="flex items-start gap-2">
            <Textarea id="link-why" rows={2} value={explanation} onChange={(e) => setExplanation(e.target.value)} placeholder="Because…" maxLength={600} />
            <MicButton onText={(t) => setExplanation((cur) => (cur ? cur + " " : "") + t)} label="Speak your explanation" />
          </div>
        </div>
        <div className="flex gap-2 pt-1">
          {onDelete && (
            <Button variant="ghost" className="text-coral" onClick={onDelete}>
              Delete link
            </Button>
          )}
          <Button className="ml-auto" disabled={!valid} onClick={() => valid && onSave({ source, target, type: type!, explanation })}>
            {initial.editing ? "Save" : "Connect & quiz me"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function ConceptDialog({
  open,
  initial,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean;
  initial?: { label: string; description?: string };
  onClose: () => void;
  onSave: (v: { label: string; description: string }) => void;
  onDelete?: () => void;
}) {
  const [label, setLabel] = useState(initial?.label ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  return (
    <Modal open={open} onClose={onClose} title={initial ? "Edit concept" : "Add a concept"}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (label.trim()) onSave({ label: label.trim(), description: description.trim() });
        }}
      >
        <div>
          <label htmlFor="concept-label" className="mb-1.5 block text-sm font-bold text-text-2">
            Concept
          </label>
          <Input id="concept-label" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} placeholder="e.g. Mitochondria" />
        </div>
        <div>
          <label htmlFor="concept-desc" className="mb-1.5 block text-sm font-bold text-text-2">
            Short description <span className="font-normal">(optional)</span>
          </label>
          <Textarea id="concept-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} />
        </div>
        <div className="flex gap-2 pt-1">
          {onDelete && (
            <Button variant="ghost" className="text-coral" onClick={onDelete}>
              Remove concept
            </Button>
          )}
          <button type="submit" className={buttonClass("primary", "md", "ml-auto")} disabled={!label.trim()}>
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}
