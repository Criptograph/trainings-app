// Lädt Plan und Fortschritt und speichert Entscheidungen zu den Blöcken. Gerechnet wird in fortschritt.js.
import { berechneFortschritt, persoenlicherPlan } from './fortschritt.js';
import { alle, speichere } from './speicher.js';

const ZYKLUS = 1; // Der Wechsel zum nächsten Zyklus kommt in Schritt 10.

export async function ladeProgramm() {
  const [buchplan, abweichungen, entscheidungen, trainings] = await Promise.all(
    ['buchplan', 'planabweichungen', 'blockentscheidungen', 'trainings'].map(alle));
  const plan = persoenlicherPlan(buchplan, abweichungen);
  return { plan, ...berechneFortschritt(plan, entscheidungen, trainings) };
}

// Jeder Block hat höchstens einen Eintrag. Die feste Kennung verhindert doppelte auf zwei Geräten.
// aenderung: { zusatz } für die Zahl der Zusatz-Einheiten, { abgeschlossen } für „weiter zum nächsten Block“
export async function aendereBlock(nummer, aenderung) {
  const id = `zyklus-${ZYKLUS}-block-${nummer}`;
  const bisher = (await alle('blockentscheidungen')).find((eintrag) => eintrag.id === id);
  await speichere('blockentscheidungen', { id, zyklus: ZYKLUS, block: nummer, zusatz: 0, abgeschlossen: false, ...bisher, ...aenderung });
}
