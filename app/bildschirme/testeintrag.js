// Einen Test eintragen, ändern oder löschen (Konzept, Kapitel 7.1). Adresse: „#/testeintrag/1“ für den Starttest,
// „#/testeintrag/2“ für den Abschlusstest von Zyklus 1 und so weiter.
//
// Ein Test dauert ein paar Minuten. Bis zum Speichern liegt alles als Entwurf auf dem Gerät, auch wenn sich die App schließt.
import { bild } from '../design.js';
import { testentwuerfe } from '../entwurf.js';
import { alsDatum, alsTag, sicher } from '../format.js';
import { bereiteEreignisVor } from '../funddaten.js';
import { schliesseMeldung, zeigeMeldung } from '../meldung.js';
import { ladeProgramm } from '../programm.js';
import { alle, loesche, speichere, speichereZusammen } from '../speicher.js';
import { letzterPausentag } from '../streak.js';
import {
  beschreibeErgebnis, istZeit, liesErgebnis, nenneTest, neuerTest, ordneTests, pruefeTest, testPlaetze,
} from '../testregeln.js';
import { abschlussDurchTest, zyklusanker } from '../zyklus.js';

export function zeige(ort, angabe) {
  const vorZyklus = Number(angabe);
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/test" aria-label="Zurück zum Test">${bild('symbolZurueck')}</a>
      <h1>Test eintragen</h1>
    </header>
    <div id="testeintrag"></div>`;
  const bereich = ort.querySelector('#testeintrag');
  const { id } = neuerTest(vorZyklus, '', {});

  Promise.all([ladeProgramm(), alle('tests'), testentwuerfe.lies(id)]).then(([programm, eintraege, entwurf]) => {
    if (!bereich.isConnected) return;
    const { aufgaben, tests } = ordneTests(eintraege);
    const platz = testPlaetze(programm, tests).find((einer) => einer.vorZyklus === vorZyklus);
    if (platz && aufgaben.length > 0) baueAuf(bereich, { programm, aufgaben, entwurf, id, ...platz });
    else location.replace('#/test');
  }).catch((fehler) => {
    bereich.textContent = `Der Test lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  return () => schliesseMeldung('testeintrag');
}

const feldnamen = (aufgabe) => (istZeit(aufgabe) ? ['minuten', 'sekunden'] : ['zahl']);
const feldId = (aufgabe, name) => `${aufgabe.id}-${name}`;

// Gespeichertes Ergebnis, wie es in den Feldern steht
function alsFelder(aufgabe, wert) {
  if (wert === undefined) return {};
  return istZeit(aufgabe) ? { minuten: Math.floor(wert / 60), sekunden: wert % 60 } : { zahl: wert };
}

// Steht der Tag nicht fest, bleibt das Feld leer. Ein vergessenes falsches Datum fiele sonst nicht auf.
function vorschlagFuerDatum({ zyklen, begonnen, lage, erledigt }, vorZyklus, heute) {
  if (vorZyklus === 1) return zyklen.length === 1 && erledigt === 0 ? heute : '';
  const geradeFertig = begonnen ? lage === 'geschafft' && zyklen.length === vorZyklus - 1 : zyklen.length === vorZyklus;
  return geradeFertig ? heute : '';
}

function zeichneAufgabe(aufgabe, werte) {
  const namen = { zahl: `Wiederholungen${aufgabe.zusatz ? ` ${aufgabe.zusatz}` : ''}`, minuten: 'Minuten', sekunden: 'Sekunden' };
  return `
    <fieldset class="einheit testaufgabe">
      <legend>${sicher(aufgabe.bereich)}</legend>
      <p>${sicher(aufgabe.name)}${aufgabe.hinweis ? `, ${sicher(aufgabe.hinweis)}` : ''}<br>
        <span class="leise">${sicher(aufgabe.programm)} verlangt ${sicher(beschreibeErgebnis(aufgabe, aufgabe.verlangt))}</span></p>
      <div class="dauer-felder">${feldnamen(aufgabe).map((name) => `
        <label><input type="text" inputmode="numeric" maxlength="3" autocomplete="off" name="${sicher(feldId(aufgabe, name))}"
          value="${sicher(werte[feldId(aufgabe, name)] ?? '')}"> ${sicher(namen[name])}</label>`).join('')}
      </div>
    </fieldset>`;
}

function baueAuf(bereich, { programm, aufgaben, entwurf, id, vorZyklus, test }) {
  const heute = alsTag(Date.now());
  const gespeicherteFelder = Object.fromEntries(aufgaben.flatMap((aufgabe) =>
    Object.entries(alsFelder(aufgabe, test?.ergebnisse[aufgabe.id])).map(([name, wert]) => [feldId(aufgabe, name), String(wert)])));
  const { datum, felder } = entwurf ?? { datum: test?.datum ?? vorschlagFuerDatum(programm, vorZyklus, heute), felder: gespeicherteFelder };

  // „Speichern“ steht fest unter den Feldern statt in einer mitlaufenden Leiste (.los-leiste): Hat sich die Tastatur
  // geschlossen, hält Safari einen Tipp auf die Leiste für einen Tipp auf das Feld dahinter (iOS 27.3, im Simulator gemessen).
  bereich.innerHTML = `
    <form novalidate>
      <h2>${nenneTest(vorZyklus)}</h2>
      <p>So viele saubere Wiederholungen wie möglich. Was du nicht gemacht hast, lässt du leer.${vorZyklus === 1 ? '' : ' Dieser Test ist zugleich der Starttest für den nächsten Zyklus.'}</p>
      <label class="feld">An welchem Tag war der Test? <input type="date" name="datum" value="${sicher(datum)}" max="${heute}"></label>
      <div class="abschnitt">${aufgaben.map((aufgabe) => zeichneAufgabe(aufgabe, felder)).join('')}</div>
      <p class="hindernis" role="alert"></p>
      <button class="knopf" type="submit">Speichern</button>
      ${entwurf ? '<button class="knopf knopf-ruhig" type="button" data-aktion="verwerfen">Eingaben verwerfen</button>' : ''}
      ${test ? '<button class="knopf knopf-ruhig" type="button" data-aktion="loeschen">Test löschen</button>' : ''}
    </form>`;
  const formular = bereich.querySelector('form');
  const hindernis = bereich.querySelector('.hindernis');
  const wertVon = (aufgabe, name) => formular.elements[feldId(aufgabe, name)].value;
  let beschaeftigt = false;

  const lies = () => ({
    datum: formular.elements.datum.value,
    ergebnisse: Object.fromEntries(aufgaben.map((aufgabe) =>
      [aufgabe.id, liesErgebnis(aufgabe, Object.fromEntries(feldnamen(aufgabe).map((name) => [name, wertVon(aufgabe, name)])))])),
  });

  // Verhindert doppeltes Tippen und meldet Fehler, ohne dass etwas verloren geht.
  async function fuehreAus(aktion) {
    if (beschaeftigt) return;
    beschaeftigt = true;
    try {
      await aktion();
    } catch (fehler) {
      zeigeMeldung({ id: 'testeintrag', text: `Das hat nicht geklappt (${fehler?.name}). Versuche es noch einmal.` });
    } finally {
      beschaeftigt = false;
    }
  }
  const ohneEntwurf = async () => ({ [testentwuerfe.name]: await testentwuerfe.ohne(id) });
  const verlasse = (text, mehr) => {
    location.replace('#/test');
    if (text) zeigeMeldung({ id: 'test', text, ...mehr });
  };

  formular.addEventListener('input', () => {
    hindernis.textContent = '';
    const alleFelder = aufgaben.flatMap((aufgabe) => feldnamen(aufgabe).map((name) => [feldId(aufgabe, name), wertVon(aufgabe, name)]));
    testentwuerfe.merke(id, { datum: formular.elements.datum.value, felder: Object.fromEntries(alleFelder) })
      .catch((fehler) => zeigeMeldung({
        id: 'testeintrag', text: `Deine Eingaben konnten nicht gesichert werden (${fehler?.name}). Speichere, bevor du die App schließt.`,
      }));
  });

  formular.addEventListener('submit', (ereignis) => {
    ereignis.preventDefault();
    const angaben = lies();
    hindernis.textContent = pruefeTest(angaben, aufgaben, heute);
    if (hindernis.textContent) return;
    fuehreAus(async () => {
      const neuer = neuerTest(vorZyklus, angaben.datum, { ...test?.ergebnisse, ...angaben.ergebnisse });
      const abschluss = abschlussDurchTest(programm, neuer, test);
      await speichereZusammen([['tests', neuer], ...abschluss], await ohneEntwurf());
      if (abschluss.length > 0) bereiteEreignisVor(zyklusanker(vorZyklus - 1));
      const pausenende = abschluss.find(([name]) => name === 'zeitraeume')?.[1].ende;
      // Läuft schon der nächste Zyklus, ist die Pause vorbei.
      const inPause = !programm.begonnen || programm.zyklus < vorZyklus;
      const geschuetzt = inPause && pausenende >= heute ? ` Dein Streak ist bis ${alsDatum(pausenende)} geschützt.` : '';
      verlasse(`${nenneTest(vorZyklus)} gespeichert.${pausenende ? ` Zyklus ${vorZyklus - 1} ist abgeschlossen.${geschuetzt}` : ''}`);
    });
  });

  bereich.addEventListener('click', ({ target }) => {
    const aktion = target.closest('[data-aktion]')?.dataset.aktion;
    if (aktion === 'verwerfen') fuehreAus(async () => {
      await testentwuerfe.merke(id, undefined);
      verlasse();
    });
    if (aktion === 'loeschen') fuehreAus(async () => {
      await loesche('tests', test.id);
      await testentwuerfe.merke(id, undefined);
      verlasse(`${nenneTest(vorZyklus)} gelöscht.`, {
        knopf: 'Rückgängig', ruhig: true,
        aktion: async () => {
          try {
            await speichere('tests', test);
            window.dispatchEvent(new Event('daten-geaendert'));
          } catch (fehler) {
            zeigeMeldung({ id: 'test', text: `Das Zurückholen hat nicht geklappt (${fehler?.name}).` });
          }
        },
      });
    });
  });
}
