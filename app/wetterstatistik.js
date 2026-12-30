// Statistiken zu Jahreszeit und Wetter (Auftrag, Anhang 2, S35 bis S38). Hier wird nur gerechnet, nichts gespeichert.
import { tageZwischen } from './kalender.js';
import { teileAuf } from './tagesformstatistik.js';
import { passtZu } from './wetter.js';

const TAGE_IM_JAHR = 365;
const MONATE_IM_QUARTAL = 3;

// Antwort: [{ training, wetter }] in der Reihenfolge der Trainings. Es zählt nur Wetter, das zu Tag und Stunde passt.
export function mitWetter(trainings, wetter) {
  const nachTraining = new Map(wetter.map((eintrag) => [eintrag.trainingId, eintrag]));
  return trainings.map((training) => ({ training, wetter: nachTraining.get(training.id) }))
    .filter((paar) => paar.wetter && passtZu(paar.wetter, paar.training));
}

// S35: Antwort: { fehlen, quartale }. fehlen: Tage bis zu einem ganzen Jahr
// quartale: immer vier, [{ jahre: [{ jahr, zahl, laeuft }] }]. Nur Quartale, in denen schon trainiert werden konnte
export function jahreszeiten(trainings, heute) {
  const quartalVon = (tag) => Number(tag.slice(0, 4)) * 4 + Math.floor((Number(tag.slice(5, 7)) - 1) / MONATE_IM_QUARTAL);
  const erstes = trainings.map(({ datum }) => datum).sort()[0];
  const zahlen = Map.groupBy(trainings, ({ datum }) => quartalVon(datum));
  const [von, bis] = [quartalVon(erstes ?? heute), quartalVon(heute)];
  const alle = Array.from({ length: bis - von + 1 }, (_, stelle) => von + stelle);
  return {
    fehlen: Math.max(0, TAGE_IM_JAHR - (erstes ? tageZwischen(erstes, heute) : 0)),
    quartale: [0, 1, 2, 3].map((quartal) => ({
      jahre: alle.filter((nummer) => nummer % 4 === quartal)
        .map((nummer) => ({ jahr: Math.floor(nummer / 4), zahl: zahlen.get(nummer)?.length ?? 0, laeuft: nummer === bis })),
    })),
  };
}

// S36: Nachgetragene Trainings fehlen, bei ihnen ist die Uhrzeit geschätzt. Antwort: { zahl, vorher, hell, nachher }
export function tageslicht(paare) {
  const lagen = paare.filter(({ training, wetter }) => !training.nachgetragen && wetter.sonnenaufgang && wetter.sonnenuntergang)
    .map(({ training: { beginn }, wetter: { sonnenaufgang, sonnenuntergang } }) => {
      const zeit = Date.parse(beginn);
      if (zeit < Date.parse(sonnenaufgang)) return 'vorher';
      return zeit > Date.parse(sonnenuntergang) ? 'nachher' : 'hell';
    });
  const zaehle = (gesucht) => lagen.filter((lage) => lage === gesucht).length;
  return { zahl: lagen.length, vorher: zaehle('vorher'), hell: zaehle('hell'), nachher: zaehle('nachher') };
}

// S37: der Trainingstag mit dem äußersten Wert, bei Gleichstand der erste. „Nass“ ist nur ein Tag mit Niederschlag.
// Antwort: [{ art, wert, training, wetter }]. Was nirgends erfasst ist, fehlt.
export function wetterbuch(paare) {
  const geordnet = paare.toSorted((a, b) => (a.training.beginn < b.training.beginn ? -1 : 1));
  const aeusserster = (art, feld, richtung, gilt = () => true) => {
    const passende = geordnet.filter(({ wetter }) => wetter[feld] !== undefined && gilt(wetter[feld]));
    if (passende.length === 0) return [];
    const bester = passende.reduce((bisher, paar) => (richtung * paar.wetter[feld] > richtung * bisher.wetter[feld] ? paar : bisher));
    return [{ art, wert: bester.wetter[feld], ...bester }];
  };
  return [
    ...aeusserster('kaeltester', 'temperatur', -1), ...aeusserster('waermster', 'temperatur', 1),
    ...aeusserster('nassester', 'niederschlag', 1, (menge) => menge > 0), ...aeusserster('windigster', 'wind', 1),
  ];
}

// S38: Gruppen für vergleicheGruppen(), nur Trainings draußen
export function nachTemperatur(formen, paare) {
  const grade = new Map(paare.filter(({ training }) => training.draussen === true).map(({ training, wetter }) => [training.id, wetter.temperatur]));
  return teileAuf(formen, [
    ['bei unter 5 Grad', (grad) => grad < 5], ['bei 5 bis 15 Grad', (grad) => grad >= 5 && grad < 15],
    ['bei 15 bis 25 Grad', (grad) => grad >= 15 && grad <= 25], ['bei über 25 Grad', (grad) => grad > 25],
  ], ({ id }) => grade.get(id));
}
