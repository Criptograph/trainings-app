// Gemeinsame Teile der Statistikseiten als HTML und Text.
import { bild } from './design.js';
import { sicher } from './format.js';

export const mehrzahl = (zahl, eins, viele) => `${zahl.toLocaleString('de-DE')} ${zahl === 1 ? eins : viele}`;
export const prozent = (anteil) => `${Math.round(anteil * 100)}\u00a0%`;

// Steht unter allem, was die App nur beobachtet hat (Anhang 2, Art E).
export const ENTDECKUNG = '<p class="leise">Entdeckung, kann Zufall sein.</p>';

// Leerzustand mit Countdown: „Noch 3 Einheiten bis zur Kurve.“
export const noch = (zahl, eins, viele, bis) => `<p class="leer">Noch ${mehrzahl(zahl, eins, viele)} ${bis}.</p>`;

// Kopf einer Unterseite mit Weg zurück. zurueck: [Adresse, Name der Seite]
export const zeichneKopf = (titel, [adresse, name] = ['#/statistik', 'Statistik']) => `
  <header class="kopf">
    <a class="kopf-knopf" href="${adresse}" aria-label="Zurück zur Seite „${sicher(name)}“">${bild('symbolZurueck')}</a>
    <h1>${sicher(titel)}</h1>
  </header>`;

const inhalt = (name, zusaetze, rechts) => `
  <span class="karte-uebungen"><span>${sicher(name)}</span>${[zusaetze].flat().filter(Boolean).map((zeile) => `<small class="leise">${sicher(zeile)}</small>`).join('')}</span>
  ${rechts ? `<span class="karte-dauer"><small>${sicher(rechts)}</small></span>` : ''}`;

// Zeilen in <ul class="ergebnisse">. zusaetze: eine oder mehrere Zeilen darunter
export const linkzeile = (ziel, name, zusaetze, rechts) => `<li><a href="${ziel}">${inhalt(name, zusaetze, rechts)}</a></li>`;
export const textzeile = (name, zusaetze, rechts) => `<li><div class="zeile">${inhalt(name, zusaetze, rechts)}</div></li>`;

// Die neuesten Einträge stehen gleich da, der Rest ist zugeklappt.
export function zeichneListe(eintraege, neueste, zeichneZeile) {
  const liste = (einige) => `<ul class="ergebnisse">${einige.map(zeichneZeile).join('')}</ul>`;
  const aeltere = eintraege.slice(neueste);
  return `${liste(eintraege.slice(0, neueste))}
    ${aeltere.length === 0 ? '' : `<details class="woche"><summary>${aeltere.length.toLocaleString('de-DE')} ältere</summary>${liste(aeltere)}</details>`}`;
}

export const angabe = (name, wert) => `<div><dt>${sicher(name)}</dt><dd>${sicher(wert)}</dd></div>`;

// Punkte aus den Rechenregeln in der Form, die baueKurve() braucht
export const alsWerte = (punkte, feld = 'wert') => punkte.map((punkt) => ({ zeit: Date.parse(punkt.beginn), datum: punkt.datum, wert: punkt[feld] }));
