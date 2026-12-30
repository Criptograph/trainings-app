// Auswahl von Design und Helligkeit, in den Einstellungen und mitten im Training.
import { alleDesigns, bild, helligkeiten, helligkeitsStand, waehleDesign } from './design.js';
import { frage } from './dialoge.js';
import { zeichneAuswahl } from './skala.js';

const zeichneDesigns = () => alleDesigns().map(({ id, name, aktiv }) => `
  <button class="knopf ${aktiv ? '' : 'knopf-ruhig'} knopf-design" type="button" data-design="${id}" aria-pressed="${aktiv}">
    ${name}${aktiv ? bild('symbolHaken') : ''}
  </button>`).join('');

function zeichneHelligkeit() {
  const { gewaehlt, name, immer } = helligkeitsStand();
  return immer
    ? `<p class="leise">„${name}“ ist immer ${immer}.</p>`
    : zeichneAuswahl({ name: 'helligkeit', frage: 'Helligkeit', optionen: helligkeiten, gewaehlt, aktion: 'helligkeit' });
}

export const zeichneDesignwahl = () => `<div class="designs">${zeichneDesigns()}</div>${zeichneHelligkeit()}`;

// Was angetippt wurde: { id } oder { helligkeit }, sonst undefined
export function liesDesignwahl(ziel) {
  const { design, aktion, wert } = ziel.closest('[data-design], [data-aktion="helligkeit"]')?.dataset ?? {};
  if (design) return { id: design };
  return aktion ? { helligkeit: wert } : undefined;
}

// Der Bildschirm muss danach seine Bilder neu zeichnen. Um die Navigation kümmert sich navigation.js.
export async function wechsleDesign({ id = alleDesigns().find(({ aktiv }) => aktiv).id, helligkeit }) {
  await waehleDesign(id, helligkeit);
  window.dispatchEvent(new Event('design-gewechselt'));
}

// Als Rückfrage über dem Bildschirm, damit der Timer sichtbar und hörbar weiterläuft. Antwort: true, wenn gewechselt wurde
export async function frageDesign() {
  const wahl = await frage(`
    <h2 id="frage-titel">Design wechseln</h2>
    <p>Dein Training läuft dabei weiter.</p>
    ${zeichneDesignwahl()}
    <button class="knopf knopf-ruhig" type="button" data-antwort="">Abbrechen</button>`, (dialog, beende) => {
    dialog.addEventListener('click', ({ target }) => {
      const angetippt = liesDesignwahl(target);
      if (angetippt) beende(angetippt);
    });
  });
  if (!wahl) return false;
  await wechsleDesign(wahl);
  return true;
}
