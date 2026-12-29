// Maße und Beschriftung einer Kurve. Hier wird nur gerechnet, gezeichnet wird in kurvenbild.js.
// werte: [{ zeit, datum, wert }], der älteste zuerst. zeit in Millisekunden
import { alsKurzdatum, alsTag } from './format.js';

const RAND = { oben: 8, unten: 26, rechts: 8, punkt: 6 };
const ZEICHENBREITE = 7.5;
const PUNKTABSTAND = 14; // Stehen die Punkte enger, wäre die Linie nur noch eine Perlenkette.
const HOECHSTENS_STRICHE = 5;
const MINDESTENS_STRICHE = 3;

// Runde Zahlen rund um alle Werte, zum Beispiel [78, 80, 82, 84]. Kleine Unterschiede sollen klein aussehen,
// deshalb wird der Schritt nie kleiner als angegeben.
function baueSkala(werte, kleinster) {
  const [von, bis] = [Math.min(...werte), Math.max(...werte)];
  for (let zehner = 1; ; zehner *= 10) {
    for (const schritt of [0.5, 1, 2].map((faktor) => faktor * zehner)) {
      if (schritt < kleinster) continue;
      let unten = Math.floor(von / schritt) * schritt;
      let oben = Math.ceil(bis / schritt) * schritt;
      if (unten === von && unten > 0) unten -= schritt;
      if (oben === bis) oben += schritt;
      const zahl = Math.max(MINDESTENS_STRICHE, Math.round((oben - unten) / schritt) + 1);
      if (zahl <= HOECHSTENS_STRICHE) return Array.from({ length: zahl }, (_, stelle) => unten + stelle * schritt);
    }
  }
}

const alsZahl = (wert) => wert.toLocaleString('de-DE');

// schritt: kleinster Abstand zwischen zwei Strichen, bei ganzen Zahlen 1
// band: { von, bis }, der Bereich des üblichen Schwankens. mitte: der Startwert darin
// zeitraum: { von, bis } in Millisekunden, damit zwei Kurven genau übereinander stehen. Ohne ihn reicht die Kurve vom ersten bis zum letzten Wert.
// Antwort: rahmen, punkte (die Werte mit x und y), sichtbare (Punkte, die gezeichnet werden),
// striche [{ wert, text, y }], enden (der erste und der letzte Tag), band { oben, unten } und mitte als Höhen
export function berechneKurve(werte, { breite, hoehe, schritt = 0.5, band, mitte, zeitraum }) {
  const raender = band ? [Math.max(0, band.von), band.bis] : [];
  const skala = baueSkala([...werte.map(({ wert }) => wert), ...raender], schritt);
  const texte = skala.map(alsZahl);
  const rahmen = {
    links: Math.max(...texte.map(({ length }) => length)) * ZEICHENBREITE + 8,
    rechts: breite - RAND.rechts, oben: RAND.oben, unten: hoehe - RAND.unten,
  };
  const [erste, letzte] = zeitraum ? [zeitraum.von, zeitraum.bis] : [werte[0].zeit, werte.at(-1).zeit];
  const dauer = letzte - erste;
  const [anfang, ende] = [rahmen.links + RAND.punkt, rahmen.rechts - RAND.punkt];
  const xVon = (zeit) => (dauer === 0 ? (rahmen.links + rahmen.rechts) / 2 : anfang + ((zeit - erste) / dauer) * (ende - anfang));
  const yVon = (wert) => rahmen.unten - ((wert - skala[0]) / (skala.at(-1) - skala[0])) * (rahmen.unten - rahmen.oben);

  const punkte = werte.map((einer) => ({ ...einer, x: xVon(einer.zeit), y: yVon(einer.wert) }));
  const letzter = punkte.at(-1);
  return {
    rahmen, punkte,
    sichtbare: (punkte.length - 1) * PUNKTABSTAND <= ende - anfang ? punkte : [letzter],
    striche: skala.map((wert, stelle) => ({ wert, text: texte[stelle], y: yVon(wert) })),
    enden: alsTag(erste) === alsTag(letzte) ? [letzter]
      : zeitraum ? [erste, letzte].map((zeit) => ({ x: xVon(zeit), datum: alsTag(zeit) })) : [punkte[0], letzter],
    ...(band && { band: { oben: yVon(raender[1]), unten: yVon(raender[0]) } }),
    ...(mitte !== undefined && { mitte: yVon(mitte) }),
  };
}

// Antwort: Stelle des Punktes, der x am nächsten liegt
export const naechsterPunkt = (punkte, x) =>
  punkte.reduce((naechster, punkt, stelle) => (Math.abs(punkt.x - x) < Math.abs(punkte[naechster].x - x) ? stelle : naechster), 0);

// Textfassung für die Bedienungshilfen. beschreibe(wert): der Wert mit seiner Einheit
export function beschreibeKurve(name, werte, beschreibe) {
  const [erster, letzter] = [werte[0], werte.at(-1)];
  const tag = ({ datum }) => alsKurzdatum(datum, 'long');
  if (werte.length === 1) return `${name}: ein Wert, ${beschreibe(erster.wert)} am ${tag(erster)}.`;
  const zahlen = werte.map(({ wert }) => wert);
  return `${name}: ${werte.length} Werte vom ${tag(erster)} bis ${tag(letzter)}. `
    + `Erster Wert ${beschreibe(erster.wert)}, letzter ${beschreibe(letzter.wert)}, `
    + `niedrigster ${beschreibe(Math.min(...zahlen))}, höchster ${beschreibe(Math.max(...zahlen))}.`;
}
