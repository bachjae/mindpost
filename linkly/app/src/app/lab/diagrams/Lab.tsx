"use client";
// Sample topics drawn by the real DiagramView, inside the same card the Diagrams tab uses.
import { useEffect } from "react";
import { DiagramView } from "@/components/learn/DiagramView";
import type { z } from "zod";
import { VisualZ } from "@/lib/ai/schemas";
import type { Diagram } from "@/lib/types";
import { cn } from "@/lib/util";

type Raw = Omit<Partial<Diagram>, "items" | "visual"> & { kind: Diagram["kind"]; title: string; items: Partial<Diagram["items"][number]>[]; visual?: z.input<typeof VisualZ> };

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
  {
    kind: "hierarchy",
    title: "Organs of the human body",
    caption: "Each organ does one main job, and they work together.",
    items: [
      it("Body", "The whole organism."),
      it("Brain", "Controls the body.", { parent: "Body" }),
      it("Heart", "Pumps blood.", { parent: "Body" }),
      it("Lungs", "Exchange gases.", { parent: "Body" }),
      it("Liver", "Cleans the blood.", { parent: "Body" }),
      it("Stomach", "Digests food.", { parent: "Body" }),
      it("Kidneys", "Filter the blood.", { parent: "Body" }),
    ],
  },
  {
    kind: "process",
    title: "Blood through the heart",
    caption: "Blood passes through the heart twice: once to the lungs, once to the body.",
    items: [
      it("Vena cava", "Brings used blood back from the body."),
      it("Right atrium", "Collects it."),
      it("Right ventricle", "Pumps it to the lungs."),
      it("Pulmonary artery", "Carries it to the lungs."),
      it("Pulmonary veins", "Bring fresh blood back."),
      it("Left atrium", "Collects it."),
      it("Left ventricle", "Pumps it hard to the body."),
      it("Aorta", "Carries it out to the body."),
    ],
  },
  {
    kind: "hierarchy",
    title: "Plant cell",
    caption: "A plant cell has everything an animal cell has, plus a wall, chloroplasts and a big vacuole.",
    items: [
      it("Plant cell", "The unit of a plant."),
      it("Cell wall", "Cellulose layer that keeps the shape.", { parent: "Plant cell" }),
      it("Chloroplast", "Makes sugar from light.", { parent: "Plant cell" }),
      it("Vacuole", "Cell sap that keeps the cell firm.", { parent: "Plant cell" }),
      it("Nucleus", "Holds the DNA.", { parent: "Plant cell" }),
    ],
  },
  {
    kind: "graph",
    title: "Derivatives and tangent lines",
    caption: "The derivative is the slope of the curve: zero at the turning points, and the slope of the tangent everywhere else.",
    items: [
      it("f(x) = x³ − 3x", "The curve being studied."),
      it("f′(x) = 3x² − 3", "Its derivative: the slope of f at each x."),
      it("Tangent at x = 2", "Touches the curve at (2, 2) with slope f′(2) = 9."),
      it("Local maximum", "At x = −1 the slope is zero and the curve turns down."),
      it("Local minimum", "At x = 1 the slope is zero and the curve turns up."),
    ],
    axes: { x: "x", y: "y" },
    curves: [{ name: "f(x)", shape: "peak", why: "" }],
    visual: {
      type: "plot",
      x: [-3, 3.2],
      y: [-6, 8],
      fns: [
        { expr: "x^3 - 3x", label: "f(x) = x³ − 3x", detail: "The curve being studied." },
        { expr: "3x^2 - 3", label: "f′(x) = 3x² − 3", detail: "Its derivative: the slope of f at each x. It is zero where f turns." },
        { expr: "9x - 16", label: "Tangent at x = 2", detail: "y = 9x − 16 touches f at (2, 2) with slope f′(2) = 9." },
      ],
      marks: [
        { label: "Local maximum", detail: "(−1, 2): the slope is zero and the curve turns down.", x: -1, y: 2 },
        { label: "Local minimum", detail: "(1, −2): the slope is zero and the curve turns up.", x: 1, y: -2 },
        { label: "Point of tangency", detail: "(2, 2): where the tangent touches the curve.", x: 2, y: 2 },
      ],
    },
  },
  {
    kind: "formula",
    title: "Sine and cosine on the unit circle",
    caption: "On a circle of radius 1, the point at angle θ is (cos θ, sin θ).",
    relation: "sin²θ + cos²θ = 1",
    items: [it("θ", "The angle from the positive x axis.", { value: "θ" }), it("sin θ", "The height of the point.", { value: "sin θ" }), it("cos θ", "How far across the point is.", { value: "cos θ" })],
    visual: {
      type: "geometry",
      marks: [
        { label: "O", detail: "The centre of the circle, at (0, 0).", x: 0, y: 0 },
        { label: "P (cos θ, sin θ)", detail: "The point on the circle at angle θ.", x: 0.643, y: 0.766 },
        { label: "Q", detail: "Straight below P on the x axis.", x: 0.643, y: 0 },
        { label: "A (1, 0)", detail: "Where the angle is measured from.", x: 1, y: 0 },
      ],
      lines: [
        { kind: "circle", through: ["O"], range: [1] },
        { kind: "line", through: ["O", "A (1, 0)"] },
        { kind: "polygon", through: ["O", "Q", "P (cos θ, sin θ)"] },
        { kind: "segment", through: ["O", "P (cos θ, sin θ)"], label: "1" },
        { kind: "segment", through: ["Q", "P (cos θ, sin θ)"], label: "sin θ", detail: "The height of P: the side opposite θ." },
        { kind: "segment", through: ["O", "Q"], label: "cos θ", detail: "How far across P is: the side next to θ." },
        { kind: "angle", through: ["A (1, 0)", "O", "P (cos θ, sin θ)"], label: "θ", detail: "The angle, measured anticlockwise from the x axis." },
        { kind: "right_angle", through: ["O", "Q", "P (cos θ, sin θ)"] },
      ],
    },
  },
  {
    kind: "timeline",
    title: "The Silk Road",
    caption: "For 1,500 years, trade routes linked China to the Mediterranean, carrying silk west and silver, glass and ideas east.",
    items: [
      it("Chang'an", "The Han capital, where the road began.", { when: "130 BC" }),
      it("Dunhuang", "The gateway oasis into the desert.", { when: "111 BC" }),
      it("Kashgar", "Where routes met before the Pamir mountains.", { when: "100 BC" }),
      it("Samarkand", "A great Sogdian trading city.", { when: "AD 500" }),
      it("Baghdad", "The Abbasid capital, centre of learning.", { when: "AD 762" }),
      it("Constantinople", "Where silk reached Europe.", { when: "AD 552" }),
    ],
    visual: {
      type: "map",
      region: "",
      marks: [
        { label: "Chang'an", detail: "The Han capital, where the road began.", x: 108.9, y: 34.3, when: "130 BC" },
        { label: "Dunhuang", detail: "The gateway oasis into the Taklamakan desert.", x: 94.7, y: 40.1 },
        { label: "Kashgar", detail: "Where the northern and southern routes met before the Pamirs.", x: 75.99, y: 39.47 },
        { label: "Samarkand", detail: "A great Sogdian trading city.", x: 66.97, y: 39.65 },
        { label: "Merv", detail: "An oasis city of the Persian empires.", x: 62.19, y: 37.66 },
        { label: "Baghdad", detail: "The Abbasid capital from AD 762, a centre of learning.", x: 44.36, y: 33.31 },
        { label: "Antioch", detail: "A Roman city near the Mediterranean coast.", x: 36.16, y: 36.2 },
        { label: "Constantinople", detail: "Where silk reached Europe; silkworms were smuggled here in AD 552.", x: 28.98, y: 41.01 },
      ],
      lines: [{ kind: "route", through: ["Chang'an", "Dunhuang", "Kashgar", "Samarkand", "Merv", "Baghdad", "Antioch", "Constantinople"], label: "Silk Road", detail: "A chain of routes, not one road: goods changed hands many times along it." }],
      areas: [{ name: "China", detail: "Han China, where silk was made; its making was kept secret for centuries." }],
    },
  },
  {
    kind: "process",
    title: "How a neuron sends a signal",
    caption: "A signal arrives at the dendrites, is added up in the cell body, and travels down the axon as an action potential to the next cell.",
    items: [
      it("Dendrites", "Receive neurotransmitter from other neurons and turn it into small voltage changes."),
      it("Cell body", "Adds up the incoming signals; if the total passes threshold, a signal fires."),
      it("Axon hillock", "Where the action potential starts, at about -55 mV."),
      it("Myelin sheath", "Insulates the axon so the signal jumps between nodes, up to 120 m/s."),
      it("Node of Ranvier", "Gaps in the myelin where sodium channels open and the signal is renewed."),
      it("Axon terminals", "Release neurotransmitter across the synapse onto the next cell."),
    ],
    visual: { type: "plate", plate: "neuron" },
  },
  {
    kind: "hierarchy",
    title: "The structure of DNA",
    caption: "DNA is two strands twisted into a double helix, held together by pairs of bases.",
    items: [
      it("Double helix", "Two antiparallel strands wound around each other."),
      it("Sugar-phosphate backbone", "Alternating deoxyribose and phosphate form each strand's spine.", { parent: "Double helix" }),
      it("Base pairs", "A pairs with T by two hydrogen bonds; G pairs with C by three.", { parent: "Double helix" }),
      it("Hydrogen bonds", "Weak bonds that let the strands unzip for copying.", { parent: "Base pairs" }),
    ],
    visual: { type: "plate", plate: "dna" },
  },
  {
    kind: "process",
    title: "How the flu virus infects a cell",
    caption: "Haemagglutinin lets the virus in; neuraminidase lets the new copies out.",
    items: [
      it("Haemagglutinin", "Binds sialic acid on the host cell so the virus is taken in."),
      it("RNA genome", "Eight RNA segments are copied in the nucleus to make new viruses."),
      it("Matrix protein", "Gathers the new parts under the cell membrane."),
      it("Envelope", "The new virus buds out wrapped in the host's membrane."),
      it("Neuraminidase", "Cuts the new virus free so it can spread."),
    ],
    visual: { type: "plate", plate: "virus" },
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
    visual: r.visual ? VisualZ.parse(r.visual) : undefined,
    items: r.items.map((i) => ({ label: "", detail: "", icon: "", parent: "", side: "both", when: "", value: "", row: 0, col: 0, ...i })),
  } as Diagram;
}

export function Lab({ only, dark, view }: { only: number | null; dark: boolean; view: "picture" | "diagram" }) {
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
                diagramNonce={view === "diagram" ? 1 : 0}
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
