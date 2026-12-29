// Statistikseite (Konzept, Kapitel 7.3, und Auftrag, Schritt A6): Gesamtzahlen, Jahreskalender und Wege zu den Unterseiten.
// Alles wird bei jedem Öffnen frisch aus den Rohdaten gerechnet.
import { alsKurzdatum } from '../format.js';
import { baueKalender } from '../kalenderbild.js';
import { ladeKatalog } from '../katalog.js';
import { ladeHistorie } from '../laufend.js';
import { beiNeuemTag } from '../neuertag.js';
import { ladeProgramm } from '../programm.js';
import { alle } from '../speicher.js';
import { gesamtZahlen } from '../statistik.js';
import { linkzeile } from '../statistikteile.js';
import { nenneTest, ordneTests, testPlaetze } from '../testregeln.js';
import { zirkelanteil } from '../trainingsstatistik.js';
import { ladeWochen } from '../wochen.js';
import { SUPERWOCHE } from '../wochenanzeige.js';

const SEITEN = [
  ['#/trainingsstatistik', 'Training', 'Übungszeit, Wochen, Monate, Methoden und Bonus'],
  ['#/uebungsstatistik', 'Übungen', 'Verlauf jeder Übung, Rekorde und Level-ups'],
  ['#/koerper', 'Körper', 'Gewicht, Schlaf, Ruhepuls, Maße und Höhen deiner Hilfsmittel'],
  ['#/wetter', 'Wetter', 'Zu jedem Training, dazu dein Ort'],
];

export function zeige(ort) {
  ort.innerHTML = '<header class="kopf"><h1>Statistik</h1></header><div id="statistik"></div>';
  const bereich = ort.querySelector('#statistik');
  const gemerkt = {}; // Gewähltes Jahr und gewählter Tag im Kalender

  const lade = () => Promise.all([ladeWochen(), ladeHistorie(), ladeProgramm(), ladeKatalog(), alle('tests')])
    .then(([wochen, historie, programm, katalog, tests]) => {
      if (!bereich.isConnected) return;
      bereich.innerHTML = `
        ${zeichneZahlen(wochen, historie, katalog)}
        <section class="abschnitt" id="jahreskalender" aria-label="Jahreskalender"></section>
        <h2 class="abschnitt">Mehr dazu</h2>
        <ul class="ergebnisse">${SEITEN.map(([ziel, name, zusatz]) => linkzeile(ziel, name, zusatz, 'Öffnen')).join('')}</ul>
        ${zeichneTest(programm, ordneTests(tests))}`;
      baueKalender(bereich.querySelector('#jahreskalender'), wochen, programm.plan, gemerkt);
    }).catch((fehler) => {
      bereich.textContent = `Die Statistik lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
    });
  lade();
  return beiNeuemTag(lade);
}

const zahl = (wert) => wert.toLocaleString('de-DE');
const kachel = (name, wert) => `<div><dt>${name}</dt><dd>${zahl(wert)}</dd></div>`;

function zeichneZahlen({ streak, rekord, superwochen }, historie, katalog) {
  const { trainings, wiederholungen, sekunden } = gesamtZahlen(historie, katalog.istEinseitig);
  const imZirkel = zirkelanteil(historie, katalog.istEinseitig);
  return `
    <dl class="kacheln">
      ${kachel(trainings === 1 ? 'Training' : 'Trainings', trainings)}
      ${kachel(wiederholungen === 1 ? 'Wiederholung' : 'Wiederholungen', wiederholungen)}
      ${kachel('Minuten', Math.round(sekunden / 60))}
      ${kachel('Streak', streak)}
      ${kachel('Rekord', rekord)}
      ${kachel(superwochen > 0 ? SUPERWOCHE(superwochen) : 'Superwochen', superwochen)}
    </dl>
    ${imZirkel > 0 ? `<p class="leise">Wiederholungen: davon ${zahl(imZirkel)} im Zirkel laut Plan.</p>` : ''}`;
}

function zeichneTest(programm, { tests }) {
  const letzter = tests.at(-1);
  const fehlt = testPlaetze(programm, tests).find(({ test }) => !test);
  return `
    <h2 class="abschnitt">Test</h2>
    <ul class="ergebnisse">
      ${fehlt ? linkzeile(`#/testeintrag/${fehlt.vorZyklus}`, `${nenneTest(fehlt.vorZyklus)} eintragen`, 'Geht auch nachträglich, mit dem Datum von damals', 'Eintragen') : ''}
      ${linkzeile('#/test', 'Vergleich und Fernziele', letzter ? `Zuletzt: ${nenneTest(letzter.vorZyklus)}, ${alsKurzdatum(letzter.datum)}` : 'Die Aufgaben und was verlangt ist', 'Ansehen')}
    </ul>`;
}
