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
import * as studie from './bildschirme/studie.js';
import * as sicherheit from './bildschirme/sicherheit.js';
import * as testaufbau from './bildschirme/testaufbau.js';
import * as testvorbereitung from './bildschirme/testvorbereitung.js';
import * as testlauf from './bildschirme/testlauf.js';
import * as testtermin from './bildschirme/testtermin.js';
import * as kernwert from './bildschirme/kernwert.js';
import * as vorhersage from './bildschirme/vorhersage.js';
import * as vorhersageeintrag from './bildschirme/vorhersageeintrag.js';
import * as wetter from './bildschirme/wetter.js';
import * as trainingsstatistik from './bildschirme/trainingsstatistik.js';
import * as uebungsstatistik from './bildschirme/uebungsstatistik.js';
import * as tagesform from './bildschirme/tagesform.js';
import * as langzeit from './bildschirme/langzeit.js';
import * as rueckblick from './bildschirme/rueckblick.js';
import * as funfacts from './bildschirme/funfacts.js';

// Jeder Bildschirm hat eine Funktion zeige(ort, angabe). angabe ist der Teil der Adresse hinter dem Namen, sonst leer.
// Sie darf eine Funktion zurückgeben, die beim Verlassen aufräumt.
const bildschirme = {
  start, plan, verlauf, statistik, einstellungen, geraetetest, vorschau, training, schnelltest,
  anderes, planeinheit, nachtragen, bearbeiten, eintragen, bildvorschau, uebung, test, testeintrag, koerper,
  studie, sicherheit, testaufbau, testvorbereitung, testlauf, testtermin,
  kernwert, vorhersage, vorhersageeintrag, wetter, trainingsstatistik, uebungsstatistik,
  tagesform, langzeit, rueckblick, funfacts,
};

const reiter = [
  { id: 'start', name: 'Start', symbol: 'symbolStart' },
  { id: 'plan', name: 'Plan', symbol: 'symbolPlan' },
  { id: 'verlauf', name: 'Verlauf', symbol: 'symbolVerlauf' },
  { id: 'statistik', name: 'Statistik', symbol: 'symbolStatistik' },
  { id: 'studie', name: 'Studie', symbol: 'symbolStudie' },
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
  rueckeHuegel();
}

// Der Hügel der Leiste steht unter dem gewählten Reiter. Ohne gewählten Reiter bleibt er, wo er war, und sinkt ein.
function rueckeHuegel() {
  const gewaehlter = document.querySelector('#navigation [aria-current]');
  if (!gewaehlter?.offsetWidth) return; // Im Training ist die Navigation ausgeblendet.
  document.querySelector('.leiste-form').style.setProperty('--hier', `${gewaehlter.offsetLeft + gewaehlter.offsetWidth / 2}px`);
}

const LEISTE = '<span class="leiste-form" aria-hidden="true"><svg viewBox="0 0 220 32"><path d="M0 26C52 26 58 0 110 0S168 26 220 26V32H0z"/></svg></span>';

function zeichneReiter() {
  document.getElementById('navigation').innerHTML = LEISTE + reiter
    .map(({ id, name, symbol }) => `<a href="#/${id}" data-id="${id}">${bild(symbol)}<span>${name}</span></a>`)
    .join('') + bild('leistenlicht');
  markiereReiter(liesAdresse().id);
}

function zeigeBildschirm() {
  const { id, angabe } = liesAdresse();
  const inhalt = document.getElementById('inhalt');

  aufraeumen?.();
  inhalt.replaceChildren();
  document.body.dataset.bildschirm = id; // Während eines Trainings oder Tests ist die Navigation ausgeblendet.
  aufraeumen = bildschirme[id].zeige(inhalt, angabe);
  markiereReiter(id);
}

export function starteNavigation() {
  zeichneReiter();
  new ResizeObserver(rueckeHuegel).observe(document.getElementById('navigation'));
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
