// Big illustrations: cell, heart, neuron, DNA to protein, atom, circuit.
import { Flow, Note, type Scene } from "../kit";
import { C } from "../palette";

export const cell: Scene = {
  id: "cell",
  title: "Inside a cell",
  topic: /\bcells?\b|organelle|cytoplasm|eukaryot/i,
  parts: [
    { id: "wall", name: "Cell wall", about: "A stiff outer layer that gives plant cells their shape.", match: /cell wall|cellulose/i, x: 86, y: 250, lx: 96, ly: 40, optional: true },
    { id: "membrane", name: "Cell membrane", about: "The thin barrier that controls what enters and leaves the cell.", match: /membrane/i, x: 124, y: 330, lx: 110, ly: 462 },
    { id: "cytoplasm", name: "Cytoplasm", about: "The jelly-like fluid where the organelles sit and reactions happen.", match: /cytoplasm|cytosol/i, x: 230, y: 380, lx: 300, ly: 462 },
    { id: "nucleus", name: "Nucleus", about: "Holds the DNA and controls the cell's activities.", match: /nucle(us|i)|\bdna\b/i, x: 400, y: 240, lx: 400, ly: 132 },
    { id: "er", name: "Endoplasmic reticulum", about: "A folded network that makes and moves proteins and fats.", match: /endoplasmic|reticulum|\ber\b/i, x: 520, y: 250, lx: 600, ly: 40 },
    { id: "ribosome", name: "Ribosomes", about: "Tiny machines that build proteins.", match: /ribosom/i, x: 548, y: 198, lx: 700, ly: 170 },
    { id: "golgi", name: "Golgi apparatus", about: "Packages proteins and ships them where they're needed.", match: /golgi/i, x: 580, y: 370, lx: 690, ly: 440 },
    { id: "mitochondria", name: "Mitochondria", about: "Release energy from food: the cell's power stations.", match: /mitochondri|respiration|\batp\b/i, x: 250, y: 160, lx: 300, ly: 40 },
    { id: "lysosome", name: "Lysosome", about: "Breaks down waste and worn-out parts.", match: /lysosom/i, x: 320, y: 360, lx: 470, ly: 462, optional: true },
    { id: "vacuole", name: "Vacuole", about: "A storage sac for water, nutrients and waste.", match: /vacuol/i, x: 215, y: 280, lx: 96, ly: 200, optional: true },
    { id: "chloroplast", name: "Chloroplast", about: "Captures light to make sugar in plant cells.", match: /chloroplast|chlorophyll/i, x: 660, y: 280, lx: 716, ly: 300, optional: true },
  ],
  art: (has) => {
    const plant = has("wall") || has("chloroplast");
    return (
      <>
        <rect width="800" height="500" fill="#FFF6E9" stroke="none" />
        {plant ? (
          <>
            <rect x="70" y="60" width="660" height="380" rx="60" fill={C.dleaf} />
            <rect x="86" y="76" width="628" height="348" rx="48" fill="#E2EEDB" />
          </>
        ) : (
          <path d="M400 62c170 0 320 60 320 190S580 438 400 438 80 380 80 250 230 62 400 62z" fill="#F4DCDC" />
        )}
        {plant ? <rect x="92" y="82" width="616" height="336" rx="44" fill="none" stroke={C.dred} strokeWidth="2.25" strokeDasharray="2 7" /> : <path d="M400 72c164 0 308 58 308 180S574 428 400 428 92 372 92 252 236 72 400 72z" fill="none" stroke={C.dred} strokeWidth="2.25" strokeDasharray="2 7" />}
        {/* vacuole */}
        {has("vacuole") && <path d="M150 250c0-40 40-56 80-50s70 30 60 70-50 54-90 44-50-34-50-64z" fill={C.sky} />}
        {/* ER */}
        <path d="M490 170c40 10 60 50 60 84s-20 70-60 80M510 150c50 14 76 60 76 104s-26 86-76 100" stroke={C.ink} strokeWidth="13" />
        <path d="M490 170c40 10 60 50 60 84s-20 70-60 80M510 150c50 14 76 60 76 104s-26 86-76 100" stroke={C.purple} strokeWidth="8" />
        {/* ribosomes */}
        {[
          [548, 198],
          [566, 232],
          [570, 276],
          [556, 316],
          [600, 214],
          [180, 190],
          [440, 380],
        ].map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="6" fill={C.dsoil} />
        ))}
        {/* nucleus */}
        <circle cx="400" cy="250" r="82" fill={C.purple} />
        <circle cx="400" cy="250" r="82" fill="none" strokeDasharray="14 6" />
        <circle cx="420" cy="232" r="26" fill={C.dpurple} />
        <path d="M350 270c14-10 20 12 34 4s8 22 26 22 16 16 34 6" stroke={C.cream} strokeWidth="3" />
        {/* mitochondria */}
        {[
          [250, 160, -20],
          [470, 400, 12],
        ].map(([x, y, r]) => (
          <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}>
            <rect x="-48" y="-24" width="96" height="48" rx="24" fill={C.orange} />
            <path d="M-34 0c0-18 9-18 9 0s9 18 9 0 9-18 9 0 9 18 9 0 9-18 9 0 9 18 9 0 9-14 12-4" stroke={C.dred} strokeWidth="2.25" />
          </g>
        ))}
        {/* golgi */}
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M${540 + i * 6} ${340 + i * 16}c30-12 60-12 ${90 - i * 12} 0`} stroke={C.ink} strokeWidth="14" />
        ))}
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M${540 + i * 6} ${340 + i * 16}c30-12 60-12 ${90 - i * 12} 0`} stroke={C.sun} strokeWidth="9" />
        ))}
        <circle cx="650" cy="350" r="9" fill={C.sun} />
        <circle cx="664" cy="378" r="7" fill={C.sun} />
        {/* lysosome */}
        <circle cx="320" cy="360" r="20" fill={C.teal} />
        <circle cx="314" cy="356" r="4" fill={C.white} stroke="none" />
        <circle cx="328" cy="366" r="3" fill={C.white} stroke="none" />
        {/* chloroplasts */}
        {has("chloroplast") &&
          [
            [660, 280, 70],
            [180, 370, -10],
          ].map(([x, y, r]) => (
            <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}>
              <ellipse rx="44" ry="24" fill={C.leaf} />
              {[-22, 0, 22].map((dx) => (
                <rect key={dx} x={dx - 8} y="-12" width="16" height="24" rx="5" fill={C.dleaf} />
              ))}
            </g>
          ))}
      </>
    );
  },
};

export const heart: Scene = {
  id: "heart",
  title: "The heart and circulation",
  topic: /heart|circulat|cardio|blood (flow|vessel)|ventricle|atrium/i,
  parts: [
    { id: "lungs", name: "Lungs", about: "Blood picks up oxygen and drops off carbon dioxide here.", match: /lungs?|pulmonary|alveol|oxygenat/i, x: 400, y: 80, lx: 560, ly: 50 },
    { id: "ra", name: "Right atrium", about: "Receives oxygen-poor blood coming back from the body.", match: /right atri/i, x: 352, y: 232, lx: 150, ly: 190 },
    { id: "rv", name: "Right ventricle", about: "Pumps oxygen-poor blood to the lungs.", match: /right ventric/i, x: 360, y: 300, lx: 150, ly: 320 },
    { id: "la", name: "Left atrium", about: "Receives oxygen-rich blood from the lungs.", match: /left atri/i, x: 448, y: 232, lx: 650, ly: 190 },
    { id: "lv", name: "Left ventricle", about: "The strongest chamber: pumps oxygen-rich blood to the whole body.", match: /left ventric/i, x: 440, y: 300, lx: 650, ly: 320 },
    { id: "heart", name: "Heart", about: "A muscular pump with four chambers.", match: /\bheart\b|cardiac|valves?/i, x: 400, y: 345, lx: 400, ly: 385, optional: true },
    { id: "arteries", name: "Arteries", about: "Carry blood away from the heart.", match: /arter|aorta/i, x: 590, y: 380, lx: 690, ly: 420 },
    { id: "veins", name: "Veins", about: "Carry blood back to the heart.", match: /veins?|vena cava/i, x: 210, y: 380, lx: 110, ly: 420 },
    { id: "body", name: "Body cells", about: "Capillaries deliver oxygen to cells and collect carbon dioxide.", match: /capillar|body|tissues?|cells?|organs?/i, x: 400, y: 450, lx: 400, ly: 478 },
  ],
  art: () => (
    <>
      <rect width="800" height="500" fill="#FBF1EE" stroke="none" />
      {/* vessels: blue = oxygen-poor, red = oxygen-rich */}
      <Flow pts={[[345, 210], [300, 150], [330, 100]]} color={C.deep} width={12} />
      <Flow pts={[[470, 100], [500, 150], [455, 210]]} color={C.red} width={12} />
      <Flow pts={[[470, 330], [600, 340], [600, 420], [480, 448]]} color={C.red} width={12} />
      <Flow pts={[[320, 448], [200, 420], [200, 340], [332, 250]]} color={C.deep} width={12} />
      {/* lungs */}
      <path d="M392 40c-40 0-70 30-70 70 0 18 14 26 34 22s36-12 36-30zM408 40c40 0 70 30 70 70 0 18-14 26-34 22s-36-12-36-30z" fill={C.pink} />
      <path d="M400 30v60" stroke={C.dgrey} strokeWidth="8" />
      {/* heart */}
      <path d="M400 372c-70-30-100-76-90-124 8-34 50-46 90-22 40-24 82-12 90 22 10 48-20 94-90 124z" fill={C.red} />
      <path d="M400 226v146" strokeWidth="3" />
      <path d="M312 268c30-8 60-8 88 0M400 268c28-8 58-8 88 0" strokeWidth="2.25" />
      <path d="M400 372c-70-30-100-76-90-124 8-34 50-46 90-22z" fill={C.water} opacity="0.92" />
      <path d="M400 372c-70-30-100-76-90-124 8-34 50-46 90-22 40-24 82-12 90 22 10 48-20 94-90 124z" fill="none" />
      <path d="M312 268c30-8 60-8 88 0M400 268c28-8 58-8 88 0M400 226v146" strokeWidth="2.25" />
      {/* body */}
      <rect x="300" y="424" width="200" height="50" rx="25" fill={C.sand} />
      {[330, 365, 400, 435, 470].map((x) => (
        <circle key={x} cx={x} cy="449" r="9" fill={C.pink} />
      ))}
      <Note x={266} y={132} size={13} fill={C.deep}>
        low O₂
      </Note>
      <Note x={534} y={132} size={13} fill={C.dred}>
        high O₂
      </Note>
    </>
  ),
};

export const neuron: Scene = {
  id: "neuron",
  title: "A neuron",
  topic: /neuron|nerve cell|synap|axon|action potential|neurotransmit/i,
  parts: [
    { id: "dendrites", name: "Dendrites", about: "Branches that receive signals from other neurons.", match: /dendrit/i, x: 80, y: 150, lx: 100, ly: 60 },
    { id: "soma", name: "Cell body", about: "Contains the nucleus and adds up incoming signals.", match: /cell body|soma|nucleus/i, x: 170, y: 250, lx: 170, ly: 380 },
    { id: "axon", name: "Axon", about: "The long fibre that carries the signal away from the cell body.", match: /axon(?! term)|action potential|impulse/i, x: 300, y: 250, lx: 320, ly: 170 },
    { id: "myelin", name: "Myelin sheath", about: "Fatty insulation that makes the signal travel faster.", match: /myelin|schwann|insulat/i, x: 400, y: 250, lx: 420, ly: 330 },
    { id: "node", name: "Node of Ranvier", about: "Gaps in the myelin where the signal jumps along.", match: /node|ranvier|saltatory/i, x: 450, y: 250, lx: 500, ly: 150, optional: true },
    { id: "terminal", name: "Axon terminals", about: "The ends of the axon, where the signal is passed on.", match: /terminal|bouton|presynap/i, x: 610, y: 250, lx: 600, ly: 390 },
    { id: "synapse", name: "Synapse", about: "The tiny gap between two neurons.", match: /synap(se|tic)|cleft|gap/i, x: 668, y: 250, lx: 680, ly: 120 },
    { id: "transmitter", name: "Neurotransmitters", about: "Chemicals that cross the gap and trigger the next neuron.", match: /neurotransmit|dopamine|serotonin|chemical|vesicle|receptor/i, x: 668, y: 276, lx: 690, ly: 460 },
  ],
  art: () => (
    <>
      <rect width="800" height="500" fill="#F1EDF5" stroke="none" />
      {/* dendrites */}
      <path d="M140 220L80 150M100 174L50 170M96 168L84 110M150 210l-10-90M140 160l-30-34M130 270L60 300M90 288l-40 40M150 290l-20 90M138 346l-44 30" stroke={C.ink} strokeWidth="13" />
      <path d="M140 220L80 150M100 174L50 170M96 168L84 110M150 210l-10-90M140 160l-30-34M130 270L60 300M90 288l-40 40M150 290l-20 90M138 346l-44 30" stroke={C.purple} strokeWidth="8" />
      {/* axon */}
      <path d="M220 250h380" stroke={C.ink} strokeWidth="15" />
      <path d="M220 250h380" stroke={C.purple} strokeWidth="10" />
      {[270, 350, 430, 510].map((x) => (
        <rect key={x} x={x} y="230" width="64" height="40" rx="18" fill={C.sun} />
      ))}
      {/* terminals */}
      <path d="M590 250l40-60M590 250l50 0M590 250l40 60" stroke={C.ink} strokeWidth="13" />
      <path d="M590 250l40-60M590 250l50 0M590 250l40 60" stroke={C.purple} strokeWidth="8" />
      {[
        [634, 184],
        [646, 250],
        [634, 316],
      ].map(([x, y]) => (
        <circle key={y} cx={x} cy={y} r="13" fill={C.purple} />
      ))}
      {/* soma */}
      <path d="M170 190c40 0 64 24 64 60s-24 62-64 62-66-26-66-62 26-60 66-60z" fill={C.purple} />
      <circle cx="170" cy="250" r="22" fill={C.dpurple} />
      {/* next neuron */}
      <path d="M700 170c40 10 70 40 70 80s-30 72-70 82c-14-20-20-50-20-82s6-60 20-80z" fill={C.pink} />
      {[
        [664, 236],
        [672, 256],
        [662, 272],
        [674, 284],
      ].map(([x, y]) => (
        <circle key={y} cx={x} cy={y} r="4.500" fill={C.red} />
      ))}
      <Flow pts={[[250, 210], [400, 204], [560, 210]]} color={C.orange} width={5} />
    </>
  ),
};

export const centralDogma: Scene = {
  id: "dna-protein",
  title: "From DNA to protein",
  topic: /transcription|translation|protein synthesis|central dogma|mrna|codon/i,
  parts: [
    { id: "nucleus", name: "Nucleus", about: "Where the DNA is kept and copied into RNA.", match: /nucleus/i, x: 80, y: 120, lx: 90, ly: 60 },
    { id: "dna", name: "DNA", about: "The stored instructions: a double helix of bases.", match: /\bdna\b|genes?|double helix/i, x: 170, y: 230, lx: 150, ly: 440 },
    { id: "transcription", name: "Transcription", about: "A gene is copied into a strand of mRNA.", match: /transcri|rna polymerase/i, x: 262, y: 250, lx: 290, ly: 150 },
    { id: "mrna", name: "mRNA", about: "The message that carries the gene's code out to the ribosome.", match: /mrna|messenger|codon/i, x: 400, y: 318, lx: 400, ly: 400 },
    { id: "ribosome", name: "Ribosome", about: "Reads the mRNA three bases at a time.", match: /ribosom/i, x: 560, y: 300, lx: 560, ly: 440 },
    { id: "trna", name: "tRNA", about: "Brings the matching amino acid for each codon.", match: /trna|transfer rna|anticodon/i, x: 640, y: 210, lx: 716, ly: 250 },
    { id: "translation", name: "Translation", about: "The ribosome joins amino acids in the order the mRNA says.", match: /translat/i, x: 560, y: 250, lx: 440, ly: 220 },
    { id: "amino", name: "Amino acids", about: "The building blocks of proteins.", match: /amino acid/i, x: 600, y: 150, lx: 470, ly: 100, optional: true },
    { id: "protein", name: "Protein", about: "The finished chain folds into a working protein.", match: /protein|polypeptide|enzyme/i, x: 640, y: 80, lx: 716, ly: 36 },
  ],
  art: () => (
    <>
      <rect width="800" height="500" fill="#EDF2F2" stroke="none" />
      {/* nucleus */}
      <path d="M0 40h220c50 60 60 320 0 420H0z" fill="#E5DEF0" />
      <path d="M220 40c50 60 60 320 0 420" strokeDasharray="22 10" />
      {/* DNA helix */}
      <path d="M130 90c0 40 80 40 80 80s-80 40-80 80 80 40 80 80-80 40-80 80" stroke={C.deep} strokeWidth="9" />
      <path d="M210 90c0 40-80 40-80 80s80 40 80 80-80 40-80 80 80 40 80 80" stroke={C.water} strokeWidth="9" />
      {[110, 150, 190, 232, 270, 310, 350, 390].map((y) => (
        <path key={y} d={`M146 ${y}h48`} stroke={C.red} strokeWidth="6" />
      ))}
      {/* mRNA */}
      <path d="M210 250c40 0 40 68 90 68h350" stroke={C.ink} strokeWidth="13" />
      <path d="M210 250c40 0 40 68 90 68h350" stroke={C.red} strokeWidth="8" />
      {[320, 344, 368, 392, 416, 440, 464, 488, 512, 536, 560, 584, 608, 632].map((x) => (
        <path key={x} d={`M${x} 318v-16`} stroke={C.orange} strokeWidth="6" />
      ))}
      <Flow pts={[[226, 214], [262, 200], [300, 240]]} color={C.dpurple} width={5} />
      {/* ribosome */}
      <ellipse cx="560" cy="346" rx="76" ry="34" fill={C.sand} />
      <path d="M494 300c0-44 30-70 66-70s66 26 66 70z" fill={C.soil} />
      {/* tRNA */}
      <path d="M640 270v-44M640 226l-18-22M640 226l18-22" stroke={C.ink} strokeWidth="12" />
      <path d="M640 270v-44M640 226l-18-22M640 226l18-22" stroke={C.teal} strokeWidth="7" />
      <circle cx="640" cy="196" r="13" fill={C.sun} />
      {/* growing chain */}
      <path d="M560 240c0-40 30-50 40-90s30-40 40-70" stroke={C.dgrey} strokeWidth="3.5" />
      {[
        [560, 240, C.leaf],
        [572, 196, C.red],
        [600, 150, C.sun],
        [616, 110, C.purple],
        [640, 80, C.water],
        [672, 62, C.orange],
      ].map(([x, y, f]) => (
        <circle key={y as number} cx={x as number} cy={y as number} r="13" fill={f as string} />
      ))}
    </>
  ),
};

export const atom: Scene = {
  id: "atom",
  title: "Inside an atom",
  topic: /\batoms?\b|atomic (structure|number|mass)|subatomic|electron shell|bohr/i,
  parts: [
    { id: "nucleus", name: "Nucleus", about: "The tiny, dense centre holding almost all the atom's mass.", match: /nucleus|nuclear charge/i, x: 300, y: 250, lx: 300, ly: 340 },
    { id: "proton", name: "Proton", about: "Positive particle in the nucleus. The number of protons decides the element.", match: /proton|atomic number/i, x: 286, y: 238, lx: 120, ly: 250 },
    { id: "neutron", name: "Neutron", about: "Neutral particle in the nucleus that adds mass.", match: /neutron|isotope|mass number/i, x: 318, y: 262, lx: 150, ly: 340, optional: true },
    { id: "electron", name: "Electron", about: "Tiny negative particle moving around the nucleus.", match: /electrons?(?! shell)|negative/i, x: 300, y: 166, lx: 190, ly: 110 },
    { id: "shell", name: "Electron shell", about: "An energy level where electrons are found.", match: /shell|energy level|orbital|shielding/i, x: 420, y: 196, lx: 470, ly: 110 },
    { id: "valence", name: "Valence electrons", about: "The outermost electrons: these take part in bonding.", match: /valence|outer|bond|ionization|electronegativ/i, x: 494, y: 250, lx: 600, ly: 200 },
    { id: "tile", name: "Element tile", about: "Atomic number on top, symbol in the middle, mass below.", match: /element|periodic|symbol|atomic mass/i, x: 660, y: 420, lx: 660, ly: 452, optional: true },
  ],
  art: (has) => (
    <>
      <rect width="800" height="500" fill="#EEF1F2" stroke="none" />
      {[84, 140, 194].map((r, i) => (
        <circle key={r} cx="300" cy="250" r={r} stroke={i === 2 ? C.orange : C.deep} strokeWidth="2.25" strokeDasharray={i === 2 ? "10 8" : undefined} />
      ))}
      {/* nucleus */}
      {[
        [286, 238, C.red],
        [314, 236, C.grey],
        [300, 262, C.red],
        [280, 262, C.grey],
        [320, 262, C.grey],
        [302, 224, C.red],
      ].map(([x, y, f], i) => (
        <g key={i}>
          <circle cx={x as number} cy={y as number} r="17" fill={f as string} />
          {f === C.red && <path d={`M${(x as number) - 7} ${y}h14M${x} ${(y as number) - 7}v14`} stroke={C.white} strokeWidth="3.500" />}
        </g>
      ))}
      {/* electrons */}
      {[
        [300, 166],
        [300, 334],
        [399, 151],
        [201, 151],
        [201, 349],
        [399, 349],
        [440, 250],
        [160, 250],
        [494, 250],
      ].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="12" fill={C.sun} />
          <path d={`M${x - 6} ${y}h12`} strokeWidth="2.25" />
        </g>
      ))}
      {has("tile") && (
        <g>
          <rect x="600" y="280" width="120" height="140" rx="16" fill={C.white} />
          <Note x={660} y={304} size={18}>
            11
          </Note>
          <Note x={660} y={350} size={46}>
            Na
          </Note>
          <Note x={660} y={396} size={16} fill={C.dgrey}>
            22.99
          </Note>
        </g>
      )}
    </>
  ),
};

export const circuit: Scene = {
  id: "circuit",
  title: "A simple circuit",
  topic: /circuits?|ohm'?s law|voltage|resistor|electric current/i,
  parts: [
    { id: "battery", name: "Battery", about: "Pushes charge around the circuit: the source of voltage.", match: /batter|cell|voltage|volt|source|emf|potential/i, x: 150, y: 250, lx: 150, ly: 360 },
    { id: "wire", name: "Wire", about: "A conductor that lets charge flow.", match: /wires?|conduct/i, x: 300, y: 110, lx: 300, ly: 56 },
    { id: "current", name: "Current", about: "The flow of charge, measured in amps.", match: /current|amp|charge|electrons?|flow/i, x: 480, y: 110, lx: 480, ly: 160 },
    { id: "bulb", name: "Bulb", about: "Turns electrical energy into light and heat.", match: /bulb|lamp|light|load|energy|power/i, x: 650, y: 230, lx: 650, ly: 60 },
    { id: "resistor", name: "Resistor", about: "Resists the flow: more resistance means less current.", match: /resist|ohm/i, x: 480, y: 390, lx: 480, ly: 450 },
    { id: "switch", name: "Switch", about: "Opens or closes the circuit.", match: /switch|open|closed|break/i, x: 300, y: 390, lx: 300, ly: 450 },
  ],
  art: () => (
    <>
      <rect width="800" height="500" fill="#FFF8E6" stroke="none" />
      {/* wire loop */}
      <path d="M150 190v-80h500v90M650 300v90H530M430 390H340M262 390H150v-80" stroke={C.ink} strokeWidth="12" />
      <path d="M150 190v-80h500v90M650 300v90H530M430 390H340M262 390H150v-80" stroke={C.orange} strokeWidth="6" />
      {/* battery */}
      <rect x="112" y="190" width="76" height="120" rx="10" fill={C.white} />
      <rect x="112" y="190" width="76" height="46" rx="10" fill={C.leaf} />
      <rect x="134" y="176" width="32" height="16" rx="4" fill={C.grey} />
      <path d="M140 213h20M150 203v20" stroke={C.white} strokeWidth="3.5" />
      <path d="M140 284h20" strokeWidth="3.5" />
      {/* bulb */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <path key={a} d="M650 150v-18" stroke={C.sunDeep} strokeWidth="3.5" transform={`rotate(${a} 650 228)`} />
      ))}
      <circle cx="650" cy="228" r="46" fill={C.sun} />
      <path d="M632 240l10-22 8 16 8-16 10 22" stroke={C.sunDeep} strokeWidth="3" />
      <rect x="630" y="270" width="40" height="30" rx="6" fill={C.grey} />
      {/* resistor */}
      <rect x="430" y="366" width="100" height="48" rx="8" fill={C.sand} />
      <path d="M440 390l10-14 14 28 14-28 14 28 14-28 10 14" stroke={C.dsoil} strokeWidth="3" />
      {/* switch */}
      <circle cx="262" cy="390" r="9" fill={C.grey} />
      <circle cx="340" cy="390" r="9" fill={C.grey} />
      <path d="M262 390l70-34" strokeWidth="7" />
      {/* current */}
      <Flow pts={[[210, 82], [400, 82]]} color={C.deep} width={5} />
      <Flow pts={[[590, 418], [560, 418]]} color={C.deep} width={5} still />
      {[240, 400, 560].map((x) => (
        <g key={x}>
          <circle cx={x} cy="110" r="9" fill={C.sun} />
          <path d={`M${x - 4} 110h8`} strokeWidth="2.500" />
        </g>
      ))}
    </>
  ),
};
