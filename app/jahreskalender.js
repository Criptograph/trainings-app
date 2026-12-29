// Jahreskalender (Auftrag, Anhang 2, S1): was an jedem Tag eines Jahres war. Hier wird nur gerechnet, nichts gespeichert.
// stand: Ergebnis von ladeWochen(), siehe wochen.js
import { montagVon, tageZwischen, verschiebeTag } from './kalender.js';

const GESCHUETZT = ['krankheit', 'urlaub', 'zykluspause']; // Fällt mehreres auf einen Tag, gilt das erste.
const alsJahr = (tag) => Number(tag.slice(0, 4));

// Alle Jahre seit dem ersten Training oder Bonus, das neueste zuerst
export function jahreVon({ trainings, bonus, heute }) {
  const dieses = alsJahr(heute);
  const erstes = Math.min(dieses, ...[...trainings, ...bonus].map(({ datum }) => alsJahr(datum)));
  return Array.from({ length: dieses - erstes + 1 }, (_, stelle) => dieses - stelle);
}

// Antwort: zwölf Monate [{ ab, versatz, tage }]. ab: der erste Tag. versatz: leere Felder davor, 0 bei einem Montag
// tage: [{ tag, trainings, bonus, zeitraum, superwoche, kuenftig }]. zeitraum: Art der Schutzzeit oder undefined
export function baueJahr({ trainings, bonus, zeitraeume, wochen, heute }, jahr) {
  const [trainingsAm, bonusAm] = [trainings, bonus].map((eintraege) => Map.groupBy(eintraege, ({ datum }) => datum));
  const superwochen = new Set(wochen.filter(({ superwoche }) => superwoche).map(({ montag }) => montag));
  const zeitraumAm = (tag) => GESCHUETZT.find((gesucht) =>
    zeitraeume.some(({ art, beginn, ende }) => art === gesucht && beginn <= tag && (!ende || tag <= ende)));

  const monate = Array.from({ length: 12 }, (_, stelle) => {
    const ab = `${jahr}-${String(stelle + 1).padStart(2, '0')}-01`;
    return { ab, versatz: tageZwischen(montagVon(ab), ab), tage: [] };
  });
  for (let tag = `${jahr}-01-01`; alsJahr(tag) === jahr; tag = verschiebeTag(tag, 1)) {
    const kuenftig = tag > heute;
    const zeitraum = zeitraumAm(tag);
    monate[Number(tag.slice(5, 7)) - 1].tage.push({
      tag, kuenftig,
      trainings: trainingsAm.get(tag) ?? [],
      bonus: bonusAm.get(tag) ?? [],
      // Eine Krankheit ohne Ende gilt bis heute, nicht für den Rest des Jahres.
      zeitraum: zeitraum === 'krankheit' && kuenftig ? undefined : zeitraum,
      superwoche: superwochen.has(montagVon(tag)),
    });
  }
  return monate;
}
