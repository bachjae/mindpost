import { Glyph } from "@/components/art/glyphs";
import { glyphFor, tintFor } from "@/lib/art/match";
import { cn } from "@/lib/util";

/** The drawing for one idea. */
export function IdeaIcon({ item, className }: { item: { label: string; detail?: string; icon?: string }; className?: string }) {
  return <Glyph name={glyphFor(item.label, item.detail, item.icon) || "?"} label={item.label} tint={tintFor(item.label)} className={cn("shrink-0", className)} />;
}
