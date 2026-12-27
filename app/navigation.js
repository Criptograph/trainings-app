// Wechselt zwischen den Bildschirmen. Die Adresse steht hinter dem #, z. B. „#/plan“.
import { bild } from './design.js';
import * as start from './bildschirme/start.js';
import * as plan from './bildschirme/plan.js';
import * as verlauf from './bildschirme/verlauf.js';
import * as statistik from './bildschirme/statistik.js';
import * as einstellungen from './bildschirme/einstellungen.js';
import * as geraetetest from './bildschirme/geraetetest.js';
import * as vorschau from './bildschirme/vorschau.js';
import * as training from './bildschirme/training.js';
import * as schnelltest from './bildschirme/schnelltest.js';

// Jeder Bildschirm hat eine Funktion zeige(ort).
// Sie darf eine Funktion zurückgeben, die beim Verlassen aufräumt.
const bildschirme = { start, plan, verlauf, statistik, einstellungen, geraetetest, vorschau, training, schnelltest };

const reiter = [
  { id: 'start', name: 'Start', symbol: 'symbolStart' },
  { id: 'plan', name: 'Plan', symbol: 'symbolPlan' },
  { id: 'verlauf', name: 'Verlauf', symbol: 'symbolVerlauf' },
  { id: 'statistik', name: 'Statistik', symbol: 'symbolStatistik' },
];

let aufraeumen;

function aktuelleId() {
  const id = location.hash.replace('#/', '');
  return Object.hasOwn(bildschirme, id) ? id : 'start';
}

function zeigeBildschirm() {
  const id = aktuelleId();
  const inhalt = document.getElementById('inhalt');

  aufraeumen?.();
  inhalt.replaceChildren();
  document.body.dataset.bildschirm = id; // Während des Trainings ist die Navigation ausgeblendet.
  aufraeumen = bildschirme[id].zeige(inhalt);

  document.querySelectorAll('#navigation a').forEach((link) => {
    if (link.dataset.id === id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

export function starteNavigation() {
  document.getElementById('navigation').innerHTML = reiter
    .map(({ id, name, symbol }) => `<a href="#/${id}" data-id="${id}">${bild(symbol)}<span>${name}</span></a>`)
    .join('');
  window.addEventListener('hashchange', () => {
    zeigeBildschirm();
    window.scrollTo(0, 0);
    document.getElementById('inhalt').focus({ preventScroll: true });
  });
  // Nach einem Import zeigt der offene Bildschirm sofort den neuen Stand.
  window.addEventListener('daten-geaendert', zeigeBildschirm);
  zeigeBildschirm();
}
