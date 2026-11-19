import { describe, expect, it } from "vitest";
import { runMock } from "@/lib/ai/mock";

const WATER = `Water Cycle
Evaporation: the sun heats water in oceans and lakes and turns it into water vapor that rises into the air.
Condensation: as water vapor rises it cools and changes into tiny droplets that form clouds.
Precipitation: when cloud droplets grow heavy they fall as rain, snow, sleet or hail.
Runoff: water that flows over the land surface into streams and rivers and returns to the ocean.
Infiltration: water soaks into the soil and becomes groundwater stored in underground aquifers.`;

describe("demo extract", () => {
  it("leads with the terms the notes define, not words said once", async () => {
    const out = await runMock("extract", { notes: WATER, title: "Water cycle" });
    const labels = out.maps.flatMap((m) => m.concepts.map((c) => c.label));
    for (const t of ["Evaporation", "Condensation", "Precipitation", "Runoff", "Infiltration"]) expect(labels).toContain(t);
    // One-off verbs used to become "ideas" of their own.
    for (const t of ["Heats", "Turns", "Cools", "Becomes"]) expect(labels).not.toContain(t);
    expect(labels.indexOf("Evaporation")).toBeLessThan(5);
  });
});
