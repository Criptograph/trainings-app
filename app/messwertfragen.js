// Fenster zum Eintragen und Ändern der Messwerte. Gespeichert wird in messwerteintraege.js, geprüft in messwerte.js.
import { frage } from './dialoge.js';
import { knoepfe, pruefeBeimSpeichern, titel } from './eintragsfragen.js';
import { sicher } from './format.js';
import { liesZahl } from './messwerte.js';
import { waehle, zeichneSkala } from './skala.js';

const alsText = (wert) => (typeof wert === 'number' ? wert.toLocaleString('de-DE', { useGrouping: false }) : '');

// Je Art eines Feldes: wie es aussieht und wie die Antwort gelesen wird
const ARTEN = {
  zahl: {
    zeichne: ({ name, wert }) => `<input type="text" inputmode="decimal" name="${name}" value="${alsText(wert)}" maxlength="6" autocomplete="off" enterkeyhint="done">`,
    lies: liesZahl,
  },
  text: {
    zeichne: ({ name, wert = '' }) => `<input type="text" name="${name}" value="${sicher(wert)}" maxlength="60" autocomplete="off" enterkeyhint="done">`,
    lies: (text) => text.trim() || undefined,
  },
  notiz: { zeichne: ({ name, wert = '' }) => `<textarea name="${name}" rows="4" maxlength="500">${sicher(wert)}</textarea>`, lies: (text) => text.trim() || undefined },
  tag: { zeichne: ({ name, wert, heute }) => `<input type="date" name="${name}" value="${sicher(wert)}" max="${heute}">`, lies: (text) => text },
  uhrzeit: { zeichne: ({ name, wert = '' }) => `<input type="time" name="${name}" value="${sicher(wert)}">`, lies: (text) => text || undefined },
  wahl: {
    zeichne: ({ name, wert, werte }) => `<select name="${name}">${werte.map(([eigener, text]) =>
      `<option value="${sicher(eigener)}" ${eigener === (wert ?? '') ? 'selected' : ''}>${sicher(text)}</option>`).join('')}</select>`,
    lies: (text) => text || undefined,
  },
};

// felder: [{ art, name, titel, wert, … }], art 'skala' mit den Angaben aus skala.js
// loeschbar: true zeigt „Löschen“. speichern: anderer Name für „Speichern“. pruefe(angaben): was nicht stimmt, sonst leer
// Antwort: { name: wert, … }, 'loeschen' oder undefined
export async function frageMesswert({ ueberschrift, hinweise = [], felder, loeschbar, speichern, pruefe }) {
  const skalen = Object.fromEntries(felder.filter(({ art }) => art === 'skala').map(({ name, wert }) => [name, wert]));
  return await frage(`
    ${titel(sicher(ueberschrift))}
    ${hinweise.filter(Boolean).map((text) => `<p class="leise">${sicher(text)}</p>`).join('')}
    <form novalidate>
      ${felder.map(({ art, ...feld }) => (art === 'skala'
        ? zeichneSkala({ ...feld, gewaehlt: feld.wert })
        : `<label class="feld">${sicher(feld.titel)} ${ARTEN[art].zeichne(feld)}</label>`)).join('')}
      ${knoepfe(loeschbar, speichern)}
    </form>`, (dialog, beende) => {
    dialog.addEventListener('click', ({ target }) => {
      const knopf = target.closest('[data-aktion="skala"]');
      if (!knopf) return;
      const wert = waehle(knopf);
      skalen[knopf.dataset.name] = wert === undefined ? undefined : Number(wert);
      dialog.querySelector('.hindernis').textContent = '';
    });
    const lies = (eingaben) => ({
      ...Object.fromEntries(felder.filter(({ art }) => art !== 'skala').map(({ art, name }) => [name, ARTEN[art].lies(eingaben[name].value)])),
      ...skalen,
    });
    pruefeBeimSpeichern(dialog, beende, lies, pruefe);
  }) || undefined;
}
