// Welcher Fun Fact nach einem Training kommt und was in der Sammlung steht (Auftrag, Anhang 3, Teil 5).
// Hier wird nur gerechnet, nichts gespeichert. treffer: siehe funfacts.js
import { FAKTEN } from './funfacts.js';
import { tageZwischen, verschiebeTag } from './kalender.js';

const REIHENFOLGE = ['meilenstein', 'rekord', 'jahrestag', 'zufall'];
const ABSTAND_FAKT = 60; // Tage
const ABSTAND_VERGLEICH = 30;
const ZUFALL_JEDES = 4; // Etwa jedes vierte Training
const SCHONTAGE = 7; // So lange nach einem Schmerzeintrag kommen keine Rekorde.

const faktVon = new Map(FAKTEN.map((fakt) => [fakt.id, fakt]));
export const faktAus = (fund) => fund.split('-')[0];

// Aus demselben Datum wird immer dieselbe Zahl. So lässt sich die Auswahl wiederholen.
function streuwert(text) {
  let wert = 2166136261;
  for (const zeichen of text) wert = Math.imul(wert ^ zeichen.codePointAt(0), 16777619);
  wert = Math.imul(wert ^ (wert >>> 15), 2246822507);
  return (wert ^ (wert >>> 13)) >>> 0;
}
export const istZufallstag = (tag) => streuwert(tag) % ZUFALL_JEDES === 0;

// zeitraeume: Krankheit und Urlaub. Eine offene Krankheit hat noch kein Ende.
export function brauchtRuecksicht({ datum }, historie, zeitraeume) {
  const ab = verschiebeTag(datum, -SCHONTAGE);
  return historie.some((training) => training.schmerz && training.datum >= ab && training.datum <= datum)
    || zeitraeume.some(({ art, beginn, ende }) => art === 'krankheit' && beginn <= datum && (!ende || ende >= datum));
}

// gezeigte: [{ fund, datum }], was schon als Karte kam. ausgeblendete: Set aus „F9“
// Antwort: genau ein Treffer oder undefined
export function waehleFund(treffer, { gezeigte, ausgeblendete, ruecksicht, datum }) {
  const abstand = (passt) => Math.min(Infinity, ...gezeigte.filter(passt).map((anderer) => Math.abs(tageZwischen(anderer.datum, datum))));
  const seitFakt = (fakt) => abstand(({ fund }) => faktAus(fund) === fakt);

  const erlaubte = treffer.filter(({ fakt, fund, stufe, zeigbar }) => {
    const { anlass, vergleich, einmalig } = faktVon.get(fakt);
    if (!zeigbar || ausgeblendete.has(fakt) || (ruecksicht && anlass === 'rekord')) return false;
    // Dieselbe Stufe kommt nie wieder, eine neue darf ohne Abstand kommen.
    if (einmalig || stufe !== undefined) {
      if (gezeigte.some((anderer) => anderer.fund === fund)) return false;
      if (stufe !== undefined) return true;
    }
    return seitFakt(fakt) >= ABSTAND_FAKT
      && (!vergleich || abstand((anderer) => faktVon.get(faktAus(anderer.fund))?.vergleich === vergleich) >= ABSTAND_VERGLEICH);
  });

  const anlass = REIHENFOLGE.find((art) => erlaubte.some(({ fakt }) => faktVon.get(fakt).anlass === art));
  if (!anlass) return undefined;
  const auswahl = erlaubte.filter(({ fakt }) => faktVon.get(fakt).anlass === anlass);
  if (anlass === 'zufall') return istZufallstag(datum) ? auswahl[streuwert(`Fund ${datum}`) % auswahl.length] : undefined;
  // Einmaliges zuerst, danach das, was am längsten nicht dran war
  const vorrang = ({ fakt }) => (faktVon.get(fakt).einmalig ? 0 : 1);
  return auswahl.toSorted((a, b) => vorrang(a) - vorrang(b) || (seitFakt(a.fakt) === seitFakt(b.fakt) ? 0 : seitFakt(b.fakt) - seitFakt(a.fakt)))[0];
}

// Jeder Fund einmal, mit dem neuesten Satz, das Neueste zuerst: { eintraege: [{ …treffer, zuerst }], verborgen }
export function baueSammlung(treffer) {
  const nachFund = Map.groupBy(treffer, ({ fund }) => fund);
  const eintraege = [...nachFund.values()].map((seine) => ({ ...seine.at(-1), zuerst: seine[0].datum }))
    .sort((a, b) => (a.datum === b.datum ? 0 : a.datum < b.datum ? 1 : -1));
  return { eintraege, verborgen: FAKTEN.length - new Set(treffer.map(({ fakt }) => fakt)).size };
}

// zeitraum: „2026-12“ oder „2026“
export const neueFundeIn = (treffer, zeitraum) => baueSammlung(treffer).eintraege.filter(({ zuerst }) => zuerst.startsWith(zeitraum)).length;
