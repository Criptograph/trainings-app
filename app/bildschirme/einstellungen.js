import { teileInBereiche } from '../bereiche.js';
import { bild } from '../design.js';
import { liesDesignwahl, wechsleDesign, zeichneDesignwahl } from '../designauswahl.js';
import { schliesseDialog } from '../dialoge.js';
import { aendereBonusart, aendereEigeneUebung, legeArtAn, legeUebungAn, schliesseEintragMeldung } from '../eintraege.js';
import { alsZeitpunkt, sicher } from '../format.js';
import { datenpflege } from '../datenpflege.js';
import { ladeKatalog } from '../katalog.js';
import { ladeHistorie } from '../laufend.js';
import { fangeNeuAn } from '../neuanfangfragen.js';
import { offlineStand } from '../offline.js';
import { letzterImport, liesEinstellung, setzeEinstellung } from '../speicher.js';
import { angabe, noch, prozent } from '../statistikteile.js';
import { QUELLENANGABE } from '../wetter.js';
import { nimmImportZurueck, sendeExport, sendenName, waehleImportDatei } from '../uebertragung.js';
import { ladeWochen } from '../wochen.js';

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/start" aria-label="Zurück zum Start">${bild('symbolZurueck')}</a>
      <h1>Einstellungen</h1>
    </header>
    <div class="einstellungen">
      <h2>Design</h2>
      <p>Es ändert nur Aussehen, Töne und kurze Texte. Deine Daten bleiben gleich.</p>
      <div id="designwahl">${zeichneDesignwahl()}</div>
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

      <h2 class="abschnitt">Eigene Übungen</h2>
      <p>Sie stehen in der Übungsauswahl neben denen aus deinem Plan. Tippe auf eine, um sie zu ändern oder zu löschen.</p>
      <div id="uebungen"></div>
      <button class="knopf knopf-ruhig" type="button" id="neue-uebung">Eigene Übung anlegen</button>

      <h2 class="abschnitt">Wetter</h2>
      <p>Zu jedem Training merkt sich die App das Wetter an deinem Ort.</p>
      <a class="knopf knopf-ruhig" href="#/wetter">Wetter und Ort öffnen</a>
      <p class="leise">${QUELLENANGABE}</p>

      <h2 class="abschnitt">Datenpflege</h2>
      <div id="datenpflege"></div>

      <h2 class="abschnitt">Gerät</h2>
      <a class="knopf knopf-ruhig" href="#/geraetetest">Gerätetest öffnen</a>
      <a class="knopf knopf-ruhig" href="#/schnelltest">Timer-Schnelltest öffnen</a>
      <p class="leise" id="version"></p>

      <h2 class="abschnitt">Neu anfangen</h2>
      <p>Löscht alles, was auf diesem Gerät gespeichert ist. Vorher sendest du einen Export.</p>
      <button class="knopf knopf-ruhig" type="button" id="neu-anfangen">Neu anfangen</button>
    </div>`;
  teileInBereiche(ort.querySelector('.einstellungen'));

  const finde = (auswahl) => ort.querySelector(auswahl);
  finde('#designwahl').addEventListener('click', async ({ target }) => {
    const wahl = liesDesignwahl(target);
    if (!wahl) return;
    await wechsleDesign(wahl);
    if (!finde('#designwahl')) return; // Der Bildschirm hat schon gewechselt.
    finde('.kopf-knopf').innerHTML = bild('symbolZurueck');
    finde('#designwahl').innerHTML = zeichneDesignwahl();
    finde(wahl.id ? `[data-design="${wahl.id}"]` : `#helligkeit-${wahl.helligkeit}`)?.focus({ preventScroll: true });
  });
  finde('#senden').addEventListener('click', () => sendeExport());
  finde('#importieren').addEventListener('click', waehleImportDatei);
  finde('#rueckgaengig button').addEventListener('click', nimmImportZurueck);
  finde('#neu-anfangen').addEventListener('click', fangeNeuAn);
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
  richteUebungenEin(finde('#uebungen'), finde('#neue-uebung'));
  zeigeDatenpflege(finde('#datenpflege'));
  return () => {
    schliesseDialog();
    schliesseEintragMeldung();
  };
}

// S54
function zeigeDatenpflege(ort) {
  ladeHistorie().then((historie) => {
    const { fehlen, alles, energie, anstrengung, zahlen } = datenpflege(historie);
    ort.innerHTML = fehlen > 0 ? noch(fehlen, 'live eingetragenes Training', 'live eingetragene Trainings', 'bis zur Übersicht') : `
      <p><strong>${prozent(alles)}</strong> deiner live eingetragenen Trainings haben Energie, Anstrengung und alle Zahlen.</p>
      <dl class="lage">${angabe('Energie', prozent(energie))}${angabe('Anstrengung', prozent(anstrengung))}${angabe('Alle Zahlen', prozent(zahlen))}</dl>
      <p class="leise">Alle Angaben sind freiwillig. Nachgetragene Trainings zählen hier nicht mit.</p>`;
  }).catch((fehler) => {
    ort.textContent = `Die Datenpflege lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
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

function richteUebungenEin(liste, neu) {
  let katalog;
  const eigene = () => katalog.uebungen.filter(({ eigen }) => eigen).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const lade = () => ladeKatalog().then((neuer) => {
    katalog = neuer;
    liste.innerHTML = eigene().length === 0 ? '<p class="leer">Noch keine eigene Übung.</p>' : `<ul class="ergebnisse">${eigene().map(({ id, name, bereich, einseitig, zaehlart }) => `
      <li><button type="button" data-id="${sicher(id)}">
        <span class="karte-uebungen"><span>${sicher(name)}</span><small class="leise">${sicher(bereich)}${einseitig ? ', rechts und links einzeln' : ''}${zaehlart === 'sekunden' ? ', in Sekunden' : ''}</small></span>
        <span class="karte-dauer"><small>Ändern</small></span>
      </button></li>`).join('')}</ul>`;
  }).catch((fehler) => {
    liste.textContent = `Deine Übungen lassen sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  lade();
  neu.addEventListener('click', async () => { if (katalog && await legeUebungAn(katalog.alleUebungen)) lade(); });
  liste.addEventListener('click', ({ target }) => {
    const id = target.closest('[data-id]')?.dataset.id;
    if (id) aendereEigeneUebung(eigene().find((uebung) => uebung.id === id), katalog.alleUebungen, lade);
  });
}
