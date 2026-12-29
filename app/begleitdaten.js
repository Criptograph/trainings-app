// Was die App ohne Zutun zu einem neuen Training festhält: ihre Version und den Stand des Plans (Auftrag, Kapitel 3).
// Die Zeitzone steht schon beim Beginn fest, siehe training.js.
import { planStandAus } from './angaben.js';
import { offlineStand } from './offline.js';
import { alleAuchGeloeschte } from './speicher.js';

// Fehlt etwas davon, wird das Training trotzdem gespeichert.
export async function ergaenzeBegleitdaten(training) {
  const [stand, buchplan, abweichungen] = await Promise.all([
    offlineStand().catch(() => undefined), alleAuchGeloeschte('buchplan'), alleAuchGeloeschte('planabweichungen'),
  ]).catch(() => [undefined, [], []]);
  return {
    ...training,
    angaben: { ...training.angaben, appVersion: stand?.version, planStand: planStandAus(buchplan, abweichungen) },
  };
}
