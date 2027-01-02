// Leistungswert, Reihe und Stand (Auftrag, Anhang 2, Teil 1). Hier wird nur gerechnet, nichts gespeichert.
// Das Rauschband steht in rauschband.js, die Tagesform in tagesform.js.
//
// historie: gespeicherte Trainings mit ihren Sätzen, das neueste zuerst. katalog: siehe katalog.js
import { istNachbrenner, zaehltDoppelt } from './auswertung.js';
import { leistungenIn } from './bestwerte.js';
import { methoden } from './methoden.js';
import { HALTE_SCHRITT } from './zahlen.js';

const RUNDEN = 8; // Hochintensität: Acht Runden sind eine einzige Messung.
const STAND_AUS = 5;
export const STAND_AB = 3; // Mit weniger Werten wäre der Stand nur Zufall.

export function medianVon(werte) {
  const geordnet = werte.toSorted((a, b) => a - b);
  const mitte = Math.floor(geordnet.length / 2);
  return geordnet.length % 2 ? geordnet[mitte] : (geordnet[mitte - 1] + geordnet[mitte]) / 2;
}

// Antwort: eine Zahl oder undefined. Im Zirkel stehen die Wiederholungen im Plan, sie sind nicht gezählt.
function leistungswert(methode, { proMinute, summe, sekunden }) {
  if (methode === 'zirkel') return undefined;
  if (sekunden !== undefined) return sekunden;
  if (methode === 'stufenintervall') return proMinute;
  return methode === 'hochintensitaet' && summe !== undefined ? summe / RUNDEN : summe;
}

// So viel macht eine einzige Wiederholung im Leistungswert aus, bei Halteübungen ein Schritt.
// Beim Hochintensitätssatz trägt der Nutzer eine Zahl für alle Runden ein, eine mehr hebt also auch den Wert um eins.
function eineWiederholung(methode, { sekunden }, trainiert, doppelt) {
  if (sekunden !== undefined) return HALTE_SCHRITT;
  return (doppelt ? 2 : 1) * (methode === 'stufenintervall' ? 60 / trainiert : 1);
}

// Der Reihe nach durchgezählt, was wirklich dran war: 1 für die erste Übung des Trainings
const uebungsplatzVon = (tatsaechlich, gruppe, stelle) => stelle + 1 + tatsaechlich.slice(0, gruppe)
  .filter(({ ausgelassen }) => !ausgelassen).reduce((summe, { uebungen }) => summe + uebungen.length, 0);

const kernVon = ({ id, datum, beginn }) => ({ id, datum, beginn });

// Alle Reihen: gleiche Variante, gleiche Methode, im Supersatz auch gleicher Platz. Ein Nachbrenner steht für sich.
// uebungIds: nur diese Übungen, ohne Angabe alle
// Antwort: [{ schluessel, varianteId, methode, art, platz, punkte }], der älteste Punkt zuerst, je Training einer
// art: 'sekunden' bei Halteübungen, sonst 'wiederholungen'. platz: 0 oder 1 im Supersatz, 'nachbrenner' oder undefined
// punkte: [{ id, datum, beginn, wert, wiederholung, leistung, uebungsplatz }], leistung wie in bestwerte.js
export function trainingsreihen(historie, { varianteVon, istEinseitig }, uebungIds) {
  const reihen = new Map();
  for (const training of historie.toReversed()) {
    const { id, methode, tatsaechlich } = training;
    for (const { gruppe, stelle, varianteId, leistung } of leistungenIn(training, istEinseitig)) {
      const wert = leistungswert(methode, leistung);
      if (wert === undefined || (uebungIds && !uebungIds.has(varianteVon(varianteId)?.uebungId))) continue;
      const nachbrenner = istNachbrenner(methode, tatsaechlich[gruppe]) ? 'nachbrenner' : undefined;
      const platz = methode === 'supersatz' ? stelle : nachbrenner;
      const art = leistung.sekunden === undefined ? 'wiederholungen' : 'sekunden';
      const schluessel = [varianteId, methode, platz, art].join('|');
      const reihe = reihen.get(schluessel) ?? { schluessel, varianteId, methode, art, platz, punkte: [] };
      const doppelt = zaehltDoppelt(methode, istEinseitig(varianteId));
      const punkt = {
        ...kernVon(training), wert, leistung,
        wiederholung: eineWiederholung(methode, leistung, tatsaechlich[gruppe].trainiertSekunden, doppelt),
        uebungsplatz: uebungsplatzVon(tatsaechlich, gruppe, stelle),
      };
      const letzter = reihe.punkte.at(-1);
      if (letzter?.id !== id) reihe.punkte.push(punkt);
      else if (wert > letzter.wert) reihe.punkte.splice(-1, 1, punkt);
      reihen.set(schluessel, reihe);
    }
  }
  return [...reihen.values()];
}

// Zirkel mit gleichem Inhalt und gleicher geplanter Dauer (S16). Hier zählt nur die Zahl der Runden.
// Die trainierte Zeit weicht fast immer um ein paar Sekunden ab, sie würde gleiche Zirkel trennen.
// Antwort: [{ schluessel, gruppen, sekunden, punkte: [{ id, datum, beginn, wert, wiederholung }] }]
export function zirkelreihen(historie) {
  const reihen = new Map();
  for (const training of historie.toReversed()) {
    const gruppen = training.tatsaechlich.filter(({ ausgelassen }) => !ausgelassen);
    // Runden stehen bei jeder Übung einzeln, gezählt wird je Gruppe die höchste.
    const runden = [...Map.groupBy(training.methode === 'zirkel' ? leistungenIn(training, () => false) : [], ({ gruppe }) => gruppe).values()]
      .reduce((summe, einige) => summe + Math.max(...einige.map(({ leistung }) => leistung.runden)), 0);
    if (runden === 0) continue;
    const dauern = gruppen.map(({ dauerSekunden, trainiertSekunden }) => dauerSekunden ?? trainiertSekunden);
    const schluessel = JSON.stringify(gruppen.map(({ uebungen }, gruppe) =>
      [dauern[gruppe], uebungen.map(({ varianteId, wiederholungen }) => [varianteId, wiederholungen])]));
    const reihe = reihen.get(schluessel) ?? { schluessel, gruppen, sekunden: dauern.reduce((summe, dauer) => summe + dauer, 0), punkte: [] };
    reihe.punkte.push({ ...kernVon(training), wert: runden, wiederholung: 1 });
    reihen.set(schluessel, reihe);
  }
  return [...reihen.values()];
}

// Der Stand nach jedem Training: Median der letzten fünf Werte
// ab: ab dem wievielten Wert. Bei Halteübungen sind es fünf (S23).
export const standVerlauf = (punkte, ab = STAND_AB) => punkte.flatMap((punkt, stelle) => (stelle + 1 < ab ? []
  : [{ ...punkt, wert: medianVon(punkte.slice(Math.max(0, stelle + 1 - STAND_AUS), stelle + 1).map(({ wert }) => wert)) }]));

// Welche Übung zu welchem Kernwert passt, steht bei der Übung in der Plan-Datei (Feld „kernwert“).
// Antwort: die Reihe mit den meisten Werten oder undefined
export function passendeReihe(historie, katalog, name) {
  const passende = new Set(katalog.alleUebungen.filter(({ kernwert }) => kernwert === name).map(({ id }) => id));
  return trainingsreihen(historie, katalog, passende)
    .filter(({ art, punkte }) => art === 'wiederholungen' && punkte.length >= STAND_AB)
    .reduce((beste, reihe) => (!beste || reihe.punkte.length > beste.punkte.length ? reihe : beste), undefined);
}

// Texte

const alsZahl = (wert) => (Math.round(wert * 10) / 10).toLocaleString('de-DE');

// „4,8 pro Minute“, „30“, „9 je Runde“, „8 Runden“ oder „40 s“. reihe: { methode, art }
export function beschreibeLeistungswert({ methode, art }, wert) {
  if (art === 'sekunden') return `${alsZahl(wert)}\u00a0s`;
  if (methode === 'stufenintervall') return `${alsZahl(wert)} pro\u00a0Minute`;
  if (methode === 'hochintensitaet') return `${alsZahl(wert)} je\u00a0Runde`;
  return methode === 'zirkel' ? `${alsZahl(wert)} ${wert === 1 ? 'Runde' : 'Runden'}` : alsZahl(wert);
}

const PLAETZE = { 0: 'vorne im Paar', 1: 'hinten im Paar', nachbrenner: 'Nachbrenner' };
export const nenneReihe = ({ methode, platz }) => [methoden[methode].name, PLAETZE[platz]].filter(Boolean).join(', ');
