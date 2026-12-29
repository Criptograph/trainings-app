// Wechselt zwischen den Bildschirmen. Die Adresse steht hinter dem #, z. B. „#/plan“ oder „#/bearbeiten/abc“.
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
import * as anderes from './bildschirme/anderes.js';
import * as planeinheit from './bildschirme/planeinheit.js';
import * as nachtragen from './bildschirme/nachtragen.js';
import * as bearbeiten from './bildschirme/bearbeiten.js';
import * as eintragen from './bildschirme/eintragen.js';
import * as bildvorschau from './bildschirme/bildvorschau.js';
import * as uebung from './bildschirme/uebung.js';
import * as test from './bildschirme/test.js';
import * as testeintrag from './bildschirme/testeintrag.js';
import * as koerper from './bildschirme/koerper.js';

// Jeder Bildschirm hat eine Funktion zeige(ort, angabe). angabe ist der Teil der Adresse hinter dem Namen, sonst leer.
// Sie darf eine Funktion zurückgeben, die beim Verlassen aufräumt.
const bildschirme = {
  start, plan, verlauf, statistik, einstellungen, geraetetest, vorschau, training, schnelltest,
  anderes, planeinheit, nachtragen, bearbeiten, eintragen, bildvorschau, uebung, test, testeintrag, koerper,
};

const reiter = [
  { id: 'start', name: 'Start', symbol: 'symbolStart' },
  { id: 'plan', name: 'Plan', symbol: 'symbolPlan' },
  { id: 'verlauf', name: 'Verlauf', symbol: 'symbolVerlauf' },
  { id: 'statistik', name: 'Statistik', symbol: 'symbolStatistik' },
];

let aufraeumen;

function liesAdresse() {
  const [, id, angabe = ''] = location.hash.match(/^#\/([^/]*)\/?(.*)$/) ?? [];
  return Object.hasOwn(bildschirme, id ?? '') ? { id, angabe: decodeURIComponent(angabe) } : { id: 'start', angabe: '' };
}

function markiereReiter(id) {
  document.querySelectorAll('#navigation a').forEach((link) => {
    if (link.dataset.id === id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

function zeichneReiter() {
  document.getElementById('navigation').innerHTML = reiter
    .map(({ id, name, symbol }) => `<a href="#/${id}" data-id="${id}">${bild(symbol)}<span>${name}</span></a>`)
    .join('');
  markiereReiter(liesAdresse().id);
}

function zeigeBildschirm() {
  const { id, angabe } = liesAdresse();
  const inhalt = document.getElementById('inhalt');

  aufraeumen?.();
  inhalt.replaceChildren();
  document.body.dataset.bildschirm = id; // Während des Trainings ist die Navigation ausgeblendet.
  aufraeumen = bildschirme[id].zeige(inhalt, angabe);
  markiereReiter(id);
}

export function starteNavigation() {
  zeichneReiter();
  window.addEventListener('design-gewechselt', zeichneReiter);
  window.addEventListener('hashchange', () => {
    zeigeBildschirm();
    window.scrollTo(0, 0);
    document.getElementById('inhalt').focus({ preventScroll: true });
  });
  // Nach einem Import zeigt der offene Bildschirm sofort den neuen Stand.
  window.addEventListener('daten-geaendert', zeigeBildschirm);
  zeigeBildschirm();
}
