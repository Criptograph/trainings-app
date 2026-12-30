// Datenpflege (Auftrag, Anhang 2, S54): Wie vollständig sind die Trainings, die live eingetragen wurden? Hier wird nur gerechnet.
import { methoden } from './methoden.js';
import { wertVon } from './zahlen.js';

const AB = 10;

// Sätze und Runden haben feste Plätze, auf jedem ganz trainierten steht dann eine Zahl. Stufen und Zirkelrunden reihen sich
// aneinander, dort genügt eine. training: gespeicherte Form mit { methode, tatsaechlich, saetze }
export const hatAlleZahlen = ({ methode, tatsaechlich, saetze }) => tatsaechlich.every((gruppe, nummer) => {
  if (gruppe.ausgelassen) return true;
  const { dauerSekunden, trainiertSekunden = dauerSekunden, uebungen } = gruppe;
  const { takt, umfang } = methoden[methode];
  const plaetze = umfang ? Math.max(1, Math.floor(Math.min(dauerSekunden, trainiertSekunden) / takt)) : 1;
  return uebungen.every((_, stelle) => {
    const belegte = new Set(saetze.filter((satz) => satz.gruppe === nummer && satz.stelle === stelle && wertVon(satz) !== undefined).map((satz) => satz.nummer));
    return Array.from({ length: plaetze }, (__, platz) => platz + 1).every((platz) => belegte.has(platz));
  });
});

// Antwort: { zahl, fehlen, alles, energie, anstrengung, zahlen }, die letzten vier als Anteile. Nachgetragene Trainings fehlen.
export function datenpflege(historie) {
  const live = historie.filter(({ nachgetragen }) => !nachgetragen).map((training) => ({
    energie: training.energieVorher !== undefined, anstrengung: training.anstrengung !== undefined, zahlen: hatAlleZahlen(training),
  }));
  const anteil = (passt) => (live.length === 0 ? 0 : live.filter(passt).length / live.length);
  return {
    zahl: live.length, fehlen: Math.max(0, AB - live.length),
    alles: anteil(({ energie, anstrengung, zahlen }) => energie && anstrengung && zahlen),
    energie: anteil(({ energie }) => energie), anstrengung: anteil(({ anstrengung }) => anstrengung), zahlen: anteil(({ zahlen }) => zahlen),
  };
}
