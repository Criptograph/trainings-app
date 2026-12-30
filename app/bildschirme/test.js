// Alle Tests im Vergleich und die Fernziele zum Abhaken (Konzept, Kapitel 7.1).
import { teileInBereiche } from '../bereiche.js';
import { bild } from '../design.js';
import { alsDatum, alsTag, sicher } from '../format.js';
import { schliesseMeldung, zeigeMeldung } from '../meldung.js';
import { ladeProgramm } from '../programm.js';
import { alle, loesche, speichere } from '../speicher.js';
import {
  beschreibeErgebnis, beschreibeUnterschied, nenneTest, neuesFernziel, ordneTests, testPlaetze, vergleicheTests,
} from '../testregeln.js';
import { waehleImportDatei } from '../uebertragung.js';

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/statistik" aria-label="Zurück zur Statistik">${bild('symbolZurueck')}</a>
      <h1>Test</h1>
    </header>
    <div id="test"></div>`;
  const bereich = ort.querySelector('#test');
  let geordnet;

  const lade = async () => {
    const [programm, eintraege] = await Promise.all([ladeProgramm(), alle('tests')]);
    geordnet = ordneTests(eintraege);
    bereich.innerHTML = zeichne(programm, geordnet);
    teileInBereiche(bereich);
  };
  lade().catch((fehler) => {
    bereich.textContent = `Der Test lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });

  bereich.addEventListener('click', ({ target }) => {
    if (target.closest('[data-aktion="importieren"]')) waehleImportDatei();
  });
  bereich.addEventListener('change', async ({ target }) => {
    const aufgabe = geordnet.aufgaben.find(({ id }) => id === target.dataset.fernziel);
    if (!aufgabe) return;
    try {
      if (target.checked) await speichere('tests', neuesFernziel(aufgabe, alsTag(Date.now())));
      else await loesche('tests', geordnet.fernzielVon(aufgabe).id);
      await lade();
      bereich.querySelector(`[data-fernziel="${aufgabe.id}"]`)?.focus({ preventScroll: true });
    } catch (fehler) {
      target.checked = !target.checked;
      zeigeMeldung({ id: 'test', text: `Das Fernziel konnte nicht gespeichert werden (${fehler?.name}). Versuche es noch einmal.` });
    }
  });
  return () => schliesseMeldung('test');
}

const zeichnePlatz = ({ vorZyklus, test }) => `
  <li><a href="#/testeintrag/${vorZyklus}">
    <span class="karte-uebungen"><span>${nenneTest(vorZyklus)}</span><small class="leise">${test ? alsDatum(test.datum) : 'Noch nicht eingetragen'}</small></span>
    <span class="karte-dauer"><small>${test ? 'Ändern' : 'Eintragen'}</small></span>
  </a></li>`;

function zeichneAufgabe(aufgabe, tests) {
  const ergebnisse = vergleicheTests(aufgabe, tests);
  return `
    <section class="einheit">
      <h3>${sicher(aufgabe.bereich)}</h3>
      <p>${sicher(aufgabe.name)}${aufgabe.hinweis ? `, ${sicher(aufgabe.hinweis)}` : ''}<br>
        <span class="leise">${sicher(aufgabe.programm)} verlangt ${sicher(beschreibeErgebnis(aufgabe, aufgabe.verlangt))}</span></p>
      ${ergebnisse.length === 0 ? '<p class="leise">Noch kein Ergebnis</p>' : `
        <dl class="testwerte">${ergebnisse.map(({ vorZyklus, wert, unterschied, geschafft }) => `
          <div>
            <dt>${nenneTest(vorZyklus)}</dt>
            <dd><strong>${sicher(beschreibeErgebnis(aufgabe, wert))}</strong>
              ${unterschied === undefined ? '' : `<small>${beschreibeUnterschied(aufgabe, unterschied)}</small>`}
              ${geschafft ? `<small class="geschafft">${bild('symbolHaken')} geschafft</small>` : ''}</dd>
          </div>`).join('')}
        </dl>`}
    </section>`;
}

function zeichneFernziel(aufgabe, fernzielVon) {
  const erreicht = fernzielVon(aufgabe);
  return `
    <label class="haken"><input type="checkbox" data-fernziel="${sicher(aufgabe.id)}" ${erreicht ? 'checked' : ''}>
      <span>${sicher(aufgabe.fernziel.text)}${erreicht ? `<br><small class="leise">Abgehakt am ${alsDatum(erreicht.datum)}</small>` : ''}</span></label>`;
}

function zeichne(programm, { aufgaben, tests, fernzielVon }) {
  const { lage } = programm;
  if (aufgaben.length === 0) {
    return `
      <p>Die vier Testaufgaben stehen in deiner Plan-Datei. Importiere sie${lage === 'ohne-plan' ? '' : ' noch einmal'}, dann erscheinen sie hier.</p>
      ${lage === 'ohne-plan' ? '' : '<p class="leise">Deine Trainings und dein persönlicher Plan bleiben dabei, wie sie sind.</p>'}
      <button class="knopf" type="button" data-aktion="importieren">Plan-Datei importieren</button>`;
  }
  const mitFernziel = aufgaben.filter(({ fernziel }) => fernziel);
  return `
    <p>Vor und nach jedem Zyklus dieselben Aufgaben, so viele saubere Wiederholungen wie möglich.</p>
    <ul class="ergebnisse">${testPlaetze(programm, tests).map(zeichnePlatz).join('')}</ul>
    <h2 class="abschnitt">Vergleich</h2>
    ${aufgaben.map((aufgabe) => zeichneAufgabe(aufgabe, tests)).join('')}
    ${mitFernziel.length === 0 ? '' : `
      <h2 class="abschnitt">Fernziele ${sicher(mitFernziel[0].fernziel.programm)}</h2>
      ${mitFernziel.map((aufgabe) => zeichneFernziel(aufgabe, fernzielVon)).join('')}`}`;
}
