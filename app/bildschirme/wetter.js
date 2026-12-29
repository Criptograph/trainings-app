// Wetterseite (Auftrag, Schritt A5): der Ort und das Wetter zu jedem Training. Auswertungen kommen mit den Statistiken.
import { bild } from '../design.js';
import { schliesseDialog } from '../dialoge.js';
import { mitRueckgaengig, schliesseEintragMeldung, versuche } from '../eintraege.js';
import { alsDatum, sicher } from '../format.js';
import { aendereStammdaten } from '../messwerte.js';
import { frageGeltung, frageOrt } from '../ortsfragen.js';
import { alle, speichereZusammen } from '../speicher.js';
import {
  beschreibeSonne, beschreibeStand, beschreibeWetter, beschreibeWetterGenau, ohneWetterVon, passtZu, QUELLENANGABE,
} from '../wetter.js';
import { holeWetter, WETTER_GEAENDERT } from '../wetterabruf.js';

const NEUESTE = 5; // So viele Trainings stehen gleich da, der Rest ist zugeklappt.

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/statistik" aria-label="Zurück zur Statistik">${bild('symbolZurueck')}</a>
      <h1>Wetter</h1>
    </header>
    <div id="wetterseite"></div>
    <p class="leise"><a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">${QUELLENANGABE}</a></p>`;
  const bereich = ort.querySelector('#wetterseite');
  let ich;
  let wetter = [];

  const lade = () => Promise.all(['stammdaten', 'trainings', 'wetter'].map(alle)).then(([[stammdaten], trainings, geladenes]) => {
    if (!bereich.isConnected) return;
    const warOffen = bereich.querySelector('details')?.open;
    ich = stammdaten;
    wetter = geladenes;
    const nachTraining = new Map(wetter.map((eintrag) => [eintrag.trainingId, eintrag]));
    const mitWetter = trainings.filter((training) => nachTraining.has(training.id) && passtZu(nachTraining.get(training.id), training))
      .sort((a, b) => (a.beginn < b.beginn ? 1 : -1)).map(({ id }) => nachTraining.get(id));
    bereich.innerHTML = zeichneOrt(ich?.heimatort) + zeichneTrainings(mitWetter, trainings.length, ich?.heimatort);
    if (warOffen && bereich.querySelector('details')) bereich.querySelector('details').open = true;
  }).catch((fehler) => {
    bereich.textContent = `Das Wetter lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  lade();
  window.addEventListener(WETTER_GEAENDERT, lade);

  // weitere: Änderungen am Wetter, die im selben Vorgang dazugehören
  const setzeOrt = async (heimatort, weitere = []) => {
    if (!await versuche(() => speichereZusammen([aendereStammdaten(ich, 'heimatort', heimatort), ...weitere]))) return false;
    await lade();
    holeWetter();
    return true;
  };

  const aktionen = {
    suchen: async () => {
      const neuer = await frageOrt();
      if (!neuer) return;
      const anderswo = wetter.filter(({ breite, laenge }) => breite !== neuer.breite || laenge !== neuer.laenge);
      const geltung = anderswo.length > 0 ? await frageGeltung(neuer.name) : 'neue';
      if (geltung) await setzeOrt(neuer, geltung === 'alle' ? ohneWetterVon(anderswo) : []);
    },
    loeschen: async () => {
      const bisheriger = ich.heimatort;
      if (await setzeOrt(undefined)) mitRueckgaengig('Ort gelöscht. Das bisherige Wetter bleibt.', () => setzeOrt(bisheriger), () => {});
    },
  };
  bereich.addEventListener('click', ({ target }) => aktionen[target.closest('[data-aktion]')?.dataset.aktion]?.());

  return () => {
    window.removeEventListener(WETTER_GEAENDERT, lade);
    schliesseDialog();
    schliesseEintragMeldung();
  };
}

const zeichneOrt = (heimatort) => `
  <h2>Dein Ort</h2>
  ${heimatort
    ? `<p>${sicher(heimatort.name)}</p>`
    : '<p class="leer">Noch kein Ort. Die App ortet dich nie, du suchst ihn einmal selbst.</p>'}
  <button class="knopf ${heimatort ? 'knopf-ruhig' : ''}" type="button" data-aktion="suchen">Ort ${heimatort ? 'ändern' : 'suchen'}</button>
  ${heimatort ? '<button class="knopf knopf-ruhig" type="button" data-aktion="loeschen">Ort löschen</button>' : ''}`;

const zeichneListe = (eintraege) => `
  <ul class="ergebnisse">${eintraege.map((eintrag) => `
    <li><a href="#/bearbeiten/${encodeURIComponent(eintrag.trainingId)}"><span class="karte-uebungen">
      <span>${sicher(beschreibeWetter(eintrag))}</span>
      <small class="leise">${alsDatum(eintrag.datum)}</small>
      ${[beschreibeWetterGenau(eintrag), beschreibeSonne(eintrag)].filter(Boolean).map((text) => `<small class="leise">${sicher(text)}</small>`).join('')}
    </span></a></li>`).join('')}</ul>`;

// eintraege: das neueste Training zuerst
function zeichneTrainings(eintraege, trainings, ort) {
  const stand = beschreibeStand({ trainings, mitWetter: eintraege.length, ort });
  const aeltere = eintraege.slice(NEUESTE);
  return `
    <h2 class="abschnitt">Bei deinen Trainings</h2>
    ${stand ? `<p class="leer">${stand}</p>` : ''}
    ${eintraege.length === 0 ? '' : zeichneListe(eintraege.slice(0, NEUESTE))}
    ${aeltere.length === 0 ? '' : `<details class="woche"><summary>${aeltere.length} ältere</summary>${zeichneListe(aeltere)}</details>`}`;
}
