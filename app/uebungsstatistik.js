// Statistiken zu einzelnen Übungen (Auftrag, Anhang 2, S9 bis S14 und S17 bis S24). Hier wird nur gerechnet, nichts gespeichert.
// historie: gespeicherte Trainings mit ihren Sätzen, das neueste zuerst. katalog: siehe katalog.js. reihen: siehe reihen.js
import { trainierteVarianten } from './auswertung.js';
import { tageZwischen } from './kalender.js';
import { unterschiedDerSeiten } from './kernwerte.js';
import { streuungVon } from './messwerte.js';
import { medianVon } from './reihen.js';
import { einzelformen } from './tagesform.js';
import { HALTE_SCHRITT, RESERVE_SATZ, wertVon } from './zahlen.js';

const OFT = 2; // „Lange nicht gemacht“ gilt nur für Übungen, die mehr als einmal dran waren.
const AELTESTE = 5;
const VOLLER_SATZ = 12;
const GEFEIERT_AB = 5;
const EINSTIEG_AUS = 3;
const HINWEIS = { nacheinander: 3, prozent: 15 };

const kernVon = ({ id, datum, beginn }) => ({ id, datum, beginn });
const alsReihen = (saetze) => [...Map.groupBy(saetze, ({ gruppe, stelle }) => `${gruppe}/${stelle}`).values()]
  .map((reihe) => reihe.toSorted((a, b) => a.nummer - b.nummer));

// S9 und S10

// Antwort: Map von der Übung zu { name, male, zuletzt }
function zaehleEinsaetze(historie, uebungVon) {
  const einsaetze = new Map();
  for (const training of historie) {
    for (const { id, name } of new Set([...trainierteVarianten(training)].map(uebungVon).filter(Boolean))) {
      const bisher = einsaetze.get(id);
      einsaetze.set(id, { id, name, male: (bisher?.male ?? 0) + 1, zuletzt: bisher?.zuletzt ?? training.datum });
    }
  }
  return [...einsaetze.values()];
}

// Antwort: { gesamt, jahr }, beide { namen, male } oder undefined. Bei Gleichstand stehen alle Namen da.
export function lieblingsuebungen(historie, { uebungVon }, heute) {
  const haeufigste = (trainings) => {
    const einsaetze = zaehleEinsaetze(trainings, uebungVon);
    if (einsaetze.length === 0) return undefined;
    const male = Math.max(...einsaetze.map((einer) => einer.male));
    return { namen: einsaetze.filter((einer) => einer.male === male).map(({ name }) => name).sort((a, b) => a.localeCompare(b, 'de')), male };
  };
  const vorEinemJahr = `${Number(heute.slice(0, 4)) - 1}${heute.slice(4)}`;
  return { gesamt: haeufigste(historie), jahr: haeufigste(historie.filter(({ datum }) => datum > vorEinemJahr)) };
}

// Antwort: [{ id, name, tage }], höchstens fünf
export const langeNicht = (historie, { uebungVon }, heute) => zaehleEinsaetze(historie, uebungVon).filter(({ male }) => male >= OFT)
  .map(({ id, name, zuletzt }) => ({ id, name, tage: tageZwischen(zuletzt, heute) }))
  .sort((a, b) => b.tage - a.tage || a.name.localeCompare(b.name, 'de')).slice(0, AELTESTE);

// S12 und S24: aus Intervallsätzen einer Variante, je Training die erste Reihe, der älteste Eintrag zuerst

const intervallsaetze = (historie, varianteId) => historie.toReversed().filter(({ methode }) => methode === 'intervallsatz').flatMap((training) => {
  const [reihe] = alsReihen(training.saetze.filter((satz) => satz.varianteId === varianteId));
  return reihe ? [{ ...kernVon(training), platz: (nummer) => reihe.find((satz) => satz.nummer === nummer) }] : [];
});

// Antwort: [{ id, datum, beginn, anteil, alleVoll }]
export const haltenUeberSaetze = (historie, varianteId) => intervallsaetze(historie, varianteId).flatMap(({ platz, ...kern }) => {
  const zahlen = [1, 2, 3].map((nummer) => platz(nummer)?.wiederholungen);
  if (!zahlen.every((zahl) => zahl > 0)) return [];
  return [{ ...kern, anteil: zahlen[2] / zahlen[0], alleVoll: zahlen.every((zahl) => zahl >= VOLLER_SATZ) }];
});

// Antwort: [{ id, datum, beginn, reserve, wiederholungen }]
export const reserveVerlauf = (historie, varianteId) => intervallsaetze(historie, varianteId).flatMap(({ platz, ...kern }) => {
  const { reserve, wiederholungen } = platz(RESERVE_SATZ) ?? {};
  return reserve === undefined || wiederholungen === undefined ? [] : [{ ...kern, reserve, wiederholungen }];
});

// S13 und S14: das letzte Stufenintervall einer Variante
// Antwort: { datum, stufen, hoechste, zeiten, aufwaerts, abwaerts } oder undefined
// stufen: [{ …satz, wert }]. hoechste: Nummer der höchsten Stufe. zeiten: [{ nummer, sekunden }] seit dem Eintrag davor
// aufwaerts, abwaerts: mittlere Sekunden bis zu einer höheren oder niedrigeren Stufe, undefined ohne solche
export function letztePyramide(historie, varianteId) {
  for (const { methode, datum, saetze, nachgetragen } of historie) {
    if (methode !== 'stufenintervall') continue;
    const [reihe] = alsReihen(saetze.filter((satz) => satz.varianteId === varianteId));
    if (!reihe) continue;
    const stufen = reihe.map((satz) => ({ ...satz, wert: wertVon(satz) }));
    const zeiten = nachgetragen ? [] : stufen.slice(1).flatMap(({ nummer, zeit, wert }, stelle) => {
      const davor = stufen[stelle];
      const sekunden = Math.round((Date.parse(zeit) - Date.parse(davor.zeit)) / 1000);
      return sekunden > 0 ? [{ nummer, sekunden, richtung: Math.sign(wert - davor.wert) }] : [];
    });
    const mittlere = (gesucht) => {
      const passende = zeiten.filter(({ richtung }) => richtung === gesucht);
      return passende.length > 0 ? medianVon(passende.map(({ sekunden }) => sekunden)) : undefined;
    };
    return {
      datum, stufen,
      hoechste: stufen.reduce((beste, stufe) => (stufe.wert > beste.wert ? stufe : beste)).nummer,
      zeiten: zeiten.map(({ nummer, sekunden }) => ({ nummer, sekunden })),
      aufwaerts: mittlere(1), abwaerts: mittlere(-1),
    };
  }
  return undefined;
}

// S17: Antwort je Platz im Training: [{ platz, zahl, anteil }]. anteil: mittlere Abweichung vom Üblichen, 0,02 heißt 2 % darüber
export const platzwirkung = (reihen) => [...Map.groupBy(reihen.flatMap(({ punkte }) => einzelformen(punkte)), ({ uebungsplatz }) => uebungsplatz)]
  .map(([platz, einzelne]) => ({ platz, zahl: einzelne.length, anteil: einzelne.reduce((summe, { anteil }) => summe + anteil, 0) / einzelne.length }))
  .sort((a, b) => a.platz - b.platz);

// S18: jeder neue Bestwert je Reihe, der neueste zuerst: [{ …Reihe ohne punkte, id, datum, beginn, wert, bisher, gefeiert }]
// Der allererste Wert ist noch kein Rekord. Mit wenigen Werten steht er nur in der Liste.
export const rekorde = (reihen) => reihen.flatMap(({ punkte, ...reihe }) => {
  let bisher = Infinity;
  return punkte.flatMap((punkt, stelle) => {
    const neu = punkt.wert > bisher;
    const eintrag = { ...reihe, ...kernVon(punkt), wert: punkt.wert, bisher, gefeiert: stelle + 1 >= GEFEIERT_AB };
    if (neu || stelle === 0) bisher = punkt.wert;
    return neu ? [eintrag] : [];
  });
}).sort((a, b) => (a.beginn < b.beginn ? 1 : -1));

// S19 bis S21

const nachDatum = (a, b) => (`${a.datum} ${a.erstellt}` < `${b.datum} ${b.erstellt}` ? -1 : 1);
const mitVariante = (historie, varianteId) => historie.filter((training) => trainierteVarianten(training).has(varianteId));

// Antwort: [{ varianteId, datum, levelup }], die erste Variante zuerst, sie hat kein levelup. datum: undefined, wenn sie in keinem Training mehr steht
export function levelupWeg(levelups, historie, uebungId) {
  const seine = levelups.filter((levelup) => levelup.uebungId === uebungId).toSorted(nachDatum);
  if (seine.length === 0) return [];
  const anfang = seine[0].alteVarianteId;
  return [
    { varianteId: anfang, datum: mitVariante(historie, anfang).at(-1)?.datum },
    ...seine.map((levelup) => ({ varianteId: levelup.neueVarianteId, datum: levelup.datum, levelup })),
  ];
}

// Antwort: { wochen, einheiten } oder undefined, wenn es kein Training mit der alten Variante davor gibt
export function zeitBisLevelup({ alteVarianteId, datum }, historie) {
  const davor = mitVariante(historie, alteVarianteId).filter((training) => training.datum < datum);
  if (davor.length === 0) return undefined;
  return { wochen: Math.round(tageZwischen(davor.at(-1).datum, datum) / 7), einheiten: davor.length };
}

// Neue und alte Variante stehen nebeneinander und werden nie verrechnet. Verglichen wird nur bei gleicher Methode und gleichem Platz.
// Antwort: [{ methode, platz, art, alt, neu, fehlen }]. neu: undefined, solange noch Einheiten fehlen
export function einstiegswerte({ alteVarianteId, neueVarianteId }, reihen) {
  const erste = ({ punkte }) => (punkte.length < EINSTIEG_AUS ? undefined : medianVon(punkte.slice(0, EINSTIEG_AUS).map(({ wert }) => wert)));
  return reihen.filter(({ varianteId }) => varianteId === neueVarianteId).flatMap((neue) => {
    const { methode, platz, art, punkte } = neue;
    const alte = reihen.find((reihe) => reihe.varianteId === alteVarianteId
      && reihe.methode === methode && reihe.platz === platz && reihe.art === art);
    const alt = alte && erste(alte);
    return alt === undefined ? [] : [{ methode, platz, art, alt, neu: erste(neue), fehlen: Math.max(0, EINSTIEG_AUS - punkte.length) }];
  });
}

// S22: Zahlen ohne seiten gelten für beide Seiten und sind nicht als gleich gemessen, deshalb fehlen sie hier.
// varianten: Kennungen aller Varianten der Übung
// Antwort: { saetze, median, anteil, punkte, hinweis }. Positive Zahlen heißen: links mehr.
// anteil: Teil des größeren Werts. punkte: [{ id, datum, beginn, wert, anteil }], je Training einer, der älteste zuerst
// hinweis: { seite, prozent }, erst nach drei Trainings nacheinander mit derselben Seite deutlich vorn (Anhang 1, Teil 7)
export function seitenvergleich(historie, varianten) {
  const beschreibe = (saetze) => ({
    wert: medianVon(saetze.map(({ seiten }) => seiten.links - seiten.rechts)),
    anteil: medianVon(saetze.map(({ seiten }) => -unterschiedDerSeiten(seiten) / 100)),
  });
  const trainings = historie.toReversed().filter(({ methode }) => methode !== 'zirkel').map((training) =>
    ({ training, saetze: training.saetze.filter(({ varianteId, seiten }) => seiten && varianten.has(varianteId) && Math.max(seiten.links, seiten.rechts) > 0) }))
    .filter(({ saetze }) => saetze.length > 0);
  const alle = trainings.flatMap(({ saetze }) => saetze);
  if (alle.length === 0) return { saetze: 0, punkte: [] };

  const punkte = trainings.map(({ training, saetze }) => ({ ...kernVon(training), ...beschreibe(saetze) }));
  const { wert: median, anteil } = beschreibe(alle);
  return { saetze: alle.length, median, anteil, punkte, hinweis: seitenhinweis(punkte, alle.some(({ sekunden }) => sekunden !== undefined)) };
}

function seitenhinweis(punkte, inSekunden) {
  const letzte = punkte.slice(-HINWEIS.nacheinander);
  if (letzte.length < HINWEIS.nacheinander) return undefined;
  const rauschen = Math.max(inSekunden ? HALTE_SCHRITT : 1, streuungVon(punkte.map(({ wert }) => wert)));
  const seite = Math.sign(letzte[0].wert);
  const deutlich = ({ wert, anteil }) => Math.sign(wert) === seite && Math.abs(wert) > rauschen
    && Math.round(Math.abs(anteil) * 1000) >= HINWEIS.prozent * 10;
  if (!letzte.every(deutlich)) return undefined;
  return { seite: seite > 0 ? 'links' : 'rechts', prozent: Math.round(Math.abs(letzte.at(-1).anteil) * 100) };
}
