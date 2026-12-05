// Big illustrations: water cycle, photosynthesis, food chain, volcano.
import { GlyphAt } from "../glyphs";
import { Cloud, Flow, Note, Tree, type Scene } from "../kit";
import { C } from "../palette";

function Sun({ x, y, r = 36 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => (
        <path key={a} d={`M${x} ${y - r - 8}v${-(a % 60 ? 12 : 20)}`} stroke={C.sunDeep} strokeWidth="3.5" transform={`rotate(${a} ${x} ${y})`} />
      ))}
      <circle cx={x} cy={y} r={r} fill={C.sun} />
      <path d={`M${x - r * 0.55} ${y - r * 0.2}a${r * 0.6} ${r * 0.6} 0 0 1 ${r * 0.4} ${-r * 0.4}`} stroke={C.white} strokeWidth="3.5" />
    </g>
  );
}

export const waterCycle: Scene = {
  id: "water-cycle",
  title: "The water cycle",
  topic: /water cycle|hydrolog|evaporat|precipitat|condensat/i,
  parts: [
    { id: "sun", name: "Sun", about: "The sun's heat powers the whole cycle.", match: /\b(sun|solar|heat|energy)\b/i, x: 95, y: 126, lx: 95, ly: 160 },
    { id: "ocean", name: "Ocean", about: "Most of Earth's water collects in oceans and lakes.", match: /\b(oceans?|seas?|lakes?|collection|surface water)\b|^water$/i, x: 120, y: 440, lx: 120, ly: 445 },
    { id: "evaporation", name: "Evaporation", about: "Heat turns liquid water into vapor that rises into the air.", match: /evaporat|vapou?r/i, x: 178, y: 262, lx: 105, ly: 228 },
    { id: "transpiration", name: "Transpiration", about: "Plants release water vapor from their leaves.", match: /transpir|plants?/i, x: 412, y: 215, lx: 500, ly: 200 },
    { id: "condensation", name: "Condensation", about: "Rising vapor cools into tiny droplets that form clouds.", match: /condens/i, x: 320, y: 96, lx: 320, ly: 38 },
    { id: "clouds", name: "Clouds", about: "Wind carries clouds, so rain can fall far from where water evaporated.", match: /\b(clouds?|wind)\b/i, x: 630, y: 80, lx: 520, ly: 34 },
    { id: "precipitation", name: "Precipitation", about: "Heavy droplets fall as rain, snow, sleet or hail.", match: /precipitat|rain|snow/i, x: 640, y: 205, lx: 730, ly: 180 },
    { id: "runoff", name: "Runoff", about: "Water flows over land into streams and rivers, back to the ocean.", match: /run-?off|rivers?|streams?/i, x: 455, y: 363, lx: 455, ly: 408 },
    { id: "infiltration", name: "Infiltration", about: "Water soaks down through the soil.", match: /infiltrat|percolat|seep|soak/i, x: 725, y: 385, lx: 640, ly: 368 },
    { id: "groundwater", name: "Groundwater", about: "Water stored underground slowly feeds springs, lakes and rivers.", match: /groundwater|aquifer|undergr/i, x: 560, y: 478, lx: 560, ly: 478 },
  ],
  art: () => (
    <>
      <rect width="800" height="500" fill="#E3EEF3" stroke="none" />
      <Sun x={95} y={88} />
      {/* mountains */}
      <path d="M420 340L548 130l72 110 62-84 118 150v194H420z" fill="#C3C6C4" />
      <path d="M548 130l-34 56 22-8 14 18 16-22 18 12zM682 156l-28 38 18-6 12 14 12-16 14 6z" fill={C.white} />
      {/* land */}
      <path d="M250 420c70-52 160-88 260-104s210-30 290-34v218H250z" fill="#A9CDA0" />
      {/* soil cut-away */}
      <path d="M300 438h500v62H300z" fill={C.soil} />
      <path d="M300 468c40-8 60 8 100 0s60 8 100 0 60 8 100 0 60 8 100 0 60 6 100 0v32H300z" fill={C.water} />
      <path d="M300 438h500" />
      {[340, 400, 470, 610, 680, 760].map((x, i) => (
        <circle key={x} cx={x} cy={452 + (i % 2) * 5} r="3.500" fill={C.dsoil} stroke="none" />
      ))}
      {/* river */}
      <path d="M612 262c-30 30 10 44-40 62s-90 28-130 48-74 30-112 34" stroke={C.ink} strokeWidth="21" />
      <path d="M612 262c-30 30 10 44-40 62s-90 28-130 48-74 30-112 34" stroke={C.water} strokeWidth="15" />
      {/* ocean */}
      <path d="M0 372c30-12 50 10 80 0s50 10 80 0 50 10 80 0 60 6 96 24l-30 104H0z" fill={C.water} />
      <path d="M20 420c20-8 34 8 54 0M150 470c20-8 34 8 54 0M190 410c18-8 30 8 50 0" stroke={C.deep} strokeWidth="2.25" />
      <Tree x={400} y={345} s={0.9} />
      <Tree x={440} y={332} s={1.1} />
      <Tree x={372} y={362} s={0.7} />
      {/* clouds */}
      <Cloud x={320} y={96} s={3.2} />
      <Cloud x={630} y={80} s={3.8} fill="#E1DDD5" />
      {[590, 615, 640, 665, 690].map((x, i) => (
        <path key={x} d={`M${x} ${138 + (i % 2) * 8}l-8 22`} stroke={C.deep} strokeWidth="3.5" />
      ))}
      {[600, 628, 656, 682].map((x, i) => (
        <path key={x} d={`M${x} ${186 + (i % 2) * 8}l-8 22`} stroke={C.deep} strokeWidth="3.5" />
      ))}
      {/* flows */}
      <Flow pts={[[150, 352], [130, 290], [185, 240], [240, 160]]} color={C.orange} />
      <Flow pts={[[425, 262], [400, 215], [380, 150]]} color={C.orange} />
      <Flow pts={[[395, 92], [470, 60], [540, 76]]} color={C.dgrey} width={5} />
      <Flow pts={[[560, 322], [470, 356], [372, 388]]} />
      <Flow pts={[[725, 330], [725, 442]]} width={5} />
      <Flow pts={[[700, 486], [520, 492], [330, 478]]} width={5} />
    </>
  ),
};

export const photosynthesis: Scene = {
  id: "photosynthesis",
  title: "Photosynthesis",
  topic: /photosynth|chlorophyll|chloroplast/i,
  parts: [
    { id: "sunlight", name: "Sunlight", about: "Light energy from the sun powers photosynthesis.", match: /sun|light energy|\blight\b/i, x: 95, y: 126, lx: 95, ly: 160 },
    { id: "co2", name: "Carbon dioxide", about: "The plant takes in carbon dioxide from the air.", match: /carbon dioxide|\bco2\b|co₂/i, x: 664, y: 166, lx: 700, ly: 128 },
    { id: "stomata", name: "Stomata", about: "Tiny pores under the leaf let gases in and out.", match: /stomat/i, x: 470, y: 232, lx: 560, ly: 258, optional: true },
    { id: "water", name: "Water", about: "Roots pull water up from the soil.", match: /^(water|h2o|h₂o)$/i, x: 300, y: 440, lx: 205, ly: 440 },
    { id: "roots", name: "Roots", about: "Roots absorb water and minerals.", match: /roots?|xylem/i, x: 400, y: 440, lx: 500, ly: 455, optional: true },
    { id: "chlorophyll", name: "Chlorophyll", about: "The green pigment in chloroplasts that captures light.", match: /chlorophyll|chloroplast|pigment/i, x: 668, y: 352, lx: 668, ly: 445 },
    { id: "leaf", name: "Leaf", about: "Most photosynthesis happens in the leaves.", match: /\b(lea(f|ves)|plants?)\b/i, x: 290, y: 232, lx: 215, ly: 300, optional: true },
    { id: "glucose", name: "Glucose", about: "The sugar the plant makes and uses for energy and growth.", match: /glucose|sugar|carbohydrate|starch|food/i, x: 314, y: 186, lx: 222, ly: 150 },
    { id: "oxygen", name: "Oxygen", about: "Oxygen is released into the air as a by-product.", match: /oxygen|\bo2\b|o₂/i, x: 584, y: 66, lx: 650, ly: 40 },
  ],
  art: () => (
    <>
      <rect width="800" height="500" fill="#E6EFF2" stroke="none" />
      <path d="M0 380h800v120H0z" fill={C.soil} />
      <path d="M0 380c100-10 200 6 300 0s300-8 500 0" fill="none" stroke={C.ink} />
      <path d="M0 366c120-14 240 8 400 0s260-8 400 0v16H0z" fill="#A9CDA0" />
      <Sun x={95} y={88} />
      {/* light rays */}
      {[
        [140, 120, 262, 198],
        [150, 100, 300, 170],
        [128, 140, 240, 228],
      ].map(([a, b, c, d]) => (
        <path key={a} d={`M${a} ${b}L${c} ${d}`} stroke={C.sun} strokeWidth="7" strokeDasharray="14 10" />
      ))}
      {/* roots */}
      <path d="M400 380v70M400 396c-30 10-50 30-62 60M400 396c30 10 50 30 62 60M400 420c-14 10-22 26-26 44M400 420c14 10 22 26 26 44M338 430c-16 2-30 12-40 26" stroke={C.cream} strokeWidth="6" />
      {/* stem and leaves */}
      <path d="M400 380V120" stroke={C.ink} strokeWidth="16" />
      <path d="M400 380V120" stroke={C.dleaf} strokeWidth="10" />
      <path d="M398 262C330 270 250 250 210 180c80-20 160 6 188 82z" fill={C.leaf} />
      <path d="M398 262c-50-24-110-52-188-82" stroke={C.dleaf} strokeWidth="2.25" />
      <path d="M402 250c70 0 140-30 170-96-76-12-146 22-170 96z" fill={C.leaf} />
      <path d="M402 250c50-30 110-62 170-96" stroke={C.dleaf} strokeWidth="2.25" />
      <path d="M400 130c-34-10-52-40-48-76 36 4 56 34 48 76zM400 130c34-10 52-40 48-76-36 4-56 34-48 76z" fill={C.leaf} />
      {/* glucose */}
      <g transform="translate(330 198)">
        <path d="M0-22l19 11v22L0 22l-19-11v-22z" fill={C.cream} />
        <Note x={0} y={0} size={11}>
          C₆H₁₂O₆
        </Note>
      </g>
      {/* gases */}
      <GlyphAt name="chem:CO₂" x={640} y={186} size={50} tint="#DEDAD2" />
      <GlyphAt name="chem:CO₂" x={700} y={226} size={40} tint="#DEDAD2" />
      <Flow pts={[[612, 190], [560, 196], [500, 214]]} color={C.dgrey} width={5} />
      <GlyphAt name="chem:O₂" x={560} y={72} size={46} tint="#D3E5EE" />
      <GlyphAt name="chem:O₂" x={508} y={40} size={34} tint="#D3E5EE" />
      <Flow pts={[[470, 150], [500, 124], [528, 100]]} color={C.water} width={5} />
      {/* water up the stem */}
      <Flow pts={[[300, 452], [352, 440], [388, 400], [392, 330]]} width={5} />
      {/* zoom: chloroplast */}
      <path d="M470 232L590 300M470 232l110 148" stroke={C.ink} strokeWidth="2" strokeDasharray="5 6" />
      <circle cx="470" cy="232" r="9" fill={C.white} />
      <circle cx="668" cy="352" r="92" fill="#F3F6EC" />
      <ellipse cx="668" cy="352" rx="68" ry="42" fill={C.leaf} />
      {[628, 668, 708].map((x) => (
        <g key={x}>
          {[334, 348, 362].map((y) => (
            <rect key={y} x={x - 14} y={y} width="28" height="11" rx="5.500" fill={C.dleaf} />
          ))}
        </g>
      ))}
    </>
  ),
};

export const foodChain: Scene = {
  id: "food-chain",
  title: "A food chain",
  topic: /food (chain|web)|trophic|ecosystem|producers?|consumers?|predator/i,
  parts: [
    { id: "sun", name: "Sun", about: "Almost all the energy in a food chain starts as sunlight.", match: /\b(sun|sunlight|solar|energy)\b/i, x: 90, y: 124, lx: 90, ly: 158 },
    { id: "producer", name: "Producers", about: "Plants make their own food from sunlight.", match: /producers?|plants?|autotroph|grass|algae/i, x: 150, y: 372, lx: 150, ly: 452 },
    { id: "primary", name: "Primary consumer", about: "Herbivores eat the producers.", match: /primary consumer|herbivor|rabbit|prey|grazer/i, x: 330, y: 402, lx: 330, ly: 452 },
    { id: "secondary", name: "Secondary consumer", about: "Carnivores eat the herbivores.", match: /secondary consumer|carnivor|predator|fox|omnivor/i, x: 520, y: 386, lx: 520, ly: 452 },
    { id: "tertiary", name: "Top predator", about: "Top predators eat other consumers and have no natural predators.", match: /tertiary|apex|top predator|hawk|eagle/i, x: 690, y: 142, lx: 690, ly: 100 },
    { id: "decomposer", name: "Decomposers", about: "Fungi and bacteria break down dead things and return nutrients to the soil.", match: /decompos|fung|bacteri|detritiv|nutrient/i, x: 705, y: 390, lx: 705, ly: 452 },
    { id: "energy", name: "Energy flow", about: "Only about a tenth of the energy passes to the next level.", match: /energy (flow|transfer)|10 ?%|ten percent|trophic level/i, x: 425, y: 300, lx: 425, ly: 248, optional: true },
  ],
  art: () => (
    <>
      <rect width="800" height="500" fill="#E6EFF2" stroke="none" />
      <path d="M0 300c120-40 260-10 400-30s280 10 400-20v250H0z" fill="#BFD9B4" />
      <path d="M0 400c160-24 320 10 480 0s220-16 320-4v104H0z" fill="#A9CDA0" />
      <Sun x={90} y={86} />
      <Cloud x={420} y={90} s={2.6} />
      {/* producers */}
      {[100, 130, 160, 190].map((x, i) => (
        <path key={x} d={`M${x} 410c${i % 2 ? -8 : 8}-24-4-44 ${i % 2 ? 6 : -6}-66`} stroke={C.dleaf} strokeWidth="8" />
      ))}
      <GlyphAt name="flower" x={215} y={368} size={76} />
      <GlyphAt name="rabbit" x={330} y={352} size={104} />
      <GlyphAt name="fox" x={520} y={330} size={112} />
      <GlyphAt name="bird" x={690} y={190} size={108} />
      <GlyphAt name="mushroom" x={680} y={392} size={62} />
      <GlyphAt name="mushroom" x={734} y={404} size={44} />
      <Flow pts={[[130, 132], [140, 220], [150, 300]]} color={C.sunDeep} />
      <Flow pts={[[232, 372], [262, 366]]} color={C.orange} />
      <Flow pts={[[392, 348], [448, 340]]} color={C.orange} />
      <Flow pts={[[578, 300], [620, 262], [650, 232]]} color={C.orange} />
      <Flow pts={[[690, 252], [698, 310], [700, 346]]} color={C.dsoil} width={5} />
    </>
  ),
};

export const volcano: Scene = {
  id: "volcano",
  title: "Inside a volcano",
  topic: /volcan|magma|lava|erupt/i,
  parts: [
    { id: "ash", name: "Ash cloud", about: "Gas and ash blast out during an eruption.", match: /ash|gas(es)?|plume|smoke/i, x: 400, y: 60, lx: 560, ly: 46 },
    { id: "crater", name: "Crater", about: "The bowl-shaped opening at the top.", match: /crater|vent|summit/i, x: 400, y: 150, lx: 250, ly: 120 },
    { id: "lava", name: "Lava", about: "Magma that reaches the surface is called lava.", match: /lava|flow/i, x: 500, y: 250, lx: 640, ly: 210 },
    { id: "conduit", name: "Conduit", about: "The pipe magma rises through.", match: /conduit|pipe|channel/i, x: 400, y: 300, lx: 250, ly: 300 },
    { id: "layers", name: "Rock layers", about: "Old lava and ash build the cone up in layers.", match: /layers?|strat|cone|rock/i, x: 540, y: 350, lx: 690, ly: 340 },
    { id: "chamber", name: "Magma chamber", about: "A pool of molten rock deep underground.", match: /magma|chamber|molten/i, x: 400, y: 440, lx: 200, ly: 440 },
    { id: "crust", name: "Crust", about: "Earth's solid outer layer.", match: /crust|plate|tecton|mantle/i, x: 690, y: 430, lx: 690, ly: 440 },
  ],
  art: () => (
    <>
      <rect width="800" height="500" fill="#E6EFF2" stroke="none" />
      <path d="M0 390h800v110H0z" fill={C.dsoil} />
      <path d="M0 390h800" />
      {/* ash */}
      <path d="M350 150c-40-10-60-50-30-70-10-40 40-60 70-40 30-30 90-10 80 30 40 10 40 60 0 70-20 20-100 30-120 10z" fill="#D3CEC5" />
      {/* cone */}
      <path d="M90 390L350 150h100l260 240z" fill={C.soil} />
      <path d="M170 390L372 196M250 390L390 230M630 390L428 196M550 390L410 230" stroke={C.dsoil} strokeWidth="2.25" />
      {/* lava */}
      <path d="M350 150h100l40 40c20 30 60 40 70 80-30-10-50-40-80-50s-40-30-60-40-50-10-70-30z" fill={C.red} />
      {/* conduit + chamber */}
      <path d="M385 160h30l10 250h-50z" fill={C.orange} />
      <ellipse cx="400" cy="440" rx="130" ry="42" fill={C.orange} />
      <ellipse cx="400" cy="440" rx="130" ry="42" fill="none" />
      <path d="M320 440c20-12 40 12 60 0s40 12 60 0 30 6 40 0" stroke={C.sun} strokeWidth="3" />
      <Flow pts={[[400, 400], [400, 250]]} color={C.sun} width={5} />
      {[
        [320, 100],
        [470, 80],
        [420, 40],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="5" fill={C.red} />
      ))}
    </>
  ),
};
