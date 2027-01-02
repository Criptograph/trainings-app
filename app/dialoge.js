// Kurze Rückfragen über dem Bildschirm. Es ist immer höchstens eine offen.
import { verstelleDauer } from './einheit.js';
import { alsUhr, sicher } from './format.js';
import { regler } from './regler.js';

let brichAb;

export const schliesseDialog = () => brichAb?.();

// Antwort: was beende() mitgibt, oder undefined, wenn der Nutzer die Frage schließt.
export function frage(inhalt, richteEin) {
  schliesseDialog();
  const dialog = document.createElement('dialog');
  dialog.className = 'frage';
  dialog.setAttribute('aria-labelledby', 'frage-titel');
  dialog.innerHTML = inhalt;
  document.body.append(dialog);

  return new Promise((antwort) => {
    const beende = (ergebnis) => {
      brichAb = undefined;
      dialog.remove();
      antwort(ergebnis);
    };
    brichAb = () => beende();
    dialog.addEventListener('cancel', () => beende());
    dialog.querySelectorAll('[data-antwort]').forEach((knopf) =>
      knopf.addEventListener('click', () => beende(knopf.dataset.antwort)));
    richteEin?.(dialog, beende);
    dialog.showModal();
  });
}

// Antwort: 'zaehlen', 'verwerfen' oder undefined, wenn es weitergehen soll
export async function frageAbbruch({ schnelltest }) {
  const antwort = await frage(schnelltest ? `
    <h2 id="frage-titel">Schnelltest abbrechen?</h2>
    <button class="knopf" type="button" data-antwort="weiter">Weiter testen</button>
    <button class="knopf knopf-ruhig" type="button" data-antwort="verwerfen">Abbrechen</button>` : `
    <h2 id="frage-titel">Training jetzt beenden?</h2>
    <p>Du entscheidest, ob es zählt. Übungen, die noch fehlen, gelten dann als ausgelassen.</p>
    <button class="knopf" type="button" data-antwort="weiter">Weiter trainieren</button>
    <button class="knopf knopf-ruhig" type="button" data-antwort="zaehlen">Als Training zählen</button>
    <button class="knopf knopf-ruhig" type="button" data-antwort="verwerfen">Verwerfen</button>`);
  return antwort === 'weiter' ? undefined : antwort;
}

export async function frageVerwerfen() {
  const antwort = await frage(`
    <h2 id="frage-titel">Training verwerfen?</h2>
    <p>Es zählt dann nicht, und alle Zahlen und Zeiten gehen verloren.</p>
    <button class="knopf" type="button" data-antwort="behalten">Behalten</button>
    <button class="knopf knopf-ruhig" type="button" data-antwort="verwerfen">Verwerfen</button>`);
  return antwort === 'verwerfen';
}

// umfang: Methode und Dauer der angefangenen Einheit. Antwort: true oder false
export async function frageErsetzen(umfang) {
  const antwort = await frage(`
    <h2 id="frage-titel">Angefangene freie Einheit ersetzen?</h2>
    <p>Du hast schon eine freie Einheit zusammengestellt (${sicher(umfang)}). Es gibt immer nur eine.</p>
    <button class="knopf" type="button" data-antwort="">Behalten</button>
    <button class="knopf knopf-ruhig" type="button" data-antwort="ersetzen">Ersetzen</button>`);
  return antwort === 'ersetzen';
}

// Weicht das Training vom Plan ab (Konzept, Kapitel 3.3)? aenderungen: siehe beschreibeAbweichung() in einheit.js
// Antwort: 'heute', 'immer' oder undefined
export const frageNurHeute = ({ einheit, aenderungen }) => frage(`
  <h2 id="frage-titel">Nur heute oder ab jetzt immer?</h2>
  <p>Du hast anders trainiert, als es im Plan steht:</p>
  <ul class="aenderungen">${aenderungen.map((zeile) => `<li>${sicher(zeile)}</li>`).join('')}</ul>
  <button class="knopf" type="button" data-antwort="heute">Nur heute</button>
  <button class="knopf knopf-ruhig" type="button" data-antwort="immer">Ab jetzt immer</button>
  <p class="leise">„Ab jetzt immer“ ändert ${sicher(einheit)} in deinem Plan. Der Buchplan lässt sich jederzeit wiederherstellen.</p>`);

const HOECHSTENS_VERLAENGERN = 20;

// woche: Einheiten einer Planwoche. Antwort: Zahl der Einheiten oder undefined
export async function frageVerlaengerung({ block, woche }) {
  let zahl = woche;
  const zusatz = () => `${zahl === 1 ? 'Einheit' : 'Einheiten'}${zahl === woche ? ', eine Planwoche' : ''}`;
  const antwort = await frage(`
    <h2 id="frage-titel">Block ${sicher(block)} verlängern</h2>
    <p>Die Einheiten der letzten Planwoche kommen dann noch einmal. Um wie viele Einheiten möchtest du verlängern?</p>
    ${regler('zahl', 0, zahl, zusatz(), ['Eine Einheit weniger', 'Eine Einheit mehr'])}
    <button class="knopf" type="button" data-antwort="ja">Verlängern</button>
    <button class="knopf knopf-ruhig" type="button" data-antwort="">Abbrechen</button>`, (dialog) => {
    dialog.querySelector('.regler').addEventListener('click', ({ target }) => {
      const richtung = Number(target.closest('button')?.dataset.richtung ?? 0);
      zahl = Math.min(HOECHSTENS_VERLAENGERN, Math.max(1, zahl + richtung));
      dialog.querySelector('output').innerHTML = `${zahl}<small>${zusatz()}</small>`;
    });
  });
  return antwort ? zahl : undefined;
}

// folgender: Nummer des nächsten Blocks oder undefined beim letzten. Antwort: true oder false
export async function frageBlockAbschluss({ block, offen, folgender }) {
  const antwort = await frage(`
    <h2 id="frage-titel">Block ${sicher(block)} jetzt abschließen?</h2>
    <p>${offen === 1 ? 'Eine Einheit ist' : `${sicher(offen)} Einheiten sind`} noch offen. ${folgender ? `Danach geht es mit Block ${sicher(folgender)} weiter.` : 'Danach ist das Programm zu Ende.'} Deine Trainings bleiben, und du kannst den Block auf der Seite „Plan“ wieder öffnen.</p>
    <button class="knopf" type="button" data-antwort="">Block behalten</button>
    <button class="knopf knopf-ruhig" type="button" data-antwort="ja">Abschließen</button>`);
  return antwort === 'ja';
}

// Antwort: true oder false
export async function frageLoeschen({ name, tag }) {
  const antwort = await frage(`
    <h2 id="frage-titel">Training löschen?</h2>
    <p>${sicher(name)} vom ${sicher(tag)} verschwindet mit allen Zahlen aus dem Verlauf und zählt nicht mehr.</p>
    <button class="knopf" type="button" data-antwort="">Behalten</button>
    <button class="knopf knopf-ruhig" type="button" data-antwort="ja">Löschen</button>`);
  return antwort === 'ja';
}

// Antwort: 'speichern', 'verwerfen' oder undefined, wenn der Nutzer noch weiter ändern will
export async function frageSpeichern({ moeglich = true } = {}) {
  const antwort = await frage(`
    <h2 id="frage-titel">${moeglich ? 'Änderungen speichern?' : 'Änderungen verwerfen?'}</h2>
    ${moeglich ? '<button class="knopf" type="button" data-antwort="speichern">Speichern</button>' : ''}
    <button class="knopf ${moeglich ? 'knopf-ruhig' : ''}" type="button" data-antwort="weiter">Weiter ändern</button>
    <button class="knopf knopf-ruhig" type="button" data-antwort="verwerfen">Verwerfen</button>`);
  return antwort === 'weiter' ? undefined : antwort;
}

// Die Überschrift ist ausgewählt, nicht das Feld: Wählt Safari es selbst aus, geht beim Antippen keine Tastatur mehr auf.
// titel: wofür die Zahl gilt. Antwort: ganze Zahl oder undefined
export async function frageZahl(titel, einheit = 'Wiederholungen') {
  const antwort = await frage(`
    <h2 id="frage-titel" tabindex="-1" autofocus>${sicher(titel)}</h2>
    <form>
      <div class="dauer-felder">
        <label><input name="zahl" type="number" inputmode="numeric" min="0" max="999" required> ${einheit}</label>
      </div>
      <button class="knopf" type="submit">Eintragen</button>
      <button class="knopf knopf-ruhig" type="button" data-antwort="">Abbrechen</button>
    </form>`, (dialog, beende) => {
    dialog.querySelector('form').addEventListener('submit', (ereignis) => {
      ereignis.preventDefault();
      beende(ereignis.target.elements.zahl.value);
    });
  });
  return antwort ? Number(antwort) : undefined;
}

// Alle Angaben in Sekunden. mindestens: kürzeste mögliche Dauer. Antwort: Dauer oder undefined
export async function frageNachbrennerDauer({ vorschlag, mindestens }) {
  let dauer = vorschlag;
  const antwort = await frage(`
    <h2 id="frage-titel">Wie lange dauert der Nachbrenner?</h2>
    <p>Gemeint ist die ganze Zeit für beide Übungen. Was schon läuft, zählt mit.</p>
    ${regler('dauer', 0, alsUhr(dauer), '', ['Kürzer', 'Länger'])}
    <button class="knopf" type="button" data-antwort="ja">Einbauen</button>
    <button class="knopf knopf-ruhig" type="button" data-antwort="">Abbrechen</button>`, (dialog) => {
    dialog.querySelector('.regler').addEventListener('click', ({ target }) => {
      const richtung = Number(target.closest('button')?.dataset.richtung ?? 0);
      dauer = verstelleDauer(dauer, 'stufenintervall', richtung, mindestens);
      dialog.querySelector('output').textContent = alsUhr(dauer);
    });
  });
  return antwort ? dauer : undefined;
}

// Alle Angaben in Sekunden. herkunft: woher die gemessene Dauer kommt. Antwort: neue Dauer oder undefined, wenn sie bleiben soll.
export async function frageDauer({ gemessen, geplant, herkunft = 'laut Timer' }) {
  const antwort = await frage(`
    <h2 id="frage-titel">Wie lange hast du trainiert?</h2>
    <div class="knopf-paar">
      <button class="knopf knopf-ruhig" type="button" data-antwort="${geplant}">${alsUhr(geplant)}<small>wie geplant</small></button>
      <button class="knopf knopf-ruhig" type="button" data-antwort="${gemessen}">${alsUhr(gemessen)}<small>${herkunft}</small></button>
    </div>
    <form>
      <p>Oder eine andere Dauer:</p>
      <div class="dauer-felder">
        <label><input name="minuten" type="number" inputmode="numeric" min="0" max="999" required> min</label>
        <label><input name="sekunden" type="number" inputmode="numeric" min="0" max="59" value="0" required> s</label>
        <button class="knopf" type="submit">Übernehmen</button>
      </div>
    </form>`, (dialog, beende) => {
    dialog.querySelector('form').addEventListener('submit', (ereignis) => {
      ereignis.preventDefault();
      const { minuten, sekunden } = ereignis.target.elements;
      beende(minuten.valueAsNumber * 60 + sekunden.valueAsNumber);
    });
  });
  return antwort === undefined ? undefined : Number(antwort);
}
