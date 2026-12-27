// Kurze Rückfragen über dem Bildschirm. Es ist immer höchstens eine offen.
import { alsUhr } from './format.js';

let brichAb;

export const schliesseDialog = () => brichAb?.();

// Antwort: was beende() mitgibt, oder undefined, wenn der Nutzer die Frage schließt.
function frage(inhalt, richteEin) {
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

export async function frageAbbruch() {
  const antwort = await frage(`
    <h2 id="frage-titel">Training abbrechen?</h2>
    <p>Der Timer und die Zeiten deiner Übungen gehen verloren.</p>
    <button class="knopf" type="button" data-antwort="weiter">Weiter trainieren</button>
    <button class="knopf knopf-ruhig" type="button" data-antwort="abbrechen">Training abbrechen</button>`);
  return antwort === 'abbrechen';
}

// Alle Angaben in Sekunden. Antwort: neue Dauer oder undefined, wenn sie bleiben soll.
export async function frageDauer({ gemessen, geplant }) {
  const antwort = await frage(`
    <h2 id="frage-titel">Wie lange hast du trainiert?</h2>
    <div class="knopf-paar">
      <button class="knopf knopf-ruhig" type="button" data-antwort="${geplant}">${alsUhr(geplant)}<small>wie geplant</small></button>
      <button class="knopf knopf-ruhig" type="button" data-antwort="${gemessen}">${alsUhr(gemessen)}<small>laut Timer</small></button>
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
