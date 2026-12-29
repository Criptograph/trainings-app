// Eine Frage mit einer Reihe von Knöpfen: ein Tipp genügt, ein zweiter auf denselben Knopf nimmt die Antwort zurück.
import { sicher } from './format.js';

const SPALTEN = 6; // Mehr passen auf dem iPhone nicht nebeneinander, ohne zu klein zum Treffen zu werden.

// optionen: [[wert, Beschriftung], …]. gewaehlt: Wert der Antwort oder undefined. angaben: weitere data-Angaben für jeden Knopf
export function zeichneAuswahl({ name, frage, optionen, gewaehlt, enden, aktion = 'skala', angaben = '' }) {
  const spalten = optionen.length > SPALTEN + 1 ? SPALTEN : optionen.length;
  return `
    <div class="skala" role="group" aria-label="${sicher(frage)}" data-name="${name}">
      <p class="skala-frage"><span>${sicher(frage)}</span>${enden ? `<small class="leise">${optionen[0][0]} = ${sicher(enden[0])}, ${optionen.at(-1)[0]} = ${sicher(enden[1])}</small>` : ''}</p>
      <div class="skala-werte" style="--spalten: ${spalten}">
        ${optionen.map(([wert, text]) => `
          <button type="button" id="${name}-${wert}" data-aktion="${aktion}" data-name="${name}" data-wert="${wert}" ${angaben} aria-pressed="${wert === gewaehlt}">${sicher(text)}</button>`).join('')}
      </div>
    </div>`;
}

// skala: { frage, von, bis, enden }
export const zeichneSkala = ({ von, bis, ...skala }) => zeichneAuswahl({
  ...skala, optionen: Array.from({ length: bis - von + 1 }, (_, stelle) => [von + stelle, String(von + stelle)]),
});

// Antwort: der gewählte Wert als Text oder undefined, wenn der Nutzer seine Antwort zurücknimmt
export function waehle(knopf) {
  const war = knopf.getAttribute('aria-pressed') === 'true';
  for (const anderer of knopf.parentElement.children) anderer.setAttribute('aria-pressed', String(anderer === knopf && !war));
  return war ? undefined : knopf.dataset.wert;
}
