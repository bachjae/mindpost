"use client";
// Sample topics drawn by the real DiagramView, inside the same card the Diagrams tab uses.
import { useEffect, useState } from "react";
import { DiagramView } from "@/components/learn/DiagramView";
import type { Diagram } from "@/lib/types";
import { cn } from "@/lib/util";

type Raw = Omit<Partial<Diagram>, "items"> & { kind: Diagram["kind"]; title: string; items: Partial<Diagram["items"][number]>[] };

const it = (label: string, detail: string, more: Partial<Diagram["items"][number]> = {}) => ({ label, detail, ...more });

const SAMPLES: Raw[] = [
  {
    kind: "cause_effect",
    title: "Water cycle",
    caption: "Heat lifts water into the air; cooling brings it back down.",
    items: [
      it("Sun", "Heats the water at the surface."),
      it("Evaporation", "Liquid water turns into vapour and rises."),
      it("Transpiration", "Plants release water vapour from their leaves."),
      it("Condensation", "Vapour cools and turns into droplets."),
      it("Clouds", "Droplets gather into clouds."),
      it("Precipitation", "Water falls as rain or snow."),
      it("Runoff", "Water flows over land into rivers."),
      it("Infiltration", "Water soaks into the ground."),
      it("Groundwater", "Water stored underground."),
      it("Ocean", "Where most of the water is."),
    ],
    edges: [
      { from: "Sun", to: "Evaporation", label: "drives", why: "Heat gives water the energy to become vapour." },
      { from: "Evaporation", to: "Condensation", label: "leads to", why: "Rising vapour cools." },
      { from: "Transpiration", to: "Condensation", label: "adds to", why: "" },
      { from: "Condensation", to: "Clouds", label: "forms", why: "" },
      { from: "Clouds", to: "Precipitation", label: "release", why: "" },
      { from: "Precipitation", to: "Runoff", label: "becomes", why: "" },
      { from: "Precipitation", to: "Infiltration", label: "becomes", why: "" },
      { from: "Infiltration", to: "Groundwater", label: "fills", why: "" },
      { from: "Runoff", to: "Ocean", label: "returns to", why: "" },
    ],
  },
  {
    kind: "cycle",
    title: "The water cycle, as a loop",
    caption: "The same water goes round and round.",
    items: [
      it("Evaporation", "Liquid water turns into vapour."),
      it("Condensation", "Vapour cools into droplets."),
      it("Precipitation", "Water falls as rain or snow."),
      it("Collection", "Water gathers in oceans, lakes and rivers."),
    ],
  },
  {
    kind: "process",
    title: "How photosynthesis works",
    caption: "Light energy is stored as sugar, in five steps.",
    items: [
      it("Light absorbed", "Chlorophyll captures sunlight."),
      it("Water split", "Water molecules break apart, releasing oxygen."),
      it("ATP made", "The cell stores the light's energy."),
      it("Carbon dioxide fixed", "CO₂ from the air is taken into the cycle."),
      it("Glucose built", "Sugar is assembled and stored."),
    ],
  },
  {
    kind: "hierarchy",
    title: "Parts of a cell",
    caption: "A cell is built from smaller parts, each with a job.",
    items: [
      it("Cell", "The smallest unit of life."),
      it("Nucleus", "Holds the DNA.", { parent: "Cell" }),
      it("Cytoplasm", "Jelly that fills the cell.", { parent: "Cell" }),
      it("Cell membrane", "Controls what goes in and out.", { parent: "Cell" }),
      it("DNA", "The instructions for the cell.", { parent: "Nucleus" }),
      it("Mitochondria", "Release energy from food.", { parent: "Cytoplasm" }),
      it("Ribosomes", "Build proteins.", { parent: "Cytoplasm" }),
    ],
  },
  {
    kind: "compare",
    title: "Mitosis and meiosis",
    caption: "Both divide a cell, for different reasons.",
    sides: { left: "Mitosis", right: "Meiosis" },
    items: [
      it("Two cells", "Ends with two identical cells.", { side: "left" }),
      it("Growth and repair", "Used to grow and heal.", { side: "left" }),
      it("Four cells", "Ends with four different cells.", { side: "right" }),
      it("Sex cells", "Makes eggs and sperm.", { side: "right" }),
      it("DNA copied", "DNA is copied first.", { side: "both" }),
      it("Cell divides", "The cell splits.", { side: "both" }),
    ],
  },
  {
    kind: "timeline",
    title: "Theory of the cell",
    caption: "How the idea of the cell grew over two centuries.",
    items: [
      it("Hooke sees cells", "Names cells in cork.", { when: "1665" }),
      it("Leeuwenhoek", "Sees living microbes.", { when: "1674" }),
      it("Schleiden", "All plants are made of cells.", { when: "1838" }),
      it("Schwann", "All animals are made of cells.", { when: "1839" }),
      it("Virchow", "Cells come from cells.", { when: "1855" }),
    ],
  },
];

function fill(r: Raw): Diagram {
  return {
    caption: "",
    edges: [],
    sides: { left: "", right: "" },
    relation: "",
    axes: { x: "", y: "" },
    trends: [],
    curves: [],
    ...r,
    items: r.items.map((i) => ({ label: "", detail: "", icon: "", parent: "", side: "both", when: "", value: "", row: 0, col: 0, ...i })),
  } as Diagram;
}

export function Lab() {
  const [only, setOnly] = useState<number | null>(null);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const k = q.get("k");
    if (k !== null) setOnly(Number(k));
    setDark(q.get("theme") === "dark");
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  const list = SAMPLES.map(fill);
  return (
    <div className="plain min-h-dvh bg-bg px-3 py-6 sm:px-8">
      <div className="mx-auto max-w-[56rem] space-y-6">
        {list.map((d, i) =>
          only !== null && only !== i ? null : (
            <section key={i} className={cn("lens page rounded-[1.75rem] p-4 sm:p-5")} data-hue={i % 6}>
              <DiagramView
                diagram={d}
                titled={false}
                heading={
                  <div>
                    <h2 className="serif text-[1.375rem] leading-tight">{d.title}</h2>
                    <p className="text-[0.875rem] text-text-2">Sample {i}</p>
                  </div>
                }
              />
            </section>
          ),
        )}
      </div>
    </div>
  );
}
