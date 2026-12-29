// Auswahlfeld „Zählt als“: eine Einheit aus dem Programm, freie Einheit oder Kurztraining.
// programm: siehe berechneProgramm() in zyklus.js
import { ARTEN, mitZyklus, nenneEinheit } from './bezeichnung.js';
import { sicher } from './format.js';

const wahl = (wert, name, gewaehlt) =>
  `<option value="${sicher(wert)}" ${wert === gewaehlt ? 'selected' : ''}>${sicher(name)}</option>`;

const plaetzeAus = ({ bloecke }) => bloecke.flatMap(({ plaetze }) => plaetze);

// schluessel: Kennung aus schluesselVon(). Antwort: der Platz im Programm, egal in welchem Zyklus, oder undefined
export const findePlatz = ({ zyklen }, schluessel) =>
  zyklen.flatMap(plaetzeAus).find((platz) => platz.schluessel === schluessel);

// methode: nur Einheiten mit dieser Methode, ohne Angabe alle
// gewaehlt: Kennung aus schluesselVon(). ausser: Kennung des Trainings, das gerade geändert wird
export function zeichneZuordnung(programm, { methode, gewaehlt, ausser }) {
  const { zyklen } = programm;
  // Ältere Zyklen würden die Liste nur lang machen. Der eigene bleibt immer dabei.
  const waehlbare = zyklen.filter((zyklus, stelle) =>
    stelle >= zyklen.length - 2 || plaetzeAus(zyklus).some(({ schluessel }) => schluessel === gewaehlt)).reverse();
  const gruppen = waehlbare.flatMap(({ zyklus, bloecke }) => bloecke.map(({ nummer, name, plaetze }) => {
    const passende = plaetze.filter(({ einheit }) => !methode || einheit.methode === methode);
    if (passende.length === 0) return '';
    const titel = `${zyklen.length > 1 ? `Zyklus ${zyklus}, ` : ''}Block ${nummer}: ${name}`;
    return `<optgroup label="${sicher(titel)}">${passende.map(({ schluessel, einheit, runde, training }) =>
      wahl(schluessel, `${mitZyklus(nenneEinheit(einheit, runde), zyklus)}${training && training.id !== ausser ? ', erledigt' : ''}`, gewaehlt)).join('')}</optgroup>`;
  })).join('');
  // Fehlt die gespeicherte Einheit im Plan, bleibt sie trotzdem auswählbar.
  const bekannt = gewaehlt in ARTEN || findePlatz(programm, gewaehlt);
  return `
    <select name="zuordnung">
      ${bekannt ? '' : wahl(gewaehlt, 'Programmeinheit', gewaehlt)}
      ${gruppen}
      <optgroup label="Außerhalb des Programms">${Object.entries(ARTEN).map(([art, name]) => wahl(art, name, gewaehlt)).join('')}</optgroup>
    </select>`;
}

// Antwort: Angaben für ordneZu() und beginneNachtrag() in korrektur.js
export function liesZuordnung(programm, wert) {
  if (wert in ARTEN) return { art: wert };
  const platz = findePlatz(programm, wert);
  return platz && {
    art: 'programm',
    einheitId: platz.einheit.id,
    zyklus: platz.einheit.zyklus,
    runde: platz.runde > 1 ? platz.runde : undefined,
    methode: platz.einheit.methode,
    gruppen: platz.einheit.gruppen,
  };
}
