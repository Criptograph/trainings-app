// Streak, Woche und Superwoche als HTML, für Startbildschirm, Verlauf, Statistik und Zusammenfassung.
import { bild } from './design.js';
import { alsDatum, sicher } from './format.js';
import { offeneKrankheit } from './zeitraum.js';
import { zaehltVoll } from './streak.js';
import { wocheMit } from './wochen.js';
import { beschreibeNachTraining, beschreibeStand } from './wochentext.js';

// Gold heißt „Superwoche“ und kommt sonst nirgends vor. Stern und Wort sagen es auch ohne Farbe.
export const SUPERWOCHE = (zahl = 1) =>
  `<span class="superwoche">${bild('symbolSuperwoche')} ${zahl === 1 ? 'Superwoche' : 'Superwochen'}</span>`;

// Für den Startbildschirm. stand: Ergebnis von ladeWochen()
export function zeichneStand({ wochen, streak, zeitraeume, heute }) {
  const woche = wochen.at(-1);
  const krankheit = offeneKrankheit(zeitraeume);
  const imUrlaub = zaehltVoll({ art: 'kurz', datum: heute }, zeitraeume);
  return `
    <dl class="zaehler">
      <div><dt>Streak</dt><dd>${streak}</dd></div>
      <div><dt>Woche</dt><dd>${woche.fuerStreak} / ${woche.ziel}</dd></div>
    </dl>
    ${woche.superwoche ? `<p class="zaehler-super">${SUPERWOCHE()}</p>` : ''}
    <p class="leise">${beschreibeStand(woche, imUrlaub)}</p>
    ${krankheit ? `
      <p class="leise">Krank eingetragen seit ${sicher(alsDatum(krankheit.beginn))}</p>
      <button class="knopf knopf-ruhig" type="button" data-aktion="gesund">Wieder gesund?</button>` : ''}`;
}

// Für die Zusammenfassung. eintrag: das Training, das gleich gespeichert wird
export function zeichneNachTraining(stand, eintrag) {
  const woche = wocheMit(stand, eintrag.datum, { trainings: [eintrag] });
  if (!woche) return '';
  const alsBonus = !zaehltVoll(eintrag, stand.zeitraeume) && !woche.rueckkehr;
  return `
    <p>${beschreibeNachTraining(woche)}</p>
    ${woche.superwoche ? `<p>${SUPERWOCHE()}</p>` : ''}
    ${alsBonus ? '<p class="leise">Im Alltag zählt ein Kurztraining als Bonus, nicht für den Streak.</p>' : ''}`;
}
