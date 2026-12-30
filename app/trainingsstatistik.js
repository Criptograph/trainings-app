// Statistiken rund ums Training (Auftrag, Anhang 2, S2 bis S8 und S15). Hier wird nur gerechnet, nichts gespeichert.
// historie: gespeicherte Trainings mit ihren Sätzen, das neueste zuerst. katalog: siehe katalog.js
import { summeVon, trainierteSekunden, trainierteVarianten } from './auswertung.js';
import { montagVon, nachWochen, verschiebeTag } from './kalender.js';
import { mittelVon } from './messwerte.js';
import { medianVon } from './reihen.js';
import { BEREICHE } from './uebungen.js';

const WOCHEN_IM_MITTEL = 8;
const WOCHEN_AB = 4;
export const LIEBLINGSZEIT_AB = 20;
export const TAGE_ZULETZT = 28;
const PLANTREUE_AUS = 10;

const mittagVon = (tag) => new Date(`${tag}T12:00:00`).getTime();

// S2: Trainings je Woche, jeweils im Mittel der letzten acht abgeschlossenen Wochen. Ganz geschützte Wochen fehlen.
// Urlaub schützt nicht, dort zählen Trainings wie immer (Konzept, Kapitel 6.6).
// Antwort: { punkte: [{ zeit, datum, wert }], fehlen }. datum: Montag der Woche. fehlen: Wochen bis zum ersten Punkt
export function trainingsJeWoche({ trainings, wochen, zeitraeume }) {
  const schutz = zeitraeume.filter(({ art }) => art !== 'urlaub');
  const istGeschuetzt = (tag) => schutz.some(({ beginn, ende }) => beginn <= tag && (!ende || tag <= ende));
  const jeWoche = nachWochen(trainings);
  const erste = [...jeWoche.keys()].sort()[0] ?? '9';
  const zahlen = wochen.slice(0, -1).filter(({ montag }) => montag >= erste)
    .filter(({ montag }) => !Array.from({ length: 7 }, (_, stelle) => verschiebeTag(montag, stelle)).every(istGeschuetzt))
    .map(({ montag }) => ({ montag, zahl: jeWoche.get(montag)?.length ?? 0 }));
  return {
    punkte: zahlen.slice(WOCHEN_AB - 1).map(({ montag }, stelle) => {
      const letzte = zahlen.slice(Math.max(0, stelle + WOCHEN_AB - WOCHEN_IM_MITTEL), stelle + WOCHEN_AB);
      return { zeit: mittagVon(montag), datum: montag, wert: mittelVon(letzte.map(({ zahl }) => zahl)) };
    }),
    fehlen: Math.max(0, WOCHEN_AB - zahlen.length),
  };
}

// Abschnitte ohne Lücke vom ersten Training bis heute, der älteste zuerst: [{ ab, …rechne(trainings) }]. art: 'woche' oder 'monat'
const ABSCHNITTE = {
  woche: { beginn: montagVon, naechster: (ab) => verschiebeTag(ab, 7) },
  monat: { beginn: (tag) => `${tag.slice(0, 7)}-01`, naechster: (ab) => `${verschiebeTag(ab, 31).slice(0, 7)}-01` },
};
export function teileEin(art, historie, heute, rechne) {
  if (historie.length === 0) return [];
  const { beginn, naechster } = ABSCHNITTE[art];
  const teile = Map.groupBy(historie, ({ datum }) => beginn(datum));
  const abschnitte = [];
  for (let ab = [...teile.keys()].sort()[0]; ab <= heute; ab = naechster(ab)) abschnitte.push({ ab, ...rechne(teile.get(ab) ?? []) });
  return abschnitte;
}

// S3: Übungszeit je Woche oder Monat, der älteste Abschnitt zuerst: [{ ab, sekunden }]
export const zeitJe = (art, historie, heute) => teileEin(art, historie, heute, (trainings) =>
  ({ sekunden: trainings.reduce((summe, { tatsaechlich }) => summe + trainierteSekunden(tatsaechlich), 0) }));

const wiederholungenIn = (trainings, istEinseitig) =>
  trainings.reduce((summe, { methode, saetze }) => summe + summeVon(methode, saetze, istEinseitig), 0);
// Im Zirkel stehen die Wiederholungen im Plan. Sie zählen mit, sind aber nicht gezählt.
export const zirkelanteil = (historie, istEinseitig) => wiederholungenIn(historie.filter(({ methode }) => methode === 'zirkel'), istEinseitig);

// S4: [{ ab, summe, zirkel }], der älteste Monat zuerst
export const wiederholungenJeMonat = (historie, istEinseitig, heute) => teileEin('monat', historie, heute, (trainings) =>
  ({ summe: wiederholungenIn(trainings, istEinseitig), zirkel: zirkelanteil(trainings, istEinseitig) }));

// S5: Wochentag (0 ist Montag) und Stunde des Beginns, so wie die Uhr dort stand, wo das Training war
const uhren = new Map(); // Eine Uhr zu bauen dauert lange, deshalb gibt es je Zeitzone nur eine.
function uhrIn(zeitzone) {
  if (!uhren.has(zeitzone)) {
    uhren.set(zeitzone, new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', ...(zeitzone && { timeZone: zeitzone }) }));
  }
  return uhren.get(zeitzone);
}
// „06:12“
export const uhrzeitVon = ({ beginn, zeitzone }) => uhrIn(zeitzone).format(new Date(beginn));
export const stundeVon = (training) => Number(uhrzeitVon(training).slice(0, 2));
export function lieblingszeit(historie) {
  const gezaehlte = historie.filter(({ nachgetragen }) => !nachgetragen);
  const felder = new Map();
  for (const training of gezaehlte) {
    const tag = (new Date(`${training.datum}T12:00:00Z`).getUTCDay() + 6) % 7;
    const stunde = stundeVon(training);
    const feld = felder.get(`${tag}/${stunde}`) ?? { tag, stunde, zahl: 0 };
    feld.zahl += 1;
    felder.set(`${tag}/${stunde}`, feld);
  }
  const alle = [...felder.values()].sort((a, b) => a.tag - b.tag || a.stunde - b.stunde);
  const meiste = Math.max(0, ...alle.map(({ zahl }) => zahl));
  return { felder: alle, haeufigste: alle.filter(({ zahl }) => zahl === meiste), fehlen: Math.max(0, LIEBLINGSZEIT_AB - gezaehlte.length) };
}

// S6: Übungseinsätze der letzten 28 Tage. Antwort: { trainings, bereiche: [{ bereich, zahl }] }
export function bereicheZuletzt(historie, { uebungVon }, heute) {
  const seit = verschiebeTag(heute, 1 - TAGE_ZULETZT);
  const letzte = historie.filter(({ datum }) => datum >= seit && datum <= heute);
  const einsaetze = letzte.flatMap((training) => [...new Set([...trainierteVarianten(training)].map(uebungVon).filter(Boolean))]);
  return {
    trainings: letzte.length,
    bereiche: BEREICHE.map((bereich) => ({ bereich, zahl: einsaetze.filter((uebung) => uebung.bereich === bereich).length })),
  };
}

// S7: Getauschte Übungen gelten als erledigt, zusätzliche machen es nicht mehr als voll.
// Antwort: { letzte: { gemacht, geplant }, mittel, zahl } oder undefined. zahl: so viele Trainings stecken im Mittel
const zaehleUebungen = (gruppen) => gruppen.filter(({ ausgelassen }) => !ausgelassen).reduce((summe, { uebungen }) => summe + uebungen.length, 0);
// Für ein Training: { gemacht, geplant } oder undefined ohne Plan
export function treueVon({ plan, tatsaechlich }) {
  const geplant = zaehleUebungen(plan ?? []);
  return geplant > 0 ? { gemacht: Math.min(geplant, zaehleUebungen(tatsaechlich)), geplant } : undefined;
}
export function plantreue(historie) {
  const letzte = historie.map(treueVon).filter(Boolean).slice(0, PLANTREUE_AUS);
  if (letzte.length === 0) return undefined;
  return { letzte: letzte[0], mittel: mittelVon(letzte.map(({ gemacht, geplant }) => gemacht / geplant)), zahl: letzte.length };
}

// S8: [{ methode, zahl, anteil }], die häufigste zuerst
export const methodenmix = (historie) => [...Map.groupBy(historie, ({ methode }) => methode)]
  .map(([methode, trainings]) => ({ methode, zahl: trainings.length, anteil: trainings.length / historie.length }))
  .sort((a, b) => b.zahl - a.zahl);

// S15: Zeit je Runde. Im Zirkel der Abstand der Runden, im Supersatz der Abstand der Einträge.
// Antwort je Gruppe: [{ gruppe, sekunden: [Abstände der Reihe nach], median }]. Ohne Uhrzeiten leer
export function rundenzeiten({ methode, saetze, nachgetragen }) {
  if (nachgetragen || !['zirkel', 'supersatz'].includes(methode)) return [];
  const mitZeit = saetze.filter(({ zeit }) => zeit);
  return [...Map.groupBy(mitZeit, ({ gruppe }) => gruppe)].toSorted(([a], [b]) => a - b).map(([gruppe, seine]) => {
    // Im Zirkel bekommen alle Übungen einer Runde dieselbe Uhrzeit.
    const zeiten = [...new Set(seine.map(({ zeit }) => Date.parse(zeit)))].sort((a, b) => a - b);
    const sekunden = zeiten.slice(1).map((zeit, stelle) => Math.round((zeit - zeiten[stelle]) / 1000));
    return { gruppe, sekunden, median: sekunden.length > 0 ? medianVon(sekunden) : undefined };
  }).filter(({ sekunden }) => sekunden.length > 0);
}
