// Rauschband einer Reihe (Auftrag, Anhang 2, Teil 1): So stark schwanken Werte von allein. Erst was zweimal darüber liegt,
// ist ein echter Sprung. Hier wird nur gerechnet, nichts gespeichert.
// punkte: [{ wert, wiederholung }], der älteste zuerst. wiederholung: siehe eineWiederholung() in reihen.js
import { mittelVon, streuungVon } from './messwerte.js';

const BAND_AUS = 5; // Aus so vielen Werten entsteht ein Band.
export const BAND_AB = BAND_AUS + 1; // Der erste Wert danach lässt sich einordnen.
const BREITE = 3.04;
const RECHENREST = 1e-9;

export const TEXTE = {
  im: 'Im üblichen Bereich',
  darueber: 'Einmal darüber, das nächste Mal zeigt es',
  sprung: 'Zweimal darüber: echter Sprung',
  darunter: 'Im üblichen Bereich schwankt das',
};

// Antwort: { mittel, von, bis }
export function bandVon(punkte) {
  const werte = punkte.map(({ wert }) => wert);
  const mittel = mittelVon(werte);
  // Die Breite einer Wiederholung hängt beim Stufenintervall von der Dauer ab. Es gilt die größte aus den fünf Werten.
  const halbe = Math.max(BREITE * streuungVon(werte), ...punkte.map(({ wiederholung }) => wiederholung));
  return { mittel, von: mittel - halbe, bis: mittel + halbe };
}

// Antwort: { punkte, baender, fehlen, aussage }
// punkte: dieselben mit lage: 'im', 'darueber', 'sprung', 'darunter' oder undefined, solange das Band erst entsteht
// baender: [{ ab, bisStelle, mittel, von, bis }], ab und bisStelle sind Stellen in punkte
// fehlen: so viele Werte noch bis zum (neuen) Band. aussage: Text zum letzten Wert oder undefined
export function bewerteReihe(punkte) {
  const lagen = [];
  const baender = [];
  let ab = 0;
  let band;
  punkte.forEach(({ wert }, stelle) => {
    if (stelle - ab === BAND_AUS) {
      band = { ab, ...bandVon(punkte.slice(ab, stelle)) };
      baender.push(band);
    }
    if (!band) return;
    const darueber = wert > band.bis + RECHENREST;
    if (darueber && lagen[stelle - 1] === 'darueber') {
      lagen[stelle] = 'sprung';
      ab = stelle - 1; // Die beiden Werte, die den Sprung zeigen, zählen für das neue Band schon mit.
      band = undefined;
    } else if (darueber) lagen[stelle] = 'darueber';
    else lagen[stelle] = wert < band.von - RECHENREST ? 'darunter' : 'im';
  });
  return {
    punkte: punkte.map((punkt, stelle) => ({ ...punkt, lage: lagen[stelle] })),
    baender: baender.map((eines, nummer) => ({ ...eines, bisStelle: (baender[nummer + 1]?.ab ?? (band ? punkte.length : ab)) - 1 })),
    fehlen: band ? 0 : BAND_AB - (punkte.length - ab),
    aussage: TEXTE[lagen[punkte.length - 1]],
  };
}
