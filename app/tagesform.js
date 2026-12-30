// Tagesform (Auftrag, Anhang 2, Teil 1): Wie lag ein Training im Vergleich zum eigenen Üblichen? Hier wird nur gerechnet.
// reihen und punkte: siehe trainingsreihen() und zirkelreihen() in reihen.js, der älteste Punkt zuerst
import { mittelVon, streuungVon } from './messwerte.js';
import { medianVon } from './reihen.js';

const DAVOR = 5;
export const FORM_AB = DAVOR + 1; // So viele Werte braucht eine Reihe bis zur ersten Tagesform.

// Antwort je Punkt ab dem sechsten: { …punkt, form, anteil }
// form: Abstand zum Median der fünf davor, gemessen an ihrer Streuung. anteil: derselbe Abstand als Teil des Medians
export const einzelformen = (punkte) => punkte.slice(DAVOR).map((punkt, stelle) => {
  const davor = punkte.slice(stelle, stelle + DAVOR).map(({ wert }) => wert);
  const median = medianVon(davor);
  const abstand = punkt.wert - median;
  return { ...punkt, form: abstand / Math.max(streuungVon(davor), punkt.wiederholung), anteil: abstand / median };
});

// Ein Wert je Training, der Durchschnitt über alle seine Reihen: [{ id, datum, beginn, wert }], das älteste zuerst
// Trainings ohne passende Reihe fehlen.
export const tagesformen = (reihen) => [...Map.groupBy(reihen.flatMap(({ punkte }) => einzelformen(punkte)), ({ id }) => id).values()]
  .map((einzelne) => {
    const [{ id, datum, beginn }] = einzelne;
    return { id, datum, beginn, wert: mittelVon(einzelne.map(({ form }) => form)) };
  })
  .sort((a, b) => (a.beginn < b.beginn ? -1 : 1));
