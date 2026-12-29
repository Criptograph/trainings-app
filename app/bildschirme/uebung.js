// Verlauf einer Übung, getrennt nach Variante und Methode, mit Bestwerten und Level-ups (Konzept, Kapitel 7.3).
import { ladeLevelups } from '../archiv.js';
import { beschreibeBestwert } from '../bestwerte.js';
import { bild } from '../design.js';
import { alsDatum, sicher } from '../format.js';
import { ladeKatalog } from '../katalog.js';
import { baueKurve } from '../kurvenbild.js';
import { ladeHistorie } from '../laufend.js';
import { methoden } from '../methoden.js';
import { reihenAus, verlaufVon } from '../statistik.js';
import { standardGriffeVon } from '../uebungen.js';

export function zeige(ort, uebungId) {
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/statistik" aria-label="Zurück zur Statistik">${bild('symbolZurueck')}</a>
      <h1>Übung</h1>
    </header>
    <div id="uebung"></div>`;
  const bereich = ort.querySelector('#uebung');
  let raeumeAuf = () => {};

  Promise.all([ladeHistorie(), ladeKatalog(), ladeLevelups()]).then(([historie, katalog, levelups]) => {
    if (!bereich.isConnected) return;
    const uebung = katalog.alleUebungen.find(({ id }) => id === uebungId);
    if (uebung) raeumeAuf = zeichne(bereich, uebung, { historie, katalog, levelups });
    else location.replace('#/statistik');
  }).catch((fehler) => {
    bereich.textContent = `Die Übung lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  return () => raeumeAuf();
}

// Antwort: Funktion zum Aufräumen
function zeichne(bereich, uebung, { historie, katalog, levelups }) {
  const verlauf = verlaufVon(historie, uebung.id, katalog);
  const seine = levelups.filter(({ uebungId }) => uebungId === uebung.id).sort((a, b) => (a.datum < b.datum ? 1 : -1));
  const zeichneMethode = ({ methode, beste, punkte }, variante, stelle) => `
    <details class="woche" ${variante + stelle === 0 ? 'open' : ''}>
      <summary>${methoden[methode].name} <span class="leise">${punkte.length}×</span></summary>
      <p>Bestwert: <strong>${beschreibeBestwert(beste)}</strong></p>
      <div data-methode="${variante}/${stelle}"></div>
    </details>`;

  const angaben = [uebung.bereich, uebung.einseitig && 'gezählt werden beide Seiten', standardGriffeVon(uebung)].filter(Boolean).join(', ');

  bereich.innerHTML = `
    <h2>${sicher(uebung.name)}</h2>
    <p class="leise vorschau-angaben">${sicher(angaben)}</p>
    ${verlauf.length === 0 ? '<p class="leer">Für diese Übung hast du noch keine Zahlen eingetragen.</p>' : ''}
    ${verlauf.map(({ varianteId, methoden: seineMethoden }, variante) => `
      <section class="${variante === 0 ? '' : 'abschnitt'}">
        <h2 class="variante">${sicher(katalog.nameVon(varianteId))}</h2>
        ${seineMethoden.map((eine, stelle) => zeichneMethode(eine, variante, stelle)).join('')}
      </section>`).join('')}
    ${seine.length > 0 ? `
      <h2 class="abschnitt">Level-ups</h2>
      <ul class="ergebnisse">${seine.map(({ datum, alteVarianteId, neueVarianteId }) => `
        <li><div class="zeile"><span class="karte-uebungen"><span>${sicher(katalog.nameVon(neueVarianteId))}</span>
          <small class="leise">vorher ${sicher(katalog.nameVon(alteVarianteId))}</small><small class="leise">${alsDatum(datum)}</small></span></div></li>`).join('')}
      </ul>` : ''}`;

  const abbauen = verlauf.flatMap(({ methoden: seineMethoden }, variante) => seineMethoden.flatMap(({ methode, punkte }, stelle) => {
    const ort = bereich.querySelector(`[data-methode="${variante}/${stelle}"]`);
    return reihenAus(methode, punkte).map(({ groesse, name, werte }) => {
      const platz = document.createElement('div');
      ort.append(platz);
      return baueKurve(platz, {
        name, werte,
        beschreibe: (wert) => beschreibeBestwert({ [groesse]: wert }),
        schritt: groesse === 'proMinute' ? 0.5 : 1,
      });
    });
  }));
  return () => abbauen.forEach((baueAb) => baueAb());
}
