// Leistungswert, Reihe und Stand (Auftrag, Anhang 2, Teil 1). Hier wird nur gerechnet, nichts gespeichert.
// Bisher braucht sie nur „Training neben Test“ (S43). Rauschband und Tagesform kommen mit Schritt A6 dazu.
//
// historie: gespeicherte Trainings mit ihren Sätzen, das neueste zuerst. katalog: siehe katalog.js
import { istNachbrenner } from './auswertung.js';
import { leistungenIn } from './bestwerte.js';

const RUNDEN = 8; // Hochintensität: Acht Runden sind eine einzige Messung.
const STAND_AUS = 5;
const STAND_AB = 3; // Mit weniger Werten wäre der Stand nur Zufall.

export function medianVon(werte) {
  const geordnet = werte.toSorted((a, b) => a - b);
  const mitte = Math.floor(geordnet.length / 2);
  return geordnet.length % 2 ? geordnet[mitte] : (geordnet[mitte - 1] + geordnet[mitte]) / 2;
}

// Antwort: eine Zahl oder undefined. Im Zirkel stehen die Wiederholungen im Plan, sie sind nicht gezählt.
function leistungswert(methode, { proMinute, summe }) {
  if (methode === 'zirkel') return undefined;
  if (methode === 'stufenintervall') return proMinute;
  return methode === 'hochintensitaet' && summe !== undefined ? summe / RUNDEN : summe;
}

// Alle Reihen dieser Übungen: gleiche Variante, gleiche Methode, im Supersatz auch gleicher Platz. Ein Nachbrenner steht für sich.
// Antwort: [{ varianteId, methode, punkte: [{ datum, beginn, wert }] }], der älteste Punkt zuerst, je Training einer
export function trainingsreihen(historie, { varianteVon, istEinseitig }, uebungIds) {
  const reihen = new Map();
  for (const training of historie.toReversed()) {
    const { methode, datum, beginn, tatsaechlich } = training;
    for (const { gruppe, stelle, varianteId, leistung } of leistungenIn(training, istEinseitig)) {
      const wert = leistungswert(methode, leistung);
      if (wert === undefined || !uebungIds.has(varianteVon(varianteId)?.uebungId)) continue;
      const platz = methode === 'supersatz' ? stelle : istNachbrenner(methode, tatsaechlich[gruppe]) && 'nachbrenner';
      const schluessel = [varianteId, methode, platz].join('|');
      const reihe = reihen.get(schluessel) ?? { varianteId, methode, punkte: [] };
      const letzter = reihe.punkte.at(-1);
      if (letzter?.beginn === beginn) letzter.wert = Math.max(letzter.wert, wert);
      else reihe.punkte.push({ datum, beginn, wert });
      reihen.set(schluessel, reihe);
    }
  }
  return [...reihen.values()];
}

// Der Stand nach jedem Training: Median der letzten fünf Werte
export const standVerlauf = (punkte) => punkte.flatMap((punkt, stelle) => (stelle + 1 < STAND_AB ? []
  : [{ ...punkt, wert: medianVon(punkte.slice(Math.max(0, stelle + 1 - STAND_AUS), stelle + 1).map(({ wert }) => wert)) }]));

// Welche Übung zu welchem Kernwert passt, steht bei der Übung in der Plan-Datei (Feld „kernwert“).
// Antwort: die Reihe mit den meisten Werten oder undefined
export function passendeReihe(historie, katalog, name) {
  const passende = new Set(katalog.alleUebungen.filter(({ kernwert }) => kernwert === name).map(({ id }) => id));
  return trainingsreihen(historie, katalog, passende).filter(({ punkte }) => punkte.length >= STAND_AB)
    .reduce((beste, reihe) => (!beste || reihe.punkte.length > beste.punkte.length ? reihe : beste), undefined);
}
