// Was aus den Versuchen eines Testtermins wird (Auftrag, Anhang 1, Teile 1 und 3). Immer frisch gerechnet, nie gespeichert.
// Hier steht kein Urteil. Ob eine Änderung echt ist, zeigt der Vergleich mit dem eigenen Messrauschen in kernwerte.js.
import { alsUhr } from './format.js';
import { mittelVon } from './messwerte.js';
import { SEITEN, TERMINARTEN, TESTS } from './testkatalog.js';

// Von Hand zählt der Nutzer 15 Sekunden. Verglichen wird immer je Minute.
export const wertProMinute = ({ einheit, wert }) => (einheit === 'schlaegeIn15s' ? wert * 4 : wert);

// Was zur selben Linie gehört. Stufe und Messart trennen, weil nie umgerechnet wird.
const linie = ({ test, stufe, messart, messgroesse, seite }) => [test, stufe, messart, messgroesse, seite].join('|');

const BEINLAENGE = { links: 'beinlaengeLinksCm', rechts: 'beinlaengeRechtsCm' };

// Antwort: { wert, einheit }
function inEinheit({ test, einheit, seite }, wert, stammdaten) {
  const beinlaenge = TESTS[test].anteilDerBeinlaenge && stammdaten?.[BEINLAENGE[seite]];
  if (beinlaenge) return { wert: (wert / beinlaenge) * 100, einheit: 'prozent' };
  return { wert, einheit: einheit === 'schlaegeIn15s' ? 'schlaegeProMinute' : einheit };
}

// versuche: die eines Termins. stammdaten: der Eintrag „ich“, für die Beinlänge
// Antwort: je Test, Stufe, Messgröße und Seite ein Ergebnis aus den gültigen Versuchen, in der Reihenfolge des Termins
export function ergebnisseVon(versuche, stammdaten) {
  const gruppen = [...Map.groupBy(versuche.filter(({ gueltig }) => gueltig), linie).values()].map((einige) => {
    const [{ test, stufe, messart, messgroesse, seite, einheit }] = einige;
    const { wertung, mitMittel } = TESTS[test];
    const werte = einige.map(wertProMinute);
    return {
      test, stufe, messart, messgroesse, seite,
      ...inEinheit({ test, einheit, seite }, wertung === 'mittel' ? mittelVon(werte) : Math.max(...werte), stammdaten),
      ...(mitMittel && werte.length > 1 && { mittel: mittelVon(werte) }),
    };
  });
  // Nur die Seiten ordnen. Alles andere bleibt, wie es gemessen wurde.
  const ohneSeite = ({ seite: _, ...ergebnis }) => linie(ergebnis);
  return [...Map.groupBy(gruppen, ohneSeite).values()].flatMap((seiten) =>
    seiten.toSorted((a, b) => SEITEN.indexOf(a.seite) - SEITEN.indexOf(b.seite)));
}

// Das letzte Ergebnis davor in derselben Linie. Antwort: das Ergebnis mit datum und protokollversion oder undefined
export function frueheresErgebnis(ergebnis, termin, termine, versuche, stammdaten) {
  const art = TERMINARTEN[termin.art].linie;
  const fruehere = termine.filter((einer) => TERMINARTEN[einer.art]?.linie === art && einer.beginn < termin.beginn)
    .sort((a, b) => (a.beginn < b.beginn ? 1 : -1));
  for (const { id, datum, protokollversion } of fruehere) {
    const passendes = ergebnisseVon(versuche.filter(({ terminId }) => terminId === id), stammdaten)
      .find((eines) => linie(eines) === linie(ergebnis) && eines.einheit === ergebnis.einheit);
    if (passendes) return { ...passendes, datum, protokollversion };
  }
  return undefined;
}

// Tests, bei denen die schwerere Stufe sinnvoll wird. Bei zwei Seiten entscheidet die schwächere.
export function zuLeichte(versuche) {
  const ergebnisse = ergebnisseVon(versuche).filter(({ test, stufe }) => stufe === 1 && TESTS[test].schwerer);
  return [...Map.groupBy(ergebnisse, ({ test }) => test)]
    .filter(([test, seiten]) => seiten.every(({ wert }) => wert >= TESTS[test].zuLeichtAb)).map(([test]) => test);
}

const zahl = (wert) => (Math.round(wert * 10) / 10).toLocaleString('de-DE');
const alsZeit = (sekunden) => (sekunden >= 60 ? `${alsUhr(Math.round(sekunden))}\u00a0min` : `${zahl(sekunden)}\u00a0s`);

// Nur die Zahl, mit Zeichen nur bei Zeit und Länge: „28“, „1:12 min“ oder „10,5 cm“
export const beschreibeKurz = (name, wert) => ({ sekunden: alsZeit, cm: (laenge) => `${zahl(laenge)}\u00a0cm` }[TESTS[name].einheit] ?? zahl)(wert);

// Ein einzelner Versuch, so wie er eingetragen wurde
export function beschreibeVersuch({ test, einheit, wert }) {
  const { vorzeichen } = TESTS[test];
  switch (einheit) {
    case 'wiederholungen': return `${zahl(wert)} ${wert === 1 ? 'Wiederholung' : 'Wiederholungen'}`;
    case 'sekunden': return alsZeit(wert);
    case 'prozent': return `${zahl(wert)}\u00a0% der Beinlänge`;
    case 'schlaegeIn15s': return `${zahl(wert)} Schläge in 15\u00a0s`;
    case 'schlaegeProMinute': return `${zahl(wert)} Schläge pro Minute`;
    default: return `${zahl(vorzeichen ? Math.abs(wert) : wert)}\u00a0cm${vorzeichen && wert !== 0 ? ` ${wert < 0 ? vorzeichen.minus : vorzeichen.plus}` : ''}`;
  }
}

export const beschreibeErgebnis = (ergebnis) =>
  [beschreibeVersuch(ergebnis), ergebnis.mittel !== undefined && `im Mittel ${beschreibeVersuch({ ...ergebnis, wert: ergebnis.mittel })}`].filter(Boolean).join(', ');
