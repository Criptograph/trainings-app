// Felder für Datum und Uhrzeit, gleich beim Nachtragen und beim Ändern.
import { alsTag } from './format.js';
import { istTag } from './zeitraum.js';

const zahl = (wert) => String(wert).padStart(2, '0');
const alsFeldZeit = (ms) => `${zahl(new Date(ms).getHours())}:${zahl(new Date(ms).getMinutes())}`;

export const zeichneZeitfelder = (beginn) => `
  <label class="feld">Datum <input type="date" name="datum" value="${alsTag(beginn)}" max="${alsTag(Date.now())}" required></label>
  <label class="feld">Beginn <input type="time" name="uhrzeit" value="${alsFeldZeit(beginn)}" required></label>`;

// Antwort: Millisekunden oder undefined, wenn ein Feld leer oder das Jahr vertippt ist
export function liesZeitfelder(ort) {
  const datum = ort.querySelector('[name="datum"]').value;
  const uhrzeit = ort.querySelector('[name="uhrzeit"]').value;
  const beginn = istTag(datum) && uhrzeit ? new Date(`${datum}T${uhrzeit}`).getTime() : NaN;
  return Number.isNaN(beginn) ? undefined : beginn;
}
