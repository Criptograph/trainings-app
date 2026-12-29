// Vorhersage für einen Zyklus schreiben und sichern (Auftrag, Anhang 1, Teil 8). Adresse: „#/vorhersageeintrag/2“.
// Bis zum Sichern liegt alles als Entwurf auf dem Gerät. Danach lässt sich nichts mehr ändern, nur noch ergänzen.
import { bild } from '../design.js';
import { frage, schliesseDialog } from '../dialoge.js';
import { vorhersageentwuerfe } from '../entwurf.js';
import { sicher } from '../format.js';
import { beurteile, hauptreihe, kernreihen } from '../kernwerte.js';
import { schliesseMeldung, zeigeMeldung } from '../meldung.js';
import { bereichAus } from '../messrauschen.js';
import { speichereZusammen } from '../speicher.js';
import { ladeStudie } from '../studiendaten.js';
import { KERNWERTE, TESTS } from '../testkatalog.js';
import { laufenderTermin } from '../testlaufend.js';
import { beschreibeKurz } from '../testwertung.js';
import { sendeExport, sendenName } from '../uebertragung.js';
import { liesVorhersage, neueVorhersagen, pruefeVorhersagen } from '../vorhersage.js';

const FELDER = ['erwartet', 'von', 'bis', 'begruendung'];
const EINHEITEN = { wiederholungen: 'Wiederholungen', sekunden: 'Sekunden', cm: 'cm' };

export function zeige(ort, angabe) {
  const zyklus = Number(angabe);
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/vorhersage" aria-label="Zurück zu den Vorhersagen">${bild('symbolZurueck')}</a>
      <h1>Vorhersage</h1>
    </header>
    <div id="vorhersageeintrag"></div>`;
  const bereich = ort.querySelector('#vorhersageeintrag');
  const kennung = `zyklus-${zyklus}`;

  Promise.all([laufenderTermin(), ladeStudie(), vorhersageentwuerfe.lies(kennung)]).then(([laufender, stand, entwurf]) => {
    if (!bereich.isConnected) return;
    const { programm, vorhersagen } = stand;
    // Gesichert ist gesichert, und für alte Zyklen kommt jede Vorhersage zu spät.
    const moeglich = !laufender && programm.lage !== 'ohne-plan' && programm.zyklus === zyklus && !vorhersagen.some((eine) => eine.zyklus === zyklus);
    if (moeglich) baueAuf(bereich, { zyklus, kennung, entwurf, ...stand });
    else location.replace('#/vorhersage');
  }).catch((fehler) => {
    bereich.textContent = `Die Vorhersage lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  return () => {
    schliesseDialog();
    schliesseMeldung('vorhersageeintrag');
  };
}

const feldId = (name, feld) => `${name}-${feld}`;

function beschreibeStand(name, beurteilung) {
  if (!beurteilung) return 'Dafür gibt es noch keinen Wert.';
  const kurz = (wert) => beschreibeKurz(name, wert);
  const teile = [`Zuletzt ${kurz(beurteilung.punkte.at(-1).wert)}`];
  if (beurteilung.startmittel !== undefined) {
    const { von, bis } = bereichAus(name, beurteilung);
    teile.push(`Startwert ${kurz(beurteilung.startmittel)}`, `üblicher Bereich ${kurz(von)} bis ${kurz(bis)}`);
  }
  return `${teile.join(', ')}.`;
}

function zeichneKernwert(name, beurteilung, felder) {
  const { einheit, seiten } = TESTS[name];
  const zahlenfeld = (feld, titel, breit) => `
    <label class="feld ${breit ? 'feld-breit' : ''}">${titel} <input type="text" inputmode="${einheit === 'cm' ? 'decimal' : 'numeric'}" name="${feldId(name, feld)}"
      value="${sicher(felder[feldId(name, feld)] ?? '')}" maxlength="6" autocomplete="off" enterkeyhint="done"></label>`;
  return `
    <fieldset class="einheit testaufgabe">
      <legend>${sicher(TESTS[name].name)}</legend>
      <p class="leise">${sicher(beschreibeStand(name, beurteilung))}</p>
      <div class="felder">
        ${zahlenfeld('erwartet', `Ich erwarte (${EINHEITEN[einheit] ?? 'Puls pro Minute'}${seiten ? ', schwächere Seite' : ''})`, true)}
        ${zahlenfeld('von', 'Zu 80\u00a0% von')}
        ${zahlenfeld('bis', 'bis')}
        <label class="feld feld-breit">Warum? <input type="text" name="${feldId(name, 'begruendung')}" value="${sicher(felder[feldId(name, 'begruendung')] ?? '')}" maxlength="200" autocomplete="off" enterkeyhint="done"></label>
      </div>
    </fieldset>`;
}

const frageSichern = (zyklus) => frage(`
  <h2 id="frage-titel" tabindex="-1" autofocus>Vorhersage für Zyklus ${zyklus} sichern?</h2>
  <p>Danach kannst du nichts mehr ändern, nur noch etwas dazuschreiben. Leere Kernwerte bleiben ohne Vorhersage.</p>
  <button class="knopf" type="button" data-antwort="sichern">Sichern</button>
  <button class="knopf knopf-ruhig" type="button" data-antwort="">Noch nicht</button>`);

function baueAuf(bereich, { zyklus, kennung, entwurf, termine, versuche, aufbauten }) {
  const reihen = Object.fromEntries(KERNWERTE.map((name) => [name, hauptreihe(kernreihen(name, termine, versuche))]));
  bereich.innerHTML = `
    <form novalidate>
      <h2>Zyklus ${zyklus}</h2>
      <p>Was erwartest du beim Großen Test nach diesem Zyklus? Wähle die Spanne so, dass du dir zu 80\u00a0% sicher bist. Was du nicht einschätzen willst, lässt du leer.</p>
      ${KERNWERTE.map((name) => zeichneKernwert(name, reihen[name] && beurteile(reihen[name], aufbauten), entwurf ?? {})).join('')}
      <p class="hindernis" role="alert"></p>
      <button class="knopf" type="submit">Sichern</button>
    </form>`;
  const formular = bereich.querySelector('form');
  const hindernis = bereich.querySelector('.hindernis');
  const textVon = (name, feld) => formular.elements[feldId(name, feld)].value;
  let beschaeftigt = false;

  formular.addEventListener('input', () => {
    hindernis.textContent = '';
    const felder = Object.fromEntries(KERNWERTE.flatMap((name) => FELDER.map((feld) => [feldId(name, feld), textVon(name, feld)])));
    vorhersageentwuerfe.merke(kennung, felder).catch((fehler) => zeigeMeldung({
      id: 'vorhersageeintrag', text: `Deine Eingaben konnten nicht gemerkt werden (${fehler?.name}). Sichere sie, bevor du die App schließt.`,
    }));
  });

  formular.addEventListener('submit', async (ereignis) => {
    ereignis.preventDefault();
    if (beschaeftigt) return;
    const angaben = Object.fromEntries(KERNWERTE.map((name) => [name, liesVorhersage(Object.fromEntries(FELDER.map((feld) => [feld, textVon(name, feld)])))]));
    hindernis.textContent = pruefeVorhersagen(angaben);
    if (hindernis.textContent) return;
    beschaeftigt = true;
    try {
      if (await frageSichern(zyklus) !== 'sichern') return;
      await speichereZusammen(neueVorhersagen(zyklus, angaben, reihen, Date.now()), { [vorhersageentwuerfe.name]: await vorhersageentwuerfe.ohne(kennung) });
      location.replace('#/vorhersage');
      zeigeMeldung({ id: 'vorhersage', text: 'Vorhersage gesichert. Mit einem Export liegt sie auch außerhalb dieses Geräts.', knopf: sendenName, aktion: sendeExport });
    } catch (fehler) {
      zeigeMeldung({ id: 'vorhersageeintrag', text: `Das Sichern hat nicht geklappt (${fehler?.name}). Versuche es noch einmal.` });
    } finally {
      beschaeftigt = false;
    }
  });
}
