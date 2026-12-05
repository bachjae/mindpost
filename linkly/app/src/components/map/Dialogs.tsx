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
            className="ui h-10 min-w-0 flex-1 rounded-xl border border-border bg-surface-2 px-3 text-[0.875rem] font-semibold text-text focus:border-[var(--accent,var(--ink))] focus:outline-none"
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
            className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-text-2 transition-colors hover:border-border-strong hover:bg-surface-2 hover:text-text"
          >
            <ArrowLeftRight className="size-4" />
          </button>
          <select
            aria-label="To concept"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="ui h-10 min-w-0 flex-1 rounded-xl border border-border bg-surface-2 px-3 text-[0.875rem] font-semibold text-text focus:border-[var(--accent,var(--ink))] focus:outline-none"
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
          <legend className="ui mb-2 text-[0.8125rem] font-semibold text-text-2">
            {source && target ? (
              <>
                <span className="text-text">{label(source)}</span> … <span className="text-text">{label(target)}</span>
              </>
            ) : (
              "Pick the relationship"
            )}
          </legend>
          <div className="flex flex-wrap gap-1.5">
            {LINK_TYPES.map((t) => (
              <Chip key={t.id} active={type === t.id} onClick={() => setType(t.id)} title={t.hint}>
                {t.label}
              </Chip>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="link-why" className="ui mb-1.5 block text-[0.8125rem] font-semibold text-text-2">
            Why? <span className="font-normal text-muted">(optional)</span>
          </label>
          <div className="flex items-start gap-2">
            <Textarea
              id="link-why"
              rows={2}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Because…"
              maxLength={600}
            />
            <MicButton onText={(t) => setExplanation((cur) => (cur ? cur + " " : "") + t)} label="Speak your explanation" />
          </div>
        </div>

        <div className="flex items-center gap-2 border-t border-border pt-3">
          {onDelete && (
            <Button variant="danger" size="sm" onClick={onDelete}>
              Delete link
            </Button>
          )}
          <Button
            className={valid ? "btn-accent ml-auto" : "ml-auto"}
            disabled={!valid}
            onClick={() => valid && onSave({ source, target, type: type!, explanation })}
          >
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
        className="space-y-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (label.trim()) onSave({ label: label.trim(), description: description.trim() });
        }}
      >
        <div>
          <label htmlFor="concept-label" className="ui mb-1.5 block text-[0.8125rem] font-semibold text-text-2">
            Concept
          </label>
          <Input
            id="concept-label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={60}
            placeholder="e.g. Mitochondria"
          />
        </div>
        <div>
          <label htmlFor="concept-desc" className="ui mb-1.5 block text-[0.8125rem] font-semibold text-text-2">
            Short description <span className="font-normal text-muted">(optional)</span>
          </label>
          <Textarea
            id="concept-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={300}
          />
        </div>
        <div className="flex items-center gap-2 border-t border-border pt-3">
          {onDelete && (
            <Button variant="danger" size="sm" onClick={onDelete}>
              Remove concept
            </Button>
          )}
          <button
            type="submit"
            className={buttonClass("primary", "md", label.trim() ? "btn-accent ml-auto" : "ml-auto")}
            disabled={!label.trim()}
          >
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}
