// Alle Übungen und Varianten, einmal geladen, zum Nachschlagen und Anzeigen.
import { sicher } from './format.js';
import { alle } from './speicher.js';
import { variantenName } from './uebungen.js';

const nachId = (eintraege) => new Map(eintraege.map((eintrag) => [eintrag.id, eintrag]));

export async function ladeKatalog() {
  const [uebungen, varianten] = await Promise.all([alle('uebungen'), alle('varianten')]);
  const uebungNachId = nachId(uebungen);
  const varianteNachId = nachId(varianten);
  const uebungVon = (varianteId) => uebungNachId.get(varianteNachId.get(varianteId)?.uebungId);

  const nameVon = (varianteId) => {
    const uebung = uebungVon(varianteId);
    return uebung ? variantenName(uebung, varianteNachId.get(varianteId)) : 'Unbekannte Übung';
  };

  return {
    uebungen,
    varianten,
    nameVon,
    bereichVon: (varianteId) => uebungVon(varianteId)?.bereich,
    // „Drücken/Ziehen“ wird zu ['Drücken', 'Ziehen'], „Gemischt“ zu []
    bereicheAus: (text) => text.split('/').filter((name) => uebungen.some(({ bereich }) => bereich === name)),
    istEinseitig: (varianteId) => Boolean(uebungVon(varianteId)?.einseitig),
    // Übung einer Einheit als HTML, mit Zahl (Zirkel) und Hinweis
    alsHtml: ({ varianteId, wiederholungen, hinweis }) => [
      wiederholungen && `${sicher(wiederholungen)} ×`,
      sicher(nameVon(varianteId)),
      hinweis && `<span class="leise">(${sicher(hinweis)})</span>`,
    ].filter(Boolean).join(' '),
  };
}
