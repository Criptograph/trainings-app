// Auswahlfeld „Zählt als“: eine Einheit aus dem Programm, freie Einheit oder Kurztraining.
import { ARTEN, nenneEinheit } from './bezeichnung.js';
import { sicher } from './format.js';

const wahl = (wert, name, gewaehlt) =>
  `<option value="${sicher(wert)}" ${wert === gewaehlt ? 'selected' : ''}>${sicher(name)}</option>`;

// methode: nur Einheiten mit dieser Methode, ohne Angabe alle
// gewaehlt: Kennung aus schluesselVon(). ausser: Kennung des Trainings, das gerade geändert wird
export function zeichneZuordnung({ bloecke }, { methode, gewaehlt, ausser }) {
  const gruppen = bloecke.map(({ nummer, name, plaetze }) => {
    const passende = plaetze.filter(({ einheit }) => !methode || einheit.methode === methode);
    if (passende.length === 0) return '';
    return `<optgroup label="Block ${sicher(nummer)}: ${sicher(name)}">${passende.map(({ schluessel, einheit, runde, training }) =>
      wahl(schluessel, `${nenneEinheit(einheit, runde)}${training && training.id !== ausser ? ', erledigt' : ''}`, gewaehlt)).join('')}</optgroup>`;
  }).join('');
  // Fehlt die gespeicherte Einheit im Plan, bleibt sie trotzdem auswählbar.
  const bekannt = gewaehlt in ARTEN || bloecke.some(({ plaetze }) => plaetze.some(({ schluessel }) => schluessel === gewaehlt));
  return `
    <select name="zuordnung">
      ${bekannt ? '' : wahl(gewaehlt, 'Programmeinheit', gewaehlt)}
      ${gruppen}
      <optgroup label="Außerhalb des Programms">${Object.entries(ARTEN).map(([art, name]) => wahl(art, name, gewaehlt)).join('')}</optgroup>
    </select>`;
}

// Antwort: Angaben für ordneZu() und beginneNachtrag() in korrektur.js
export function liesZuordnung({ bloecke }, wert) {
  if (wert in ARTEN) return { art: wert };
  const platz = bloecke.flatMap(({ plaetze }) => plaetze).find(({ schluessel }) => schluessel === wert);
  return platz && {
    art: 'programm',
    einheitId: platz.einheit.id,
    runde: platz.runde > 1 ? platz.runde : undefined,
    methode: platz.einheit.methode,
    gruppen: platz.einheit.gruppen,
  };
}
