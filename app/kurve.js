// Maße und Beschriftung einer Kurve. Hier wird nur gerechnet, gezeichnet wird in kurvenbild.js.
// werte: [{ zeit, datum, wert }], der älteste zuerst. zeit in Millisekunden
// Statt datum kann ein name dastehen, zum Beispiel „Stufe 3“. Dann ist zeit nur die Stelle auf der Achse.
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
// feste: eigene Striche statt der berechneten, zum Beispiel [0, 5, 10], wenn es darüber und darunter nichts geben kann
// band: { von, bis }, der Bereich des üblichen Schwankens. mitte: der Startwert darin oder eine andere Linie quer durch, immer sichtbar
// baender: [{ ab, bisStelle, von, bis }] statt band, siehe bewerteReihe() in rauschband.js. Jedes reicht nur über seine Werte.
// linie: eigene Punkte für die Linie, zum Beispiel der Stand. Ohne sie verbindet die Linie die Werte. neu: true beginnt sie neu
// zeitraum: { von, bis } in Millisekunden, damit zwei Kurven genau übereinander stehen. Ohne ihn reicht die Kurve vom ersten bis zum letzten Wert.
// Antwort: rahmen, punkte (die Werte mit x und y), sichtbare (Punkte, die gezeichnet werden),
// striche [{ wert, text, y }], enden (der erste und der letzte Tag), linie, band { oben, unten } und mitte als Höhen,
// baender [{ links, rechts, oben, unten }]
export function berechneKurve(werte, { breite, hoehe, schritt = 0.5, feste, band, mitte, baender = [], linie, zeitraum }) {
  const raender = [...(band ? [band] : []), ...baender].flatMap(({ von, bis }) => [Math.max(0, von), bis]);
  const skala = feste ?? baueSkala([...werte.map(({ wert }) => wert), ...raender, ...(mitte === undefined ? [] : [mitte])], schritt);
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
  // Zwischen zwei Bändern liegt die Grenze in der Mitte zwischen den Werten.
  const grenzeVor = (stelle) => (punkte[stelle - 1].x + punkte[stelle].x) / 2;
  const hatNamen = werte[0].name !== undefined;
  return {
    rahmen, punkte,
    linie: linie ? linie.map((einer) => ({ ...einer, x: xVon(einer.zeit), y: yVon(einer.wert) })) : punkte,
    baender: baender.map(({ ab, bisStelle, von, bis }) => ({
      links: ab === 0 ? rahmen.links : grenzeVor(ab),
      rechts: bisStelle >= punkte.length - 1 ? rahmen.rechts : grenzeVor(bisStelle + 1),
      oben: yVon(bis), unten: yVon(Math.max(0, von)),
    })),
    sichtbare: (punkte.length - 1) * PUNKTABSTAND <= ende - anfang ? punkte : [letzter],
    striche: skala.map((wert, stelle) => ({ wert, text: texte[stelle], y: yVon(wert) })),
    enden: hatNamen ? [...new Set([punkte[0], letzter])] : alsTag(erste) === alsTag(letzte) ? [letzter]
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
  const hatNamen = erster.name !== undefined;
  const tag = ({ datum, name: eigener }) => eigener ?? alsKurzdatum(datum, 'long');
  if (werte.length === 1) return `${name}: ein Wert, ${beschreibe(erster.wert)} ${hatNamen ? 'bei' : 'am'} ${tag(erster)}.`;
  const zahlen = werte.map(({ wert }) => wert);
  return `${name}: ${werte.length} Werte ${hatNamen ? 'von' : 'vom'} ${tag(erster)} bis ${tag(letzter)}. `
    + `Erster Wert ${beschreibe(erster.wert)}, letzter ${beschreibe(letzter.wert)}, `
    + `niedrigster ${beschreibe(Math.min(...zahlen))}, höchster ${beschreibe(Math.max(...zahlen))}.`;
}
