// Monats- und Jahresrückblick (Auftrag, Anhang 2, S44). Hier wird nur gerechnet, nichts gespeichert.
// kennung: „2026-12“ für einen Monat, „2026“ für ein Jahr. Ein Tag gehört dazu, wenn er so beginnt.
import { neueFundeIn } from './fundauswahl.js';
import { verschiebeTag } from './kalender.js';
import { mitteDerWoche } from './langzeit.js';
import { gesamtZahlen } from './statistik.js';

export const RUECKBLICK_AB = 3; // Trainings
const LAENGE = { jahr: 4, monat: 7 };
export const artVon = (kennung) => (kennung.length === LAENGE.jahr ? 'jahr' : 'monat');
const ersterTag = (kennung) => (artVon(kennung) === 'jahr' ? `${kennung}-01-01` : `${kennung}-01`);
const danach = (kennung) => (artVon(kennung) === 'jahr'
  ? String(Number(kennung) + 1) : verschiebeTag(ersterTag(kennung), 31).slice(0, LAENGE.monat));
const letzterTag = (kennung) => verschiebeTag(ersterTag(danach(kennung)), -1);

// Alle Monate oder Jahre vom ersten Training bis heute, der älteste zuerst. art: 'monat' oder 'jahr'
export function kennungenVon(art, historie, heute) {
  if (historie.length === 0) return [];
  const kennungen = [];
  for (let kennung = historie.at(-1).datum.slice(0, LAENGE[art]); ersterTag(kennung) <= heute; kennung = danach(kennung)) kennungen.push(kennung);
  return kennungen;
}

// Der jüngste abgeschlossene Monat mit Training. Im allerersten Monat ist es der laufende.
export function letzterMonat(historie, heute) {
  const laufender = heute.slice(0, LAENGE.monat);
  return historie.map(({ datum }) => datum.slice(0, LAENGE.monat)).find((monat) => monat < laufender) ?? laufender;
}

// daten: { historie, istEinseitig, rekorde, levelups, wochen, treffer, heute }
// rekorde: siehe uebungsstatistik.js. wochen: siehe streak.js. treffer: siehe funfacts.js
// Antwort: { von, bis, laeuft, werte, davor }. davor: { kennung, werte } oder undefined vor dem ersten Training
// werte: { trainings, wiederholungen, sekunden, rekorde, levelups, superwochen, funfacts }
export function baueZeitrueckblick(kennung, { historie, istEinseitig, rekorde, levelups, wochen, treffer, heute }) {
  const zaehle = (gesucht) => {
    const darin = ({ datum }) => datum.startsWith(gesucht);
    return {
      ...gesamtZahlen(historie.filter(darin), istEinseitig),
      rekorde: rekorde.filter(darin).length,
      levelups: levelups.filter(darin).length,
      superwochen: wochen.filter((woche) => woche.superwoche && mitteDerWoche(woche).startsWith(gesucht)).length,
      funfacts: neueFundeIn(treffer, gesucht),
    };
  };
  const [von, bis] = [ersterTag(kennung), letzterTag(kennung)];
  const vorige = verschiebeTag(von, -1).slice(0, kennung.length);
  const gibtEs = historie.length > 0 && vorige >= historie.at(-1).datum.slice(0, kennung.length);
  return { von, bis, laeuft: bis >= heute, werte: zaehle(kennung), davor: gibtEs ? { kennung: vorige, werte: zaehle(vorige) } : undefined };
}
