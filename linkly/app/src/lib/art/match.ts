// Picks a drawing for an idea from its words. Pure text matching: works offline and with any model.

/** First match wins, so specific words come before general ones. */
const RULES: [string, RegExp][] = [
  // water & weather
  ["vapor", /\b(evaporat\w*|vapou?r\w*|transpir\w*|boil\w*|steam)\b/],
  ["condense", /\b(condens\w*|dew)\b/],
  ["rain", /\b(precipitat\w*|rain\w*|storm\w*|monsoon)\b/],
  ["snow", /\b(snow\w*|sleet|hail|blizzard)\b/],
  ["runoff", /\b(run-?off|erosion|erod\w*|flood\w*)\b/],
  ["soil", /\b(infiltrat\w*|groundwater|aquifer\w*|soil\w*|sediment\w*|percolat\w*)\b/],
  ["cloud", /\b(clouds?|fog|mist|atmospher\w*|weather|climate)\b/],
  ["ocean", /\b(oceans?|seas?|lakes?|marine|tides?|coast\w*)\b/],
  ["river", /\b(rivers?|streams?|creek|watershed|delta)\b/],
  ["ice", /\b(ice|glaciers?|freez\w*|frozen|melt\w*)\b/],
  ["wind", /\b(winds?|breeze|air ?flow|currents?|convection)\b/],
  // space
  ["sun", /\b(sun|sunlight|solar|daylight)\b/],
  ["moon", /\b(moon|lunar|night)\b/],
  ["planet", /\b(planets?|jupiter|saturn|mars|venus|orbit\w*)\b/],
  ["star", /\b(stars?|galax\w+|nebula|constellation)\b/],
  ["rocket", /\b(rockets?|spacecraft|launch\w*|satellite)\b/],
  ["earth", /\b(earth|world|global|planet earth|biosphere)\b/],
  // earth science
  ["volcano", /\b(volcan\w+|magma|lava|erupt\w*)\b/],
  ["mountain", /\b(mountains?|plate tectonics|tectonic\w*|crust|mantle|earthquake\w*|fault)\b/],
  ["rock", /\b(rocks?|minerals?|igneous|metamorphic|sedimentary|stone|ore)\b/],
  ["crystal", /\b(crystal\w*|lattice|diamond|gem\w*)\b/],
  // plants
  ["chloroplast", /\b(chloroplasts?|chlorophyll|thylakoid\w*|stroma)\b/],
  ["leaf", /\b(lea(f|ves)|stomata?|foliage|photosynthe\w+)\b/],
  ["roots", /\b(roots?|xylem|phloem|absor\w+)\b/],
  ["seed", /\b(seeds?|germinat\w*|sprout\w*|seedling)\b/],
  ["flower", /\b(flowers?|pollen|pollinat\w*|petal\w*|bloom)\b/],
  ["wheat", /\b(wheat|grain|crops?|agricultur\w*|farm\w*|harvest)\b/],
  ["tree", /\b(trees?|forest\w*|wood|deforest\w*|rainforest)\b/],
  ["plant", /\b(plants?|producers?|autotroph\w*|vegetation|algae)\b/],
  ["mushroom", /\b(fung\w+|mushrooms?|decompos\w+|mold|yeast)\b/],
  // cells & molecules of life
  ["mito", /\b(mitochondri\w+|respiration|krebs|atp synthase)\b/],
  ["ribosome", /\b(ribosomes?|translation)\b/],
  ["nucleus", /\b(nucle(us|i)|nucleol\w+|chromatin)\b/],
  ["membrane", /\b(membranes?|bilayer|phospholipid\w*|diffusion|osmosis|transport protein)\b/],
  ["plantcell", /\b(cell wall|vacuole|plant cells?)\b/],
  ["rna", /\b(m?rna|trna|transcription|codon\w*)\b/],
  ["dna", /\b(dna|genes?|genom\w+|chromosomes?|allele\w*|heredit\w+|genetic\w*|mutation\w*)\b/],
  ["enzyme", /\b(enzymes?|catalys\w+|substrate|active site)\b/],
  ["protein", /\b(proteins?|amino acids?|polypeptide\w*|antibod\w+)\b/],
  ["sugar", /\b(glucose|sugars?|carbohydrate\w*|starch|sucrose|fructose|glycogen)\b/],
  ["cell", /\b(cells?|cytoplasm|organelle\w*|mitosis|meiosis|tissue)\b/],
  // bodies
  ["organ_heart", /\b(heart|cardiac|ventricle\w*|atri(um|a)|pulse|circulat\w+)\b/],
  ["blood", /\b(blood|plasma|hemoglobin|arter\w+|veins?|capillar\w+|platelet\w*)\b/],
  ["lungs", /\b(lungs?|breath\w*|respirat\w+|alveol\w+|inhal\w*|exhal\w*)\b/],
  ["neuron", /\b(neurons?|axon\w*|dendrite\w*|synap\w+|nerves?|neurotransmit\w+|action potential)\b/],
  ["brain", /\b(brain|cortex|cognit\w+|memory|memories|mind|psycholog\w+|learning|attention|conscious\w*)\b/],
  ["stomach", /\b(stomach|digest\w+|intestin\w+|gut|liver)\b/],
  ["muscle", /\b(muscles?|strength|contract(ion|s)|exercise)\b/],
  ["bone", /\b(bones?|skelet\w+|joints?|calcium)\b/],
  ["eye", /\b(eyes?|vision|retina|sight|perception|observ\w+)\b/],
  ["tooth", /\b(teeth|tooth|dental)\b/],
  ["bacteria", /\b(bacteri\w+|microb\w+|prokaryot\w+|germs?)\b/],
  ["virus", /\b(virus\w*|viral|pathogen\w*|infect\w+|vaccin\w+|immun\w+)\b/],
  ["pill", /\b(drugs?|medicine|medication|antibiotic\w*|dose|pharma\w*|treatment)\b/],
  ["hospital", /\b(hospital|health\w*|clinic\w*|disease\w*|patient\w*|diagnos\w+)\b/],
  // animals
  ["rabbit", /\b(rabbits?|herbivor\w+|primary consumers?|prey|deer|grazers?)\b/],
  ["fox", /\b(fox\w*|carnivor\w+|predators?|secondary consumers?|wolf|wolves|lions?)\b/],
  ["bird", /\b(birds?|hawks?|eagles?|owls?|tertiary consumers?)\b/],
  ["fish", /\b(fish\w*|aquatic|salmon|shark\w*)\b/],
  ["bug", /\b(insects?|bugs?|beetle\w*|bees?|ants?|pollinators?)\b/],
  ["food", /\b(food|nutrients?|diet|nutrition|fruit\w*|apple|calories?|consumers?)\b/],
  // chemistry
  ["electron", /\b(electrons?|valence|shells?|orbitals?|electronegativity|ionization)\b/],
  ["proton", /\b(protons?|neutrons?|nuclear charge|atomic number|atomic mass|isotope\w*)\b/],
  ["ion", /\b(ions?|ionic|cations?|anions?|charge[ds]?|electrolyte\w*|salt)\b/],
  ["bond", /\b(bonds?|bonding|covalent|compounds?)\b/],
  ["molecule", /\b(molecul\w+|water molecule|polar\w*|h2o)\b/],
  ["atom", /\b(atoms?|atomic|elements?|periodic|radius)\b/],
  ["flask", /\b(reactions?|reactants?|products?|solution\w*|solvent|solute|chemi\w+|mixture|experiment\w*|lab\w*)\b/],
  ["tube", /\b(acids?|bases?|ph|titrat\w+|concentration|molar\w*|sample)\b/],
  ["gas", /\b(gas(es)?|oxygen|carbon dioxide|nitrogen|hydrogen|bubbles?|emission\w*|greenhouse)\b/],
  ["solid", /\b(solids?|liquids?|states? of matter|phase|density|volume|mass)\b/],
  ["oil", /\b(oil|petroleum|fossil fuels?|coal|fuel)\b/],
  ["nuclear", /\b(radioact\w+|radiation|fission|fusion|decay)\b/],
  // physics
  ["thermometer", /\b(temperature|thermo\w+|degrees|celsius|kelvin|fever)\b/],
  ["heat", /\b(heat\w*|warm\w*|thermal|conduction)\b/],
  ["fire", /\b(fire|combust\w+|burn\w*|flame)\b/],
  ["battery", /\b(batter\w+|voltage|volts?|cells? \(electric\)|potential difference|emf)\b/],
  ["bulb", /\b(bulbs?|lamp|resistors?|resistance|ohm\w*|ideas?|insight|innovation|invent\w+)\b/],
  ["plug", /\b(circuits?|wires?|current|ampere\w*|amps?|conductor\w*|switch)\b/],
  ["bolt", /\b(electric\w*|lightning|power|charge)\b/],
  ["magnet", /\b(magnet\w*|poles?|attract\w*|repel\w*)\b/],
  ["light", /\b(light|prism|refract\w+|reflect\w+|spectrum|photon\w*|optic\w*|lens\w*|colou?rs?)\b/],
  ["sound", /\b(sound\w*|acoustic\w*|loud\w*|volume|speaker|hearing|noise)\b/],
  ["wave", /\b(waves?|frequency|wavelength|amplitude|oscillat\w+|vibrat\w+)\b/],
  ["gravity", /\b(gravit\w+|weight|fall\w*|free fall)\b/],
  ["speed", /\b(speed|velocity|accelerat\w+|rate|momentum|motion)\b/],
  ["pressure", /\b(pressure|compress\w*|stress|tension)\b/],
  ["spring", /\b(springs?|elastic\w*|hooke\w*|stretch\w*)\b/],
  ["force", /\b(forces?|push\w*|pull\w*|friction|newton\w*|work|torque)\b/],
  ["energy", /\b(energy|atp|kinetic|potential|joules?|calor\w+)\b/],
  // money
  ["scale", /\b(balance[ds]?|equilibrium|equal\w*|equity|fair\w*|justice|trade-?offs?)\b/],
  ["ledger", /\b(ledger|journal|accounts?|accounting|debits?|credits?|bookkeeping|balance sheet|statement)\b/],
  ["receipt", /\b(expenses?|costs?|invoices?|bills?|receipts?|payable|liabilit\w+|debts?|loans?|tax\w*)\b/],
  ["cash", /\b(cash|money|revenue|income|sales|wages?|salary|payments?|dollars?|currency|dividends?)\b/],
  ["coin", /\b(coins?|price[ds]?|value|worth|profit\w*|interest|inflation|capital)\b/],
  ["piggy", /\b(sav(e|ing)s?|invest\w+|assets?|wealth|budget\w*|retained earnings)\b/],
  ["bank", /\b(banks?|federal reserve|central bank|financ\w+|monetary|institution\w*)\b/],
  ["graph", /\b(supply|demand|curves?|elasticity|marginal|graph\w*)\b/],
  ["chartup", /\b(growth|increas\w+|rise[sn]?|rising|gdp|boom|expansion|gains?)\b/],
  ["chartdown", /\b(declin\w+|decreas\w+|fall(s|ing)?|recession|depression|loss(es)?|shrink\w*|deficit)\b/],
  ["factory", /\b(factor(y|ies)|industr\w+|manufactur\w+|production|producers?|firms?|output)\b/],
  ["store", /\b(stores?|shops?|retail\w*|markets?|business(es)?|compan(y|ies)|sellers?)\b/],
  ["cart", /\b(buy\w*|purchas\w+|consum(er|ption)\w*|customers?|goods|shopping|inventory)\b/],
  ["tag", /\b(discount\w*|label\w*|brand\w*|marketing|advertis\w+)\b/],
  ["handshake", /\b(agree\w*|contracts?|trade|deals?|treat(y|ies)|alliance\w*|cooperat\w+|negotiat\w+)\b/],
  ["briefcase", /\b(jobs?|employ\w+|labou?r|workers?|career\w*|management|unemployment)\b/],
  ["truck", /\b(transport\w*|shipping|deliver\w+|logistics|supply chain|distribution)\b/],
  ["ship", /\b(ships?|naval|navy|voyage\w*|explor\w+|coloni\w+|imports?|exports?)\b/],
  // society & history
  ["crown", /\b(kings?|queens?|monarch\w*|emperors?|empires?|royal\w*|dynast\w+|throne)\b/],
  ["sword", /\b(wars?|battles?|army|armies|military|conflict\w*|invasion|revolt\w*|revolution\w*|conquest)\b/],
  ["shield", /\b(defen[cs]e|protect\w*|securit\w+|safety|resist\w+)\b/],
  ["castle", /\b(castles?|feudal\w*|medieval|fortress|nobles?|lords?)\b/],
  ["gavel", /\b(laws?|courts?|judges?|legal\w*|rights?|constitution\w*|trial|verdict|judicial)\b/],
  ["vote", /\b(vot\w+|elect(ion|ed|oral)\w*|democra\w+|ballot\w*|referendum)\b/],
  ["government", /\b(government\w*|congress|parliament|senate|president\w*|legislat\w+|polic(y|ies)|state|republic|executive)\b/],
  ["flag", /\b(nations?|countr(y|ies)|national\w*|independence|patriot\w*|flag)\b/],
  ["scroll", /\b(declaration|treat(y|ies)|document\w*|charter|decree|manuscript|theor(y|ies)|hypothes\w+)\b/],
  ["news", /\b(news\w*|media|press|propaganda|journalis\w+|publish\w*)\b/],
  ["speech", /\b(speech|language\w*|communicat\w+|talk\w*|debate\w*|argument\w*|rhetoric|dialogue)\b/],
  ["people", /\b(people|population\w*|societ\w+|communit\w+|groups?|class(es)?|citizens?|public|culture\w*|social\w*|famil\w+)\b/],
  ["baby", /\b(bab(y|ies)|infan\w+|child\w*|birth\w*|development(al)?)\b/],
  ["person", /\b(person|individual\w*|self|human\w*|behaviou?r\w*|personality|student|leader)\b/],
  ["city", /\b(cit(y|ies)|urban\w*|towns?|buildings?|infrastructure)\b/],
  ["house", /\b(houses?|homes?|household\w*|housing|shelter)\b/],
  ["map", /\b(maps?|geograph\w+|regions?|territor\w+|locations?|borders?|migration)\b/],
  ["globe", /\b(international|globali[sz]\w+|foreign|worldwide)\b/],
  ["school", /\b(school\w*|educat\w+|universit\w+|graduat\w+|exam\w*|study\w*)\b/],
  ["book", /\b(books?|literature|novel\w*|read\w*|text\w*|writ\w+|author\w*|stor(y|ies)|poe\w+)\b/],
  ["music", /\b(music\w*|songs?|rhythm|melody|harmony)\b/],
  ["art", /\b(art\w*|paint\w*|design\w*|creativ\w+|renaissance)\b/],
  // time
  ["hourglass", /\b(durations?|periods?|era|ages?|delay\w*|half-?life|lifespan)\b/],
  ["calendar", /\b(dates?|years?|months?|weeks?|days?|schedul\w+|deadline\w*|season\w*)\b/],
  ["clock", /\b(time\w*|hours?|minutes?|clock|timing)\b/],
  // tech & maths
  ["database", /\b(databases?|storage|tables?|sql|records?|data)\b/],
  ["network", /\b(networks?|internet|graph theory|nodes?|web|connections?|protocol\w*)\b/],
  ["cloudnet", /\b(cloud computing|servers?|hosting|api)\b/],
  ["chip", /\b(cpu|processors?|chips?|hardware|transistors?|memory \(ram\)|ram)\b/],
  ["code", /\b(cod(e|ing)|program\w*|software|algorithm\w*|functions? \(code\)|loop\w*|variables?|compil\w+)\b/],
  ["robot", /\b(robots?|ai|artificial intelligence|machine learning|automat\w+|models?)\b/],
  ["computer", /\b(computers?|laptops?|digital|screen|operating system)\b/],
  ["phone", /\b(phones?|mobile|apps?|smartphone\w*)\b/],
  ["lock", /\b(encrypt\w+|passwords?|privacy|authenticat\w+|locks?)\b/],
  ["key", /\b(keys?|access|unlock\w*|solution|answers?)\b/],
  ["pie", /\b(percent\w*|proportions?|fractions?|shares?|ratio\w*|probabilit\w+|statistic\w*|distribution)\b/],
  ["dice", /\b(random\w*|chance|luck|dice|gambl\w+|risk\w*|uncertain\w*)\b/],
  ["triangle", /\b(triangles?|angles?|geometr\w+|trigonometr\w+|pythagor\w+|slope)\b/],
  ["ruler", /\b(measur\w+|lengths?|distance|units?|scale|size)\b/],
  ["sigma", /\b(sums?|series|integral\w*|total|aggregate)\b/],
  ["function", /\b(functions?|equations?|formula\w*|variables?|derivative\w*|algebra\w*|calculus)\b/],
  ["calc", /\b(calculat\w+|numbers?|math\w*|arithmetic|comput(e|ation)\w*)\b/],
  // ideas
  ["recycle", /\b(recycl\w+|reuse|renewable|sustainab\w+)\b/],
  ["trash", /\b(waste|pollut\w+|garbage|trash|toxic\w*)\b/],
  ["cycle", /\b(cycles?|loops?|repeat\w*|feedback|circular|recur\w+)\b/],
  ["layers", /\b(layers?|levels?|strata|hierarch\w+|stack\w*|structure)\b/],
  ["puzzle", /\b(parts?|components?|pieces?|fit\w*|complement\w*|integration)\b/],
  ["link", /\b(links?|chains?|connect\w+|relationship\w*|bind\w*|attach\w*)\b/],
  ["target", /\b(goals?|targets?|aims?|objectives?|purpose|focus|motivation)\b/],
  ["warning", /\b(dangers?|hazard\w*|warning\w*|errors?|problems?|crisis|threat\w*|myths?)\b/],
  ["check", /\b(correct|true|success\w*|approv\w+|valid\w*|benefits?|advantages?)\b/],
  ["cross", /\b(wrong|false|fail\w*|reject\w+|invalid|disadvantages?|ban\w*)\b/],
  ["question", /\b(questions?|unknown|why|mystery|problem)\b/],
  ["arrowup", /\b(more|higher|up|greater|maxim\w+|peak)\b/],
  ["arrowdown", /\b(less|lower|down|fewer|minim\w+|reduc\w+)\b/],
  ["box", /\b(resources?|materials?|inputs?|outputs?|objects?|things?|items?|package\w*|system)\b/],
  ["drop", /\b(water|liquid|fluid|hydrat\w+|moisture|aqueous)\b/],
];

/** "CO2", "H2O", "ATP", "Na+", "O2": short chemical names get a labelled ball. */
function chemical(label: string): string | null {
  const t = label.trim();
  if (t.length > 6 || !/^[A-Z][A-Za-z0-9+\-₀-₉⁺⁻]*$/.test(t)) return null;
  if (!/\d|[₀-₉+⁺⁻-]/.test(t) && !/^(ATP|ADP|NADH|NADPH|FADH|DNA|RNA)$/.test(t)) return null;
  if (/^(DNA|RNA)$/.test(t)) return null;
  const sub = "₀₁₂₃₄₅₆₇₈₉";
  return t.replace(/\d/g, (d) => sub[Number(d)]);
}

/** Named formulas for common substances. */
const NAMED_CHEM: [RegExp, string][] = [
  [/^carbon dioxide$/i, "CO₂"],
  [/^oxygen$/i, "O₂"],
  [/^hydrogen$/i, "H₂"],
  [/^nitrogen$/i, "N₂"],
  [/^atp$/i, "ATP"],
];

/** Every drawing the rules can pick. */
export const RULE_IDS = [...new Set(RULES.map(([id]) => id))];
const IDS = new Set(RULE_IDS);

function find(text: string): string | null {
  const t = text.toLowerCase().trim();
  // The name of a drawing itself ("flask", "piggy") always works: this is what the AI's hint usually is.
  if (IDS.has(t)) return t;
  for (const [id, re] of RULES) if (re.test(t)) return id;
  return null;
}

/**
 * The drawing for an idea. `hint` is an optional word from the AI ("sun", "coin").
 * Returns a glyph id, "chem:<formula>", or "" when nothing fits (the caller draws a lettered blob).
 */
export function glyphFor(label: string, detail = "", hint = ""): string {
  const named = NAMED_CHEM.find(([re]) => re.test(label.trim()));
  if (named) return `chem:${named[1]}`;
  const chem = chemical(label);
  if (chem) return `chem:${chem}`;
  return find(label) ?? (hint ? find(hint) : null) ?? (detail ? find(detail.split(/[.;]/)[0]) : null) ?? "";
}

/** A stable soft colour for lettered blobs, from the label. */
export function tintFor(label: string): string {
  const tints = ["#CFE9FF", "#FFE2A8", "#CFF3DC", "#E4D9FF", "#FFD3DC", "#FFDCC2", "#C9F0EB"];
  let h = 0;
  for (const ch of label) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return tints[h % tints.length];
}
