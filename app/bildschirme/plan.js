// Zeigt den Buchplan als Liste. Bearbeiten kommt in Schritt 6 dazu.
import { gesamtDauer } from '../einheit.js';
import { alsMinuten, sicher } from '../format.js';
import { ladeKatalog } from '../katalog.js';
import { methoden } from '../methoden.js';
import { alle } from '../speicher.js';
import { waehleImportDatei } from '../uebertragung.js';

function zeichneListe(plan, katalog) {
  const einheit = (eine) => {
    const punkte = eine.methode === 'zirkel'
      ? eine.gruppen[0].uebungen.map(katalog.alsHtml)
      : eine.gruppen.map((gruppe) => gruppe.uebungen.map(katalog.alsHtml).join(' <strong>+</strong> '));
    return `
      <section class="einheit">
        <h3>Tag ${sicher(eine.tag)}: ${sicher(eine.bereich)}</h3>
        <p class="leise">Einheit ${sicher(eine.nummer)}, ${methoden[eine.methode].name}, ${alsMinuten(gesamtDauer(eine.gruppen))}</p>
        <ol>${punkte.map((punkt) => `<li>${punkt}</li>`).join('')}</ol>
      </section>`;
  };

  const bloecke = Map.groupBy(plan, ({ block }) => block);
  return [...bloecke].map(([block, einheiten]) => {
    const wochen = Map.groupBy(einheiten, ({ planwoche }) => planwoche);
    return `
      <h2 class="block">Block ${sicher(block)}: ${sicher(einheiten[0].blockName)}</h2>
      ${[...wochen].map(([woche, derWoche]) => `
        <details class="woche" open>
          <summary>Planwoche ${sicher(woche)}</summary>
          ${derWoche.map(einheit).join('')}
        </details>`).join('')}`;
  }).join('');
}

export function zeige(ort) {
  ort.innerHTML = '<header class="kopf"><h1>Plan</h1></header><div id="plan"></div>';
  const bereich = ort.querySelector('#plan');

  Promise.all([alle('buchplan'), ladeKatalog()])
    .then(([plan, katalog]) => {
      if (plan.length === 0) {
        bereich.innerHTML = `
          <p>Auf diesem Gerät ist noch kein Plan. Importiere die Plan-Datei oder einen Export von deinem anderen Gerät.</p>
          <button class="knopf" type="button">Importieren</button>`;
        bereich.querySelector('button').addEventListener('click', waehleImportDatei);
        return;
      }
      plan.sort((a, b) => a.nummer - b.nummer);
      bereich.innerHTML = `
        <p>${plan.length} Einheiten. Tippe auf eine Planwoche, um sie einzuklappen.</p>
        ${zeichneListe(plan, katalog)}`;
    })
    .catch((fehler) => {
      bereich.textContent = `Der Plan lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
    });
}
