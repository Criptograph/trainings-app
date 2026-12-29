// Messrauschen und Schwellen: Ab wann ist ein Unterschied mehr als das übliche Schwanken? (Auftrag, Anhang 1, Teil 6)
// Hier wird nur gerechnet, nichts gespeichert.
import { mittelVon } from './messwerte.js';
import { TESTS } from './testkatalog.js';

export const MINDESTENS = 3; // So viele gewertete Werte braucht ein eigenes Messrauschen.
const GUT_AB_FREIHEITSGRADEN = 4; // fünf Werte, oder weniger mit Paaren aus Großem Test und Nachtest

// t-Werte für 95 %, der erste gehört zu 1 Freiheitsgrad. Danach wird es kaum noch kleiner.
const T = [
  12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.160, 2.145, 2.131,
  2.120, 2.110, 2.101, 2.093, 2.086, 2.080, 2.074, 2.069, 2.064, 2.060, 2.056, 2.052, 2.048, 2.045, 2.042,
];
export const tWert = (freiheitsgrade) => T[Math.min(freiheitsgrade, T.length) - 1];

// werte: aus den gewerteten Startterminen. paare: Unterschiede zwischen einem Großen Test und seinem Nachtest
// Antwort: { mittel, s, freiheitsgrade } oder undefined bei zu wenigen Werten
export function rauschenVon(werte, paare = []) {
  if (werte.length < MINDESTENS) return undefined;
  const mittel = mittelVon(werte);
  const summe = werte.reduce((bisher, wert) => bisher + (wert - mittel) ** 2, 0) + paare.reduce((bisher, d) => bisher + d ** 2 / 2, 0);
  const freiheitsgrade = werte.length - 1 + paare.length;
  return { mittel, s: Math.sqrt(summe / freiheitsgrade), freiheitsgrade };
}

const untergrenze = (name) => (TESTS[name].einheit === 'cm' ? 0.5 : 1);

// Sie gelten, solange es keine eigenen gibt. anteil: Anteil an dem Wert, mit dem verglichen wird
// start: gegen den Startdurchschnitt, falls anders als zwischen zwei Tests. seiten: zwischen links und rechts
const VORLAEUFIG = {
  liegestuetze: { zwischen: 7, start: 5 }, klimmzuege: { zwischen: 2 }, wadenheben: { zwischen: 6 }, stufentest: { zwischen: 14 },
  knieZurWand: { zwischen: 1.1, seiten: 1.4 }, sitAndReach: { zwischen: 13 }, seitstuetz: { anteil: 0.4 }, bruecke: { anteil: 0.5 },
  sprung: { zwischen: 29, nachDrei: 10 }, schuerzengriff: { zwischen: 3 }, hang: { anteil: 0.2 }, yBalance: { zwischen: 12, einheit: 'prozent' },
};
export const RUHEPULS_SCHWELLE = 5; // Schläge im Wochenmittel

function vorlaeufige(name, { bezug, termine = 0, einheit }) {
  const angaben = VORLAEUFIG[name];
  if (!angaben || (angaben.einheit && angaben.einheit !== einheit)) return undefined;
  const { anteil, nachDrei } = angaben;
  if (anteil && bezug === undefined) return undefined;
  const zwischen = anteil ? Math.max(untergrenze(name), Math.abs(bezug) * anteil) : (termine >= 3 && nachDrei) || angaben.zwischen;
  return { start: angaben.start ?? zwischen, zwischen, seiten: angaben.seiten ?? zwischen, eigene: false, grob: true };
}

// werte, paare: siehe rauschenVon(). bezug: Vergleichswert für Schwellen in Prozent. termine: wie oft schon gemessen wurde
// Antwort: { start, zwischen, seiten, eigene, grob, s } oder undefined, wenn es für den Test keine Schwelle gibt
// start: ein Test gegen den Startwert. zwischen: zwei einzelne Tests gegeneinander. seiten: links gegen rechts
export function schwellenVon(name, { werte, paare, bezug = werte.length > 0 ? mittelVon(werte) : undefined, ...mehr }) {
  const rauschen = rauschenVon(werte, paare);
  if (!rauschen) return vorlaeufige(name, { bezug, ...mehr });
  const { s, freiheitsgrade } = rauschen;
  const mindestens = (schwelle) => Math.max(untergrenze(name), schwelle);
  const t = tWert(freiheitsgrade);
  const zwischen = mindestens(t * Math.SQRT2 * s);
  return { start: mindestens(t * s * Math.sqrt(1 + 1 / werte.length)), zwischen, seiten: zwischen, eigene: true, grob: freiheitsgrade < GUT_AB_FREIHEITSGRADEN, s };
}

// Alles wird so genau verglichen, wie es dasteht: Zentimeter auf eine Stelle, alles andere in ganzen Zahlen.
const HAARBREIT = 1e-9; // fängt Rechenfehler wie 0,1 + 0,2 ab
const teiler = (name) => (TESTS[name].einheit === 'cm' ? 10 : 1);
export const aufgerundet = (name, wert) => Math.ceil(wert * teiler(name) - HAARBREIT) / teiler(name);
const abgerundet = (name, wert) => Math.floor(wert * teiler(name) + HAARBREIT) / teiler(name);

// Antwort: { besserAb, schlechterAb }, die ersten Werte außerhalb des Bandes
export function grenzenVon(name, mittel, schwelle) {
  const [oben, unten] = [aufgerundet(name, mittel + schwelle), abgerundet(name, mittel - schwelle)];
  return TESTS[name].wenigerIstBesser ? { besserAb: unten, schlechterAb: oben } : { besserAb: oben, schlechterAb: unten };
}

// Alles dazwischen gilt als übliches Schwanken. Antwort: { von, bis }, der kleinste und der größte Wert darin
export function bereichAus(name, { besserAb, schlechterAb }) {
  const schritt = 1 / teiler(name);
  const genau = (wert) => Math.round(wert * teiler(name)) / teiler(name);
  return { von: Math.max(0, genau(Math.min(besserAb, schlechterAb) + schritt)), bis: genau(Math.max(besserAb, schlechterAb) - schritt) };
}
