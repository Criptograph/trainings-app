// „Neu anfangen“ in den Einstellungen: erst ein Export, dann die Rückfrage mit dem Wort NEU (Auftrag, Schritt A10).
import { frage } from './dialoge.js';
import { titel } from './eintragsfragen.js';
import { zeigeMeldung } from './meldung.js';
import { istBestaetigt } from './neuanfang.js';
import { leereAlles } from './speicher.js';
import { sendeExport } from './uebertragung.js';

const melde = (text) => zeigeMeldung({ id: 'uebertragung', text });

const frageExport = () => frage(`
  <h2 id="frage-titel">Neu anfangen?</h2>
  <p>Zuerst sendest du einen Export, zum Beispiel an dein anderes Gerät. Er ist dein Backup. Gelöscht wird dabei noch nichts.</p>
  <button class="knopf" type="button" data-antwort="ja">Export senden</button>
  <button class="knopf knopf-ruhig" type="button" data-antwort="">Abbrechen</button>`);

// Die Überschrift ist zuerst ausgewählt. Wäre es das Feld, ginge in Safari beim Antippen keine Tastatur mehr auf.
const frageNeu = () => frage(`
  ${titel('Wirklich alles löschen?')}
  <p>Dein Export ist fertig. Jetzt verschwinden von diesem Gerät dein Plan, alle Trainings, Tests, Maße und eigenen Einträge. Das lässt sich nicht rückgängig machen. Dein Design bleibt.</p>
  <p>Mach das auf iPhone und MacBook. Importierst du später einen alten Export, sind die Probetrainings wieder da.</p>
  <form>
    <label class="feld">Tippe zur Bestätigung NEU ein
      <input name="wort" type="text" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" required>
    </label>
    <button class="knopf" type="button" data-antwort="">Alles behalten</button>
    <button class="knopf knopf-ruhig" type="submit" disabled>Alles löschen</button>
  </form>`, (dialog, beende) => {
  const { wort } = dialog.querySelector('form').elements;
  wort.addEventListener('input', () => { dialog.querySelector('[type="submit"]').disabled = !istBestaetigt(wort.value); });
  dialog.querySelector('form').addEventListener('submit', (ereignis) => {
    ereignis.preventDefault();
    if (istBestaetigt(wort.value)) beende('ja');
  });
});

async function loesche() {
  if (await frageNeu() !== 'ja') return;
  try {
    await leereAlles();
  } catch (fehler) {
    melde(`Das Löschen hat nicht geklappt (${fehler?.name}). Es wurde nichts verändert.`);
    return;
  }
  // Der Startbildschirm bietet ohne Plan den Import an. Neu laden, damit auch im Arbeitsspeicher nichts übrig bleibt.
  location.replace('#/start');
  location.reload();
}

export async function fangeNeuAn() {
  if (await frageExport() === 'ja') await sendeExport({ danach: loesche });
}
