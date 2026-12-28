// Namen für Einheiten und Trainings, überall gleich.
const zusatzName = (runde) => (runde > 2 ? `Zusatz ${runde - 1}` : 'Zusatz');

// „Einheit 7 · Drücken/Ziehen“, bei einer Verlängerung „Einheit 7 (Zusatz) · Drücken/Ziehen“
export const nenneEinheit = ({ nummer, bereich }, runde = 1) =>
  `Einheit ${nummer}${runde > 1 ? ` (${zusatzName(runde)})` : ''} · ${bereich}`;

export const ARTEN = { frei: 'Freie Einheit', kurz: 'Kurztraining' };

// plan: alle Einheiten des Programms
export function nenneTraining({ art, einheitId, runde }, plan) {
  if (ARTEN[art]) return ARTEN[art];
  const einheit = plan.find(({ id }) => id === einheitId);
  return einheit ? nenneEinheit(einheit, runde) : 'Programmeinheit';
}
