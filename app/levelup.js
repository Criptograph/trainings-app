// Wann ist eine Variante ein Level-up (Konzept, Kapitel 5.3)? Hier wird nur gerechnet, nichts gespeichert.
//
// training und andere: gespeicherte Form mit { id, beginn, datum, tatsaechlich }
// varianteVon(id): Übung und Bausteine einer Variante oder undefined
import { trainierteVarianten } from './auswertung.js';
import { bausteineVon, kennungVon, nurGewichtAnders } from './bausteine.js';

// Was das Buch für die Einheit eines Trainings vorsieht. einheiten: persönlicher Plan, dort steht das Buch als buchGruppen
export function buchVariantenVon(einheiten, { art, einheitId, plan }) {
  if (art !== 'programm') return new Set();
  const gruppen = einheiten.find(({ id }) => id === einheitId)?.buchGruppen ?? plan;
  return new Set(gruppen.flatMap(({ uebungen }) => uebungen.map(({ varianteId }) => varianteId)));
}

// Kombinationen, die es noch nie gab: [{ uebungId, alteVarianteId, neueVarianteId, klar }]
// klar: Es kam nur Gewicht dazu, die App muss nicht fragen.
// buchVarianten: was das Buch für diese Einheit vorsieht. Wechselt der Buchplan die Variante, ist das kein Level-up.
// schonDa: Varianten, die beim letzten Speichern dieses Trainings schon darin standen. Nach ihnen wurde schon gefragt.
export function findeNeueVarianten({ training, andere, varianteVon, buchVarianten, schonDa }) {
  const jemals = new Set(andere.flatMap((anderes) => [...trainierteVarianten(anderes)]));
  const davor = andere.filter(({ beginn }) => beginn < training.beginn).toSorted((a, b) => (a.beginn < b.beginn ? 1 : -1));

  return [...trainierteVarianten(training)].flatMap((neueVarianteId) => {
    const neue = varianteVon(neueVarianteId);
    if (!neue || jemals.has(neueVarianteId) || buchVarianten.has(neueVarianteId) || schonDa.has(neueVarianteId)) return [];

    // Wie wurde die Übung beim letzten Mal trainiert?
    const letzte = davor.map((anderes) => [...trainierteVarianten(anderes)].map(varianteVon)
      .filter((variante) => variante?.uebungId === neue.uebungId)).find((varianten) => varianten.length > 0);
    if (!letzte) return [];
    const alte = letzte.find((variante) => nurGewichtAnders(variante, neue)) ?? letzte.at(-1);

    const klar = nurGewichtAnders(alte, neue);
    if (klar && (neue.gewichtKg ?? 0) < (alte.gewichtKg ?? 0)) return []; // Nur leichter geworden, da gibt es nichts zu fragen.
    return [{ uebungId: neue.uebungId, alteVarianteId: alte.id, neueVarianteId, klar }];
  });
}

// Was gespeichert wird. Die Kennung steht fest, damit dasselbe Level-up nie doppelt entsteht.
export const baueLevelups = ({ id, datum }, neue) => neue.map(({ uebungId, alteVarianteId, neueVarianteId }) =>
  ({ id: `levelup-${id}-${neueVarianteId}`, trainingId: id, datum, uebungId, alteVarianteId, neueVarianteId }));

// Nach einer Korrektur: Level-ups ohne ihre Variante verschwinden, ein neues Datum zieht mit. Antwort: [[bereich, eintrag], …]
export function gleicheLevelupsAb(training, levelups) {
  const trainierte = trainierteVarianten(training);
  return levelups.flatMap((levelup) => {
    if (!trainierte.has(levelup.neueVarianteId)) return [['levelups', { ...levelup, geloescht: true }]];
    return levelup.datum === training.datum ? [] : [['levelups', { ...levelup, datum: training.datum }]];
  });
}

// Hat die Variante alles, was die andere verlangt, und höchstens mehr? Griffe sind kein Mehr, sie müssen genau stimmen.
function enthaelt(variante, verlangte) {
  const { gewichtKg, griffe, ...uebrige } = bausteineVon(verlangte);
  return bausteineVon(variante).griffe === griffe && (variante.gewichtKg ?? 0) >= (gewichtKg ?? 0) && Object.entries(uebrige).every(([art, wert]) =>
    wert === null || (variante[art] && kennungVon('', { [art]: variante[art] }) === kennungVon('', { [art]: wert })));
}

// Zuletzt erreichte Variante, wenn im Plan noch die leichtere steht. Sonst undefined
export function erreichteVariante(levelups, varianteId, varianteVon) {
  const verlangte = varianteVon(varianteId);
  if (!verlangte) return undefined;
  const erreicht = new Set([varianteId]);
  let letzte;
  for (const levelup of levelups.toSorted((a, b) => (`${a.datum} ${a.erstellt}` < `${b.datum} ${b.erstellt}` ? -1 : 1))) {
    const neue = varianteVon(levelup.neueVarianteId);
    if (neue?.uebungId !== verlangte.uebungId) continue;
    if (!erreicht.has(levelup.alteVarianteId) && !enthaelt(neue, verlangte)) continue;
    erreicht.add(neue.id);
    letzte = neue.id;
  }
  return letzte === varianteId ? undefined : letzte;
}
