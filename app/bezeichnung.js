// Namen für Einheiten und Trainings, überall gleich.
const zusatzName = (runde) => (runde > 2 ? `Zusatz ${runde - 1}` : 'Zusatz');

// „Einheit 7 · Drücken/Ziehen“, bei einer Verlängerung „Einheit 7 (Zusatz) · Drücken/Ziehen“
export const nenneEinheit = ({ nummer, bereich }, runde = 1) =>
  `Einheit ${nummer}${runde > 1 ? ` (${zusatzName(runde)})` : ''} · ${bereich}`;

// Ab dem zweiten Zyklus steht er davor: „Zyklus 2, Einheit 7 · Drücken/Ziehen“
export const mitZyklus = (name, zyklus = 1) => (zyklus > 1 ? `Zyklus ${zyklus}, ${name}` : name);

export const ARTEN = { frei: 'Freie Einheit', kurz: 'Kurztraining' };

// plan: alle Einheiten des Programms
export function nenneTraining({ art, einheitId, runde, zyklus }, plan) {
  if (ARTEN[art]) return ARTEN[art];
  const einheit = plan.find(({ id }) => id === einheitId);
  return mitZyklus(einheit ? nenneEinheit(einheit, runde) : 'Programmeinheit', zyklus);
}
