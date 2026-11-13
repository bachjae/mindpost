import { describe, expect, it } from "vitest";
import { applyVocab, buildVocab, polish, tidy } from "@/lib/voice/clean";

const NOTES = `Photosynthesis is how plants make food. Chlorophyll absorbs sunlight. Carbon dioxide enters through stomata.
Glucose is a sugar. Water is split, so oxygen is released.`;
const vocab = buildVocab(["Photosynthesis", "Chlorophyll", "Carbon dioxide", "Stomata", "Glucose", "Oxygen", "Sunlight"], NOTES);

describe("tidy", () => {
  it("drops sounds, fillers and stuttered repeats, and capitalises", () => {
    expect(tidy("[BLANK_AUDIO] um so the the leaf uh absorbs light. it makes sugar")).toBe("So the leaf absorbs light. It makes sugar");
  });
  it("leaves real words that look like fillers alone", () => {
    expect(tidy("the drum and the hum")).toBe("The drum and the hum");
  });
  it("returns empty text for silence", () => {
    expect(tidy("[BLANK_AUDIO] (coughs)")).toBe("");
  });
});

describe("notebook word hints", () => {
  it("snaps misheard terms to the notes", () => {
    expect(applyVocab("the chlorofil absorbs light", vocab)).toBe("the chlorophyll absorbs light");
    expect(applyVocab("Fotosynthesis needs light", vocab)).toBe("Fotosynthesis needs light"); // first letter differs: too risky
    expect(applyVocab("photosinthesis needs light", vocab)).toBe("photosynthesis needs light");
    expect(applyVocab("Photosinthesis needs light", vocab)).toBe("Photosynthesis needs light");
    expect(applyVocab("gas goes in through the stomatta.", vocab)).toBe("gas goes in through the stomata.");
  });
  it("joins split words into one term", () => {
    expect(applyVocab("the chloro fill in the leaf", vocab)).toBe("the chlorophyll in the leaf");
    expect(applyVocab("carbon die oxide enters", vocab)).toBe("carbon dioxide enters");
    expect(polish("um carbon die oxide enters the leaf", vocab)).toBe("Carbon dioxide enters the leaf");
    expect(applyVocab("it makes a tea p", buildVocab(["ATP"], "ATP is energy"))).toBe("it makes a tea p");
  });
  it("never swallows the next word or changes ordinary words", () => {
    expect(applyVocab("glucose so the plant grows", vocab)).toBe("glucose so the plant grows");
    expect(applyVocab("carbon dioxide is used", vocab)).toBe("carbon dioxide is used");
    expect(applyVocab("it is close to the window", vocab)).toBe("it is close to the window");
    expect(applyVocab("the stories were sunny", vocab)).toBe("the stories were sunny");
  });
  it("does nothing without a vocabulary", () => {
    expect(polish("um chlorofil", null)).toBe("Chlorofil");
  });
});
