// Zeigt den Buchplan als Liste. Bearbeiten kommt in Schritt 6 dazu.
import { sicher } from '../format.js';
import { methodenNamen } from '../methoden.js';
import { alle } from '../speicher.js';
import { variantenName } from '../uebungen.js';
import { waehleImportDatei } from '../uebertragung.js';

const nachId = (eintraege) => new Map(eintraege.map((eintrag) => [eintrag.id, eintrag]));

function zeichneListe(plan, uebungen, varianten) {
  const uebungText = ({ varianteId, wiederholungen, hinweis }) => {
    const variante = varianten.get(varianteId);
    return [
      wiederholungen && `${sicher(wiederholungen)} ×`,
      sicher(variantenName(uebungen.get(variante.uebungId), variante)),
      hinweis && `<span class="leise">(${sicher(hinweis)})</span>`,
    ].filter(Boolean).join(' ');
  };

  const einheit = (eine) => {
    const minuten = eine.gruppen.reduce((summe, { dauerSekunden }) => summe + dauerSekunden, 0) / 60;
    const punkte = eine.methode === 'zirkel'
      ? eine.gruppen[0].uebungen.map(uebungText)
      : eine.gruppen.map((gruppe) => gruppe.uebungen.map(uebungText).join(' <strong>+</strong> '));
    return `
      <section class="einheit">
        <h3>Tag ${sicher(eine.tag)}: ${sicher(eine.bereich)}</h3>
        <p class="leise">Einheit ${sicher(eine.nummer)}, ${methodenNamen[eine.methode]}, ${minuten.toLocaleString('de-DE')} min</p>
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

  Promise.all(['buchplan', 'uebungen', 'varianten'].map((name) => alle(name)))
    .then(([plan, uebungen, varianten]) => {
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
        ${zeichneListe(plan, nachId(uebungen), nachId(varianten))}`;
    })
    .catch((fehler) => {
      bereich.textContent = `Der Plan lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
    });
}
