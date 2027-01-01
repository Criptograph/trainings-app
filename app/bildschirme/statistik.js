// Statistikseite (Konzept, Kapitel 7.3, und Auftrag, Schritt A6): ein Satz zum Fortschritt, Gesamtzahlen, Jahreskalender mit weiteren Ansichten, letzter Rückblick und Wege zu den Unterseiten.
// Alles wird bei jedem Öffnen frisch aus den Rohdaten gerechnet.
import { ladeLevelups } from '../archiv.js';
import { teileInBereiche } from '../bereiche.js';
import { alsKurzdatum, alsMonat } from '../format.js';
import { beurteileFortschritt, formuliereFortschritt } from '../fortschrittssatz.js';
import { baueJahresansicht } from '../jahresansicht.js';
import { ladeKatalog } from '../katalog.js';
import { ladeHistorie } from '../laufend.js';
import { beiNeuemTag } from '../neuertag.js';
import { ladeProgramm } from '../programm.js';
import { alle } from '../speicher.js';
import { gesamtZahlen } from '../statistik.js';
import { linkzeile, mehrzahl, noch } from '../statistikteile.js';
import { nenneTest, ordneTests, testPlaetze } from '../testregeln.js';
import { zirkelanteil } from '../trainingsstatistik.js';
import { ladeWochen } from '../wochen.js';
import { SUPERWOCHE } from '../wochenanzeige.js';
import { letzterMonat, RUECKBLICK_AB } from '../zeitrueckblick.js';

const SEITEN = [
  ['#/trainingsstatistik', 'Training', 'Übungszeit, Wochen, Monate, Methoden und Bonus'],
  ['#/uebungsstatistik', 'Übungen', 'Verlauf jeder Übung, Rekorde und Level-ups'],
  ['#/koerper', 'Körper', 'Gewicht, Schlaf, Ruhepuls, Maße und Höhen deiner Hilfsmittel'],
  ['#/tagesform', 'Tagesform', 'Wie du im Vergleich zu deinem Üblichen lagst, Schlaf, Energie und Trainingslast'],
  ['#/wetter', 'Wetter', 'Jahreszeiten, Wetterbuch und das Wetter zu jedem Training'],
  ['#/funfacts', 'Fun Facts', 'Höhenmeter, Tonnen und was du damit schon geschafft hast'],
  ['#/langzeit', 'Langzeit', 'Seit Beginn, Rückblicke, Zyklen, Pausen und Superwochen'],
];

export function zeige(ort) {
  ort.innerHTML = '<header class="kopf"><h1>Statistik</h1></header><div id="statistik"></div>';
  const bereich = ort.querySelector('#statistik');
  const gemerkt = {}; // Gewähltes Jahr, gewählter Tag und gewählte Ansicht

  const lade = () => Promise.all([ladeWochen(), ladeHistorie(), ladeProgramm(), ladeKatalog(), alle('tests'), ladeLevelups()])
    .then(([wochen, historie, programm, katalog, tests, levelups]) => {
      if (!bereich.isConnected) return;
      bereich.innerHTML = `
        ${zeichneSatz(beurteileFortschritt({ historie, katalog, zeitraeume: wochen.zeitraeume, levelups, heute: wochen.heute }))}
        ${zeichneZahlen(wochen, historie, katalog)}
        <section class="abschnitt" id="jahreskalender" aria-label="Dein Jahr"></section>
        <h2 class="abschnitt">Letzter Rückblick</h2>
        ${zeichneRueckblick(historie, wochen.heute, katalog)}
        <h2 class="abschnitt">Mehr dazu</h2>
        <ul class="ergebnisse">${SEITEN.map(([ziel, name, zusatz]) => linkzeile(ziel, name, zusatz, 'Öffnen')).join('')}</ul>
        ${zeichneTest(programm, ordneTests(tests))}`;
      teileInBereiche(bereich);
      baueJahresansicht(bereich.querySelector('#jahreskalender'), wochen, programm.plan, gemerkt);
    }).catch((fehler) => {
      bereich.textContent = `Die Statistik lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
    });
  lade();
  return beiNeuemTag(lade);
}

const zahl = (wert) => wert.toLocaleString('de-DE');
const kachel = (name, wert) => `<div><dt>${name}</dt><dd>${zahl(wert)}</dd></div>`;

function zeichneSatz(fortschritt) {
  const { satz, dazu } = formuliereFortschritt(fortschritt);
  return `
    <div class="aussage">
      <p class="aussage-satz">${satz}</p>
      <p class="leise">${dazu}</p>
    </div>`;
}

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

function zeichneRueckblick(historie, heute, katalog) {
  if (historie.length < RUECKBLICK_AB) return noch(RUECKBLICK_AB - historie.length, 'Training', 'Trainings', 'bis zu deinem ersten Rückblick');
  const monat = letzterMonat(historie, heute);
  const { trainings, wiederholungen, sekunden } = gesamtZahlen(historie.filter(({ datum }) => datum.startsWith(monat)), katalog.istEinseitig);
  const text = `${mehrzahl(trainings, 'Training', 'Trainings')}, ${mehrzahl(wiederholungen, 'Wiederholung', 'Wiederholungen')}, ${mehrzahl(Math.round(sekunden / 60), 'Minute', 'Minuten')}`;
  return `<ul class="ergebnisse">${linkzeile(`#/rueckblick/${monat}`, `${alsMonat(`${monat}-01`)}${heute.startsWith(monat) ? ' bisher' : ''}`, text, 'Ansehen')}</ul>`;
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
