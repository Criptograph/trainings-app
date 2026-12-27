// Kurze Meldungen am unteren Rand. Jede hat eine Kennung, damit dieselbe nie doppelt erscheint.
import { bild } from './design.js';

const finde = (id) => document.querySelector(`#meldungen [data-id="${id}"]`);

export const schliesseMeldung = (id) => finde(id)?.remove();

// knopf und aktion sind freiwillig, ruhig: true macht den Knopf unauffällig. beimSchliessen wird nur beim Tipp auf das Kreuz aufgerufen.
// spaeter: true verbirgt die Meldung, solange ein Training läuft.
export function zeigeMeldung({ id, text, knopf, aktion, ruhig, spaeter, beimSchliessen }) {
  schliesseMeldung(id);

  const meldung = document.createElement('div');
  meldung.className = 'meldung';
  meldung.classList.toggle('meldung-spaeter', Boolean(spaeter));
  meldung.dataset.id = id;
  meldung.innerHTML = `
    <p></p>
    <button class="meldung-zu" type="button" aria-label="Meldung schließen">${bild('symbolSchliessen')}</button>
    ${knopf ? `<button class="knopf ${ruhig ? 'knopf-ruhig' : ''}" type="button"></button>` : ''}`;
  meldung.querySelector('p').textContent = text;
  meldung.querySelector('.meldung-zu').addEventListener('click', () => {
    meldung.remove();
    beimSchliessen?.();
  });
  if (knopf) {
    meldung.querySelector('.knopf').textContent = knopf;
    meldung.querySelector('.knopf').addEventListener('click', aktion);
  }
  document.getElementById('meldungen').append(meldung);
}
