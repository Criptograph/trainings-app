// Körpergewicht (Konzept, Kapitel 7.3). Hier wird nur gerechnet, nichts gespeichert.
// Ein Eintrag hat datum und kg, für jeden Tag gibt es höchstens einen. Welches Gewicht ein Training hatte,
// ergibt sich immer frisch daraus.
import { pruefeTag } from './zeitraum.js';

const GRENZEN = { von: 20, bis: 300 };

const kennung = (datum) => `gewicht-${datum}`;

// Antwort: der Eintrag, der an diesem Tag galt, oder undefined
export const gewichtAm = (eintraege, tag) => eintraege.filter(({ datum }) => datum <= tag)
  .reduce((letzter, eintrag) => (!letzter || eintrag.datum > letzter.datum ? eintrag : letzter), undefined);

// Antwort: was nicht stimmt, sonst leer. kg: siehe liesGewicht() in bausteine.js
export function pruefeGewicht({ datum, kg }, heute) {
  if (!kg) return 'Trage dein Gewicht in Kilo ein.';
  if (kg < GRENZEN.von || kg > GRENZEN.bis) return `Prüfe das Gewicht. Möglich sind ${GRENZEN.von} bis ${GRENZEN.bis} kg.`;
  return pruefeTag(datum, heute);
}

// Was zu speichern ist, [[bereich, eintrag], …]. bisher: der Eintrag, der gerade geändert wird, bei einem neuen undefined
export function gewichtsAenderung(bisher, { datum, kg }) {
  const neuer = ['koerpergewicht', { id: kennung(datum), datum, kg }];
  return bisher && bisher.datum !== datum ? [['koerpergewicht', { ...bisher, geloescht: true }], neuer] : [neuer];
}

export const beschreibeGewicht = (kg) => `${kg.toLocaleString('de-DE')}\u00a0kg`;
