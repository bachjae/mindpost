import { describe, expect, it } from "vitest";
import { subjectOf, whatIs } from "@/lib/ai/mock";

describe("subjectOf", () => {
  it("names a block after the words before its verb", () => {
    expect(subjectOf("The nucleus stores the cell's genetic material.")).toBe("The nucleus");
    expect(subjectOf("Chloroplasts carry out photosynthesis in plant cells.")).toBe("Chloroplasts");
    expect(subjectOf("Lysosomes contain digestive enzymes that break down waste.")).toBe("Lysosomes");
    expect(subjectOf("Active transport moves molecules against their gradient.")).toBe("Active transport");
    expect(subjectOf("The Golgi apparatus modifies, sorts and packages proteins.")).toBe("The Golgi apparatus");
  });
  it("falls back to the first words when no verb is near", () => {
    expect(subjectOf("Photosynthesis in green plants under bright light overall")).toBe("Photosynthesis in green");
  });
});

describe("whatIs", () => {
  it("asks about plurals with are", () => {
    expect(whatIs("Ribosomes")).toBe("What are");
    expect(whatIs("Osmosis")).toBe("What is");
    expect(whatIs("The cell membrane")).toBe("What is");
    expect(whatIs("Genetics")).toBe("What is");
  });
});

describe("tidyQuestion", () => {
  it("curls apostrophes and capitalises a curly-quoted meaning", async () => {
    const { tidyQuestion } = await import("@/lib/util");
    expect(tidyQuestion("Which term means “the organelle that makes the cell's ATP”?")).toBe("Which term means “The organelle that makes the cell’s ATP”?");
    expect(tidyQuestion("What's in a cell?")).toBe("What’s in a cell?");
  });
});
