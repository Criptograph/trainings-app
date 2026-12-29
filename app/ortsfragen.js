// Fenster für den Ort, an dem das Wetter gilt (Auftrag, Schritt A5).
import { frage } from './dialoge.js';
import { titel } from './eintragsfragen.js';
import { sicher } from './format.js';
import { sucheOrte } from './wetterabruf.js';

const KUERZESTER_NAME = 2; // Darunter findet die Suche nichts.

// Antwort: { name, breite, laenge } oder undefined
export const frageOrt = () => frage(`
  ${titel('Ort suchen')}
  <p class="leise">Der Name geht nur für diese Suche an Open-Meteo. Gespeichert wird die Lage auf etwa 10 km gerundet.</p>
  <form novalidate>
    <label class="feld">Stadt oder Gemeinde <input type="text" name="ort" maxlength="60" autocomplete="off" autocorrect="off" enterkeyhint="search"></label>
    <p class="hindernis" role="alert"></p>
    <button class="knopf" type="submit">Suchen</button>
  </form>
  <ul class="ergebnisse" id="orte" hidden></ul>
  <button class="knopf knopf-ruhig" type="button" data-antwort="">Abbrechen</button>`, (dialog, beende) => {
  const formular = dialog.querySelector('form');
  const hindernis = dialog.querySelector('.hindernis');
  const liste = dialog.querySelector('#orte');
  let orte = [];
  let suche = 0; // Kommt eine alte Antwort nach einer neuen Suche an, zählt sie nicht.

  const zeichne = (neue, text = '') => {
    orte = neue;
    hindernis.textContent = text;
    liste.hidden = orte.length === 0;
    liste.innerHTML = orte.map(({ name, zusatz }, stelle) => `
      <li><button type="button" data-stelle="${stelle}">
        <span class="karte-uebungen"><span>${sicher(name)}</span><small class="leise">${sicher(zusatz)}</small></span>
        <span class="karte-dauer"><small>Wählen</small></span>
      </button></li>`).join('');
  };

  formular.addEventListener('input', () => { hindernis.textContent = ''; });
  formular.addEventListener('submit', async (ereignis) => {
    ereignis.preventDefault();
    suche += 1;
    const diese = suche;
    const feld = formular.elements.ort;
    const name = feld.value.trim();
    if (name.length < KUERZESTER_NAME) return zeichne([], 'Tippe mindestens zwei Buchstaben ein.');
    zeichne([], 'Suche läuft …');
    try {
      const gefundene = await sucheOrte(name);
      if (diese !== suche) return undefined;
      if (gefundene.length > 0) feld.blur(); // Die Tastatur würde die Treffer verdecken.
      return zeichne(gefundene, gefundene.length > 0 ? '' : 'Nichts gefunden. Prüfe die Schreibweise oder nimm den nächsten größeren Ort.');
    } catch {
      return diese === suche ? zeichne([], 'Die Suche hat nicht geklappt. Sie braucht Internet. Versuche es noch einmal.') : undefined;
    }
  });
  liste.addEventListener('click', ({ target }) => {
    const { stelle } = target.closest('[data-stelle]')?.dataset ?? {};
    if (stelle === undefined) return;
    const { name, breite, laenge } = orte[stelle];
    beende({ name, breite, laenge });
  });
}).then((antwort) => antwort || undefined);

// Es gibt schon Wetter von einem anderen Ort. Antwort: 'neue', 'alle' oder undefined
export const frageGeltung = (name) => frage(`
  ${titel(`Ab wann gilt ${sicher(name)}?`)}
  <p>Zu deinen Trainings gibt es schon Wetter vom bisherigen Ort.</p>
  <button class="knopf" type="button" data-antwort="neue">Nur für neue Trainings</button>
  <button class="knopf knopf-ruhig" type="button" data-antwort="alle">Für alle, auch bisherige</button>
  <button class="knopf knopf-ruhig" type="button" data-antwort="">Abbrechen</button>`).then((antwort) => antwort || undefined);
