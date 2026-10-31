// The instant-demo notebook new users try before uploading anything.
import type { LinkRecord, LinkType, Notebook } from "./types";

/** The demo link onboarding asks new users to explain first. */
export const DEMO_FIRST_LINK = "l_sun_glu";

function ghost(id: string, source: string, target: string, type: LinkType, at: string): LinkRecord {
  return { id, source, target, type, status: "ghost", card: null, history: [], createdAt: at };
}

export const DEMO_NOTES = `Photosynthesis
Photosynthesis is how plants make their own food using light energy.
It happens in the chloroplasts, which contain a green pigment called chlorophyll.
Chlorophyll absorbs sunlight, mostly red and blue light, and reflects green light.
The light energy is used to split water molecules, which releases oxygen as a by-product.
Carbon dioxide enters the leaf through tiny pores called stomata.
In the Calvin cycle, the plant uses the captured energy to turn carbon dioxide into glucose.
Glucose is a sugar the plant uses for energy and to build cellulose for its cell walls.
Without sunlight, photosynthesis stops, so the plant cannot make new glucose.`;

export const DEMO_CONCEPTS = {
  sunlight: "c_sun",
  chlorophyll: "c_chl",
  water: "c_h2o",
  oxygen: "c_o2",
  co2: "c_co2",
  glucose: "c_glu",
  stomata: "c_sto",
};

export function demoNotebook(): Notebook {
  const now = new Date().toISOString();
  return {
    id: "demo-photosynthesis",
    title: "Photosynthesis (sample)",
    subject: "Biology",
    createdAt: now,
    updatedAt: now,
    notes: DEMO_NOTES,
    sources: [{ id: "demo", kind: "text", name: "Sample notes", chars: DEMO_NOTES.length, addedAt: now }],
    maps: [
      {
        id: "m_demo",
        title: "Photosynthesis",
        concepts: [
          { id: "c_sun", label: "Sunlight", description: "Light energy that powers photosynthesis.", sourceQuote: "Chlorophyll absorbs sunlight, mostly red and blue light", x: 40, y: 40 },
          { id: "c_chl", label: "Chlorophyll", description: "Green pigment in chloroplasts that absorbs light.", sourceQuote: "a green pigment called chlorophyll", x: 330, y: 20 },
          { id: "c_h2o", label: "Water", description: "Split using light energy, releasing oxygen.", sourceQuote: "The light energy is used to split water molecules", x: 620, y: 60 },
          { id: "c_o2", label: "Oxygen", description: "Released as a by-product when water is split.", sourceQuote: "which releases oxygen as a by-product", x: 640, y: 240 },
          { id: "c_co2", label: "Carbon dioxide", description: "Enters the leaf through stomata; turned into glucose.", sourceQuote: "Carbon dioxide enters the leaf through tiny pores called stomata", x: 60, y: 260 },
          { id: "c_glu", label: "Glucose", description: "Sugar the plant uses for energy and to build cellulose.", sourceQuote: "turn carbon dioxide into glucose", x: 350, y: 330 },
          { id: "c_sto", label: "Stomata", description: "Tiny leaf pores where carbon dioxide enters.", sourceQuote: "tiny pores called stomata", x: 40, y: 430 },
        ],
        links: [
          ghost(DEMO_FIRST_LINK, "c_sun", "c_glu", "leads_to", now),
          ghost("l_h2o_o2", "c_h2o", "c_o2", "produces", now),
          ghost("l_co2_glu", "c_co2", "c_glu", "leads_to", now),
          ghost("l_chl_sun", "c_chl", "c_sun", "requires", now),
        ],
      },
    ],
    myths: [],
    wrongAnswers: [],
    isDemo: true,
  };
}
