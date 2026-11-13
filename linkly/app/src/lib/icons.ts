// The drawings used inside diagrams: a fixed set of line icons the AI (or a keyword match) picks from.
// Names are stable ids stored with a diagram; the component map lives in components/learn/icons.tsx.

/** id -> words that suggest it. Order matters: earlier entries win ties. */
export const ICON_WORDS: Record<string, string[]> = {
  sun: ["sun", "sunlight", "solar", "light", "daylight", "radiation"],
  droplets: ["water", "h2o", "liquid", "rain", "moisture", "fluid", "transpiration", "infiltration", "groundwater"],
  leaf: ["leaf", "plant", "chlorophyll", "chloroplast", "photosynthesis", "vegetation"],
  wind: ["air", "wind", "oxygen", "gas", "carbon dioxide", "co2", "atmosphere", "vapor", "vapour", "evaporation", "breath", "respiration"],
  cloud: ["cloud", "condensation", "fog"],
  "cloud-rain": ["precipitation", "rainfall", "storm", "snow", "hail"],
  snowflake: ["ice", "freeze", "frozen", "glacier", "cold", "sublimation"],
  waves: ["ocean", "sea", "wave", "river", "runoff", "stream", "lake", "flow", "current"],
  flame: ["heat", "fire", "burn", "combustion", "thermal", "hot"],
  thermometer: ["temperature", "degrees", "fever", "climate"],
  zap: ["energy", "electric", "electricity", "charge", "atp", "power", "voltage", "ionization"],
  atom: ["atom", "atomic", "electron", "nucleus", "proton", "neutron", "nuclear", "ion", "particle", "element", "electronegativity"],
  magnet: ["attract", "attraction", "force", "pull", "magnet", "gravity", "affinity"],
  shield: ["shield", "shielding", "protect", "defense", "defence", "immune", "immunity", "barrier", "security"],
  layers: ["layer", "shell", "level", "tier", "strata", "membrane"],
  "grid-3x3": ["table", "periodic", "matrix", "grid", "period", "group"],
  ruler: ["radius", "size", "length", "measure", "distance", "width", "scale"],
  "flask-conical": ["chemical", "reaction", "acid", "base", "solution", "compound", "molecule", "reagent", "catalyst"],
  "test-tube": ["experiment", "sample", "test", "lab", "assay"],
  candy: ["glucose", "sugar", "carbohydrate", "starch", "sweet"],
  dna: ["dna", "gene", "genetic", "rna", "chromosome", "heredity", "mutation", "protein"],
  microscope: ["cell", "bacteria", "microbe", "organelle", "tissue", "virus", "mitochondria"],
  "heart-pulse": ["heart", "blood", "pulse", "cardiac", "circulation", "artery"],
  brain: ["brain", "memory", "neuron", "cognitive", "psychology", "mind", "learning", "nervous", "thought"],
  bone: ["bone", "skeleton", "muscle", "joint"],
  pill: ["drug", "medicine", "dose", "treatment", "antibiotic", "hormone", "enzyme"],
  eye: ["eye", "vision", "observe", "observation", "perception", "see"],
  sprout: ["growth", "seed", "germination", "develop", "sprout", "root"],
  trees: ["forest", "ecosystem", "habitat", "biome", "environment", "nature"],
  bug: ["insect", "pest", "parasite", "bug"],
  fish: ["fish", "marine", "aquatic"],
  bird: ["bird", "species", "animal", "predator", "prey"],
  apple: ["food", "nutrient", "diet", "fruit", "nutrition"],
  wheat: ["agriculture", "crop", "farm", "harvest", "grain"],
  mountain: ["rock", "mountain", "geology", "mineral", "erosion", "sediment", "soil", "land", "aquifer"],
  globe: ["earth", "world", "global", "planet", "international", "country"],
  orbit: ["orbit", "cycle", "revolution", "rotation"],
  telescope: ["space", "star", "galaxy", "astronomy", "universe"],
  rocket: ["launch", "rocket", "velocity", "acceleration", "motion", "speed"],
  gauge: ["pressure", "rate", "speed", "level", "intensity"],
  battery: ["store", "storage", "stored", "reserve", "capacity"],
  activity: ["signal", "response", "frequency", "wave", "rhythm"],
  scale: ["balance", "equity", "equal", "equation", "justice", "fair", "law", "equilibrium"],
  coins: ["money", "cash", "revenue", "income", "profit", "price", "cost", "payment", "capital"],
  banknote: ["asset", "assets", "currency", "dollar", "wage", "salary"],
  receipt: ["expense", "expenses", "transaction", "invoice", "bill", "debit", "credit", "entry"],
  wallet: ["budget", "spending", "owner", "drawing", "withdrawal"],
  "piggy-bank": ["saving", "savings", "investment", "retained"],
  landmark: ["bank", "liability", "liabilities", "debt", "loan", "government", "institution", "state"],
  "building-2": ["company", "firm", "business", "corporation", "organization", "market"],
  factory: ["production", "industry", "manufacture", "supply", "output"],
  truck: ["transport", "delivery", "distribution", "logistics", "trade"],
  ship: ["ship", "export", "import", "naval", "colony", "voyage"],
  handshake: ["agreement", "deal", "contract", "alliance", "cooperation", "treaty"],
  "trending-up": ["increase", "increases", "rise", "growth", "inflation", "demand", "more", "higher"],
  "trending-down": ["decrease", "decreases", "fall", "decline", "recession", "less", "lower", "loss"],
  percent: ["percent", "ratio", "interest", "tax", "probability", "proportion"],
  calculator: ["math", "formula", "calculate", "calculation", "number", "arithmetic", "accounting"],
  sigma: ["sum", "total", "statistics", "average", "mean", "variance"],
  triangle: ["geometry", "angle", "triangle", "shape"],
  binary: ["binary", "bit", "digital", "encoding"],
  code: ["code", "program", "algorithm", "function", "software", "syntax"],
  cpu: ["computer", "processor", "cpu", "hardware", "machine"],
  database: ["data", "database", "record", "information"],
  server: ["server", "cloud computing", "host"],
  network: ["network", "internet", "graph", "connection", "node"],
  wifi: ["wireless", "signal", "transmission", "communication"],
  plug: ["input", "circuit", "current", "connect"],
  lock: ["lock", "encryption", "private", "password", "restrict"],
  key: ["key", "access", "essential", "unlock"],
  users: ["population", "society", "group", "people", "community", "class", "team", "public"],
  user: ["person", "individual", "self", "patient", "student", "consumer"],
  vote: ["vote", "election", "democracy", "ballot", "politics"],
  gavel: ["court", "judge", "legal", "ruling", "rights"],
  crown: ["king", "queen", "empire", "monarch", "ruler", "dynasty"],
  swords: ["war", "battle", "conflict", "revolution", "army", "invasion"],
  scroll: ["history", "constitution", "document", "declaration", "act", "law"],
  calendar: ["date", "year", "century", "era", "period", "schedule"],
  clock: ["time", "duration", "delay", "timing", "hour"],
  map: ["region", "territory", "map", "border", "location", "geography"],
  languages: ["language", "word", "grammar", "translation", "speech"],
  music: ["music", "sound", "tone", "pitch"],
  palette: ["art", "color", "colour", "pigment", "paint", "style"],
  "book-open": ["theory", "definition", "concept", "principle", "text", "literature"],
  lightbulb: ["idea", "insight", "hypothesis", "innovation", "invention"],
  target: ["goal", "target", "objective", "purpose", "aim"],
  filter: ["filter", "selection", "screen", "sieve", "pore", "stomata"],
  recycle: ["recycle", "reuse", "renew", "loop", "feedback"],
  hammer: ["labor", "labour", "work", "build", "construction", "tool"],
  cog: ["mechanism", "system", "process", "engine", "machine", "function", "operation"],
  workflow: ["step", "stage", "sequence", "procedure", "pipeline"],
  "git-branch": ["branch", "type", "category", "kind", "split", "divide"],
  shapes: ["part", "component", "structure", "form"],
  box: ["object", "product", "unit", "item", "inventory", "stock"],
};

export const ICON_IDS = Object.keys(ICON_WORDS);
const FALLBACK = "circle-dot";

/** The drawing that best fits a label (and its explanation). Label matches count double. */
export function guessIcon(label: string, detail = ""): string {
  const l = ` ${label.toLowerCase().replace(/[^a-z0-9 ]/g, " ")} `;
  const d = ` ${detail.toLowerCase().replace(/[^a-z0-9 ]/g, " ")} `;
  let best = FALLBACK;
  let top = 0;
  for (const id of ICON_IDS) {
    let score = 0;
    for (const w of ICON_WORDS[id]) {
      if (l.includes(` ${w} `) || l.includes(` ${w}s `)) score += 3 + w.length / 10;
      else if (l.includes(w)) score += 2;
      else if (d.includes(` ${w} `)) score += 0.6;
    }
    if (score > top) {
      top = score;
      best = id;
    }
  }
  return best;
}

/** A saved icon id if it is one we can draw, otherwise the best guess. */
export function resolveIcon(item: { label: string; detail?: string; icon?: string }): string {
  const id = (item.icon ?? "").trim().toLowerCase().replace(/[\s_]+/g, "-");
  return ICON_WORDS[id] ? id : guessIcon(item.label, item.detail);
}
