// Fenster „Schmerz notieren“ (Auftrag, Schritt A2)
import { SCHMERZ_SKALA, SCHMERZSTELLEN } from './angaben.js';
import { frage } from './dialoge.js';
import { knoepfe, pruefeBeimSpeichern, titel } from './eintragsfragen.js';
import { sicher } from './format.js';
import { waehle, zeichneSkala } from './skala.js';

// schmerz: { stelle, staerke } oder undefined. Antwort: dasselbe, 'loeschen' oder undefined, wenn alles beim Alten bleibt
export async function frageSchmerz(schmerz) {
  let staerke = schmerz?.staerke;
  const eigene = schmerz && !SCHMERZSTELLEN.includes(schmerz.stelle);
  const option = (wert, name, gewaehlt) => `<option value="${sicher(wert)}" ${gewaehlt ? 'selected' : ''}>${sicher(name)}</option>`;
  return await frage(`
    ${titel(schmerz ? 'Schmerz ändern' : 'Schmerz notieren')}
    <form novalidate>
      <label class="feld">Wo? <select name="stelle">
        ${option('', 'Bitte wählen', !schmerz)}
        ${SCHMERZSTELLEN.map((stelle) => option(stelle, stelle, stelle === schmerz?.stelle)).join('')}
        ${option('andere', 'Andere Stelle', eigene)}
      </select></label>
      <label class="feld" id="andere">Andere Stelle <input type="text" name="andere" value="${eigene ? sicher(schmerz.stelle) : ''}" maxlength="40" autocomplete="off" enterkeyhint="done"></label>
      ${zeichneSkala({ name: 'staerke', ...SCHMERZ_SKALA, gewaehlt: staerke })}
      ${knoepfe(schmerz)}
    </form>`, (dialog, beende) => {
    const felder = dialog.querySelector('form').elements;
    const zeigeFeld = () => { dialog.querySelector('#andere').hidden = felder.stelle.value !== 'andere'; };
    felder.stelle.addEventListener('change', zeigeFeld);
    zeigeFeld();
    dialog.addEventListener('click', ({ target }) => {
      const knopf = target.closest('[data-aktion="skala"]');
      if (!knopf) return;
      const wert = waehle(knopf);
      staerke = wert === undefined ? undefined : Number(wert);
      dialog.querySelector('.hindernis').textContent = '';
    });
    pruefeBeimSpeichern(dialog, beende,
      () => ({ stelle: felder.stelle.value === 'andere' ? felder.andere.value.trim() : felder.stelle.value, staerke }),
      (angaben) => (!angaben.stelle ? 'Wähle, wo es wehtut.' : angaben.staerke === undefined ? 'Wähle, wie stark es ist.' : ''));
  }) || undefined;
}
