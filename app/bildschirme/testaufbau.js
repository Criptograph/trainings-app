// Testaufbau einrichten, ansehen und ändern (Auftrag, Schritt A3). Nach dem Speichern ist er gesperrt.
// Eine Änderung legt eine neue Version an, damit immer klar bleibt, womit gemessen wurde.
// Bis zum Speichern liegen die Eingaben als Entwurf auf dem Gerät, auch beim Wechsel zu einem anderen Reiter.
// Adresse: „#/testaufbau“ oder „#/testaufbau/kurztest“, dann geht es danach zur Vorbereitung dieses Termins.
import { bild } from '../design.js';
import { aufbauentwuerfe } from '../entwurf.js';
import { alsDatum, alsTag, sicher } from '../format.js';
import { schliesseMeldung, zeigeMeldung } from '../meldung.js';
import { alle, speichereZusammen } from '../speicher.js';
import { AUFBAUFELDER, aktuellerAufbau, beschreibeFeld, istGleich, liesFeld, neueVersion, passenderEntwurf, pruefeAufbau } from '../testaufbau.js';
import { nenneTestMitStufe } from '../testkatalog.js';

const KENNUNG = 'aufbau';

export function zeige(ort, art) {
  const ziel = art ? `#/testvorbereitung/${art}` : '#/studie';
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/studie" aria-label="Zurück">${bild('symbolZurueck')}</a>
      <h1>Testaufbau</h1>
    </header>
    <div id="testaufbau"></div>`;
  const bereich = ort.querySelector('#testaufbau');

  Promise.all([alle('testaufbau'), alle('stammdaten'), aufbauentwuerfe.lies(KENNUNG)]).then(([aufbauten, [ich], gemerkter]) => {
    if (!bereich.isConnected) return;
    const aufbau = aktuellerAufbau(aufbauten);
    // Ohne Aufbau gibt es noch keine Vorbereitung, zu der es zurückgehen könnte.
    if (aufbau) ort.querySelector('.kopf-knopf').href = ziel;
    const entwurf = passenderEntwurf(gemerkter, aufbau);
    const zeigeStand = () => (aufbau ? zeigeAufbau(bereich, aufbau, ziel) : zeigeFormular(bereich, { vorschlag: ausStammdaten(ich), ziel }));
    if (entwurf) zeigeFormular(bereich, { bisher: aufbau, vorschlag: entwurf.felder, entwurf, ziel, beimVerwerfen: zeigeStand });
    else zeigeStand();
  }).catch((fehler) => {
    bereich.textContent = `Der Testaufbau lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  return () => schliesseMeldung('testaufbau');
}

// Was der Nutzer unter „Körper und Messwerte“ selbst gemessen hat. Schätzwerte haben hier nichts verloren.
const ausStammdaten = (ich) => ({
  griffe: 'hohe Griffe',
  ...Object.fromEntries(AUFBAUFELDER.filter(({ stammdaten }) => ich?.[stammdaten] !== undefined).map(({ name, stammdaten }) => [name, ich[stammdaten]])),
});

function zeigeAufbau(bereich, aufbau, ziel) {
  bereich.innerHTML = `
    <p>Version ${aufbau.version}, seit ${alsDatum(alsTag(aufbau.erstellt))}. Bau bei jedem Termin genau so auf.</p>
    <dl class="lage">${AUFBAUFELDER.map((feld) => `
      <div><dt>${feld.titel}</dt><dd>${aufbau[feld.name] === undefined ? 'nicht eingetragen' : sicher(beschreibeFeld(feld, aufbau[feld.name]))}</dd></div>`).join('')}
      ${Object.keys(aufbau.stufen ?? {}).map((test) => `<div><dt>Schwerere Stufe</dt><dd>${nenneTestMitStufe(test, 2)}</dd></div>`).join('')}
    </dl>
    <p class="leise">Der Aufbau ist gesperrt, damit deine Werte vergleichbar bleiben. Musst du etwas ändern oder ergänzen, legt die App eine neue Version an. Alte Termine behalten ihre.</p>
    <button class="knopf knopf-ruhig" type="button">Neue Version anlegen</button>`;
  bereich.querySelector('button').addEventListener('click', () => {
    zeigeFormular(bereich, { bisher: aufbau, vorschlag: aufbau, ziel });
    window.scrollTo(0, 0);
  });
}

function zeichneEingabe({ name, titel, art, werte, hinweis }, wert) {
  const eingabe = art === 'wahl'
    ? `<select name="${name}">${werte.map((einer) => `<option ${einer === wert ? 'selected' : ''}>${einer}</option>`).join('')}</select>`
    : `<input type="text" name="${name}" ${art === 'zahl' ? 'inputmode="decimal" maxlength="6"' : 'maxlength="60"'} autocomplete="off" enterkeyhint="done"
        value="${sicher(typeof wert === 'number' ? wert.toLocaleString('de-DE', { useGrouping: false }) : wert ?? '')}">`;
  return `<label class="feld feld-breit">${titel}${art === 'zahl' ? ' in cm' : ''} ${eingabe}<small>${hinweis}</small></label>`;
}

// entwurf: Eingaben von vorhin. Dann lassen sie sich auch verwerfen, danach geht es mit beimVerwerfen() weiter.
function zeigeFormular(bereich, { bisher, vorschlag, entwurf, ziel, beimVerwerfen }) {
  const stufen = Object.keys(bisher?.stufen ?? {});
  bereich.innerHTML = `
    <p>${bisher ? `Das wird Version ${bisher.version + 1}. Ändere nur, was wirklich anders ist.` : 'Miss einmal aus, womit du testest. Danach bleibt alles gleich, denn sonst misst du den Aufbau statt dich.'}
      Was du noch nicht weißt, lässt du leer.</p>
    <form novalidate>
      <div class="felder">${AUFBAUFELDER.map((feld) => zeichneEingabe(feld, vorschlag[feld.name])).join('')}</div>
      ${stufen.map((test) => `<label class="haken"><input type="checkbox" name="stufe-${test}" ${!entwurf || entwurf.stufen.includes(test) ? 'checked' : ''}> Schwerere Stufe: ${nenneTestMitStufe(test, 2)}</label>`).join('')}
      <p class="hindernis" role="alert"></p>
      <button class="knopf" type="submit">${bisher ? 'Neue Version speichern' : 'Aufbau speichern'}</button>
      ${entwurf ? '<button class="knopf knopf-ruhig" type="button" data-aktion="verwerfen">Eingaben verwerfen</button>' : ''}
    </form>`;
  const formular = bereich.querySelector('form');
  const hindernis = bereich.querySelector('.hindernis');
  let beschaeftigt = false;

  formular.addEventListener('input', () => {
    hindernis.textContent = '';
    aufbauentwuerfe.merke(KENNUNG, {
      version: bisher?.version ?? 0,
      felder: Object.fromEntries(AUFBAUFELDER.map(({ name }) => [name, formular.elements[name].value])),
      stufen: stufen.filter((test) => formular.elements[`stufe-${test}`].checked),
    }).catch((fehler) => zeigeMeldung({
      id: 'testaufbau', text: `Deine Eingaben konnten nicht gesichert werden (${fehler?.name}). Speichere, bevor du die App schließt.`,
    }));
  });
  formular.querySelector('[data-aktion="verwerfen"]')?.addEventListener('click', async () => {
    try {
      await aufbauentwuerfe.merke(KENNUNG, undefined);
      beimVerwerfen();
      window.scrollTo(0, 0);
    } catch (fehler) {
      zeigeMeldung({ id: 'testaufbau', text: `Das Verwerfen hat nicht geklappt (${fehler?.name}). Versuche es noch einmal.` });
    }
  });
  // „Fertig“ auf der Tastatur soll nur sie schließen. Sonst wäre der Aufbau gesperrt, bevor alle Felder ausgefüllt sind.
  formular.addEventListener('keydown', (ereignis) => {
    if (ereignis.key !== 'Enter' || ereignis.target.type !== 'text') return;
    ereignis.preventDefault();
    ereignis.target.blur();
  });
  formular.addEventListener('submit', async (ereignis) => {
    ereignis.preventDefault();
    const angaben = Object.fromEntries(AUFBAUFELDER.map((feld) => [feld.name, liesFeld(feld, formular.elements[feld.name].value)]));
    const gewaehlte = Object.fromEntries(stufen.filter((test) => formular.elements[`stufe-${test}`].checked).map((test) => [test, 2]));
    hindernis.textContent = pruefeAufbau(angaben) || (istGleich(bisher, angaben, gewaehlte) ? 'Du hast nichts geändert.' : '');
    if (hindernis.textContent || beschaeftigt) return;
    beschaeftigt = true;
    try {
      await speichereZusammen([['testaufbau', neueVersion(bisher, angaben, gewaehlte)]], { [aufbauentwuerfe.name]: await aufbauentwuerfe.ohne(KENNUNG) });
      location.replace(ziel);
    } catch (fehler) {
      beschaeftigt = false;
      zeigeMeldung({ id: 'testaufbau', text: `Der Aufbau konnte nicht gespeichert werden (${fehler?.name}). Versuche es noch einmal.` });
    }
  });
}
