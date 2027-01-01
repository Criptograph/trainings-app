// Ansichten nebeneinander, zwischen denen der Nutzer wischt. Die Punkte darunter zeigen, welche dran ist, und lassen sich antippen.
import { sicher } from './format.js';

export const zeichneSeiten = (ansichten) => `
  <div class="seiten">${ansichten.map(({ id, name }) => `<div class="seite" data-seite="${id}" role="group" aria-label="${sicher(name)}"></div>`).join('')}</div>
  <div class="punkte">${ansichten.map(({ id, name }) => `<button type="button" data-punkt="${id}" aria-label="${sicher(name)}"></button>`).join('')}</div>`;

// ort: das Element, in dem zeichneSeiten() steht. gewaehlt: Kennung der ersten Ansicht
// beiWechsel(id): wird gerufen, wenn eine andere Ansicht zu sehen ist.
// Antwort: { seite(id), gehZu(id) }
export function belebeSeiten(ort, { gewaehlt, beiWechsel }) {
  const reihe = ort.querySelector('.seiten');
  const punkte = [...ort.querySelectorAll('[data-punkt]')];
  const namen = punkte.map(({ dataset }) => dataset.punkt);
  let jetzt = Math.max(0, namen.indexOf(gewaehlt));

  const markiere = () => punkte.forEach((punkt, stelle) => punkt.setAttribute('aria-pressed', String(stelle === jetzt)));
  const rolle = (stelle, sanft) => reihe.scrollTo({
    left: stelle * reihe.clientWidth,
    behavior: sanft && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant',
  });
  const gehZu = (id, sanft = true) => { if (namen.includes(id)) rolle(namen.indexOf(id), sanft); };

  reihe.addEventListener('scroll', () => {
    if (!reihe.clientWidth || breite !== reihe.clientWidth) return; // Das Fenster ändert gerade seine Größe.
    const stelle = Math.min(namen.length - 1, Math.max(0, Math.round(reihe.scrollLeft / reihe.clientWidth)));
    if (stelle === jetzt) return;
    jetzt = stelle;
    markiere();
    beiWechsel(namen[jetzt]);
  }, { passive: true });
  ort.querySelector('.punkte').addEventListener('click', ({ target }) => gehZu(target.closest('[data-punkt]')?.dataset.punkt));

  // Ändert sich die Breite, bleibt dieselbe Ansicht stehen.
  let breite;
  new ResizeObserver(() => {
    if (breite === reihe.clientWidth) return;
    breite = reihe.clientWidth;
    rolle(jetzt, false);
  }).observe(reihe);
  markiere();
  return { seite: (id) => reihe.querySelector(`[data-seite="${id}"]`), gehZu };
}
