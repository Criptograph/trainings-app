// Startbildschirm: Streak, Woche, nächstes Training und der Plus-Knopf für Bonus, Krankheit und Urlaub (Konzept, Kapitel 9.2).
import { gehWeiter, verlaengere } from '../blockfragen.js';
import { berechneBildstand } from '../bildstand.js';
import { bild } from '../design.js';
import { schliesseDialog } from '../dialoge.js';
import { gesamtDauer } from '../einheit.js';
import { meldeGesund, schliesseEintragMeldung } from '../eintraege.js';
import { entwuerfe } from '../entwurf.js';
import { alsMinuten, sicher } from '../format.js';
import { zeigeHauptbild } from '../hauptbild.js';
import { laufendesTraining } from '../laufend.js';
import { schliesseMeldung } from '../meldung.js';
import { methoden } from '../methoden.js';
import { beiNeuemTag } from '../neuertag.js';
import { ladeProgramm } from '../programm.js';
import { aktuelleNummer, istFertig } from '../training.js';
import { waehleImportDatei } from '../uebertragung.js';
import { ladeWochen } from '../wochen.js';
import { zeichneStand } from '../wochenanzeige.js';
import { offeneKrankheit } from '../zeitraum.js';

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <h1>Training</h1>
      <a class="kopf-knopf" href="#/einstellungen" aria-label="Einstellungen">${bild('symbolEinstellungen')}</a>
    </header>
    <div class="hauptbild" role="img"></div>
    <section id="stand"></section>
    <section id="naechstes"></section>`;
  const hauptbild = ort.querySelector('.hauptbild');
  const stand = ort.querySelector('#stand');
  const bereich = ort.querySelector('#naechstes');

  const zeichne = () => {
    zeigeStand(hauptbild, stand, zeichne).catch((fehler) => {
      stand.textContent = `Dein Streak lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
    });
    zeigeNaechstes(bereich, zeichne).catch((fehler) => {
      bereich.textContent = `Dein nächstes Training lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
    });
  };
  zeichne();
  const raeumeTagAuf = beiNeuemTag(zeichne);

  return () => {
    raeumeTagAuf();
    schliesseDialog();
    schliesseEintragMeldung();
    schliesseMeldung('training-ende'); // Sie würde in der Vorschau den Knopf „Los“ verdecken.
  };
}

const PLUS = () =>
  `<a class="knopf plus-knopf" href="#/eintragen" aria-label="Bonus, Krankheit oder Urlaub eintragen">${bild('symbolPlus')}</a>`;
const ANDERES = () => `
  <div class="knopf-paar">
    <a class="knopf knopf-ruhig" href="#/anderes">Anderes Training</a>
    ${PLUS()}
  </div>`;

async function zeigeStand(hauptbild, bereich, zeichneNeu) {
  const [programm, wochen] = await Promise.all([ladeProgramm(), ladeWochen()]);
  zeigeHauptbild(hauptbild, berechneBildstand(programm, wochen));
  bereich.hidden = programm.lage === 'ohne-plan';
  bereich.innerHTML = zeichneStand(wochen);
  bereich.querySelector('[data-aktion="gesund"]')?.addEventListener('click', () =>
    meldeGesund(offeneKrankheit(wochen.zeitraeume), wochen, zeichneNeu));
}

const beschreibeBlock = ({ nummer, plaetze, offen }) =>
  `Block ${sicher(nummer)}: ${plaetze.length - offen.length} von ${plaetze.length} Einheiten geschafft`;

async function zeigeNaechstes(bereich, zeichneNeu) {
  const laufendes = await laufendesTraining();
  if (laufendes) {
    const { gruppen, methode, teiler } = laufendes;
    const fertig = istFertig(laufendes);
    const lage = fertig ? 'Alle Übungen fertig, noch nicht gespeichert' : `Übung ${aktuelleNummer(laufendes) + 1} von ${gruppen.length}`;
    bereich.innerHTML = `
      <p class="leise start-titel">Dein ${teiler ? 'Schnelltest' : 'Training'} läuft</p>
      <h2>${methoden[methode].name}</h2>
      <p class="start-angaben">${lage}</p>
      <a class="knopf" href="#/training">${fertig ? 'Zur Zusammenfassung' : 'Weiter trainieren'}</a>
      ${PLUS()}`;
    return;
  }

  const { lage, aktuell, folgender, naechster } = await ladeProgramm();
  if (lage === 'ohne-plan') {
    bereich.innerHTML = `
      <p>Auf diesem Gerät ist noch kein Plan. Importiere die Plan-Datei oder einen Export von deinem anderen Gerät.</p>
      <button class="knopf" type="button">Importieren</button>`;
    bereich.querySelector('button').addEventListener('click', waehleImportDatei);
    return;
  }

  if (lage === 'laeuft') {
    const { einheit, schluessel, runde } = naechster;
    const entwurf = await entwuerfe.lies(schluessel);
    const dauer = alsMinuten(gesamtDauer(entwurf?.gruppen ?? einheit.gruppen));
    bereich.innerHTML = `
      <p class="leise start-titel">Nächstes Training${runde > 1 ? ', Zusatz-Einheit' : ''}</p>
      <h2>Block ${sicher(einheit.block)} · ${sicher(einheit.bereich)}</h2>
      <p class="start-angaben">
        ${methoden[einheit.methode].name}, ${dauer}${entwurf ? ', von dir angepasst' : ''}<br>
        <span class="leise">${beschreibeBlock(aktuell)}</span>
      </p>
      <a class="knopf" href="#/vorschau/${sicher(schluessel)}">Training starten</a>
      ${ANDERES()}`;
    return;
  }

  // Blockende (Kapitel 9.5). Die Frage steht hier, bis sie beantwortet ist, auch nach einem Neustart.
  const mitFrage = lage === 'blockende';
  bereich.innerHTML = `
    <p class="leise start-titel">${mitFrage ? `Block ${sicher(aktuell.nummer)} geschafft` : 'Programm geschafft'}</p>
    <h2>${mitFrage ? 'Weiter oder verlängern?' : 'Du hast alle vier Blöcke hinter dir!'}</h2>
    <p class="start-angaben">${mitFrage
      ? `Alle ${aktuell.plaetze.length} Einheiten von „${sicher(aktuell.name)}“ sind erledigt.`
      : 'Der Abschlusstest und ein neuer Durchlauf kommen in einer späteren Version. Bis dahin kannst du frei trainieren.'}</p>
    ${mitFrage ? `<button class="knopf" type="button" data-aktion="weiter">Weiter mit Block ${sicher(folgender.nummer)}: ${sicher(folgender.name)}</button>` : ''}
    ${aktuell ? `<button class="knopf knopf-ruhig" type="button" data-aktion="verlaengern">Block ${sicher(aktuell.nummer)} verlängern</button>` : ''}
    ${ANDERES()}`;
  const beiTipp = (aktion, tue) => bereich.querySelector(`[data-aktion="${aktion}"]`)?.addEventListener('click', async () => {
    schliesseMeldung('training-ende');
    if (await tue()) zeichneNeu();
  });
  beiTipp('weiter', () => gehWeiter(aktuell));
  beiTipp('verlaengern', () => verlaengere(aktuell));
}
