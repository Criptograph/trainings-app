// Zahlen für die Statistikseite (Konzept, Kapitel 7.3). Alles entsteht jedes Mal neu aus den Trainings.
// historie: gespeicherte Trainings mit ihren Sätzen, das neueste zuerst. katalog: siehe katalog.js
import { summeVon, trainierteSekunden, trainierteVarianten } from './auswertung.js';
import { besteAus, leistungenIn } from './bestwerte.js';
import { BEREICHE } from './uebungen.js';

export const gesamtZahlen = (historie, istEinseitig) => ({
  trainings: historie.length,
  wiederholungen: historie.reduce((summe, { methode, saetze }) => summe + summeVon(methode, saetze, istEinseitig), 0),
  sekunden: historie.reduce((summe, { tatsaechlich }) => summe + trainierteSekunden(tatsaechlich), 0),
});

// Alle Übungen, die schon dran waren: [{ bereich, uebungen: [{ id, name, male, zuletzt }] }]
// male: Zahl der Trainings mit dieser Übung, egal in welcher Variante
export function uebungenNachBereich(historie, { uebungVon }) {
  const gefunden = new Map();
  for (const training of historie) {
    const uebungen = new Set([...trainierteVarianten(training)].map(uebungVon).filter(Boolean));
    for (const { id, name, bereich } of uebungen) {
      const bisher = gefunden.get(id) ?? { bereich, uebung: { id, name, male: 0, zuletzt: training.datum } };
      bisher.uebung.male += 1;
      gefunden.set(id, bisher);
    }
  }
  const nachBereich = Map.groupBy(gefunden.values(), ({ bereich }) => bereich);
  return BEREICHE.filter((bereich) => nachBereich.has(bereich)).map((bereich) => ({
    bereich,
    uebungen: nachBereich.get(bereich).map(({ uebung }) => uebung).sort((a, b) => a.name.localeCompare(b.name, 'de')),
  }));
}

// Verlauf einer Übung, getrennt nach Variante und Methode, das zuletzt Trainierte zuerst:
// [{ varianteId, methoden: [{ methode, beste, punkte: [{ id, datum, beginn, leistung }] }] }]
// punkte: ein Eintrag je Training, der älteste zuerst. leistung und beste: siehe bestwerte.js
export function verlaufVon(historie, uebungId, { varianteVon, istEinseitig }) {
  const punkte = historie.flatMap((training) => {
    const { id, datum, beginn, methode } = training;
    const passende = leistungenIn(training, istEinseitig).filter(({ varianteId }) => varianteVon(varianteId)?.uebungId === uebungId);
    return [...Map.groupBy(passende, ({ varianteId }) => varianteId)].map(([varianteId, einzelne]) =>
      ({ varianteId, methode, id, datum, beginn, leistung: besteAus(einzelne.map(({ leistung }) => leistung)) }));
  });
  return [...Map.groupBy(punkte, ({ varianteId }) => varianteId)].map(([varianteId, seine]) => ({
    varianteId,
    methoden: [...Map.groupBy(seine, ({ methode }) => methode)].map(([methode, liste]) => ({
      methode,
      beste: besteAus(liste.map(({ leistung }) => leistung)),
      punkte: liste.map(({ id, datum, beginn, leistung }) => ({ id, datum, beginn, leistung })).reverse(),
    })),
  }));
}

const NAMEN = { stufe: 'Höchste Stufe', proMinute: 'Wiederholungen pro Minute', summe: 'Wiederholungen', runden: 'Runden', sekunden: 'Längste Haltezeit in Sekunden' };
const SUMMEN = { intervallsatz: 'Wiederholungen in drei Sätzen', hochintensitaet: 'Wiederholungen in acht Runden' };

// Jede Größe bekommt eine eigene Kurve, weil sich Stufe und Tempo keine Skala teilen: [{ groesse, name, werte: [{ zeit, datum, wert }] }]
export const reihenAus = (methode, punkte) => Object.keys(NAMEN).map((groesse) => ({
  groesse,
  name: (groesse === 'summe' && SUMMEN[methode]) || NAMEN[groesse],
  werte: punkte.filter(({ leistung }) => leistung[groesse] !== undefined)
    .map(({ datum, beginn, leistung }) => ({ zeit: Date.parse(beginn), datum, wert: leistung[groesse] })),
})).filter(({ werte }) => werte.length > 0);

// arten: siehe stelleArtenZusammen() in bonus.js. Antwort: [{ name, zahl }], die häufigste zuerst
export const bonusZahlen = (bonus, arten) => [...Map.groupBy(bonus, ({ artId }) => artId)]
  .map(([artId, eintraege]) => ({ name: arten.nameVon(artId), zahl: eintraege.length }))
  .sort((a, b) => b.zahl - a.zahl || a.name.localeCompare(b.name, 'de'));
