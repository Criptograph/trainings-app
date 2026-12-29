// Statistikseite (Konzept, Kapitel 7.3). Alles wird bei jedem Öffnen frisch aus den Rohdaten gerechnet.
import { ladeLevelups } from '../archiv.js';
import { schliesseDialog } from '../dialoge.js';
import { bearbeiteGewicht, schliesseEintragMeldung } from '../eintraege.js';
import { alsDatum, alsKurzdatum, sicher } from '../format.js';
import { ladeKatalog } from '../katalog.js';
import { beschreibeGewicht } from '../koerpergewicht.js';
import { baueKurve } from '../kurvenbild.js';
import { ladeHistorie } from '../laufend.js';
import { beiNeuemTag } from '../neuertag.js';
import { ladeProgramm } from '../programm.js';
import { alle } from '../speicher.js';
import { bonusZahlen, gesamtZahlen, uebungenNachBereich } from '../statistik.js';
import { nenneTest, ordneTests, testPlaetze } from '../testregeln.js';
import { ladeWochen } from '../wochen.js';
import { SUPERWOCHE } from '../wochenanzeige.js';

const NEUESTE = 5; // So viele Level-ups stehen gleich da, der Rest ist zugeklappt.

export function zeige(ort) {
  ort.innerHTML = '<header class="kopf"><h1>Statistik</h1></header><div id="statistik"></div>';
  const bereich = ort.querySelector('#statistik');
  let gewichte = [];
  let heute;
  let raeumeKurveAuf = () => {};

  const lade = () => Promise.all([
    ladeWochen(), ladeHistorie(), ladeProgramm(), ladeKatalog(), ladeLevelups(), alle('koerpergewicht'), alle('tests'),
  ]).then(([wochen, historie, programm, katalog, levelups, koerpergewicht, tests]) => {
    if (!bereich.isConnected) return;
    raeumeKurveAuf();
    const warOffen = bereich.querySelector('#gewichte')?.open;
    ({ heute } = wochen);
    gewichte = koerpergewicht.sort((a, b) => (a.datum < b.datum ? -1 : 1));
    bereich.innerHTML = [
      zeichneZahlen(wochen, historie, katalog),
      zeichneTest(programm, ordneTests(tests)),
      zeichneUebungen(historie, katalog),
      zeichneLevelups(levelups, katalog),
      zeichneGewicht(gewichte),
      zeichneMesswerte(),
      zeichneBonus(wochen),
    ].join('');
    if (warOffen && gewichte.length > 0) bereich.querySelector('#gewichte').open = true;
    raeumeKurveAuf = zeichneGewichtskurve(bereich, gewichte);
  }).catch((fehler) => {
    bereich.textContent = `Die Statistik lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  lade();
  const raeumeTagAuf = beiNeuemTag(lade);

  bereich.addEventListener('click', ({ target }) => {
    const { gewicht } = target.closest('button')?.dataset ?? {};
    if (gewicht !== undefined) bearbeiteGewicht(gewichte.find(({ id }) => id === gewicht), gewichte, heute, lade);
  });

  return () => {
    raeumeTagAuf();
    raeumeKurveAuf();
    schliesseDialog();
    schliesseEintragMeldung();
  };
}

const zahl = (wert) => wert.toLocaleString('de-DE');
const kachel = (name, wert) => `<div><dt>${name}</dt><dd>${zahl(wert)}</dd></div>`;

function zeichneZahlen({ streak, rekord, superwochen }, historie, katalog) {
  const { trainings, wiederholungen, sekunden } = gesamtZahlen(historie, katalog.istEinseitig);
  return `
    <dl class="kacheln">
      ${kachel(trainings === 1 ? 'Training' : 'Trainings', trainings)}
      ${kachel(wiederholungen === 1 ? 'Wiederholung' : 'Wiederholungen', wiederholungen)}
      ${kachel('Minuten', Math.round(sekunden / 60))}
      ${kachel('Streak', streak)}
      ${kachel('Rekord', rekord)}
      ${kachel(superwochen > 0 ? SUPERWOCHE(superwochen) : 'Superwochen', superwochen)}
    </dl>`;
}

const zeile = (ziel, name, zusatz, rechts) => `
  <li><a href="${ziel}">
    <span class="karte-uebungen"><span>${sicher(name)}</span><small class="leise">${sicher(zusatz)}</small></span>
    <span class="karte-dauer"><small>${rechts}</small></span>
  </a></li>`;

function zeichneTest(programm, { tests }) {
  const letzter = tests.at(-1);
  const fehlt = testPlaetze(programm, tests).find(({ test }) => !test);
  return `
    <h2 class="abschnitt">Test</h2>
    <ul class="ergebnisse">
      ${fehlt ? zeile(`#/testeintrag/${fehlt.vorZyklus}`, `${nenneTest(fehlt.vorZyklus)} eintragen`, 'Geht auch nachträglich, mit dem Datum von damals', 'Eintragen') : ''}
      ${zeile('#/test', 'Vergleich und Fernziele', letzter ? `Zuletzt: ${nenneTest(letzter.vorZyklus)}, ${alsKurzdatum(letzter.datum)}` : 'Die Aufgaben und was verlangt ist', 'Ansehen')}
    </ul>`;
}

function zeichneUebungen(historie, katalog) {
  const bereiche = uebungenNachBereich(historie, katalog);
  return `
    <h2 class="abschnitt">Übungen</h2>
    ${bereiche.length === 0 ? '<p class="leer">Nach deinem ersten Training siehst du hier den Verlauf jeder Übung.</p>' : ''}
    ${bereiche.map(({ bereich, uebungen }) => `
      <h3 class="unterteilung">${sicher(bereich)}</h3>
      <ul class="ergebnisse">${uebungen.map(({ id, name, male, zuletzt }) =>
        zeile(`#/uebung/${encodeURIComponent(id)}`, name, `${male}× trainiert, zuletzt ${alsKurzdatum(zuletzt)}`, 'Verlauf')).join('')}</ul>`).join('')}`;
}

function zeichneLevelups(levelups, katalog) {
  const sortiert = levelups.toSorted((a, b) => (`${a.datum} ${a.erstellt}` < `${b.datum} ${b.erstellt}` ? 1 : -1));
  const liste = (einige) => `
    <ul class="ergebnisse">${einige.map(({ datum, alteVarianteId, neueVarianteId }) => `
      <li><div class="zeile"><span class="karte-uebungen"><span>${sicher(katalog.nameVon(neueVarianteId))}</span>
        <small class="leise">vorher ${sicher(katalog.nameVon(alteVarianteId))}</small><small class="leise">${alsDatum(datum)}</small></span></div></li>`).join('')}
    </ul>`;
  const aeltere = sortiert.slice(NEUESTE);
  return `
    <h2 class="abschnitt">Level-ups${sortiert.length > 0 ? ` <span class="leise">${zahl(sortiert.length)}</span>` : ''}</h2>
    ${sortiert.length === 0 ? '<p class="leer">Noch keines. Trainierst du eine schwerere Variante, steht sie hier.</p>' : liste(sortiert.slice(0, NEUESTE))}
    ${aeltere.length === 0 ? '' : `<details class="woche"><summary>${zahl(aeltere.length)} ältere</summary>${liste(aeltere)}</details>`}`;
}

const zeichneMesswerte = () => `
  <h2 class="abschnitt">Körper und Messwerte</h2>
  <ul class="ergebnisse">${zeile('#/koerper', 'Alle Messwerte', 'Schlaf, Ruhepuls, Körpermaße, Größe und Höhen deiner Hilfsmittel', 'Öffnen')}
    ${zeile('#/wetter', 'Wetter', 'Zu jedem Training, dazu dein Ort', 'Öffnen')}</ul>`;

// gewichte: das älteste zuerst
const zeichneGewicht = (gewichte) => `
  <h2 class="abschnitt">Körpergewicht</h2>
  ${gewichte.length === 0 ? '<p class="leer">Noch kein Eintrag. Es gilt immer der letzte, bis ein neuer kommt.</p>' : '<div id="gewichtskurve"></div>'}
  <button class="knopf knopf-ruhig" type="button" data-gewicht="">Gewicht eintragen</button>
  ${gewichte.length === 0 ? '' : `
    <details class="woche" id="gewichte"><summary>Einträge ändern <span class="leise">${zahl(gewichte.length)}</span></summary>
      <ul class="ergebnisse">${gewichte.toReversed().map(({ id, datum, kg }) => `
        <li><button type="button" data-gewicht="${sicher(id)}">
          <span class="karte-uebungen"><span>${beschreibeGewicht(kg)}</span><small class="leise">${alsDatum(datum)}</small></span>
          <span class="karte-dauer"><small>Ändern</small></span>
        </button></li>`).join('')}</ul>
    </details>`}`;

const zeichneGewichtskurve = (bereich, gewichte) => (gewichte.length === 0 ? () => {} : baueKurve(bereich.querySelector('#gewichtskurve'), {
  name: 'Körpergewicht', ueberschrift: false, beschreibe: beschreibeGewicht, schritt: 1,
  werte: gewichte.map(({ datum, kg }) => ({ zeit: new Date(`${datum}T12:00:00`).getTime(), datum, wert: kg })),
}));

function zeichneBonus({ bonus, arten }) {
  const zahlen = bonusZahlen(bonus, arten);
  return `
    <h2 class="abschnitt">Bonusaktivitäten</h2>
    ${zahlen.length === 0 ? '<p class="leer">Noch keine. Du trägst sie über den Plus-Knopf auf dem Startbildschirm ein.</p>' : `
      <dl class="lage">${zahlen.map(({ name, zahl: wie }) => `<div><dt>${sicher(name)}</dt><dd>${zahl(wie)}×</dd></div>`).join('')}</dl>`}`;
}
