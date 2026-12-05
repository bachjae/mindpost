// Detailed textbook plates: real anatomy and biology illustrations with labelled parts.
// Art: Servier Medical Art (smart.servier.com, CC BY 3.0) and SwissBioPics (swissbiopics.org, CC BY 4.0),
// found through bioicons.com. Text and leader lines were removed and the files trimmed; colours are flat.
// Each part's x, y is a point on the picture in the plate's own viewBox.
import type { ReactNode } from "react";

/** From a plate's box units to screen pixels. */
export interface ArtMap {
  x: (v: number) => number;
  y: (v: number) => number;
  /** Screen pixels per box unit. */
  s: number;
  /** The drawing's area on screen. */
  x0: number;
  y0: number;
  w: number;
  h: number;
}

export interface PlatePart {
  id: string;
  /** Default name, used when the student's notes don't mention this part. */
  name: string;
  /** One plain sentence about the part. */
  about: string;
  /** Words in a concept that mean this part. */
  match: RegExp;
  x: number;
  y: number;
  /** Only shown when the notes mention it. */
  optional?: boolean;
  /** Drawn by the art itself (a curve, a country): no dot at its point. */
  bare?: boolean;
  /** Colour of its name, matching the line it names (1-3; none = ink). */
  tone?: number;
  /** The name sits inside its node (a short graph-node name): centred on the point, no dot. */
  inside?: boolean;
  /** Sits in a side key (a legend beside the drawing): on phones it isn't tagged, only listed. */
  side?: boolean;
}

export interface Plate {
  id: string;
  title: string;
  /** Words in the topic that suggest this plate. */
  topic: RegExp;
  /** Words that mean the topic is something else (solar cells, optics). */
  not?: RegExp;
  /** The drawing, served from /public. */
  src: string;
  /** The drawing's viewBox: x, y, width, height. */
  box: [number, number, number, number];
  credit: string;
  parts: PlatePart[];
  /** Drawn by the app instead of an image file (maths, maps): gets a mapper from box units to the screen. */
  art?: (m: ArtMap) => ReactNode;
  /** Names sit next to their parts (maps, graphs, geometry) instead of in the margins. */
  inline?: boolean;
  /** Points along the drawn lines, in box units: inline names keep off them. */
  ink?: [number, number][];
  /** The part of the box shown on phones (the side key is listed below instead). */
  narrowBox?: [number, number, number, number];
}

const SERVIER = "Servier Medical Art, CC BY 3.0";
const SWISS = "SwissBioPics, SIB, CC BY 4.0";

export const PLATES: Plate[] = [
  {
    id: "body",
    title: "Major organs of the body",
    topic: /\b(human body|organs|organ systems?|human anatomy|anatomy|body systems?)\b/i,
    not: /\bplants?\b|\bflower/i,
    src: "/atlas/body.svg",
    box: [18, 0, 174, 300],
    credit: SERVIER,
    parts: [
      { id: "brain", name: "Brain", about: "Controls thought, movement and the senses, and runs the nervous system.", match: /brain|nervous system/i, x: 112, y: 24 },
      { id: "trachea", name: "Trachea", about: "The windpipe that carries air down to the lungs.", match: /trachea|windpipe/i, x: 105, y: 98, optional: true },
      { id: "lungs", name: "Lungs", about: "Take oxygen into the blood and remove carbon dioxide.", match: /lung|respirat/i, x: 74, y: 128 },
      { id: "heart", name: "Heart", about: "Pumps blood around the body.", match: /heart|circulat|cardi/i, x: 110, y: 150 },
      { id: "liver", name: "Liver", about: "Cleans the blood, stores energy and makes bile.", match: /liver/i, x: 78, y: 184 },
      { id: "stomach", name: "Stomach", about: "Churns food and starts digesting protein with acid.", match: /stomach|digest/i, x: 131, y: 180 },
      { id: "kidneys", name: "Kidneys", about: "Filter waste out of the blood to make urine.", match: /kidney|renal|urinary|excret/i, x: 83, y: 206 },
      { id: "small-intestine", name: "Small intestine", about: "Where most food is digested and absorbed into the blood.", match: /small intestine|ileum|duodenum|jejunum/i, x: 100, y: 232 },
      { id: "large-intestine", name: "Large intestine", about: "Absorbs water and forms waste into faeces.", match: /large intestine|colon|bowel/i, x: 141, y: 226 },
      { id: "bladder", name: "Bladder", about: "Stores urine until it leaves the body.", match: /bladder/i, x: 105, y: 279 },
    ],
  },
  {
    id: "plant-cell",
    title: "Plant cell",
    topic: /\b(plant cells?|chloroplasts?|cell wall)\b/i,
    src: "/atlas/plant-cell.svg",
    box: [150, 125, 810, 610],
    credit: SWISS,
    parts: [
      { id: "wall", name: "Cell wall", about: "A stiff layer of cellulose that supports the cell and keeps its shape.", match: /cell wall|cellulose/i, x: 193, y: 440 },
      { id: "membrane", name: "Cell membrane", about: "Controls what enters and leaves the cell, just inside the wall.", match: /membrane/i, x: 229, y: 352 },
      { id: "cytoplasm", name: "Cytoplasm", about: "The fluid where the organelles sit and reactions happen.", match: /cytoplasm|cytosol/i, x: 452, y: 636 },
      { id: "vacuole", name: "Vacuole", about: "A large sac of cell sap that keeps the cell firm.", match: /vacuol|cell sap|tonoplast/i, x: 404, y: 420 },
      { id: "nucleus", name: "Nucleus", about: "Holds the DNA and controls the cell's activities.", match: /nucleus|nuclei|\bdna\b/i, x: 728, y: 396 },
      { id: "nucleolus", name: "Nucleolus", about: "Inside the nucleus; makes ribosomes.", match: /nucleolus/i, x: 712, y: 455, optional: true },
      { id: "chloroplast", name: "Chloroplast", about: "Captures light to make sugar in photosynthesis.", match: /chloroplast|chlorophyll|photosynth/i, x: 367, y: 290 },
      { id: "mitochondria", name: "Mitochondria", about: "Release energy from sugar in respiration.", match: /mitochondri|respiration|\batp\b/i, x: 299, y: 345 },
      { id: "er", name: "Endoplasmic reticulum", about: "Folded membranes that make and move proteins and fats.", match: /endoplasmic|reticulum|\ber\b/i, x: 590, y: 450 },
      { id: "ribosomes", name: "Ribosomes", about: "Tiny machines on the rough ER that build proteins.", match: /ribosom/i, x: 576, y: 428, optional: true },
      { id: "golgi", name: "Golgi apparatus", about: "Packages proteins and ships them where they're needed.", match: /golgi/i, x: 651, y: 272 },
      { id: "plasmodesmata", name: "Plasmodesmata", about: "Channels through the wall that join neighbouring cells.", match: /plasmodesm/i, x: 551, y: 660, optional: true },
      { id: "amyloplast", name: "Amyloplast", about: "Stores starch.", match: /amyloplast|starch/i, x: 400, y: 589, optional: true },
    ],
  },
  {
    id: "animal-cell",
    title: "Animal cell",
    topic: /\b(animal cells?|cells?|organelles?|cell structure|cell biology|eukaryot\w*|cytoplasm)\b/i,
    not: /solar|fuel cells?|batter(y|ies)|electro\w*|galvanic|voltaic|spreadsheet|cell ?phones?|mobile|prison|excel|sickle|red blood|white blood|neuron|nerve cells?/i,
    src: "/atlas/animal-cell.svg",
    box: [112, 0, 620, 566],
    credit: SERVIER,
    parts: [
      { id: "membrane", name: "Cell membrane", about: "The thin barrier that controls what enters and leaves the cell.", match: /cell membrane|plasma membrane|membrane/i, x: 509, y: 73 },
      { id: "nucleus", name: "Nucleus", about: "Holds the DNA and controls the cell's activities.", match: /nucleus|nuclei|\bdna\b|chromatin/i, x: 292, y: 232 },
      { id: "nucleolus", name: "Nucleolus", about: "Inside the nucleus; makes ribosomes.", match: /nucleolus/i, x: 318, y: 214, optional: true },
      { id: "cytoplasm", name: "Cytoplasm", about: "The jelly-like fluid where the organelles sit and reactions happen.", match: /cytoplasm|cytosol/i, x: 330, y: 476 },
      { id: "mitochondria", name: "Mitochondria", about: "Release energy from food in respiration: the cell's power stations.", match: /mitochondri|respiration|\batp\b/i, x: 590, y: 258 },
      { id: "rough-er", name: "Rough endoplasmic reticulum", about: "Folded membranes studded with ribosomes that make and move proteins.", match: /rough (er|endoplasmic)|endoplasmic reticulum|\ber\b/i, x: 319, y: 341 },
      { id: "smooth-er", name: "Smooth endoplasmic reticulum", about: "Tubes without ribosomes that make fats and break down toxins.", match: /smooth (er|endoplasmic)/i, x: 238, y: 270, optional: true },
      { id: "golgi", name: "Golgi apparatus", about: "Packages proteins and ships them where they're needed.", match: /golgi/i, x: 318, y: 157 },
      { id: "ribosomes", name: "Ribosomes", about: "Tiny machines that build proteins.", match: /ribosom/i, x: 490, y: 349 },
      { id: "lysosome", name: "Lysosome", about: "A sac of enzymes that breaks down waste and worn-out parts.", match: /lysosom/i, x: 488, y: 141, optional: true },
      { id: "vacuole", name: "Vacuole", about: "A small storage sac for water and nutrients.", match: /vacuol|vesicle/i, x: 629, y: 396, optional: true },
      { id: "centrosome", name: "Centrosome", about: "Organises the fibres that pull chromosomes apart when the cell divides.", match: /centrosom|centriol/i, x: 452, y: 307, optional: true },
      { id: "microtubule", name: "Microtubules", about: "Hollow fibres of the cytoskeleton that give the cell shape and move things.", match: /microtubul|cytoskelet/i, x: 556, y: 188, optional: true },
    ],
  },
  {
    id: "heart",
    title: "Inside the heart",
    topic: /\b(heart|cardiac|circulatory system|blood circulation|ventricles?|atri(a|um))\b/i,
    src: "/atlas/heart.svg",
    box: [0, 0, 308, 393],
    credit: SERVIER,
    parts: [
      { id: "aorta", name: "Aorta", about: "The main artery: carries oxygen-rich blood from the left ventricle to the body.", match: /aorta/i, x: 172, y: 38 },
      { id: "svc", name: "Superior vena cava", about: "Brings oxygen-poor blood from the upper body into the right atrium.", match: /superior vena|vena cava|venae cavae/i, x: 66, y: 94 },
      { id: "ivc", name: "Inferior vena cava", about: "Brings oxygen-poor blood from the lower body into the right atrium.", match: /inferior vena/i, x: 68, y: 372, optional: true },
      { id: "pulmonary-artery", name: "Pulmonary artery", about: "Carries oxygen-poor blood from the right ventricle to the lungs.", match: /pulmonary arter/i, x: 198, y: 104 },
      { id: "pulmonary-veins", name: "Pulmonary veins", about: "Bring oxygen-rich blood from the lungs into the left atrium.", match: /pulmonary vein/i, x: 271, y: 168 },
      { id: "right-atrium", name: "Right atrium", about: "Receives blood from the body.", match: /right atri/i, x: 70, y: 214 },
      { id: "left-atrium", name: "Left atrium", about: "Receives blood from the lungs.", match: /left atri/i, x: 218, y: 182 },
      { id: "right-ventricle", name: "Right ventricle", about: "Pumps blood to the lungs.", match: /right ventric/i, x: 176, y: 338 },
      { id: "left-ventricle", name: "Left ventricle", about: "Has the thickest wall: pumps blood to the whole body.", match: /left ventric/i, x: 252, y: 300 },
      { id: "tricuspid", name: "Tricuspid valve", about: "Stops blood flowing back from the right ventricle into the right atrium.", match: /tricuspid|atrioventricular|\bvalves?\b/i, x: 112, y: 272 },
      { id: "mitral", name: "Mitral valve", about: "Stops blood flowing back from the left ventricle into the left atrium.", match: /mitral|bicuspid/i, x: 212, y: 246, optional: true },
      { id: "aortic-valve", name: "Aortic valve", about: "Opens to let blood out into the aorta and shuts so it can't come back.", match: /aortic valve|semilunar/i, x: 143, y: 198, optional: true },
      { id: "septum", name: "Septum", about: "The wall that keeps the two sides of the heart apart.", match: /septum/i, x: 214, y: 330, optional: true },
    ],
  },
  {
    id: "digestive",
    title: "Digestive system",
    topic: /\b(digesti\w*|gut|alimentary canal|intestines?|stomach)\b/i,
    not: /anaerobic|digestate|digest of/i,
    src: "/atlas/digestive.svg",
    box: [110, 40, 210, 525],
    credit: SERVIER,
    parts: [
      { id: "mouth", name: "Mouth", about: "Teeth chew food and saliva starts digesting starch.", match: /mouth|saliva|teeth|oral/i, x: 152, y: 112 },
      { id: "esophagus", name: "Oesophagus", about: "The tube that pushes food down to the stomach by peristalsis.", match: /o?esophag|gullet|peristal/i, x: 211, y: 194 },
      { id: "liver", name: "Liver", about: "Makes bile, which breaks fat into small droplets.", match: /liver|bile\b/i, x: 140, y: 280 },
      { id: "gallbladder", name: "Gall bladder", about: "Stores bile and releases it into the small intestine.", match: /gall/i, x: 150, y: 318, optional: true },
      { id: "stomach", name: "Stomach", about: "Churns food with acid and enzymes that digest protein.", match: /stomach|gastric|pepsin/i, x: 225, y: 320 },
      { id: "pancreas", name: "Pancreas", about: "Makes digestive enzymes and the hormone insulin.", match: /pancrea|insulin|enzyme/i, x: 186, y: 374 },
      { id: "duodenum", name: "Duodenum", about: "The first part of the small intestine, where bile and enzymes are added.", match: /duoden/i, x: 162, y: 370, optional: true },
      { id: "small-intestine", name: "Small intestine", about: "Where most food is digested and absorbed through the villi.", match: /small intestine|ileum|villi|absor/i, x: 232, y: 432 },
      { id: "large-intestine", name: "Large intestine", about: "Absorbs water from what is left.", match: /large intestine|colon|bowel/i, x: 149, y: 419 },
      { id: "appendix", name: "Appendix", about: "A small pouch off the large intestine.", match: /appendix/i, x: 174, y: 498, optional: true },
      { id: "rectum", name: "Rectum", about: "Stores faeces until they leave through the anus.", match: /rectum|anus|faeces|feces|egest/i, x: 205, y: 545 },
      { id: "spleen", name: "Spleen", about: "Filters the blood; not part of digestion, though it sits beside the stomach.", match: /spleen/i, x: 271, y: 330, optional: true },
    ],
  },
  {
    id: "lungs",
    title: "Lungs and airways",
    topic: /\b(lungs?|breathing|respiratory system|gas exchange|airways?)\b/i,
    src: "/atlas/lungs.svg",
    box: [0, 0, 367, 417],
    credit: SERVIER,
    parts: [
      { id: "larynx", name: "Larynx", about: "The voice box at the top of the windpipe.", match: /larynx|voice box/i, x: 176, y: 22 },
      { id: "trachea", name: "Trachea", about: "The windpipe, held open by rings of cartilage.", match: /trachea|windpipe|cartilage/i, x: 176, y: 120 },
      { id: "bronchi", name: "Bronchi", about: "The two tubes that branch from the trachea into each lung.", match: /bronch/i, x: 168, y: 202 },
      { id: "right-lung", name: "Right lung", about: "Has three lobes.", match: /right lung|lung|alveol/i, x: 92, y: 300 },
      { id: "left-lung", name: "Left lung", about: "Has two lobes, leaving room for the heart.", match: /left lung/i, x: 262, y: 160 },
      { id: "pleura", name: "Pleural membranes", about: "Two slippery layers that let the lungs slide as they move.", match: /pleura/i, x: 38, y: 230 },
      { id: "ribs", name: "Ribs", about: "Protect the lungs; the muscles between them lift the chest to breathe in.", match: /\bribs?\b|intercostal/i, x: 22, y: 214, optional: true },
      { id: "diaphragm", name: "Diaphragm", about: "The sheet of muscle under the lungs that flattens when you breathe in.", match: /diaphragm/i, x: 184, y: 400 },
    ],
  },
  {
    id: "eye",
    title: "The eye",
    topic: /\b(the eye|human eye|eyes?|eyeball|vision|retina)\b/i,
    not: /optics|refraction|convex|concave|mirror|hurricane|storm|visual pathway|optic chiasm|visual cortex/i,
    src: "/atlas/eye.svg",
    box: [0, 0, 377, 329],
    credit: SERVIER,
    parts: [
      { id: "cornea", name: "Cornea", about: "The clear front window that bends light into the eye.", match: /cornea/i, x: 14, y: 160 },
      { id: "iris", name: "Iris", about: "The coloured ring of muscle that controls the size of the pupil.", match: /iris/i, x: 44, y: 120 },
      { id: "pupil", name: "Pupil", about: "The opening in the iris that lets light in.", match: /pupil/i, x: 36, y: 166 },
      { id: "lens", name: "Lens", about: "Changes shape to focus light on the retina.", match: /\blens\b|focus/i, x: 70, y: 162 },
      { id: "ciliary", name: "Ciliary muscle", about: "Pulls on the lens to change its shape.", match: /ciliary|suspensory/i, x: 60, y: 86, optional: true },
      { id: "vitreous", name: "Vitreous humour", about: "Clear jelly that fills the eye and keeps its shape.", match: /vitreous|humou?r/i, x: 170, y: 170, optional: true },
      { id: "retina", name: "Retina", about: "The light-sensitive layer of rods and cones at the back of the eye.", match: /retina|rods?\b|cones?\b/i, x: 276, y: 262 },
      { id: "choroid", name: "Choroid", about: "A layer of blood vessels that feeds the retina.", match: /choroid/i, x: 290, y: 68, optional: true },
      { id: "sclera", name: "Sclera", about: "The tough white outer coat of the eye.", match: /sclera/i, x: 306, y: 56 },
      { id: "optic-nerve", name: "Optic nerve", about: "Carries signals from the retina to the brain.", match: /optic nerve|nerve/i, x: 352, y: 190 },
    ],
  },
  {
    id: "ear",
    title: "The ear",
    topic: /\b(the ear|human ear|ears|hearing|cochlea|eardrum)\b/i,
    src: "/atlas/ear.svg",
    box: [0, 0, 545, 451],
    credit: SERVIER,
    parts: [
      { id: "pinna", name: "Outer ear", about: "The pinna funnels sound waves into the ear canal.", match: /pinna|outer ear|auricle/i, x: 50, y: 168 },
      { id: "canal", name: "Ear canal", about: "Carries sound to the eardrum.", match: /canal|auditory canal|meatus/i, x: 228, y: 240 },
      { id: "eardrum", name: "Eardrum", about: "A thin membrane that vibrates when sound hits it.", match: /eardrum|tympan/i, x: 338, y: 250 },
      { id: "ossicles", name: "Ossicles", about: "Three tiny bones (hammer, anvil, stirrup) that pass the vibrations on and make them bigger.", match: /ossicle|hammer|anvil|stirrup|malleus|incus|stapes|middle ear/i, x: 342, y: 196 },
      { id: "semicircular", name: "Semicircular canals", about: "Fluid-filled loops that sense balance.", match: /semicircular|balance/i, x: 386, y: 158 },
      { id: "cochlea", name: "Cochlea", about: "A coiled tube whose hair cells turn vibrations into nerve signals.", match: /cochlea|inner ear|hair cells?/i, x: 448, y: 214 },
      { id: "nerve", name: "Auditory nerve", about: "Carries the signals to the brain.", match: /auditory nerve|nerve/i, x: 492, y: 168 },
      { id: "eustachian", name: "Eustachian tube", about: "Joins the middle ear to the throat to keep the air pressure equal.", match: /eustachian/i, x: 436, y: 338, optional: true },
    ],
  },
  {
    id: "brain",
    title: "The brain",
    topic: /\b(brain|cerebr\w*|cerebellum|nervous system)\b/i,
    not: /brainstorm/i,
    src: "/atlas/brain.svg",
    box: [0, 0, 391, 398],
    credit: SERVIER,
    parts: [
      { id: "frontal", name: "Frontal lobe", about: "Planning, decisions, personality and movement.", match: /frontal/i, x: 304, y: 98 },
      { id: "parietal", name: "Parietal lobe", about: "Touch, temperature and knowing where your body is.", match: /parietal/i, x: 156, y: 64 },
      { id: "occipital", name: "Occipital lobe", about: "Vision.", match: /occipital/i, x: 42, y: 128 },
      { id: "temporal", name: "Temporal lobe", about: "Hearing, language and memory.", match: /temporal/i, x: 178, y: 218 },
      { id: "cerebrum", name: "Cerebrum", about: "The largest part, with a folded cortex for thought and the senses.", match: /cerebrum|cerebral|cortex/i, x: 224, y: 132, optional: true },
      { id: "cerebellum", name: "Cerebellum", about: "Coordinates movement and balance.", match: /cerebellum/i, x: 116, y: 284 },
      { id: "brainstem", name: "Brain stem", about: "Runs automatic jobs such as breathing and heart rate.", match: /brain ?stem|medulla|pons/i, x: 178, y: 344 },
      { id: "spinal-cord", name: "Spinal cord", about: "Carries messages between the brain and the body.", match: /spinal/i, x: 176, y: 388, optional: true },
    ],
  },
  {
    id: "skin",
    title: "Layers of the skin",
    topic: /\b(skin|epidermis|dermis|integumentary)\b/i,
    src: "/atlas/skin.svg",
    box: [0, 0, 577, 556],
    credit: SERVIER,
    parts: [
      { id: "epidermis", name: "Epidermis", about: "The thin outer layer of constantly renewed cells that keeps germs out.", match: /epidermis/i, x: 376, y: 90 },
      { id: "dermis", name: "Dermis", about: "The thick middle layer with blood vessels, nerves and glands.", match: /\bdermis/i, x: 330, y: 262 },
      { id: "hypodermis", name: "Fat layer", about: "The hypodermis: fat that insulates and cushions.", match: /hypodermis|subcutaneous|fat\b|adipose/i, x: 150, y: 470 },
      { id: "hair", name: "Hair", about: "Grows from a follicle and helps keep heat in.", match: /^hair$|\bhair shaft/i, x: 548, y: 40 },
      { id: "follicle", name: "Hair follicle", about: "The pocket in the skin a hair grows from.", match: /follicle/i, x: 512, y: 262 },
      { id: "sebaceous", name: "Oil gland", about: "The sebaceous gland oils the hair and skin.", match: /sebaceous|oil gland|sebum/i, x: 546, y: 202, optional: true },
      { id: "sweat", name: "Sweat gland", about: "Makes sweat, which cools the skin as it evaporates.", match: /sweat|sudoriferous/i, x: 440, y: 376 },
      { id: "pore", name: "Pore", about: "Where sweat comes out onto the surface.", match: /pore/i, x: 442, y: 136, optional: true },
      { id: "vessels", name: "Blood vessels", about: "Widen to lose heat and narrow to keep it in.", match: /blood vessel|capillar|arter|vein/i, x: 202, y: 232 },
      { id: "receptor", name: "Touch receptors", about: "Nerve endings that sense touch and pressure.", match: /receptor|nerve|corpuscle|sensor/i, x: 128, y: 262 },
    ],
  },
  {
    id: "tooth",
    title: "Inside a tooth",
    topic: /\b(tooth|teeth|dental|enamel)\b/i,
    src: "/atlas/tooth.svg",
    box: [92, 30, 300, 470],
    credit: SERVIER,
    parts: [
      { id: "enamel", name: "Enamel", about: "The hardest substance in the body, covering the crown.", match: /enamel/i, x: 300, y: 64 },
      { id: "dentine", name: "Dentine", about: "Bone-like layer under the enamel.", match: /dentin/i, x: 288, y: 98 },
      { id: "pulp", name: "Pulp", about: "The soft centre with nerves and blood vessels.", match: /pulp|nerve|blood vessel/i, x: 270, y: 174 },
      { id: "gum", name: "Gum", about: "Soft tissue that seals around the tooth.", match: /gum|gingiva/i, x: 338, y: 132 },
      { id: "cementum", name: "Cementum", about: "Covers the root and anchors it to the jaw.", match: /cementum/i, x: 316, y: 306 },
      { id: "bone", name: "Jaw bone", about: "Holds the roots firmly in place.", match: /bone|jaw|alveolar/i, x: 229, y: 386 },
      { id: "crown", name: "Crown", about: "The part above the gum.", match: /crown/i, x: 190, y: 76, optional: true },
      { id: "root", name: "Root", about: "The part below the gum, held in the jaw.", match: /root/i, x: 160, y: 332, optional: true },
    ],
  },
  {
    id: "bacterium",
    title: "Bacterial cell",
    topic: /\b(bacteri\w*|prokaryot\w*)\b/i,
    not: /phage/i,
    src: "/atlas/bacterium.svg",
    box: [0, 0, 395, 442],
    credit: SERVIER,
    parts: [
      { id: "flagellum", name: "Flagellum", about: "A whip-like tail that spins to move the cell.", match: /flagell/i, x: 54, y: 254 },
      { id: "pili", name: "Pili", about: "Hair-like threads that help the cell stick to surfaces.", match: /pil(i|us)|fimbri/i, x: 182, y: 58 },
      { id: "capsule", name: "Capsule", about: "A slimy outer layer that protects the cell.", match: /capsule|slime/i, x: 118, y: 120 },
      { id: "wall", name: "Cell wall", about: "A rigid layer that gives the cell its shape.", match: /cell wall|peptidoglycan/i, x: 84, y: 189 },
      { id: "membrane", name: "Cell membrane", about: "Controls what enters and leaves.", match: /membrane/i, x: 236, y: 218 },
      { id: "cytoplasm", name: "Cytoplasm", about: "Where the cell's reactions happen.", match: /cytoplasm/i, x: 130, y: 168 },
      { id: "nucleoid", name: "Nucleoid (DNA)", about: "One loop of DNA, free in the cytoplasm, with no nucleus around it.", match: /nucleoid|\bdna\b|chromosome|genetic/i, x: 198, y: 178 },
      { id: "ribosomes", name: "Ribosomes", about: "Build proteins.", match: /ribosom/i, x: 246, y: 198 },
    ],
  },
  {
    id: "mitochondrion",
    title: "Mitochondrion",
    topic: /\b(mitochondri\w*|cellular respiration|krebs|electron transport)\b/i,
    src: "/atlas/mitochondrion.svg",
    box: [0, 0, 253, 125],
    credit: SERVIER,
    parts: [
      { id: "outer", name: "Outer membrane", about: "The smooth outer boundary.", match: /outer membrane/i, x: 76, y: 7 },
      { id: "inner", name: "Inner membrane", about: "Where the electron transport chain makes most of the ATP.", match: /inner membrane|electron transport/i, x: 32, y: 30 },
      { id: "cristae", name: "Cristae", about: "Folds of the inner membrane that give more room for making ATP.", match: /crista/i, x: 80, y: 48 },
      { id: "matrix", name: "Matrix", about: "The fluid inside, where the Krebs cycle happens.", match: /matrix|krebs|citric/i, x: 121, y: 90 },
      { id: "intermembrane", name: "Intermembrane space", about: "The gap between the two membranes.", match: /intermembrane/i, x: 15, y: 64, optional: true },
    ],
  },
  {
    id: "neuron",
    title: "Motor neuron",
    topic: /\b(neurons?|nerve cells?|motor neurons?|action potentials?|myelin\w*|axons?|nerve impulses?|neuromuscular)\b/i,
    not: /neural network|deep learning/i,
    src: "/atlas/neuron.svg",
    box: [95, 15, 195, 375],
    credit: "DBCLS, CC BY 4.0",
    parts: [
      { id: "dendrites", name: "Dendrites", about: "Branches that pick up signals from other neurons.", match: /dendrit/i, x: 155, y: 70 },
      { id: "body", name: "Cell body", about: "Holds the nucleus and adds up the signals coming in.", match: /cell body|soma\b/i, x: 192, y: 106 },
      { id: "nucleus", name: "Nucleus", about: "Holds the DNA and runs the cell.", match: /nucleus/i, x: 210, y: 82 },
      { id: "hillock", name: "Axon hillock", about: "Where the action potential starts once the signal passes threshold.", match: /hillock|threshold|trigger zone/i, x: 207, y: 136, optional: true },
      { id: "myelin", name: "Myelin sheath", about: "Fatty insulation that makes the signal travel faster.", match: /myelin|schwann/i, x: 190, y: 210 },
      { id: "node", name: "Node of Ranvier", about: "Gaps in the myelin where the signal jumps from node to node.", match: /ranvier|saltatory|\bnodes?\b/i, x: 199, y: 173, optional: true },
      { id: "axon", name: "Axon", about: "The long fibre that carries the action potential away from the cell body.", match: /axon(?! (hillock|terminal))|action potential|impulse/i, x: 172, y: 312 },
      { id: "terminals", name: "Axon terminals", about: "Branch ends that release neurotransmitter onto the next cell.", match: /terminal|bouton|neurotransmit|synap/i, x: 160, y: 336 },
      { id: "muscle", name: "Muscle fibre", about: "The cell the neuron tells to contract.", match: /muscle|effector|neuromuscular/i, x: 118, y: 371, optional: true },
    ],
  },
  {
    id: "mitosis",
    title: "Stages of mitosis",
    topic: /\b(mitosis|mitotic|cell division|cell cycle|prophase|metaphase|anaphase|telophase|cytokinesis)\b/i,
    not: /meiosis/i,
    src: "/atlas/mitosis.svg",
    box: [0, 0, 381, 441],
    credit: SERVIER,
    parts: [
      { id: "interphase", name: "Interphase", about: "The cell grows and copies its DNA; chromatin is spread out.", match: /interphase|\bs phase|replicat/i, x: 89, y: 161 },
      { id: "prophase", name: "Prophase", about: "Chromatin coils up into chromosomes you can see.", match: /\bprophase\b/i, x: 204, y: 38 },
      { id: "prometaphase", name: "Prometaphase", about: "The nuclear envelope breaks down and spindle fibres reach the chromosomes.", match: /prometaphase|nuclear envelope/i, x: 321, y: 159, optional: true },
      { id: "metaphase", name: "Metaphase", about: "Chromosomes line up across the middle of the cell.", match: /metaphase|equator|line up/i, x: 322, y: 278 },
      { id: "anaphase", name: "Anaphase", about: "Sister chromatids are pulled to opposite ends.", match: /anaphase|chromatids? separat/i, x: 204, y: 405 },
      { id: "telophase", name: "Telophase", about: "Two new nuclei form and the cell starts to pinch in.", match: /telophase/i, x: 204, y: 374, optional: true },
      { id: "cytokinesis", name: "Cytokinesis", about: "The cytoplasm splits, leaving two identical daughter cells.", match: /cytokinesis|daughter cells?|cleavage/i, x: 96, y: 289 },
      { id: "spindle", name: "Spindle fibres", about: "Protein fibres that pull the chromosomes apart.", match: /spindle|microtubul|centrosom|centriol/i, x: 349, y: 265, optional: true },
    ],
  },
  {
    id: "dna",
    title: "The DNA double helix",
    topic: /\b(dna|double helix|base pairs?|nucleotides?|deoxyribo\w*|genetic code|nitrogenous bases?)\b/i,
    not: /replication fork|transcription|translation/i,
    src: "/atlas/dna.svg",
    box: [100, 0, 340, 792],
    credit: "James Lloyd, CC0",
    parts: [
      { id: "backbone", name: "Sugar-phosphate backbone", about: "Each strand's spine of alternating sugar and phosphate.", match: /backbone|phosphate|deoxyribose|sugar/i, x: 266, y: 370 },
      { id: "pair", name: "Base pair", about: "A on one strand pairs with T, and G with C, across the helix.", match: /base pair|complementary|adenine|thymine|guanine|cytosine|\bbases?\b/i, x: 306, y: 305 },
      { id: "hbonds", name: "Hydrogen bonds", about: "Weak bonds that hold the two bases of a pair together.", match: /hydrogen bond/i, x: 296, y: 440, optional: true },
      { id: "nucleotide", name: "Nucleotide", about: "One unit: a sugar, a phosphate and a base.", match: /nucleotide/i, x: 195, y: 182, optional: true },
      { id: "helix", name: "Double helix", about: "Two strands that run in opposite directions, twisted around each other.", match: /double helix|helix|antiparallel|strand/i, x: 390, y: 652 },
    ],
  },
  {
    id: "virus",
    title: "Influenza virus",
    topic: /\b(virus\w*|viral|influenza|flu|virion|enveloped)\b/i,
    not: /computer virus|malware|phage/i,
    src: "/atlas/virus.svg",
    box: [0, -4, 326, 336],
    credit: SERVIER,
    parts: [
      { id: "envelope", name: "Envelope", about: "A fatty membrane taken from the host cell it budded out of.", match: /envelope|lipid|membrane/i, x: 40, y: 150 },
      { id: "ha", name: "Haemagglutinin", about: "Spike protein that grabs the host cell so the virus can get in.", match: /h(a)?emagglutinin|\bha\b|spike|attach/i, x: 238, y: 115 },
      { id: "na", name: "Neuraminidase", about: "Enzyme that cuts new viruses free from the host cell.", match: /neuraminidase|\bna\b|release/i, x: 248, y: 59 },
      { id: "matrix", name: "Matrix protein", about: "A protein layer under the envelope that gives the virus its shape.", match: /matrix|capsid|\bm1\b|protein coat/i, x: 86, y: 148 },
      { id: "genome", name: "RNA genome", about: "Eight pieces of RNA carrying the virus's genes.", match: /\brna\b|genome|genetic material|nucleic/i, x: 152, y: 165 },
    ],
  },
  {
    id: "nephron",
    title: "Nephron",
    topic: /\b(nephrons?|glomerul\w*|loop of henle|bowman\w*|renal tubules?|collecting ducts?|ultrafiltration|selective reabsorption|urine formation)\b/i,
    src: "/atlas/nephron.svg",
    box: [0, 0, 297.92, 457.97],
    credit: "Emily A. Daniel, via bioicons, CC0",
    parts: [
      { id: "glomerulus", name: "Glomerulus", about: "A knot of capillaries where blood pressure pushes water and small solutes out of the blood.", match: /glomerul|ultrafiltrat|filtrat/i, x: 90, y: 65 },
      { id: "bowman", name: "Bowman's capsule", about: "The cup around the glomerulus that collects the filtrate.", match: /bowman|capsule/i, x: 95, y: 13 },
      { id: "arterioles", name: "Afferent and efferent arterioles", about: "Blood comes in by the wider afferent arteriole and leaves by the narrower efferent one, which keeps the pressure high.", match: /arteriol|afferent|efferent/i, x: 143, y: 70, optional: true },
      { id: "pct", name: "Proximal convoluted tubule", about: "Takes back all the glucose and amino acids and most of the water and salt.", match: /proximal|\bpct\b|selective reabsorption|glucose/i, x: 45, y: 165 },
      { id: "descending", name: "Descending limb", about: "Lets water out into the salty medulla but not salt.", match: /descending/i, x: 115, y: 320 },
      { id: "loop", name: "Loop of Henle", about: "Builds up a salt gradient in the medulla so the kidney can make concentrated urine.", match: /loop of henle|henle|countercurrent|medulla/i, x: 128, y: 450 },
      { id: "ascending", name: "Ascending limb", about: "Pumps salt out but lets no water follow.", match: /ascending/i, x: 150, y: 320 },
      { id: "dct", name: "Distal convoluted tubule", about: "Fine-tunes salt and pH under the control of hormones like aldosterone.", match: /distal|\bdct\b|aldosterone/i, x: 200, y: 90 },
      { id: "collecting", name: "Collecting duct", about: "ADH opens water channels here so more water returns to the blood.", match: /collecting|\badh\b|antidiuretic|aquaporin|urine/i, x: 284, y: 150 },
    ],
  },
  {
    id: "meiosis",
    title: "Meiosis",
    topic: /\b(meiosis|meiotic|gametes?|gametogenesis|crossing over|homologous chromosomes?|haploid|independent assortment|chiasmata)\b/i,
    not: /mitosis/i,
    src: "/atlas/meiosis.svg",
    box: [0, 0, 573.808, 347.376],
    credit: SERVIER,
    parts: [
      { id: "parent", name: "Diploid parent cell", about: "Has two copies of each chromosome, one from each parent.", match: /diploid|parent cell|2n\b|interphase/i, x: 60, y: 190 },
      { id: "pairs", name: "Homologous pairs", about: "Copied chromosomes line up with their partner in prophase I.", match: /homolog|pairs?\b|bivalent|synapsis|prophase/i, x: 221, y: 160 },
      { id: "crossing", name: "Crossing over", about: "Partners swap pieces of DNA, making new mixes of alleles.", match: /crossing over|chiasma|recombin/i, x: 250, y: 195 },
      { id: "meiosis1", name: "Meiosis I", about: "The pairs separate, so each new cell gets one of each chromosome.", match: /meiosis i\b|first division|reduction|independent assortment|anaphase i\b/i, x: 395, y: 85 },
      { id: "meiosis2", name: "Meiosis II", about: "The sister chromatids separate, like in mitosis.", match: /meiosis ii|second division|chromatids|anaphase ii/i, x: 533, y: 130 },
      { id: "gametes", name: "Haploid gametes", about: "Four cells, each with half the chromosomes and a new mix of genes.", match: /gamete|haploid|\bn\b|egg|sperm|four (daughter )?cells/i, x: 533, y: 305 },
    ],
  },
  {
    id: "phage",
    title: "Bacteriophage",
    topic: /\b(bacteriophages?|phages?|t4|lytic|lysogenic)\b/i,
    src: "/atlas/phage.svg",
    box: [65, 20, 385, 530],
    credit: "James Lloyd, via bioicons, CC0",
    parts: [
      { id: "capsid", name: "Capsid head", about: "A protein shell that holds the virus's DNA.", match: /capsid|head|protein coat/i, x: 266, y: 141 },
      { id: "dna", name: "DNA", about: "The phage's genes, injected into the bacterium.", match: /\bdna\b|genome|genetic/i, x: 230, y: 115, optional: true },
      { id: "collar", name: "Collar", about: "Joins the head to the tail.", match: /collar|neck/i, x: 258, y: 223, optional: true },
      { id: "sheath", name: "Tail sheath", about: "Contracts to drive the hollow tail tube through the cell wall.", match: /sheath|tail|inject/i, x: 258, y: 322 },
      { id: "baseplate", name: "Baseplate", about: "Anchors the tail to the bacterium's surface.", match: /base ?plate/i, x: 262, y: 433 },
      { id: "fibres", name: "Tail fibres", about: "Find and grab receptors on the right kind of bacterium.", match: /fib(re|er)s?|attach|adsor|receptor/i, x: 128, y: 448 },
      { id: "pins", name: "Tail pins", about: "Spikes that pin the phage to the cell wall.", match: /pins?|spikes?/i, x: 93, y: 509, optional: true },
    ],
  },
  {
    id: "villi",
    title: "Villi of the small intestine",
    topic: /\b(vill(us|i)|microvill\w*|lacteals?|absorption in the (small )?intestine|intestinal lining)\b/i,
    src: "/atlas/villi.svg",
    box: [180, 60, 400, 365],
    credit: SERVIER,
    parts: [
      { id: "villus", name: "Villus", about: "A finger-like fold that gives the gut a huge surface for absorbing food.", match: /vill(us|i)\b|surface area/i, x: 316, y: 163 },
      { id: "microvilli", name: "Microvilli", about: "Tiny folds on each cell that add even more surface.", match: /microvill|brush border/i, x: 468, y: 76 },
      { id: "epithelium", name: "Epithelial cells", about: "A single layer of cells, so food has a short way to go.", match: /epitheli|enterocyte|one cell thick|thin wall/i, x: 220, y: 223 },
      { id: "goblet", name: "Goblet cell", about: "Makes mucus that protects the lining.", match: /goblet|mucus/i, x: 231, y: 101, optional: true },
      { id: "capillaries", name: "Capillary network", about: "Picks up sugars and amino acids and carries them to the liver.", match: /capillar|blood supply|glucose|amino acid/i, x: 479, y: 228 },
      { id: "lacteal", name: "Lacteal", about: "A lymph vessel that takes up fats.", match: /lacteal|lymph|fat|lipid/i, x: 256, y: 392 },
      { id: "arteriole", name: "Arteriole", about: "Brings blood in.", match: /arteriol|artery/i, x: 520, y: 403, optional: true },
      { id: "venule", name: "Venule", about: "Takes blood away to the hepatic portal vein.", match: /venule|vein|portal/i, x: 440, y: 403, optional: true },
    ],
  },
  {
    id: "optic-pathway",
    title: "The visual pathway",
    topic: /\b(visual pathways?|optic (chiasm|tracts?|radiations?)|lateral geniculate|\blgn\b|visual cortex|visual fields?|hemianopia|primary visual)\b/i,
    src: "/atlas/optic-pathway.svg",
    box: [50, 30, 350, 485],
    credit: SERVIER,
    parts: [
      { id: "retina", name: "Retina", about: "Turns light into nerve signals; each half sees the opposite half of the world.", match: /retina|photorecept|rods?\b|cones?\b|ganglion/i, x: 172, y: 72 },
      { id: "nerve", name: "Optic nerve", about: "Carries signals from one eye toward the brain.", match: /optic nerve/i, x: 292, y: 157 },
      { id: "chiasm", name: "Optic chiasm", about: "Fibres from the inner half of each retina cross to the other side here.", match: /chiasm|decussat|cross/i, x: 227, y: 261 },
      { id: "tract", name: "Optic tract", about: "Now carries the opposite half of the visual field from both eyes.", match: /optic tract/i, x: 269, y: 309 },
      { id: "lgn", name: "Lateral geniculate nucleus", about: "A relay station in the thalamus that sorts and passes the signals on.", match: /geniculate|\blgn\b|thalam/i, x: 276, y: 360 },
      { id: "radiations", name: "Optic radiations", about: "Fan out through the brain to the back of the head.", match: /radiation|meyer/i, x: 288, y: 421 },
      { id: "cortex", name: "Primary visual cortex", about: "In the occipital lobe; where seeing is first put together.", match: /visual cortex|occipital|\bv1\b|striate/i, x: 276, y: 492 },
    ],
  },
  {
    id: "translation",
    title: "Translation",
    topic: /\b(protein synthesis|translation of mrna|mrna translation|ribosomes?|trna|codons?|anticodons?|polypeptides?)\b/i,
    src: "/atlas/translation.svg",
    box: [0, 0, 620.485, 445.077],
    credit: SERVIER,
    parts: [
      { id: "mrna", name: "mRNA", about: "The copy of a gene, read three bases at a time.", match: /\bmrna\b|messenger/i, x: 330, y: 150 },
      { id: "codon", name: "Codon", about: "Three bases on the mRNA that stand for one amino acid.", match: /\bcodons?\b|triplet|genetic code/i, x: 348, y: 164 },
      { id: "ribosome", name: "Ribosome", about: "Reads the mRNA and joins amino acids together.", match: /ribosom|rrna|large subunit/i, x: 133, y: 150 },
      { id: "subunit", name: "Small subunit", about: "The other half of the ribosome, which clamps onto the mRNA at the start codon.", match: /small subunit|start codon|initiat/i, x: 255, y: 58, optional: true },
      { id: "anticodon", name: "Anticodon", about: "Three bases on the tRNA that pair with the codon.", match: /anticodon|base pair|complementary/i, x: 131, y: 246 },
      { id: "trna", name: "tRNA", about: "Brings the matching amino acid to the ribosome.", match: /\btrna\b|transfer rna/i, x: 131, y: 279 },
      { id: "charged", name: "Charged tRNA", about: "A tRNA already carrying its amino acid, waiting its turn.", match: /charged|aminoacyl|synthetase/i, x: 297, y: 326, optional: true },
      { id: "amino", name: "Amino acids", about: "The building blocks, free in the cytoplasm.", match: /amino acids?/i, x: 461, y: 389 },
      { id: "polypeptide", name: "Polypeptide chain", about: "The growing protein, joined by peptide bonds.", match: /polypeptide|peptide bond|protein\b|elongat/i, x: 120, y: 372 },
    ],
  },
  {
    id: "muscle-fibre",
    title: "Inside a muscle fibre",
    topic: /\b(muscle fib(re|er)s?|myofibrils?|sarcoplasmic reticulum|t[- ]tubules?|excitation[- ]contraction|sarcolemma|skeletal muscle (cell|structure))\b/i,
    src: "/atlas/muscle-fibre.svg",
    box: [0, 0, 427.918, 448.176],
    credit: SERVIER,
    parts: [
      { id: "myofibril", name: "Myofibril", about: "Bundles of actin and myosin filaments that shorten to contract.", match: /myofibril|actin|myosin|sarcomere/i, x: 243, y: 151 },
      { id: "sr", name: "Sarcoplasmic reticulum", about: "Stores calcium and releases it to start contraction.", match: /sarcoplasmic|\bsr\b|calcium|ca2\+/i, x: 179, y: 288 },
      { id: "ttubule", name: "T-tubule", about: "Carries the action potential deep into the fibre.", match: /t[- ]?tubul|transverse/i, x: 146, y: 272 },
      { id: "mitochondria", name: "Mitochondria", about: "Make the ATP that powers the myosin heads.", match: /mitochondri|\batp\b/i, x: 30, y: 303 },
      { id: "sarcolemma", name: "Sarcolemma", about: "The fibre's cell membrane.", match: /sarcolemma|membrane/i, x: 96, y: 352 },
    ],
  },
  {
    id: "liver-lobule",
    title: "Liver lobule",
    topic: /\b(liver lobules?|hepatic lobules?|hepatocytes?|sinusoids?|kupffer|portal triad|bile canalicul\w*)\b/i,
    src: "/atlas/liver-lobule.svg",
    box: [135, 0, 380, 505],
    credit: SERVIER,
    parts: [
      { id: "central", name: "Central vein", about: "Collects the cleaned blood and drains it to the hepatic vein.", match: /central vein|hepatic vein|intralobular/i, x: 385, y: 48 },
      { id: "hepatocytes", name: "Hepatocytes", about: "Liver cells that store glycogen, detoxify and make bile.", match: /hepatocyte|liver cell|glycogen|detox/i, x: 200, y: 170 },
      { id: "sinusoid", name: "Sinusoid", about: "A leaky capillary where blood runs past the hepatocytes.", match: /sinusoid/i, x: 230, y: 190 },
      { id: "kupffer", name: "Kupffer cell", about: "Immune cell that eats bacteria and old red blood cells.", match: /kupffer|macrophage/i, x: 445, y: 222, optional: true },
      { id: "canaliculus", name: "Bile canaliculus", about: "Tiny channel between hepatocytes that carries bile out.", match: /canalicul/i, x: 405, y: 282 },
      { id: "duct", name: "Bile duct", about: "Takes bile toward the gallbladder.", match: /bile duct|bile\b|gallbladder/i, x: 415, y: 425 },
      { id: "artery", name: "Hepatic artery", about: "Brings oxygen-rich blood.", match: /hepatic artery|artery|oxygen/i, x: 185, y: 445 },
      { id: "portal", name: "Hepatic portal vein", about: "Brings nutrient-rich blood straight from the gut.", match: /portal vein|portal|nutrient/i, x: 290, y: 470 },
    ],
  },
];

interface Idea {
  label: string;
  detail?: string;
}

export interface PlateEntry {
  part: PlatePart;
  /** The student's own word for this part, or the part's default name. */
  label: string;
  detail: string;
  /** Index of the idea this part stands for, or -1 for a part the notes don't mention. */
  item: number;
}

export interface PlateFit {
  plate: Plate;
  entries: PlateEntry[];
}

/**
 * The textbook plate for a topic, with its parts renamed to the student's own ideas.
 * Used when the title names the subject (a "Human body" topic gets the body even before its notes name an organ),
 * or when the notes name at least two of its parts.
 */
export function fitPlate(title: string, ideas: Idea[], plateId?: string): PlateFit | null {
  const text = `${title} ${ideas.map((i) => i.label).join(" ")}`;
  let best: { plate: Plate; taken: Map<string, number>; score: number } | null = null;
  for (const plate of PLATES) {
    const forced = plate.id === plateId;
    const named = plate.topic.test(title) && !plate.not?.test(title);
    const near = plate.topic.test(text) && !plate.not?.test(title);
    if (!forced && !named && !near) continue;
    const taken = new Map<string, number>();
    ideas.forEach((idea, i) => {
      const part = plate.parts.find((p) => !taken.has(p.id) && p.match.test(idea.label));
      if (part) taken.set(part.id, i);
    });
    if (!forced && !named && taken.size < 2) continue;
    const score = taken.size * 2 + (named ? 5 : 0) + (forced ? 100 : 0);
    if (!best || score > best.score) best = { plate, taken, score };
  }
  if (!best) return null;
  const { plate, taken } = best;
  const entries = plate.parts
    .filter((p) => taken.has(p.id) || !p.optional)
    .map((part) => {
      const item = taken.get(part.id) ?? -1;
      const idea = item >= 0 ? ideas[item] : null;
      const own = idea?.detail && idea.detail.toLowerCase() !== idea.label.toLowerCase() ? idea.detail : "";
      return { part, label: idea?.label ?? part.name, detail: own || part.about, item };
    });
  return { plate, entries };
}
