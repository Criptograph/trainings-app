// Der Test vor und nach jedem Zyklus (Konzept, Kapitel 7.1). Hier wird nur gerechnet, nichts gespeichert.
//
// Der Bereich „tests“ enthält drei Arten von Einträgen:
// - 'aufgabe': die Aufgaben mit dem, was verlangt ist, und dem Fernziel. Sie kommen aus der Plan-Datei.
// - 'test': { vorZyklus, datum, ergebnisse: { [Aufgabe]: Zahl } }. Zeiten stehen in Sekunden.
// - 'fernziel': ein abgehaktes Fernziel mit dem Tag, an dem es erreicht wurde.
// Vor jedem Zyklus gibt es höchstens einen Test. Der Abschlusstest eines Zyklus ist zugleich der Starttest für den nächsten.
import { alsUhr } from './format.js';
import { pruefeTag } from './zeitraum.js';

export function ordneTests(eintraege) {
  const nurArt = (art) => eintraege.filter((eintrag) => eintrag.art === art);
  const fernziele = new Map(nurArt('fernziel').map((eintrag) => [eintrag.id, eintrag]));
  return {
    aufgaben: nurArt('aufgabe').sort((a, b) => a.nummer - b.nummer),
    tests: nurArt('test').sort((a, b) => a.vorZyklus - b.vorZyklus),
    fernzielVon: (aufgabe) => fernziele.get(kennungFernziel(aufgabe)),
  };
}

export const nenneTest = (vorZyklus) => (vorZyklus === 1 ? 'Starttest' : `Abschlusstest Zyklus ${vorZyklus - 1}`);

// Leere Felder bleiben weg.
export const neuerTest = (vorZyklus, datum, ergebnisse) => ({
  id: `test-${vorZyklus}`, art: 'test', vorZyklus, datum,
  ergebnisse: Object.fromEntries(Object.entries(ergebnisse).filter(([, wert]) => wert !== undefined)),
});

const kennungFernziel = ({ id }) => `fernziel-${id}`;
export const neuesFernziel = (aufgabe, datum) => ({ id: kennungFernziel(aufgabe), art: 'fernziel', datum });

// Alle Tests, die es gibt oder die sich eintragen lassen, der älteste zuerst: [{ vorZyklus, test }]
// zyklen: siehe berechneProgramm() in zyklus.js
export function testPlaetze({ zyklen }, tests) {
  const fertige = zyklen.filter(({ abschluss, lage }) => abschluss || lage === 'geschafft').map(({ zyklus }) => zyklus + 1);
  const nummern = new Set([1, ...fertige, ...tests.map(({ vorZyklus }) => vorZyklus)]);
  return [...nummern].sort((a, b) => a - b).map((vorZyklus) =>
    ({ vorZyklus, test: tests.find((einer) => einer.vorZyklus === vorZyklus) }));
}

// Eingaben

export const istZeit = ({ einheit }) => einheit === 'sekunden';

const liesZahl = (text) => (/^\d{1,3}$/.test(text.trim()) ? Number(text) : NaN);

// felder: { zahl } oder { minuten, sekunden }, so wie sie im Formular stehen
// Antwort: Zahl, undefined für leer oder NaN, wenn es keine brauchbare Zahl ist
export function liesErgebnis(aufgabe, { zahl, minuten, sekunden }) {
  if (!istZeit(aufgabe)) return zahl.trim() ? liesZahl(zahl) : undefined;
  if (!minuten.trim() && !sekunden.trim()) return undefined;
  return 60 * liesZahl(minuten.trim() || '0') + liesZahl(sekunden.trim() || '0');
}

// Antwort: was nicht stimmt, sonst leer
export function pruefeTest({ datum, ergebnisse }, aufgaben, heute) {
  const falsche = aufgaben.find(({ id }) => Number.isNaN(ergebnisse[id]));
  if (falsche) return `Prüfe die Zahl bei „${falsche.bereich}“.`;
  if (aufgaben.every(({ id }) => ergebnisse[id] === undefined)) return 'Trage mindestens ein Ergebnis ein.';
  return pruefeTag(datum, heute);
}

// Vergleich

// Alle Ergebnisse einer Aufgabe, das älteste zuerst. unterschied: zum letzten Test mit einem Wert
export const vergleicheTests = ({ id, verlangt }, tests) => tests.filter(({ ergebnisse }) => ergebnisse[id] !== undefined)
  .map(({ vorZyklus, datum, ergebnisse }, stelle, mitWert) => {
    const wert = ergebnisse[id];
    const davor = mitWert[stelle - 1]?.ergebnisse[id];
    return { vorZyklus, datum, wert, unterschied: davor === undefined ? undefined : wert - davor, geschafft: wert >= verlangt };
  });

const alsZeit = (sekunden) => `${alsUhr(sekunden)}\u00a0min`;

// „12“, „15 pro Bein“ oder „1:05 min“
export const beschreibeErgebnis = (aufgabe, wert) =>
  (istZeit(aufgabe) ? alsZeit(wert) : [wert, aufgabe.zusatz].filter((teil) => teil !== undefined).join(' '));

export function beschreibeUnterschied(aufgabe, unterschied) {
  if (unterschied === 0) return 'gleich';
  const betrag = Math.abs(unterschied);
  return `${unterschied > 0 ? '+' : '−'}${istZeit(aufgabe) ? alsZeit(betrag) : betrag}`;
}
