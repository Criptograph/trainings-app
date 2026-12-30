// Statistiken zur Tagesform (Auftrag, Anhang 2, S28 bis S34 und S53). Hier wird nur gerechnet, nichts gespeichert.
// historie: gespeicherte Trainings mit ihren Sätzen, das neueste zuerst. formen: Ergebnis von formenVon()
// Die Funktionen mit „nach“ liefern Gruppen für vergleicheGruppen(). Trainings ohne die nötige Angabe fehlen darin.
import { summeVon, trainierteSekunden, trainierteVarianten } from './auswertung.js';
import { montagVon, tageZwischen, verschiebeTag } from './kalender.js';
import { mittelVon } from './messwerte.js';
import { trainingsreihen, zirkelreihen } from './reihen.js';
import { FORM_AB, tagesformen } from './tagesform.js';
import { teileEin } from './trainingsstatistik.js';
import { BEREICHE } from './uebungen.js';

const GENUG_SCHLAF = 7;
const KATER_TAGE = 3;
const ABWEICHUNG = 0.05;

const alleReihen = (historie, katalog) => [...trainingsreihen(historie, katalog), ...zirkelreihen(historie)];

// S28: [{ id, datum, beginn, wert }], das älteste Training zuerst
export const formenVon = (historie, katalog) => tagesformen(alleReihen(historie, katalog));

// So viele Trainings mit derselben Übung fehlen mindestens noch bis zur ersten Tagesform.
export const bisZurTagesform = (historie, katalog) =>
  Math.max(0, FORM_AB - Math.max(0, ...alleReihen(historie, katalog).map(({ punkte }) => punkte.length)));

// gruppen: [[wann, passt], …]. passt(angabe): Gehört das Training in diese Gruppe? angabeVon(form): die Angabe dazu oder undefined
export const teileAuf = (formen, gruppen, angabeVon) => {
  const mitAngabe = formen.map((form) => ({ form, angabe: angabeVon(form) })).filter(({ angabe }) => angabe !== undefined);
  return gruppen.map(([wann, passt]) => ({ wann, werte: mitAngabe.filter(({ angabe }) => passt(angabe)).map(({ form }) => form) }));
};

// Antwort: Map von der Kennung zum Training davor
const vorgaenger = (historie) => new Map(historie.slice(0, -1).map(({ id }, stelle) => [id, historie[stelle + 1]]));

// S29: ganze Tage ohne Training seit dem letzten
export function nachRuhetagen(formen, historie) {
  const davor = vorgaenger(historie);
  return teileAuf(formen, [
    ['ohne Ruhetag', (tage) => tage === 0], ['nach 1 Ruhetag', (tage) => tage === 1],
    ['nach 2 Ruhetagen', (tage) => tage === 2], ['nach 3 oder mehr Ruhetagen', (tage) => tage >= 3],
  ], ({ id, datum }) => (davor.has(id) ? Math.max(0, tageZwischen(davor.get(id).datum, datum) - 1) : undefined));
}

// S30: Anstrengung mal Minuten, je Woche zusammengezählt, ab der ersten Woche mit Anstrengung
// Antwort: [{ ab, last, ohne }]. ohne: Trainings ohne Anstrengung. last: undefined, wenn sie bei allen Trainings der Woche fehlt
export function trainingslast(historie, heute) {
  const erstes = historie.findLast(({ anstrengung }) => anstrengung !== undefined);
  if (!erstes) return [];
  return teileEin('woche', historie.filter(({ datum }) => datum >= montagVon(erstes.datum)), heute, (trainings) => {
    const mit = trainings.filter(({ anstrengung }) => anstrengung !== undefined);
    const last = Math.round(mit.reduce((summe, { anstrengung, tatsaechlich }) => summe + (anstrengung * trainierteSekunden(tatsaechlich)) / 60, 0));
    return { last: trainings.length > 0 && mit.length === 0 ? undefined : last, ohne: trainings.length - mit.length };
  });
}

// S31: Trainings mit gleichem Inhalt, deren Gesamtzahl höchstens 5 % von einer gemeinsamen Zahl abweicht.
// Die gemeinsame Zahl ist die des Trainings, um das herum die meisten liegen, bei Gleichstand die des neueren.
// Antwort: [{ methode, varianten, gesamtzahl, punkte: [{ id, datum, beginn, wert }] }], die meisten Trainings zuerst
export function haerteBeiGleicherArbeit(historie, istEinseitig) {
  const mitZahl = historie.filter(({ anstrengung }) => anstrengung !== undefined)
    .map((training) => ({ training, zahl: summeVon(training.methode, training.saetze, istEinseitig) })).filter(({ zahl }) => zahl > 0);
  const inhaltVon = ({ training: { methode, tatsaechlich } }) => JSON.stringify([methode, tatsaechlich.filter(({ ausgelassen }) => !ausgelassen)
    .map(({ dauerSekunden, uebungen }) => [dauerSekunden, uebungen.map(({ varianteId, wiederholungen }) => [varianteId, wiederholungen])])]);
  return [...Map.groupBy(mitZahl, inhaltVon).values()].map((gleiche) => {
    const [beste] = gleiche.map(({ zahl }) => ({ gesamtzahl: zahl, aehnliche: gleiche.filter((andere) => Math.abs(andere.zahl - zahl) <= ABWEICHUNG * zahl) }))
      .sort((a, b) => b.aehnliche.length - a.aehnliche.length);
    const [{ training }] = gleiche;
    return {
      methode: training.methode, varianten: [...trainierteVarianten(training)], gesamtzahl: beste.gesamtzahl,
      punkte: beste.aehnliche.map(({ training: { id, datum, beginn, anstrengung } }) => ({ id, datum, beginn, wert: anstrengung })).reverse(),
    };
  }).sort((a, b) => b.punkte.length - a.punkte.length);
}

// S32
export function nachEnergie(formen, historie) {
  const energie = new Map(historie.map(({ id, energieVorher }) => [id, energieVorher]));
  return teileAuf(formen, [
    ['bei Energie 1 bis 2', (wert) => wert <= 2], ['bei Energie 3', (wert) => wert === 3], ['bei Energie 4 bis 5', (wert) => wert >= 4],
  ], ({ id }) => energie.get(id));
}

// S33: Die Schlafdauer steht beim Tag, nicht beim Training.
export function nachSchlaf(formen, tageswerte) {
  const schlaf = new Map(tageswerte.map(({ datum, schlafStunden }) => [datum, schlafStunden]));
  return teileAuf(formen, [
    [`nach unter ${GENUG_SCHLAF} Stunden Schlaf`, (stunden) => stunden < GENUG_SCHLAF], ['sonst', (stunden) => stunden >= GENUG_SCHLAF],
  ], ({ datum }) => schlaf.get(datum));
}

// S34: Antwort: { zahl, bereiche: [{ bereich, zahl, mittel }] }. Ein Training mit mehreren Bereichen zählt bei jedem.
export function muskelkaterkarte(historie, uebungVon) {
  const davor = vorgaenger(historie);
  const werte = historie.filter(({ id, datum, muskelkaterVorher }) => muskelkaterVorher !== undefined
    && davor.has(id) && tageZwischen(davor.get(id).datum, datum) <= KATER_TAGE);
  const einzelne = werte.flatMap(({ id, muskelkaterVorher }) =>
    [...new Set([...trainierteVarianten(davor.get(id))].map((varianteId) => uebungVon(varianteId)?.bereich))].map((bereich) => ({ bereich, wert: muskelkaterVorher })));
  const nachBereich = Map.groupBy(einzelne, ({ bereich }) => bereich);
  return {
    zahl: werte.length,
    bereiche: BEREICHE.filter((bereich) => nachBereich.has(bereich)).map((bereich) => {
      const seine = nachBereich.get(bereich);
      return { bereich, zahl: seine.length, mittel: mittelVon(seine.map(({ wert }) => wert)) };
    }),
  };
}

// S53
export function nachBonus(formen, bonus) {
  const tage = new Set(bonus.map(({ datum }) => verschiebeTag(datum, 1)));
  return teileAuf(formen, [['am Tag nach einem Bonus', (danach) => danach], ['sonst', (danach) => !danach]], ({ datum }) => tage.has(datum));
}
