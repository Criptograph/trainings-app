// Gemeinsame Hilfen für die Fun Facts: Zahlen, Stufen und das Melden eines Treffers. Hier wird nur gerechnet.

// Zahlen und Texte. Übungsnamen stehen in Anführungszeichen, so stimmt der Satz auch bei „Breiter Klimmzug“.

export const UNSCHAERFE = 1e-6; // Kommazahlen summieren sich nicht ganz genau.
export const erreicht = (wert, grenze) => wert >= grenze - UNSCHAERFE;
export const ganze = (wert) => Math.floor(wert + UNSCHAERFE);
export const zahl = (wert, stellen = 0) => wert.toLocaleString('de-DE', { maximumFractionDigits: stellen });
export const mal = (anzahl) => (anzahl === 1 ? 'einmal' : `${zahl(anzahl)}-mal`);
export const meter = (wert) => `${zahl(Math.round(wert))}\u00a0m`;
export const prozent = (anteil) => `${zahl(anteil * 100, anteil < 0.001 ? 3 : 1)}\u00a0%`;

// Höchste Stufe, die der Wert erreicht hat, oder undefined
export const hoechste = (stufen) => (wert) => stufen.findLast((stufe) => erreicht(wert, stufe));

// Zähler ohne eigene Stufen melden sich bei 1, 2,5, 5 und 10 und dann bei den Zehnfachen davon.
export function zaehlerstufe(wert) {
  if (!erreicht(wert, 1)) return undefined;
  const zehner = 10 ** Math.floor(Math.log10(wert + UNSCHAERFE));
  return hoechste([1, 2.5, 5])(wert / zehner) * zehner;
}

export const summe = (teile, feld) => teile.reduce((bisher, teil) => bisher + (teil[feld] ?? 0), 0);
export const TONNE = 1000;

// Volle Jahre zwischen zwei Tagen. Wer am 29. Februar begonnen hat, feiert in anderen Jahren am 1. März.
export const jahreSeit = (start, tag) => Number(tag.slice(0, 4)) - Number(start.slice(0, 4)) - (tag.slice(5) < start.slice(5) ? 1 : 0);

// „3 Trainings, 12,5 Tonnen, 90 Höhenmeter“. Was fehlt, zum Beispiel ohne Körpergewicht, steht nicht da.
export const nenneSummen = (trainings) => {
  const [tonnen, hoehe] = [summe(trainings, 'kg') / TONNE, Math.round(summe(trainings, 'hoehe'))];
  return [tonnen > 0 && `${zahl(tonnen, 1)} ${zahl(tonnen, 1) === '1' ? 'Tonne' : 'Tonnen'}`, hoehe > 0 && `${zahl(hoehe)} Höhenmeter`].filter(Boolean);
};

// Sammelt Treffer (siehe funfacts.js). anker: Kennung von dem, was den Fun Fact ausgelöst hat
export const baueMelder = (treffer) => (anker, datum) => {
  // stufe: nur bei Zählern. kennung: unterscheidet Treffer, die keine Zähler sind, zum Beispiel je Variante einen
  const melde = (fakt, satz, { stufe, kennung = stufe, zeigbar = true } = {}) => treffer.push({
    fakt, fund: kennung === undefined ? fakt : `${fakt}-${kennung}`, ...(stufe !== undefined && { stufe }), anker, datum, zeigbar, satz,
  });
  return {
    melde,
    // Meldet sich, wenn eine höhere Stufe erreicht ist als davor.
    meldeStufe(fakt, stufeVon, davor, danach, satzVon) {
      const stufe = stufeVon(danach);
      if (stufe !== undefined && stufe !== stufeVon(davor)) melde(fakt, satzVon(stufe), { stufe });
    },
    meldeEinmal(fakt, grenze, davor, danach, satz) {
      if (erreicht(danach, grenze) && !erreicht(davor, grenze)) melde(fakt, satz);
    },
  };
};
