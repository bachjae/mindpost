// Connections are drawn in ink. What kind they are shows in the line itself, not in a color.
import type { LinkType } from "./types";

export const LINK_LINES = {
  cause: { name: "Cause", dash: "", types: ["causes", "leads_to", "produces", "requires"] as LinkType[] },
  structure: { name: "Structure", dash: "", types: ["is_part_of", "is_a", "example_of"] as LinkType[] },
  trend: { name: "Trend", dash: "", types: ["increases", "decreases"] as LinkType[] },
  relation: { name: "Relation", dash: "2 5", types: ["similar_to", "opposite_of", "used_for"] as LinkType[] },
};

export function linkLine(type: LinkType) {
  const l = Object.values(LINK_LINES).find((x) => x.types.includes(type)) ?? LINK_LINES.cause;
  return { ...l, color: "var(--ink)" };
}
