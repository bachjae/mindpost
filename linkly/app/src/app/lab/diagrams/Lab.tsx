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

export const SAMPLES: Raw[] = [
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
  {
    kind: "compare",
    title: "Where US energy came from in 2023",
    caption: "Oil and natural gas still supplied about three quarters of the energy the US used.",
    items: [it("Petroleum", "About 38%: mostly cars, trucks and planes."), it("Natural gas", "About 36%: heating and power plants."), it("Renewables", "About 9%: wind, solar, hydro and biomass.")],
    visual: {
      type: "chart",
      style: "pie",
      marks: [
        { label: "Petroleum", detail: "About 38%, mostly for transport.", x: 0, y: 38 },
        { label: "Natural gas", detail: "About 36%, for heating, industry and power plants.", x: 0, y: 36 },
        { label: "Coal", detail: "About 9%, almost all burned for electricity.", x: 0, y: 9 },
        { label: "Nuclear", detail: "About 9%, all for electricity.", x: 0, y: 9 },
        { label: "Renewables", detail: "About 9%: biomass, wind, hydro and solar.", x: 0, y: 9 },
      ],
    },
  },
  {
    kind: "trend",
    title: "Hours studied and test scores",
    caption: "Each dot is a student. The line of best fit shows scores rising about 6 points per extra hour.",
    items: [it("Line of best fit", "ŷ = 52 + 6.1x, found by least squares."), it("Outlier", "A student who studied 7 hours but scored 61.")],
    visual: {
      type: "chart",
      style: "scatter",
      axes: ["Hours studied", "Test score (%)"],
      x: [0, 8],
      y: [40, 100],
      fns: [{ expr: "52 + 6.1x", label: "ŷ = 52 + 6.1x", detail: "Line of best fit (least squares); r ≈ 0.82." }],
      marks: [
        { label: "s1", detail: "", x: 0.5, y: 50 }, { label: "s2", detail: "", x: 1, y: 61 }, { label: "s3", detail: "", x: 1.5, y: 58 },
        { label: "s4", detail: "", x: 2, y: 66 }, { label: "s5", detail: "", x: 2.5, y: 64 }, { label: "s6", detail: "", x: 3, y: 72 },
        { label: "s7", detail: "", x: 3.5, y: 70 }, { label: "s8", detail: "", x: 4, y: 79 }, { label: "s9", detail: "", x: 4.5, y: 76 },
        { label: "s10", detail: "", x: 5, y: 84 }, { label: "s11", detail: "", x: 5.5, y: 85 }, { label: "s12", detail: "", x: 6, y: 90 },
        { label: "Outlier", detail: "Studied 7 hours but scored 61: far from the line, so it pulls r down.", x: 7, y: 61 },
      ],
    },
  },
  {
    kind: "formula",
    title: "The normal distribution",
    caption: "About 68% of values fall within one standard deviation of the mean, and 95% within two.",
    relation: "f(z) = e^(−z²/2) / √(2π)",
    items: [it("Mean", "The centre and peak, z = 0."), it("68% within 1σ", "Area between z = −1 and z = 1.")],
    visual: {
      type: "plot",
      x: [-3.5, 3.5],
      y: [0, 0.46],
      axes: ["z (standard deviations from the mean)", "Density"],
      fns: [{ expr: "exp(-x^2/2)/sqrt(2pi)", label: "Standard normal curve", detail: "Mean 0, standard deviation 1; the total area under it is 1." }],
      lines: [
        { kind: "area", through: ["Standard normal curve"], range: [-1, 1], label: "68% within 1σ", detail: "P(−1 < Z < 1) ≈ 0.683." },
      ],
      marks: [
        { label: "Mean (z = 0)", detail: "The peak: mean, median and mode are all here.", x: 0, y: 0.399 },
        { label: "z = 2", detail: "Only about 2.3% of values lie above this.", x: 2, y: 0.054 },
      ],
    },
  },
  {
    kind: "graph",
    title: "Dijkstra's shortest paths",
    caption: "Starting from A, Dijkstra's algorithm settles the closest unvisited node each step.",
    items: [it("A", "The start."), it("E", "Shortest path A → C → B → D → E, cost 11.")],
    visual: {
      type: "network",
      marks: [
        { label: "A", detail: "Start: distance 0.", x: 0, y: 0 },
        { label: "B", detail: "Shortest distance 5, via C.", x: 0, y: 0 },
        { label: "C", detail: "Shortest distance 2, directly.", x: 0, y: 0 },
        { label: "D", detail: "Shortest distance 8, via B.", x: 0, y: 0 },
        { label: "E", detail: "Shortest distance 11, via D.", x: 0, y: 0 },
        { label: "F", detail: "Shortest distance 9, via C.", x: 0, y: 0 },
      ],
      lines: [
        { kind: "edge", through: ["A", "B"], label: "7" },
        { kind: "edge", through: ["A", "C"], label: "2" },
        { kind: "edge", through: ["C", "B"], label: "3" },
        { kind: "edge", through: ["B", "D"], label: "3" },
        { kind: "edge", through: ["C", "F"], label: "7" },
        { kind: "edge", through: ["D", "E"], label: "3" },
        { kind: "edge", through: ["F", "E"], label: "4" },
        { kind: "edge", through: ["D", "F"], label: "2" },
      ],
    },
  },
  {
    kind: "hierarchy",
    title: "A binary search tree",
    caption: "Every left child is smaller than its parent and every right child larger, so search takes O(log n) on a balanced tree.",
    items: [it("50", "The root."), it("Leaves", "Nodes with no children.")],
    visual: {
      type: "network",
      style: "tree",
      marks: [
        { label: "50", detail: "The root: every search starts here.", x: 0, y: 0 },
        { label: "30", detail: "Left of 50: everything below it is less than 50.", x: 0, y: 0 },
        { label: "70", detail: "Right of 50: everything below it is greater than 50.", x: 0, y: 0 },
        { label: "20", detail: "A leaf.", x: 0, y: 0 },
        { label: "40", detail: "A leaf.", x: 0, y: 0 },
        { label: "60", detail: "A leaf.", x: 0, y: 0 },
        { label: "80", detail: "Has one child.", x: 0, y: 0 },
        { label: "90", detail: "A leaf; finding it takes 3 comparisons.", x: 0, y: 0 },
      ],
      lines: [
        { kind: "arrow", through: ["50", "30"] }, { kind: "arrow", through: ["50", "70"] },
        { kind: "arrow", through: ["30", "20"] }, { kind: "arrow", through: ["30", "40"] },
        { kind: "arrow", through: ["70", "60"] }, { kind: "arrow", through: ["70", "80"] },
        { kind: "arrow", through: ["80", "90"] },
      ],
    },
  },
  {
    kind: "cycle",
    title: "A Markov chain for the weather",
    caption: "Tomorrow's weather depends only on today's. Each arrow is a transition probability; each state's arrows sum to 1.",
    items: [it("Sunny", "Stays sunny with probability 0.7."), it("Stationary distribution", "In the long run: 47% sunny, 32% cloudy, 21% rainy.")],
    visual: {
      type: "network",
      marks: [
        { label: "Sunny", detail: "Long-run share ≈ 0.47.", x: 0, y: 0 },
        { label: "Cloudy", detail: "Long-run share ≈ 0.32.", x: 0, y: 0 },
        { label: "Rainy", detail: "Long-run share ≈ 0.21.", x: 0, y: 0 },
      ],
      lines: [
        { kind: "arrow", through: ["Sunny", "Sunny"], label: "0.7" },
        { kind: "arrow", through: ["Sunny", "Cloudy"], label: "0.2" },
        { kind: "arrow", through: ["Sunny", "Rainy"], label: "0.1" },
        { kind: "arrow", through: ["Cloudy", "Sunny"], label: "0.3" },
        { kind: "arrow", through: ["Cloudy", "Cloudy"], label: "0.4" },
        { kind: "arrow", through: ["Cloudy", "Rainy"], label: "0.3" },
        { kind: "arrow", through: ["Rainy", "Sunny"], label: "0.2" },
        { kind: "arrow", through: ["Rainy", "Cloudy"], label: "0.4" },
        { kind: "arrow", through: ["Rainy", "Rainy"], label: "0.4" },
      ],
    },
  },
  {
    kind: "process",
    title: "A feed-forward neural network",
    caption: "Each neuron takes a weighted sum of the layer before, adds a bias and applies an activation like ReLU.",
    items: [it("Input layer", "One neuron per feature."), it("Output layer", "Softmax turns scores into probabilities.")],
    visual: {
      type: "network",
      style: "layers",
      marks: [
        { label: "x₁", detail: "Input feature 1.", x: 0, y: 0, series: "Input layer" },
        { label: "x₂", detail: "Input feature 2.", x: 0, y: 0, series: "Input layer" },
        { label: "x₃", detail: "Input feature 3.", x: 0, y: 0, series: "Input layer" },
        { label: "h₁", detail: "ReLU(w·x + b).", x: 0, y: 0, series: "Hidden layer" },
        { label: "h₂", detail: "ReLU(w·x + b).", x: 0, y: 0, series: "Hidden layer" },
        { label: "h₃", detail: "ReLU(w·x + b).", x: 0, y: 0, series: "Hidden layer" },
        { label: "h₄", detail: "ReLU(w·x + b).", x: 0, y: 0, series: "Hidden layer" },
        { label: "ŷ₁", detail: "Probability of class 1 (softmax).", x: 0, y: 0, series: "Output layer" },
        { label: "ŷ₂", detail: "Probability of class 2 (softmax).", x: 0, y: 0, series: "Output layer" },
      ],
      lines: ["x₁", "x₂", "x₃"].flatMap((a) => ["h₁", "h₂", "h₃", "h₄"].map((b) => ({ kind: "arrow" as const, through: [a, b] }))).concat(["h₁", "h₂", "h₃", "h₄"].flatMap((a) => ["ŷ₁", "ŷ₂"].map((b) => ({ kind: "arrow" as const, through: [a, b] })))),
    },
  },
  {
    kind: "process",
    title: "Charging a capacitor (RC circuit)",
    caption: "Close the switch and current flows until the capacitor reaches the battery's voltage; τ = RC sets how fast.",
    items: [it("Time constant", "τ = RC = 10 kΩ × 100 µF = 1 s.")],
    visual: {
      type: "circuit",
      marks: [
        { label: "a", detail: "", x: 0, y: 0 },
        { label: "b", detail: "", x: 0, y: 2 },
        { label: "c", detail: "", x: 2, y: 2 },
        { label: "d", detail: "", x: 4, y: 2 },
        { label: "e", detail: "", x: 4, y: 0 },
      ],
      lines: [
        { kind: "battery", through: ["a", "b"], label: "9 V", detail: "Pushes charge round the circuit." },
        { kind: "switch", through: ["b", "c"], label: "Switch", detail: "Closing it starts the charging." },
        { kind: "resistor", through: ["c", "d"], label: "R = 10 kΩ", detail: "Limits the current: at the start I = 9 V / 10 kΩ = 0.9 mA." },
        { kind: "capacitor", through: ["d", "e"], label: "C = 100 µF", detail: "Charges to 63% of 9 V after one time constant, τ = RC = 1 s." },
        { kind: "wire", through: ["e", "a"] },
      ],
    },
  },
  {
    kind: "hierarchy",
    title: "Caffeine",
    caption: "Caffeine is a purine, two fused rings with four nitrogens, like the bases in DNA.",
    items: [it("Purine rings", "A six-membered ring fused to a five-membered ring.")],
    visual: { type: "molecule", formula: "Cn1cnc2c1c(=O)n(C)c(=O)n2C" },
  },
  {
    kind: "hierarchy",
    title: "Aspirin",
    caption: "Aspirin (acetylsalicylic acid) is salicylic acid with its OH turned into an ester.",
    items: [it("Ester", "Made from salicylic acid and acetic anhydride.")],
    visual: {
      type: "molecule",
      formula: "CC(=O)Oc1ccccc1C(=O)O",
      marks: [
        { label: "Ester", detail: "The acetyl group: it blocks the COX enzyme by attaching to it.", x: 4, y: 0 },
        { label: "Carboxylic acid", detail: "Makes aspirin a weak acid (pKa ≈ 3.5).", x: 11, y: 0 },
        { label: "Benzene ring", detail: "The flat aromatic core.", x: 7, y: 0 },
      ],
    },
  },
  {
    kind: "hierarchy",
    title: "An oxygen atom",
    caption: "Oxygen has 8 electrons: 2 in the first shell and 6 in the second, so it needs 2 more to fill it.",
    items: [it("Nucleus", "8 protons and 8 neutrons.")],
    visual: { type: "atom", formula: "O" },
  },
  {
    kind: "compare",
    title: "A dihybrid cross in peas",
    caption: "Two traits sort independently, giving Mendel's 9 : 3 : 3 : 1 ratio.",
    items: [it("Yellow, round", "Dominant for both traits: 9 of 16.")],
    visual: {
      type: "punnett",
      formula: "YyRr x YyRr",
      marks: [
        { label: "Yellow", detail: "Dominant seed colour (Y).", x: 0, y: 0 },
        { label: "Green", detail: "Recessive seed colour (yy).", x: 0, y: 0 },
        { label: "Round", detail: "Dominant seed shape (R).", x: 0, y: 0 },
        { label: "Wrinkled", detail: "Recessive seed shape (rr).", x: 0, y: 0 },
      ],
    },
  },
  {
    kind: "formula",
    title: "A slope field for dy/dx = x − y",
    caption: "Each dash shows the slope a solution must have at that point; solutions follow the dashes.",
    relation: "dy/dx = x − y",
    items: [it("Solution through (0, 1)", "y = x − 1 + 2e^(−x).")],
    visual: {
      type: "plot",
      formula: "dy/dx = x - y",
      x: [-3, 3],
      y: [-3, 3],
      fns: [
        { expr: "x - 1 + 2exp(-x)", label: "Solution through (0, 1)", detail: "y = x − 1 + 2e^(−x): it settles onto y = x − 1." },
        { expr: "x - 1", label: "y = x − 1", detail: "The straight-line solution every other one approaches." },
      ],
      marks: [{ label: "(0, 1)", detail: "The starting value, y(0) = 1.", x: 0, y: 1 }],
    },
  },
  {
    kind: "formula",
    title: "Forces on a block on a slope",
    caption: "Weight pulls straight down; the slope pushes back at right angles and friction acts up the slope.",
    relation: "mg sin θ = f (when the block doesn't slide)",
    items: [it("Weight", "mg, straight down.")],
    visual: {
      type: "geometry",
      marks: [
        { label: "A", detail: "", x: 0, y: 0 },
        { label: "B", detail: "", x: 8, y: 0 },
        { label: "C", detail: "", x: 8, y: 4.6 },
        { label: "g", detail: "", x: 4.036, y: 3.013 },
        { label: "w", detail: "", x: 4.036, y: 0.55 },
        { label: "n", detail: "", x: 3.039, y: 4.747 },
        { label: "f", detail: "", x: 5.25, y: 3.71 },
      ],
      lines: [
        { kind: "polygon", through: ["A", "B", "C"] },
        { kind: "polygon", through: [], points: [3.815, 2.193, 4.855, 2.792, 4.257, 3.832, 3.217, 3.234], label: "Block", detail: "The block resting on the slope; every force acts at its centre." },
        { kind: "angle", through: ["B", "A", "C"], label: "θ", detail: "The angle of the slope, 30° here." },
        { kind: "vector", through: ["g", "w"], label: "Weight mg", detail: "Gravity, straight down. Split it: mg sin θ along the slope, mg cos θ into it." },
        { kind: "vector", through: ["g", "n"], label: "Normal force", detail: "The slope pushing back at right angles: n = mg cos θ." },
        { kind: "vector", through: ["g", "f"], label: "Friction", detail: "Up the slope, against the sliding: f ≤ μn." },
      ],
    },
  },
  {
    kind: "process",
    title: "How a nephron makes urine",
    caption: "Filter everything small, then take back what the body needs.",
    items: [
      it("Glomerulus", "High pressure forces water, salts, glucose and urea into the capsule."),
      it("Bowman's capsule", "Collects the filtrate."),
      it("Proximal convoluted tubule", "Reabsorbs all glucose by active transport."),
      it("Loop of Henle", "Sets up a salt gradient in the medulla."),
      it("Collecting duct", "ADH adds aquaporins so more water is reabsorbed."),
    ],
    visual: { type: "plate", plate: "nephron" },
  },
  {
    kind: "process",
    title: "Meiosis",
    caption: "One diploid cell becomes four haploid gametes, each genetically different.",
    items: [
      it("Homologous pairs", "Line up together in prophase I."),
      it("Crossing over", "Swaps alleles between partners at chiasmata."),
      it("Meiosis I", "Separates the homologous pairs."),
      it("Meiosis II", "Separates sister chromatids."),
      it("Haploid gametes", "Four cells with n chromosomes."),
    ],
    visual: { type: "plate", plate: "meiosis" },
  },
  {
    kind: "hierarchy",
    title: "Structure of a T4 bacteriophage",
    caption: "A virus that infects bacteria by injecting its DNA.",
    items: [
      it("Capsid head", "Icosahedral protein coat around the DNA."),
      it("Tail sheath", "Contracts to push the tube through the cell wall."),
      it("Baseplate", "Lands on the cell surface."),
      it("Tail fibres", "Bind receptors on E. coli."),
    ],
    visual: { type: "plate", plate: "phage" },
  },
  {
    kind: "hierarchy",
    title: "Absorption in the small intestine",
    caption: "Villi and microvilli give the ileum a surface the size of a tennis court.",
    items: [
      it("Villus", "Finger-like fold."),
      it("Microvilli", "Brush border on each cell."),
      it("Epithelial cells", "One cell thick, so diffusion is fast."),
      it("Capillary network", "Takes glucose and amino acids to the liver."),
      it("Lacteal", "Absorbs fatty acids and glycerol."),
    ],
    visual: { type: "plate", plate: "villi" },
  },
  {
    kind: "process",
    title: "The visual pathway",
    caption: "Each half of the brain sees the opposite half of the visual field.",
    items: [
      it("Retina", "Rods and cones fire ganglion cells."),
      it("Optic nerve", "Leaves each eye."),
      it("Optic chiasm", "Nasal fibres cross over."),
      it("Lateral geniculate nucleus", "Thalamic relay."),
      it("Primary visual cortex", "V1, in the occipital lobe."),
    ],
    visual: { type: "plate", plate: "optic-pathway" },
  },
  {
    kind: "process",
    title: "Translation",
    caption: "Ribosomes read mRNA codons and build a polypeptide.",
    items: [
      it("mRNA", "Carries the code from the nucleus."),
      it("Codon", "Three bases, one amino acid."),
      it("Anticodon", "Pairs with the codon."),
      it("tRNA", "Delivers the amino acid."),
      it("Polypeptide chain", "Grows by peptide bonds."),
    ],
    visual: { type: "plate", plate: "translation" },
  },
  {
    kind: "process",
    title: "Excitation-contraction coupling",
    caption: "An action potential becomes a contraction through calcium.",
    items: [
      it("Sarcolemma", "The action potential spreads along it."),
      it("T-tubule", "Carries it into the fibre."),
      it("Sarcoplasmic reticulum", "Releases Ca2+ onto the filaments."),
      it("Myofibril", "Actin and myosin slide past each other."),
      it("Mitochondria", "Supply ATP for the cross-bridge cycle."),
    ],
    visual: { type: "plate", plate: "muscle-fibre" },
  },
  {
    kind: "hierarchy",
    title: "The liver lobule",
    caption: "Blood flows from the portal triad to the central vein; bile flows the other way.",
    items: [
      it("Hepatic portal vein", "Nutrient-rich blood from the gut."),
      it("Hepatic artery", "Oxygen-rich blood."),
      it("Sinusoid", "Mixed blood runs past the hepatocytes."),
      it("Hepatocytes", "Store glycogen and make bile."),
      it("Bile canaliculus", "Carries bile toward the bile duct."),
      it("Central vein", "Drains to the hepatic vein."),
    ],
    visual: { type: "plate", plate: "liver-lobule" },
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
