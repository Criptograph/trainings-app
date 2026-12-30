// Gemeinsame Hilfen für die Tests der Fun Facts: ein kleiner Katalog und Trainings aus wenigen Angaben.
import { texte } from '../../designs/standard/texte.js';

const LAST = {
  liegestuetz: { art: 'liegestuetz' },
  klimmzug: { art: 'klimmzug', anteil: 0.95, hubCm: 45, laenge: 'arm' },
  kniebeuge: { anteil: 0.89, hubCm: 40, laenge: 'bein' },
};
const NAMEN = { liegestuetz: 'Liegestütz', klimmzug: 'Klimmzug', kniebeuge: 'Kniebeuge', ausfall: 'Ausfallschritt', twist: 'Twist', hang: 'Hängen' };
const WEITERE = { 'liegestuetz-erhoeht': { uebungId: 'liegestuetz', winkel: 'Füße erhöht', name: 'Liegestütz, Füße erhöht' } };
const uebungsId = (id) => WEITERE[id]?.uebungId ?? id;
export const katalog = {
  varianteVon: (id) => NAMEN[uebungsId(id)]
    && { id, uebungId: uebungsId(id), gewichtKg: null, winkel: WEITERE[id]?.winkel ?? null, griffe: null, untergrund: null, haltezeit: null },
  uebungVon: (id) => NAMEN[uebungsId(id)] && { id: uebungsId(id), name: NAMEN[uebungsId(id)], last: LAST[uebungsId(id)] },
  nameVon: (id) => WEITERE[id]?.name ?? NAMEN[id] ?? 'Unbekannte Übung',
  istEinseitig: (id) => id === 'ausfall',
};

// uebungen: [[Übung, Zahlen je Satz], …], jede in einer eigenen Gruppe
export const training = (datum, uebungen, { methode = 'intervallsatz', id = `t-${datum}`, uhr = '10:00', sekunden = 540, ...mehr } = {}) => ({
  id, methode, datum, beginn: `${datum}T${uhr}:00.000Z`, ...mehr,
  tatsaechlich: uebungen.map(([varianteId]) => ({ trainiertSekunden: sekunden, uebungen: [{ varianteId }] })),
  saetze: uebungen.flatMap(([varianteId, zahlen], gruppe) => zahlen.map((wiederholungen, stelle) =>
    ({ id: `${id}-${gruppe}-${stelle}`, trainingId: id, varianteId, gruppe, stelle: 0, nummer: stelle + 1, wiederholungen }))),
});
export const verschiebe = (tag, tage) => new Date(Date.parse(`${tag}T00:00:00Z`) + tage * 864e5).toISOString().slice(0, 10);

// trainings in beliebiger Reihenfolge, 80 kg vom ersten Tag an
export const daten = (trainings, mehr) => ({
  historie: trainings.toSorted((a, b) => (a.beginn < b.beginn ? 1 : -1)), katalog,
  gewichte: [{ datum: '2000-01-01', kg: 80 }], ich: undefined, hubmessungen: [], texte, ...mehr,
});
