// Übungen: Namen der Varianten und eigene Übungen. Hier wird nur gerechnet, nichts gespeichert.
import { kuerzel, neueVariante, OHNE_BAUSTEINE } from './bausteine.js';

export const BEREICHE = ['Drücken', 'Ziehen', 'Beine', 'Core'];

// Bausteine als Text. Das geschützte Leerzeichen \u00a0 hält Zahl und Einheit in einer Zeile.
const zaehleAuf = ({ winkel, untergrund, haltezeit, gewichtKg }, griffe) => [
  winkel,
  griffe,
  untergrund,
  haltezeit && `Halt ${haltezeit.replaceAll(' ', '\u00a0')}`,
  gewichtKg && `${gewichtKg.toLocaleString('de-DE')}\u00a0kg`,
].filter(Boolean).join(', ');

// Manche Übungen macht der Nutzer immer mit denselben Griffen. Dieser Standard steht als standardGriffe an der Übung
// und kommt aus der Plan-Datei. Damit Namen kurz bleiben, nennen sie Griffe nur, wenn sie davon abweichen.
const hatStandardGriffe = ({ standardGriffe }, { griffe }) => (griffe || null) === (standardGriffe || null);

// „flache Griffe“, „ohne Griffe“ oder leer, wenn es der Standard ist
const abweichendeGriffe = (uebung, bausteine) => (hatStandardGriffe(uebung, bausteine) ? '' : bausteine.griffe || 'ohne Griffe');

// „hohe Griffe (dein Standard)“, ohne Standard leer
export const standardGriffeVon = ({ standardGriffe }) => (standardGriffe ? `${standardGriffe} (dein Standard)` : '');

// Kurz, ohne den Standard: „Füße erhöht, 5 kg“
export const nenneBausteine = (uebung, bausteine) => zaehleAuf(bausteine, abweichendeGriffe(uebung, bausteine));

// Ausführlich, mit dem Standard: „Füße erhöht, hohe Griffe (dein Standard), 5 kg“
export const beschreibeBausteine = (uebung, bausteine) =>
  zaehleAuf(bausteine, hatStandardGriffe(uebung, bausteine) ? standardGriffeVon(uebung) : abweichendeGriffe(uebung, bausteine));

// Knopf, der nach einem Level-up die erreichte Variante anbietet: „Wieder mit flachen Griffen“ oder „Wieder ohne Griffe“
export function nenneAngebot(uebung, bausteine) {
  const text = nenneBausteine(uebung, bausteine) || uebung.standardGriffe || 'ohne Bausteine';
  return text.startsWith('ohne ') ? `Wieder ${text}` : `Wieder mit ${text.replace(/(hohe|flache) Griffe/, '$1n Griffen')}`;
}

// Übung plus Bausteine ergibt den Namen der Variante (Konzept, Kapitel 5.1).
export const variantenName = (uebung, bausteine) => [uebung.name, nenneBausteine(uebung, bausteine)].filter(Boolean).join(', ');

// Eigene Übungen

const heissenGleich = (a, b) => kuerzel(a) === kuerzel(b);

// Antwort: was am Namen nicht stimmt, sonst leer. id: die Übung, die gerade geändert wird
export function pruefeUebungsname(name, aktive, id) {
  if (!kuerzel(name)) return 'Gib der Übung einen Namen.';
  const doppelt = aktive.find((uebung) => uebung.id !== id && heissenGleich(uebung.name, name));
  return doppelt ? `„${doppelt.name}“ gibt es schon.` : '';
}

// halteuebung: Sie wird in Sekunden gezählt. Das steht als zaehlart an der Übung, ohne Angabe sind es Wiederholungen.
// Legt eine Übung an (ohne id) oder ändert sie. gespeicherte: alle Übungen, auch gelöschte
// Antwort: was zu speichern ist, [[bereich, eintrag], …]. Eine neue bekommt gleich ihre Variante ohne Bausteine.
export function aendereUebung({ id, name, bereich, einseitig, halteuebung }, gespeicherte) {
  const sauber = name.normalize('NFC').trim().replace(/\s+/g, ' ');
  const angaben = { name: sauber, bereich, einseitig, eigen: true, ...(halteuebung && { zaehlart: 'sekunden' }) };
  if (id) {
    const { zaehlart, ...bisherige } = gespeicherte.find((uebung) => uebung.id === id);
    return [['uebungen', { ...bisherige, ...angaben, id }]];
  }

  // Dieselbe Übung bekommt auf jedem Gerät dieselbe Kennung. Ist die schon anders vergeben, muss es eine zufällige sein.
  const geloeschte = gespeicherte.find((uebung) => uebung.geloescht && heissenGleich(uebung.name, sauber));
  const ausName = `uebung-${kuerzel(sauber)}`;
  const istVergeben = gespeicherte.some((uebung) => uebung.id === ausName);
  const neueId = geloeschte?.id ?? (istVergeben ? `uebung-${crypto.randomUUID()}` : ausName);
  return [['uebungen', { id: neueId, ...angaben }], ['varianten', neueVariante(neueId, OHNE_BAUSTEINE)]];
}

// Alte Trainings behalten die Übung und ihren Namen.
export const entferneUebungsart = (uebung) => [['uebungen', { ...uebung, geloescht: true }]];
