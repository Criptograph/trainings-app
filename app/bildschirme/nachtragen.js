// Ein fehlendes Training nachtragen (Konzept, Kapitel 9.6): zuerst wann und welches, danach die Zahlen in bearbeiten.js.
import { ARTEN } from '../bezeichnung.js';
import { bild } from '../design.js';
import { bearbeitungen } from '../entwurf.js';
import { beginneNachtrag } from '../korrektur.js';
import { schliesseMeldung, zeigeMeldung } from '../meldung.js';
import { methoden } from '../methoden.js';
import { ladeProgramm } from '../programm.js';
import { liesZeitfelder, zeichneZeitfelder } from '../zeitfelder.js';
import { findePlatz, liesZuordnung, zeichneZuordnung } from '../zuordnung.js';

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/verlauf" aria-label="Zurück zum Verlauf">${bild('symbolZurueck')}</a>
      <h1>Nachtragen</h1>
    </header>
    <div id="nachtragen"></div>`;
  const bereich = ort.querySelector('#nachtragen');

  ladeProgramm().then((programm) => {
    if (programm.lage !== 'ohne-plan') baueAuf(bereich, programm);
    else if (bereich.isConnected) location.replace('#/verlauf');
  }).catch((fehler) => {
    bereich.textContent = `Nachtragen ist gerade nicht möglich (${fehler?.name}). Öffne die App neu.`;
  });
  return () => schliesseMeldung('nachtragen');
}

function baueAuf(bereich, programm) {
  const mittag = new Date().setHours(12, 0, 0, 0);
  bereich.innerHTML = `
    <form class="felder">
      ${zeichneZeitfelder(Math.min(mittag, Date.now()))}
      <label class="feld feld-breit">Training ${zeichneZuordnung(programm, { gewaehlt: programm.naechster?.schluessel ?? 'frei' })}</label>
      <label class="feld feld-breit" id="methode">Methode
        <select name="methode">${Object.entries(methoden).map(([id, { name }]) => `<option value="${id}">${name}</option>`).join('')}</select>
      </label>
      <p class="feld-breit" id="hinweis"></p>
      <button class="knopf feld-breit" type="submit">Weiter zu den Zahlen</button>
    </form>`;
  const formular = bereich.querySelector('form');
  const { zuordnung, methode } = formular.elements;
  const hinweis = bereich.querySelector('#hinweis');

  function aktualisiere() {
    bereich.querySelector('#methode').hidden = !(zuordnung.value in ARTEN);
    const inZukunft = (liesZeitfelder(formular) ?? 0) > Date.now();
    const beginntZyklus = !programm.begonnen && findePlatz(programm, zuordnung.value)?.einheit.zyklus === programm.zyklus;
    hinweis.textContent = [
      inZukunft && 'Dieser Zeitpunkt liegt in der Zukunft.',
      beginntZyklus && `Damit beginnt Zyklus ${programm.zyklus}.`,
    ].filter(Boolean).join(' ');
  }
  formular.addEventListener('change', aktualisiere);
  aktualisiere();

  formular.addEventListener('submit', async (ereignis) => {
    ereignis.preventDefault();
    const beginn = liesZeitfelder(formular);
    aktualisiere();
    if (beginn === undefined || beginn > Date.now()) return;
    const nachtrag = beginneNachtrag({ methode: methode.value, gruppen: [], ...liesZuordnung(programm, zuordnung.value), beginn });
    try {
      await bearbeitungen.merke(nachtrag.id, nachtrag);
      location.replace(`#/bearbeiten/${nachtrag.id}`);
    } catch (fehler) {
      zeigeMeldung({ id: 'nachtragen', text: `Der Nachtrag konnte nicht angelegt werden (${fehler?.name}). Versuche es noch einmal.` });
    }
  });
}
