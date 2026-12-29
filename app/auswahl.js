// Vollbild-Liste, aus der der Nutzer eine Übung wählt.
import { bild } from './design.js';
import { sicher } from './format.js';

let brichAb;

export const schliesseAuswahl = () => brichAb?.();

// bereiche: Ergebnis von ordneAuswahl(). aktuell: Variante, die gerade eingesetzt ist.
// Antwort: Kennung der gewählten Variante oder undefined, wenn der Nutzer abbricht.
export function waehleUebung({ titel, bereiche, aktuell }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'auswahl';
  dialog.setAttribute('aria-labelledby', 'auswahl-titel');
  dialog.innerHTML = `
    <div class="kulisse" aria-hidden="true">${bild('kulisse')}</div>
    <header class="kopf">
      <h2 id="auswahl-titel">${sicher(titel)}</h2>
      <button class="kopf-knopf" type="button" aria-label="Abbrechen">${bild('symbolSchliessen')}</button>
    </header>
    ${bereiche.filter(({ eintraege }) => eintraege.length > 0).map(({ bereich, eintraege }) => `
      <h3>${sicher(bereich)}</h3>
      <ul>${eintraege.map(({ varianteId, name }) => `
        <li><button type="button" data-id="${sicher(varianteId)}" ${varianteId === aktuell ? 'aria-current="true"' : ''}>${sicher(name)}</button></li>`).join('')}
      </ul>`).join('')}`;
  document.body.append(dialog);

  return new Promise((antwort) => {
    const beende = (varianteId) => {
      brichAb = undefined;
      dialog.remove();
      antwort(varianteId);
    };
    brichAb = () => beende();
    dialog.querySelector('.kopf-knopf').addEventListener('click', () => beende());
    dialog.querySelectorAll('[data-id]').forEach((knopf) =>
      knopf.addEventListener('click', () => beende(knopf.dataset.id)));
    // Escape-Taste am Mac
    dialog.addEventListener('cancel', () => beende());
    dialog.showModal();
  });
}
