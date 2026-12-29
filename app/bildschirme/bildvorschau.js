// Vorschau des wachsenden Bildes: alle Stufen zum Durchblättern. Sie ändert keine Daten.
import { berechneBildstand } from '../bildstand.js';
import { bild } from '../design.js';
import { zeigeHauptbild } from '../hauptbild.js';
import { ladeProgramm } from '../programm.js';
import { regler } from '../regler.js';
import { ladeWochen } from '../wochen.js';

const EINHEITEN = 44; // Gilt, solange auf dem Gerät noch kein Plan ist.
const HOECHSTENS = { streak: 30, zusatz: 12 };

const schieber = (name, titel) => `
  <label class="schieber"><span>${titel}</span><output></output>
    <input type="range" name="${name}" min="0" value="0"></label>`;

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/einstellungen" aria-label="Zurück zu den Einstellungen">${bild('symbolZurueck')}</a>
      <h1>Bildvorschau</h1>
    </header>
    <div class="hauptbild" role="img"></div>
    ${regler('stufe', 0, '0', 'Einheiten', ['Eine Einheit weniger', 'Eine Einheit mehr'])}
    <input class="schieber-allein" type="range" name="stufe" min="0" value="0" aria-label="Einheiten">
    ${schieber('streak', 'Streak in Wochen')}
    ${schieber('superwochen', 'Davon Superwochen')}
    ${schieber('zusatz', 'Zusatz-Einheiten')}
    <button class="knopf knopf-ruhig" type="button" id="mein-stand">Meinen Stand zeigen</button>
    <p class="leise">Nur zum Ansehen. An deinen Trainings ändert sich hier nichts.</p>`;

  const finde = (auswahl) => ort.querySelector(auswahl);
  const feld = finde('.hauptbild');
  const anzeige = finde('.regler output');
  let stand = { stufe: 0, gesamt: EINHEITEN, streak: 0, superwochen: 0, zusatz: 0 };

  function zeigeStand(neu) {
    const begrenze = (wert, bis) => Math.min(bis, Math.max(0, wert));
    stand = { ...stand, ...neu };
    stand.stufe = begrenze(stand.stufe, stand.gesamt);
    stand.superwochen = begrenze(stand.superwochen, stand.streak); // Jede Superwoche ist auch eine Woche im Streak.

    const hoechstens = { stufe: stand.gesamt, superwochen: stand.streak, ...HOECHSTENS };
    anzeige.innerHTML = `${stand.stufe}<small>von ${stand.gesamt} Einheiten</small>`;
    for (const eingabe of ort.querySelectorAll('input[type="range"]')) {
      const { name } = eingabe;
      eingabe.max = Math.max(hoechstens[name], stand[name]);
      eingabe.disabled = name === 'superwochen' && stand.streak === 0;
      eingabe.value = stand[name];
      const zahl = eingabe.parentElement.querySelector(':scope > output');
      if (zahl) zahl.textContent = stand[name];
    }
    zeigeHauptbild(feld, stand);
  }

  let verlassen = false;
  const zeigeMeinen = () => Promise.all([ladeProgramm(), ladeWochen()]).then(([programm, wochen]) => {
    if (verlassen) return;
    const meiner = berechneBildstand(programm, wochen);
    zeigeStand({ ...meiner, gesamt: meiner.gesamt || EINHEITEN });
  }).catch(() => { if (!verlassen) zeigeStand({}); }); // Durchblättern geht auch ohne eigenen Stand.

  finde('.regler').addEventListener('click', ({ target }) => {
    const richtung = Number(target.closest('button')?.dataset.richtung ?? 0);
    if (richtung) zeigeStand({ stufe: stand.stufe + richtung });
  });
  ort.querySelectorAll('input[type="range"]').forEach((eingabe) =>
    eingabe.addEventListener('input', () => zeigeStand({ [eingabe.name]: eingabe.valueAsNumber })));
  finde('#mein-stand').addEventListener('click', zeigeMeinen);
  zeigeMeinen();

  return () => { verlassen = true; };
}
