// Startbildschirm (Konzept, Kapitel 9.2). Streak, Wochenzähler und Plus-Knopf kommen in Schritt 7 dazu.
import { bild } from '../design.js';
import { gesamtDauer, naechsteEinheit } from '../einheit.js';
import { liesEntwurf } from '../entwurf.js';
import { alsMinuten, sicher } from '../format.js';
import { laufendesTraining } from '../laufend.js';
import { schliesseMeldung } from '../meldung.js';
import { methoden } from '../methoden.js';
import { alle } from '../speicher.js';
import { aktuelleNummer, istFertig } from '../training.js';
import { waehleImportDatei } from '../uebertragung.js';

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <h1>Training</h1>
      <a class="kopf-knopf" href="#/einstellungen" aria-label="Einstellungen">${bild('symbolEinstellungen')}</a>
    </header>
    <div class="hauptbild">${bild('hauptbild')}</div>
    <section id="naechstes"></section>`;
  const bereich = ort.querySelector('#naechstes');

  zeigeNaechstes(bereich).catch((fehler) => {
    bereich.textContent = `Dein nächstes Training lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });

  return () => schliesseMeldung('training-ende'); // Sie würde in der Vorschau den Knopf „Los“ verdecken.
}

async function zeigeNaechstes(bereich) {
  const laufendes = await laufendesTraining();
  if (laufendes) {
    const { gruppen, methode, teiler } = laufendes;
    const fertig = istFertig(laufendes);
    const lage = fertig ? 'Alle Übungen fertig, noch nicht gespeichert' : `Übung ${aktuelleNummer(laufendes) + 1} von ${gruppen.length}`;
    bereich.innerHTML = `
      <p class="leise start-titel">Dein ${teiler ? 'Schnelltest' : 'Training'} läuft</p>
      <h2>${methoden[methode].name}</h2>
      <p class="start-angaben">${lage}</p>
      <a class="knopf" href="#/training">${fertig ? 'Zur Zusammenfassung' : 'Weiter trainieren'}</a>`;
    return;
  }

  const einheit = naechsteEinheit(await alle('buchplan'));
  if (!einheit) {
    bereich.innerHTML = `
      <p>Auf diesem Gerät ist noch kein Plan. Importiere die Plan-Datei oder einen Export von deinem anderen Gerät.</p>
      <button class="knopf" type="button">Importieren</button>`;
    bereich.querySelector('button').addEventListener('click', waehleImportDatei);
    return;
  }

  const entwurf = await liesEntwurf(einheit);
  const dauer = alsMinuten(gesamtDauer(entwurf ?? einheit.gruppen));
  bereich.innerHTML = `
    <p class="leise start-titel">Nächstes Training</p>
    <h2>Block ${sicher(einheit.block)} · ${sicher(einheit.bereich)}</h2>
    <p class="start-angaben">${methoden[einheit.methode].name}, ${dauer}${entwurf ? ', von dir angepasst' : ''}</p>
    <a class="knopf" href="#/vorschau">Training starten</a>`;
}
