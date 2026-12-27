// Eine Einheit vor dem Training ändern (Konzept, Kapitel 3.3 und 9.3).
//
// Eine Einheit besteht aus Gruppen. Jede Gruppe hat einen Timer:
// eine Übung, beim Supersatz ein Übungspaar, beim Zirkel alle Übungen zusammen.
// Alle Funktionen geben neue Gruppen zurück. Der Buchplan bleibt dadurch unverändert.
import { methoden } from './methoden.js';
import { variantenName } from './uebungen.js';

const BEREICHE = ['Drücken', 'Ziehen', 'Beine', 'Core'];
const HOECHSTDAUER = 3600;
const WIEDERHOLUNGEN_IM_ZIRKEL = 10; // Startwert für neue Übungen, der Nutzer passt ihn an

const kopie = (gruppen) => structuredClone(gruppen);

// Wird in Schritt 6 um den Fortschritt im Programm erweitert.
export function naechsteEinheit(plan) {
  return plan.toSorted((a, b) => a.nummer - b.nummer)[0];
}

export function tauscheUebung(gruppen, gruppe, stelle, varianteId) {
  const neu = kopie(gruppen);
  const { wiederholungen } = neu[gruppe].uebungen[stelle];
  neu[gruppe].uebungen[stelle] = wiederholungen ? { varianteId, wiederholungen } : { varianteId };
  return neu;
}

export function entferneUebung(gruppen, gruppe, stelle) {
  const neu = kopie(gruppen);
  neu[gruppe].uebungen.splice(stelle, 1);
  return neu.filter(({ uebungen }) => uebungen.length > 0);
}

// Setzt eine zweite Übung in ein Übungspaar. Mit einer Dauer wird aus einem Stufenintervall ein Nachbrenner.
export function ergaenzeUebung(gruppen, gruppe, varianteId, dauerSekunden = gruppen[gruppe].dauerSekunden) {
  const neu = kopie(gruppen);
  neu[gruppe].uebungen.push({ varianteId });
  neu[gruppe].dauerSekunden = dauerSekunden;
  return neu;
}

// Nimmt eine der beiden Übungen heraus. Danach gilt wieder die übliche Dauer.
export function entferneNachbrenner(gruppen, gruppe, stelle) {
  const neu = entferneUebung(gruppen, gruppe, stelle);
  neu[gruppe].dauerSekunden = methoden.stufenintervall.dauer;
  return neu;
}

// Wer den Nachbrenner spontan einbaut, hat schon einen Teil der Zeit hinter sich.
export function naechsteNachbrennerDauer(vorschlag, vergangeneSekunden) {
  const { takt } = methoden.stufenintervall;
  return Math.max(vorschlag, (Math.floor(vergangeneSekunden / takt) + 1) * takt);
}

export function fuegeGruppeHinzu(gruppen, methode, varianteId) {
  const neu = kopie(gruppen);
  const dauerSekunden = methoden[methode].dauer;
  if (methode !== 'zirkel') return [...neu, { dauerSekunden, uebungen: [{ varianteId }] }];

  if (neu.length === 0) neu.push({ dauerSekunden, uebungen: [] });
  neu[0].uebungen.push({ varianteId, wiederholungen: WIEDERHOLUNGEN_IM_ZIRKEL });
  return neu;
}

export function verschiebeEintrag(liste, von, nach) {
  const neu = liste.toSpliced(von, 1);
  return neu.toSpliced(nach, 0, liste[von]);
}

export const verschiebeGruppe = (gruppen, von, nach) => verschiebeEintrag(kopie(gruppen), von, nach);

// Im Zirkel gibt es nur eine Gruppe. Dort wandert die Übung innerhalb der Runde.
export function verschiebeUebung(gruppen, gruppe, von, nach) {
  const neu = kopie(gruppen);
  neu[gruppe].uebungen = verschiebeEintrag(neu[gruppe].uebungen, von, nach);
  return neu;
}

// richtung: 1 für länger, -1 für kürzer
export function verstelleDauer(dauerSekunden, methode, richtung, mindestens = methoden[methode].takt) {
  return Math.min(HOECHSTDAUER, Math.max(mindestens, dauerSekunden + richtung * methoden[methode].takt));
}

export function aendereDauer(gruppen, gruppe, methode, richtung) {
  const neu = kopie(gruppen);
  neu[gruppe].dauerSekunden = verstelleDauer(neu[gruppe].dauerSekunden, methode, richtung);
  return neu;
}

export function aendereWiederholungen(gruppen, gruppe, stelle, richtung) {
  const neu = kopie(gruppen);
  const uebung = neu[gruppe].uebungen[stelle];
  uebung.wiederholungen = Math.max(1, uebung.wiederholungen + richtung);
  return neu;
}

export const gesamtDauer = (gruppen) =>
  gruppen.reduce((summe, { dauerSekunden }) => summe + dauerSekunden, 0);

export function beschreibeUmfang(methode, dauerSekunden) {
  const { takt, umfang } = methoden[methode];
  if (!umfang) return '';
  const zahl = Math.floor(dauerSekunden / takt);
  return `${zahl} ${umfang[zahl === 1 ? 0 : 1]}`;
}

// Verglichen wird, was trainiert wird, nicht Buchtext und Hinweise.
export function weichtAb(plan, gruppen) {
  const kern = (alle) => JSON.stringify(alle.map(({ dauerSekunden, uebungen }) =>
    [dauerSekunden, uebungen.map(({ varianteId, wiederholungen }) => [varianteId, wiederholungen])]));
  return kern(plan) !== kern(gruppen);
}

// Alle Übungen zur Auswahl, die passenden Bereiche zuerst.
export function ordneAuswahl(uebungen, varianten, zuerst) {
  const nachId = new Map(uebungen.map((uebung) => [uebung.id, uebung]));
  const reihenfolge = [...zuerst, ...BEREICHE.filter((bereich) => !zuerst.includes(bereich))];
  return reihenfolge.map((bereich) => ({
    bereich,
    eintraege: varianten
      .filter(({ uebungId }) => nachId.get(uebungId)?.bereich === bereich)
      .map((variante) => ({ varianteId: variante.id, name: variantenName(nachId.get(variante.uebungId), variante) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'de')),
  }));
}
