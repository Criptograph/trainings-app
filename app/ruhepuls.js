// Verlauf des Ruhepulses auf der Studie-Seite (Auftrag, Anhang 1, Teil 7). Hier wird nur gerechnet.
// Jeder Eintrag ist schon ein Wochenmittel aus der Uhr. Verglichen wird mit dem ersten.
import { formuliere, lageVon } from './kernwerte.js';
import { RUHEPULS_SCHWELLE } from './messrauschen.js';

const WENIGER_IST_BESSER = true;

// eintraege: [{ datum, schlaege }] in beliebiger Reihenfolge
// Antwort: { punkte: [{ datum, zeit, wert, lage }], start, band, aussage } oder undefined ohne Einträge
export function beurteileRuhepuls(eintraege) {
  if (eintraege.length === 0) return undefined;
  const werte = eintraege.map(({ datum, schlaege }) => ({ datum, zeit: new Date(`${datum}T12:00:00`).getTime(), wert: schlaege })).sort((a, b) => a.zeit - b.zeit);
  const start = werte[0].wert;
  const band = { von: start - RUHEPULS_SCHWELLE, bis: start + RUHEPULS_SCHWELLE };
  const grenzen = { besserAb: band.von, schlechterAb: band.bis };
  const punkte = werte.map((punkt, stelle) => (stelle === 0 ? punkt : { ...punkt, lage: lageVon(punkt.wert, grenzen, WENIGER_IST_BESSER) }));
  return {
    punkte, start, band,
    aussage: formuliere(punkte.slice(1), start, { wenigerIstBesser: WENIGER_IST_BESSER, beschreibe: (wert) => wert.toLocaleString('de-DE'), messung: 'Wert' }),
  };
}
