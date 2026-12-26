import { bild, text } from '../design.js';

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <h1>Training</h1>
      <a class="kopf-knopf" href="#/einstellungen" aria-label="Einstellungen">${bild('symbolEinstellungen')}</a>
    </header>
    <div class="hauptbild">${bild('hauptbild')}</div>
    <p class="start-text">${text('startLeer')}</p>`;
}
