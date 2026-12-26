import { bild } from '../design.js';
import { offlineStand } from '../offline.js';

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/start" aria-label="Zurück zum Start">${bild('symbolZurueck')}</a>
      <h1>Einstellungen</h1>
    </header>
    <a class="knopf" href="#/geraetetest">Gerätetest öffnen</a>
    <p class="leise" id="version"></p>`;

  offlineStand().then(({ version }) => {
    ort.querySelector('#version')?.replaceChildren(version ? `Version ${version}` : '');
  });
}
