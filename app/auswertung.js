// Summen, Vergleich und Werte vom letzten Mal (Konzept, Kapitel 4.3, 5.2 und 7.2).
//
// Alles wird aus den gespeicherten Trainings und Sätzen berechnet und selbst nie gespeichert.
// historie: gespeicherte Trainings mit ihren Sätzen, das neueste zuerst
import { weichtAb } from './einheit.js';

const NACHBRENNER_SEKUNDEN = 600;

export function baueHistorie(trainings, saetze) {
  const nachTraining = Map.groupBy(saetze, ({ trainingId }) => trainingId);
  return trainings
    .toSorted((a, b) => (a.beginn < b.beginn ? 1 : -1))
    .map((training) => ({ ...training, saetze: nachTraining.get(training.id) ?? [] }));
}

// Bei einseitigen Übungen trägt der Nutzer die Zahl pro Seite ein, gezählt werden beide Seiten.
// Im Zirkel gilt die Zahl aus dem Buch insgesamt.
export const zaehltDoppelt = (methode, istEinseitig) => istEinseitig && methode !== 'zirkel';

// Sind links und rechts einzeln eingetragen, zählen genau diese Zahlen, sonst die eine für beide Seiten.
const beideSeiten = (methode, istEinseitig) => ({ varianteId, seiten, wartet }, zahl) =>
  (seiten ? seiten.links + seiten.rechts : zahl * (!wartet && zaehltDoppelt(methode, istEinseitig(varianteId)) ? 2 : 1));

// istEinseitig: Funktion, die eine Variante beurteilt. Halteübungen zählen nie bei den Wiederholungen mit.
export const summeVon = (methode, saetze, istEinseitig) => saetze.filter(({ wiederholungen }) => wiederholungen !== undefined)
  .reduce((summe, satz) => summe + beideSeiten(methode, istEinseitig)(satz, satz.wiederholungen), 0);

// Gehaltene Sekunden aller Halteübungen
export const haltezeitVon = (methode, saetze, istEinseitig) => saetze.filter(({ sekunden }) => sekunden !== undefined)
  .reduce((summe, satz) => summe + beideSeiten(methode, istEinseitig)(satz, satz.sekunden), 0);

export const trainierteSekunden = (gruppen) =>
  gruppen.reduce((summe, { trainiertSekunden = 0 }) => summe + trainiertSekunden, 0);

// Kennungen aller Varianten, die in einem gespeicherten Training wirklich dran waren
export const trainierteVarianten = ({ tatsaechlich }) => new Set(tatsaechlich.filter(({ ausgelassen }) => !ausgelassen)
  .flatMap(({ uebungen }) => uebungen.map(({ varianteId }) => varianteId)));

// Zahlen derselben Variante mit derselben Methode vom letzten Mal: [{ nummer, wiederholungen, … }] oder undefined
// Statt wiederholungen steht bei Halteübungen sekunden da, dazu gibt es vielleicht seiten.
export function letzteReihe(historie, { methode, varianteId, stelle }) {
  for (const training of historie) {
    if (training.methode !== methode) continue;
    // Im Übungspaar sind vorne 1–5 Wiederholungen vorgesehen, hinten 6–12.
    const passende = training.saetze.filter((satz) =>
      satz.varianteId === varianteId && (methode !== 'supersatz' || satz.stelle === stelle));
    if (passende.length === 0) continue;
    const erste = passende.reduce((a, b) => (b.gruppe < a.gruppe ? b : a));
    return passende
      .filter((satz) => satz.gruppe === erste.gruppe && satz.stelle === erste.stelle)
      .map(({ nummer, wiederholungen, sekunden, seiten }) =>
        ({ nummer, ...(sekunden === undefined ? { wiederholungen } : { sekunden }), ...(seiten && { seiten }) }))
      .sort((a, b) => a.nummer - b.nummer);
  }
  return undefined;
}

// Ein Nachbrenner ist ein Stufenintervall mit zweiter Übung.
export const istNachbrenner = (methode, { uebungen }) => methode === 'stufenintervall' && uebungen.length > 1;

export function letzteNachbrennerDauer(historie) {
  for (const { methode, tatsaechlich } of historie) {
    const letzter = tatsaechlich.findLast((gruppe) => istNachbrenner(methode, gruppe) && !gruppe.ausgelassen);
    if (letzter) return letzter.dauerSekunden;
  }
  return NACHBRENNER_SEKUNDEN;
}

// Dieselbe Einheit heißt: gleiche Einheit im Programm oder gleicher Inhalt im Plan.
// Freie Einheiten und Kurztrainings haben keine einheitId. Bei ihnen zählt nur der Inhalt, den der Nutzer zusammengestellt hat.
const istDieselbeEinheit = (a, b) =>
  (a.einheitId !== undefined && a.einheitId === b.einheitId) || (a.methode === b.methode && !weichtAb(a.plan, b.plan));

export const letztesGleiches = (historie, training) => historie.find((anderes) =>
  anderes.id !== training.id && anderes.beginn < training.beginn && anderes.saetze.length > 0 && istDieselbeEinheit(anderes, training));

const hatWiederholungen = ({ saetze }) => saetze.some(({ wiederholungen }) => wiederholungen !== undefined);

// unterschied und gleicheVarianten: undefined, wenn es nichts zu vergleichen gibt
export function vergleiche(historie, training, istEinseitig) {
  const summe = summeVon(training.methode, training.saetze, istEinseitig);
  // Reine Halteübungen haben keine Wiederholungen zum Vergleichen.
  const davor = hatWiederholungen(training) ? letztesGleiches(historie, training) : undefined;
  const letztes = davor && hatWiederholungen(davor) ? davor : undefined;
  return {
    summe,
    unterschied: letztes ? summe - summeVon(letztes.methode, letztes.saetze, istEinseitig) : undefined,
    gleicheVarianten: letztes ? trainierteVarianten(training).symmetricDifference(trainierteVarianten(letztes)).size === 0 : undefined,
  };
}
