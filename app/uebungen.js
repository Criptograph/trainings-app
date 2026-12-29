// Übungen: Namen der Varianten und eigene Übungen. Hier wird nur gerechnet, nichts gespeichert.
import { kuerzel, neueVariante, OHNE_BAUSTEINE } from './bausteine.js';

export const BEREICHE = ['Drücken', 'Ziehen', 'Beine', 'Core'];

// Übung plus Bausteine ergibt den Namen der Variante (Konzept, Kapitel 5.1).
// Das geschützte Leerzeichen \u00a0 hält Zahl und Einheit in einer Zeile.
export function variantenName(uebung, { winkel, untergrund, haltezeit, gewichtKg }) {
  return [
    uebung.name,
    winkel,
    untergrund,
    haltezeit && `Halt ${haltezeit.replaceAll(' ', '\u00a0')}`,
    gewichtKg && `${gewichtKg.toLocaleString('de-DE')}\u00a0kg`,
  ].filter(Boolean).join(', ');
}

// Eigene Übungen

const heissenGleich = (a, b) => kuerzel(a) === kuerzel(b);

// Antwort: was am Namen nicht stimmt, sonst leer. id: die Übung, die gerade geändert wird
export function pruefeUebungsname(name, aktive, id) {
  if (!kuerzel(name)) return 'Gib der Übung einen Namen.';
  const doppelt = aktive.find((uebung) => uebung.id !== id && heissenGleich(uebung.name, name));
  return doppelt ? `„${doppelt.name}“ gibt es schon.` : '';
}

// Legt eine Übung an (ohne id) oder ändert sie. gespeicherte: alle Übungen, auch gelöschte
// Antwort: was zu speichern ist, [[bereich, eintrag], …]. Eine neue bekommt gleich ihre Variante ohne Bausteine.
export function aendereUebung({ id, name, bereich, einseitig }, gespeicherte) {
  const sauber = name.normalize('NFC').trim().replace(/\s+/g, ' ');
  const angaben = { name: sauber, bereich, einseitig, eigen: true };
  if (id) return [['uebungen', { ...gespeicherte.find((uebung) => uebung.id === id), ...angaben, id }]];

  // Dieselbe Übung bekommt auf jedem Gerät dieselbe Kennung. Ist die schon anders vergeben, muss es eine zufällige sein.
  const geloeschte = gespeicherte.find((uebung) => uebung.geloescht && heissenGleich(uebung.name, sauber));
  const ausName = `uebung-${kuerzel(sauber)}`;
  const istVergeben = gespeicherte.some((uebung) => uebung.id === ausName);
  const neueId = geloeschte?.id ?? (istVergeben ? `uebung-${crypto.randomUUID()}` : ausName);
  return [['uebungen', { id: neueId, ...angaben }], ['varianten', neueVariante(neueId, OHNE_BAUSTEINE)]];
}

// Alte Trainings behalten die Übung und ihren Namen.
export const entferneUebungsart = (uebung) => [['uebungen', { ...uebung, geloescht: true }]];
