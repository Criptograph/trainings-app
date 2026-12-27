import { bild } from '../design.js';
import { alsZeitpunkt } from '../format.js';
import { offlineStand } from '../offline.js';
import { letzterImport, liesEinstellung, setzeEinstellung } from '../speicher.js';
import { nimmImportZurueck, sendeExport, sendenName, waehleImportDatei } from '../uebertragung.js';

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/start" aria-label="Zurück zum Start">${bild('symbolZurueck')}</a>
      <h1>Einstellungen</h1>
    </header>

    <h2>Daten</h2>
    <p>Eine Export-Datei enthält immer alles und ist zugleich dein Backup.</p>
    <button class="knopf" type="button" id="senden">${sendenName}</button>
    <p class="leise" id="letzter-export"></p>
    <button class="knopf knopf-ruhig" type="button" id="importieren">Importieren</button>
    <div id="rueckgaengig" hidden>
      <button class="knopf knopf-ruhig" type="button">Letzten Import rückgängig machen</button>
      <p class="leise"></p>
    </div>
    <label class="haken"><input type="checkbox" id="erinnerung"> Nach 7 Tagen an den Export erinnern</label>

    <h2 class="abschnitt">Gerät</h2>
    <a class="knopf knopf-ruhig" href="#/geraetetest">Gerätetest öffnen</a>
    <a class="knopf knopf-ruhig" href="#/schnelltest">Timer-Schnelltest öffnen</a>
    <p class="leise" id="version"></p>`;

  const finde = (auswahl) => ort.querySelector(auswahl);
  finde('#senden').addEventListener('click', sendeExport);
  finde('#importieren').addEventListener('click', waehleImportDatei);
  finde('#rueckgaengig button').addEventListener('click', nimmImportZurueck);
  finde('#erinnerung').addEventListener('change', ({ target }) => setzeEinstellung('erinnerung', target.checked));

  // Elemente vorab merken: Der Bildschirm kann schon gewechselt haben, wenn die Antwort kommt.
  const felder = {
    exportText: finde('#letzter-export'),
    rueckgaengig: finde('#rueckgaengig'),
    erinnerung: finde('#erinnerung'),
    version: finde('#version'),
  };
  Promise.all([liesEinstellung('letzterExport'), liesEinstellung('erinnerung'), letzterImport()])
    .then(([exportZeit, erinnerung, importZeit]) => {
      felder.exportText.textContent = exportZeit
        ? `Letzter Export: ${alsZeitpunkt(exportZeit)}`
        : 'Von diesem Gerät wurde noch nie exportiert.';
      felder.erinnerung.checked = erinnerung !== false;
      felder.rueckgaengig.hidden = !importZeit;
      if (importZeit) felder.rueckgaengig.querySelector('p').textContent = `Import vom ${alsZeitpunkt(importZeit)}`;
    })
    .catch((fehler) => {
      felder.exportText.textContent = `Der Speicher lässt sich nicht öffnen (${fehler?.name}). Öffne die App neu.`;
    });
  offlineStand().then(({ version }) => {
    felder.version.textContent = version ? `Version ${version}` : '';
  });
}
