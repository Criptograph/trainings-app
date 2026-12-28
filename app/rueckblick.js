// Stellt zusammen, was im Verlauf in welcher Woche steht (Konzept, Kapitel 9.1). Hier wird nur geordnet, nichts gespeichert.
import { montagVon, nachWochen, verschiebeTag } from './kalender.js';

// wertungen: Wochen aus bewerteWochen() in streak.js
// Antwort: { geplant, wochen }. geplant: Zeiträume, die erst nach dieser Woche beginnen, der nächste zuerst
// wochen: [{ montag, wertung, trainings, bonus, zeitraeume }], die neueste zuerst
// Vor dem ersten Eintrag und nach der laufenden Woche gibt es keine Wertung.
export function stelleRueckblickZusammen({ trainings, bonus, zeitraeume }, wertungen, heute) {
  const laufende = montagVon(heute);
  const trainingsDerWoche = nachWochen(trainings);
  const bonusDerWoche = nachWochen(bonus.toSorted((a, b) =>
    (a.datum === b.datum ? a.erstellt < b.erstellt : a.datum < b.datum) ? 1 : -1));

  const geplant = zeitraeume.filter(({ beginn }) => montagVon(beginn) > laufende).sort((a, b) => (a.beginn < b.beginn ? -1 : 1));
  const uebrige = zeitraeume.filter((zeitraum) => !geplant.includes(zeitraum));
  const [ersteBewertete] = wertungen.map(({ montag }) => montag);
  // Ein Zeitraum vor dem ersten Training steht in der Woche, in der er endet. So lässt er sich noch ändern.
  const davor = Map.groupBy(uebrige.filter(({ ende }) => ende && ende < ersteBewertete), ({ ende }) => montagVon(ende));
  const zeitraeumeAus = (montag) => davor.get(montag) ?? (montag < ersteBewertete || montag > laufende ? [] : uebrige.filter(
    ({ beginn, ende }) => beginn <= verschiebeTag(montag, 6) && (!ende || ende >= montag)));

  const nachMontag = new Map(wertungen.map((wertung) => [wertung.montag, wertung]));
  const montage = new Set([...nachMontag.keys(), ...trainingsDerWoche.keys(), ...bonusDerWoche.keys(), ...davor.keys()]);
  const wochen = [...montage].sort().reverse().map((montag) => ({
    montag,
    wertung: nachMontag.get(montag),
    trainings: trainingsDerWoche.get(montag) ?? [],
    bonus: bonusDerWoche.get(montag) ?? [],
    zeitraeume: zeitraeumeAus(montag),
  }));

  // Leere Wochen stehen nur da, wenn der Streak darin gerissen ist. Sonst wäre eine lange Pause eine lange Liste.
  const lohntSich = ({ montag, wertung, ...eintraege }) => montag === laufende || (wertung?.vorher > 0)
    || Object.values(eintraege).some((liste) => liste.length > 0);
  return { geplant, wochen: wochen.filter(lohntSich) };
}
