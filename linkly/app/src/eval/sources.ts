// Sources the AI is tried on (npm run eval): the kinds of thing students really bring in.

/** A lecture as a speech model hears it: no layout, filler, repeats, a few mis-heard words, class logistics. */
export const LECTURE = `okay so um good morning everyone let's get started so last time we finished photosynthesis and today we're going to talk about cellular respiration which is kind of the reverse right so um before I forget the homework is due friday not thursday okay so cellular respiration is how cells get energy out of glucose and store it in a molecule called ATP adenosine triphosphate you can think of ATP as like the energy currency of the cell so the overall equation is glucose plus six oxygen gives you six carbon dioxide plus six water plus energy and that energy is about thirty to thirty two ATP per glucose older textbooks say thirty six or thirty eight but the modern number is around thirty to thirty two okay so there are three main stages the first one is glycolysis glycolysis happens in the cytoplasm not in the my toe con dria and it doesn't need oxygen so it's anaerobic in glycolysis one glucose which has six carbons gets split into two pyruvate molecules which have three carbons each and you get a net gain of two ATP and two NADH you actually make four ATP but you spend two at the start so the net is two um does that make sense okay so the second stage is the krebs cycle also called the citric acid cycle and this happens in the matrix of the mitochondria so first the pyruvate gets converted into acetyl co a and that releases one carbon dioxide then the acetyl co a goes into the krebs cycle and for each glucose the cycle turns twice because you have two pyruvates right and per glucose you get two ATP six NADH two FADH2 and four carbon dioxide so most of the energy at this point is not in ATP it's in those electron carriers NADH and FADH2 that's really important people always get that wrong on the exam okay and the third stage is the electron transport chain which is on the inner membrane of the mitochondria the cristae so NADH and FADH2 drop off their electrons and the electrons get passed down a chain of proteins and as they move the proteins pump hydrogen ions protons across the membrane into the intermembrane space so you build up a gradient a proton gradient and then the protons flow back through an enzyme called ATP synthase and it's like a little turbine it spins and makes ATP and that process is called chemiosmosis and this stage makes most of the ATP about twenty six to twenty eight and at the very end of the chain oxygen is the final electron acceptor it picks up the electrons and protons and forms water so that's why we need to breathe oxygen if there's no oxygen the chain backs up and stops so um what happens without oxygen then the cell does fermentation in your muscles that's lactic acid fermentation pyruvate gets turned into lactate and in yeast it's alcoholic fermentation which makes ethanol and carbon dioxide and fermentation doesn't make any more ATP its whole job is to regenerate NAD plus so glycolysis can keep going so you only get the two ATP from glycolysis okay so that's why anaerobic is way less efficient two ATP versus about thirty alright any questions okay next week is the midterm review`;

/** A student's own notes: fragments, arrows, abbreviations. */
export const ROUGH_NOTES = `Econ ch 4 - supply & demand

demand: how much ppl want to buy at each price. law of demand = price up -> quantity demanded down (inverse)
demand curve slopes down
shifters of demand (whole curve moves): income, tastes, price of related goods (substitutes + complements), expectations, # of buyers
normal good - income up, demand up. inferior good - income up, demand DOWN (ex ramen)
substitutes: coke/pepsi. price of coke up -> demand for pepsi up
complements: hot dogs + buns. price of hot dogs up -> demand for buns down

supply: how much sellers will sell at each price. law of supply = price up -> qty supplied up
supply curve slopes up
shifters of supply: input costs, technology, # sellers, expectations, taxes/subsidies

equilibrium = where S and D cross. eq price + eq quantity
price above eq -> surplus (Qs > Qd) -> price falls
price below eq -> shortage (Qd > Qs) -> price rises
!! change in demand vs change in quantity demanded - NOT the same. movement along curve (price changed) vs shift of curve (something else changed)

price ceiling = max legal price (rent control) -> shortage if below eq
price floor = min legal price (min wage) -> surplus if above eq`;

/** Short, already tidy notes (the app's own sample). */
export const TIDY_NOTES = `Water Cycle
Evaporation: the sun heats water in oceans and lakes and turns it into water vapor that rises into the air.
Condensation: as water vapor rises it cools and changes into tiny droplets that form clouds.
Precipitation: when cloud droplets grow heavy they fall as rain, snow, sleet or hail.
Runoff: water that flows over the land surface into streams and rivers and returns to the ocean.
Infiltration: water soaks into the soil and becomes groundwater stored in underground aquifers.
Transpiration: plants absorb water through their roots and release vapor from their leaves.
The sun provides the energy that drives the whole water cycle, lifting water from the surface into the atmosphere.
Groundwater slowly moves through rock and eventually feeds springs, lakes and rivers.
Clouds are carried by wind across the planet, so rain can fall far away from where the water evaporated.`;

/** Facts the lecture notes must keep (a quick check that nothing a test could ask was dropped). */
export const LECTURE_FACTS: [string, RegExp][] = [
  ["ATP as energy currency", /currency/i],
  ["30-32 ATP per glucose", /30\s*(?:-|–|to)\s*32|thirty/i],
  ["glycolysis in the cytoplasm", /cytoplasm/i],
  ["glycolysis nets 2 ATP", /net[^.\n]{0,40}(2|two) ATP|(2|two) ATP[^.\n]{0,30}net/i],
  ["pyruvate", /pyruvate/i],
  ["mis-heard word fixed (mitochondria)", /mitochondria/i],
  ["Krebs / citric acid cycle", /krebs|citric acid/i],
  ["acetyl-CoA", /acetyl[\s-]?co\s?a/i],
  ["NADH and FADH2 carry the energy", /FADH\s?2|FADH₂/i],
  ["electron transport chain on the inner membrane", /inner (mitochondrial )?membrane|cristae/i],
  ["proton gradient", /proton|hydrogen ion|H\+/i],
  ["ATP synthase", /ATP synthase/i],
  ["chemiosmosis", /chemiosmosis/i],
  ["oxygen is the final electron acceptor", /final electron acceptor/i],
  ["fermentation regenerates NAD+", /NAD\s?\+|NAD⁺/i],
  ["lactic acid fermentation", /lactic|lactate/i],
  ["alcoholic fermentation", /ethanol|alcoholic/i],
];
/** Things that must NOT be in the notes: class logistics. */
export const LECTURE_NOISE = /homework|friday|midterm review|good morning|does that make sense/i;
