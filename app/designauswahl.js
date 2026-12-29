// Auswahl des Designs, in den Einstellungen und mitten im Training.
import { alleDesigns, bild, waehleDesign } from './design.js';
import { frage } from './dialoge.js';

export const zeichneDesigns = () => alleDesigns().map(({ id, name, aktiv }) => `
  <button class="knopf ${aktiv ? '' : 'knopf-ruhig'} knopf-design" type="button" data-design="${id}" aria-pressed="${aktiv}">
    ${name}${aktiv ? bild('symbolHaken') : ''}
  </button>`).join('');

// Der Bildschirm muss danach seine Bilder neu zeichnen. Um die Navigation kümmert sich navigation.js.
export async function wechsleDesign(id) {
  await waehleDesign(id);
  window.dispatchEvent(new Event('design-gewechselt'));
}

// Als Rückfrage über dem Bildschirm, damit der Timer sichtbar und hörbar weiterläuft. Antwort: true, wenn gewechselt wurde
export async function frageDesign() {
  const id = await frage(`
    <h2 id="frage-titel">Design wechseln</h2>
    <p>Dein Training läuft dabei weiter.</p>
    <div class="designs">${zeichneDesigns()}</div>
    <button class="knopf knopf-ruhig" type="button" data-antwort="">Abbrechen</button>`, (dialog, beende) => {
    dialog.querySelectorAll('[data-design]').forEach((knopf) =>
      knopf.addEventListener('click', () => beende(knopf.dataset.design)));
  });
  if (!id) return false;
  await wechsleDesign(id);
  return true;
}
