// Lädt Plan und Fortschritt und speichert Entscheidungen zu Blöcken und Zyklen.
// Gerechnet wird in fortschritt.js und zyklus.js.
import { alle, speichere, speichereZusammen } from './speicher.js';
import { berechneProgramm, oeffneZyklus, schliesseZyklus } from './zyklus.js';

export async function ladeProgramm() {
  const [buchplan, abweichungen, entscheidungen, trainings, zyklen, levelups, varianten] = await Promise.all(
    ['buchplan', 'planabweichungen', 'blockentscheidungen', 'trainings', 'zyklen', 'levelups', 'varianten'].map(alle));
  return berechneProgramm({ buchplan, abweichungen, entscheidungen, trainings, zyklen, levelups, varianten });
}

// Jeder Block hat in jedem Zyklus höchstens einen Eintrag. Die feste Kennung verhindert doppelte auf zwei Geräten.
// aenderung: { zusatz } für die Zahl der Zusatz-Einheiten, { abgeschlossen } für „weiter zum nächsten Block“
export async function aendereBlock({ zyklus, nummer }, aenderung) {
  const id = `zyklus-${zyklus}-block-${nummer}`;
  const bisher = (await alle('blockentscheidungen')).find((eintrag) => eintrag.id === id);
  await speichere('blockentscheidungen', { id, zyklus, block: nummer, zusatz: 0, abgeschlossen: false, ...bisher, ...aenderung });
}

export const speichereAbschluss = (nummer, tag) => speichereZusammen(schliesseZyklus(nummer, tag));

export async function nimmAbschlussZurueck(nummer) {
  const [zyklen, zeitraeume] = await Promise.all(['zyklen', 'zeitraeume'].map(alle));
  await speichereZusammen(oeffneZyklus(nummer, { zyklen, zeitraeume }));
}
