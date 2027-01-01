// Ein Jahr Woche für Woche und Monat für Monat (Konzept, Kapitel 7.3). Hier wird nur gerechnet, nichts gespeichert.
// stand: Ergebnis von ladeWochen(), siehe wochen.js
import { baueJahr } from './jahreskalender.js';
import { montagVon, nachWochen, verschiebeTag } from './kalender.js';
import { mitteDerWoche } from './langzeit.js';
import { ergaenzeTag } from './monat.js';

const summeVon = (zahlen) => zahlen.reduce((summe, zahl) => summe + zahl, 0);
const stelleDesHoechsten = (zahlen) => zahlen.indexOf(Math.max(...zahlen));

// Alle Wochen, deren Mitte in diesem Jahr liegt: [{ montag, trainings, superwoche, geschuetzt, kuenftig }]
function wochenVon({ trainings, wochen, heute }, jahr) {
  const bewertet = new Map(wochen.map((woche) => [woche.montag, woche]));
  const jeWoche = nachWochen(trainings);
  const liste = [];
  // Der 4. Januar liegt immer in der ersten Woche.
  for (let montag = montagVon(`${jahr}-01-04`); mitteDerWoche({ montag }) <= `${jahr}-12-31`; montag = verschiebeTag(montag, 7)) {
    const { superwoche = false, krank = false, pause = false } = bewertet.get(montag) ?? {};
    liste.push({ montag, trainings: jeWoche.get(montag)?.length ?? 0, superwoche, geschuetzt: krank || pause, kuenftig: montag > heute });
  }
  return liste;
}

// Antwort: { jahr, monate, wochen, trainings, minuten, superwochen, streak, staerkster, wochentage, liebster }
// monate: [{ …wie in baueJahr(), monat: '2026-12', trainings, minuten }]. streak: der höchste in diesem Jahr
// staerkster: Stelle des Monats mit den meisten Trainings. wochentage: Trainings von Montag bis Sonntag. liebster: Stelle darin
export function baueJahresbild(stand, jahr) {
  const monate = baueJahr(stand, jahr).map(({ ab, versatz, tage }) => {
    const ergaenzt = tage.map(ergaenzeTag);
    return {
      ab, versatz, monat: ab.slice(0, 7), tage: ergaenzt,
      trainings: summeVon(ergaenzt.map(({ trainings }) => trainings.length)), minuten: summeVon(ergaenzt.map(({ minuten }) => minuten)),
    };
  });
  const tage = monate.flatMap((monat) => monat.tage);
  const wochen = wochenVon(stand, jahr);
  const inDiesemJahr = new Set(wochen.map(({ montag }) => montag));
  const wochentage = Array.from({ length: 7 }, (_, wochentag) => summeVon(tage.filter((tag) => tag.wochentag === wochentag).map(({ trainings }) => trainings.length)));
  return {
    jahr, monate, wochen, wochentage,
    trainings: summeVon(wochentage), minuten: summeVon(monate.map(({ minuten }) => minuten)),
    superwochen: wochen.filter(({ superwoche }) => superwoche).length,
    streak: Math.max(0, ...stand.wochen.filter(({ montag }) => inDiesemJahr.has(montag)).map(({ streak }) => streak)),
    staerkster: stelleDesHoechsten(monate.map(({ trainings }) => trainings)),
    liebster: stelleDesHoechsten(wochentage),
  };
}

// Der Rückblick ist ein Geschenk zum Jahresende: im laufenden Jahr erst im Dezember, bei vergangenen Jahren immer.
export const hatRueckblick = (jahr, heute) => `${jahr}-12-01` <= heute;
