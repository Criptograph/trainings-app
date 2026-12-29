import { bild } from '../design.js';
import { wechsleDesign, zeichneDesigns } from '../designauswahl.js';
import { schliesseDialog } from '../dialoge.js';
import { aendereBonusart, legeArtAn, schliesseEintragMeldung } from '../eintraege.js';
import { alsZeitpunkt, sicher } from '../format.js';
import { offlineStand } from '../offline.js';
import { letzterImport, liesEinstellung, setzeEinstellung } from '../speicher.js';
import { nimmImportZurueck, sendeExport, sendenName, waehleImportDatei } from '../uebertragung.js';
import { ladeWochen } from '../wochen.js';

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/start" aria-label="Zurück zum Start">${bild('symbolZurueck')}</a>
      <h1>Einstellungen</h1>
    </header>

    <h2>Design</h2>
    <p>Es ändert nur Aussehen, Töne und kurze Texte. Deine Daten bleiben gleich.</p>
    <div class="designs" id="designs">${zeichneDesigns()}</div>
    <a class="knopf knopf-ruhig" href="#/bildvorschau">Alle Stufen des Bildes ansehen</a>

    <h2 class="abschnitt">Daten</h2>
    <p>Eine Export-Datei enthält immer alles und ist zugleich dein Backup.</p>
    <button class="knopf" type="button" id="senden">${sendenName}</button>
    <p class="leise" id="letzter-export"></p>
    <button class="knopf knopf-ruhig" type="button" id="importieren">Importieren</button>
    <div id="rueckgaengig" hidden>
      <button class="knopf knopf-ruhig" type="button">Letzten Import rückgängig machen</button>
      <p class="leise"></p>
    </div>
    <label class="haken"><input type="checkbox" id="erinnerung"> Nach 7 Tagen an den Export erinnern</label>

    <h2 class="abschnitt">Bonusaktivitäten</h2>
    <p>Sie stehen hinter dem Plus-Knopf auf dem Startbildschirm. Tippe auf eine, um sie zu ändern oder zu löschen.</p>
    <div id="bonusarten"></div>
    <button class="knopf knopf-ruhig" type="button" id="neue-art">Eigene Bonusaktivität anlegen</button>

    <h2 class="abschnitt">Gerät</h2>
    <a class="knopf knopf-ruhig" href="#/geraetetest">Gerätetest öffnen</a>
    <a class="knopf knopf-ruhig" href="#/schnelltest">Timer-Schnelltest öffnen</a>
    <p class="leise" id="version"></p>`;

  const finde = (auswahl) => ort.querySelector(auswahl);
  finde('#designs').addEventListener('click', async ({ target }) => {
    const id = target.closest('[data-design]')?.dataset.design;
    if (!id) return;
    await wechsleDesign(id);
    if (!ort.contains(finde('#designs'))) return; // Der Bildschirm hat schon gewechselt.
    finde('.kopf-knopf').innerHTML = bild('symbolZurueck');
    finde('#designs').innerHTML = zeichneDesigns();
    finde(`[data-design="${id}"]`).focus({ preventScroll: true });
  });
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

  richteBonusartenEin(finde('#bonusarten'), finde('#neue-art'));
  return () => {
    schliesseDialog();
    schliesseEintragMeldung();
  };
}

function richteBonusartenEin(liste, neu) {
  let stand;
  const lade = () => ladeWochen().then((neuer) => {
    stand = neuer;
    liste.innerHTML = `<ul class="ergebnisse">${stand.arten.aktive.map(({ id, name, tageslimit }) => `
      <li><button type="button" data-id="${sicher(id)}">
        <span class="karte-uebungen"><span>${sicher(name)}</span><small class="leise">zählt höchstens ${tageslimit}× am Tag</small></span>
        <span class="karte-dauer"><small>Ändern</small></span>
      </button></li>`).join('')}</ul>`;
  }).catch((fehler) => {
    liste.textContent = `Die Bonusaktivitäten lassen sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  lade();
  neu.addEventListener('click', () => { if (stand) legeArtAn(stand, lade); });
  liste.addEventListener('click', ({ target }) => {
    const id = target.closest('[data-id]')?.dataset.id;
    if (id) aendereBonusart(stand.arten.aktive.find((art) => art.id === id), stand, lade);
  });
}
