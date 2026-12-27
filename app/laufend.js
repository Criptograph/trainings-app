// Merkt sich das laufende Training auf dem Gerät. Schließt sich die App, geht es an derselben Stelle weiter.
// Es steht nicht im Export. Fertige Trainings werden erst ab Schritt 5 gespeichert.
import { zeigeMeldung } from './meldung.js';
import { liesEinstellung, setzeEinstellung } from './speicher.js';
import { schalteTonFrei } from './ton.js';
import { bildschirmAn } from './wach.js';

let geladen;
// Änderungen werden der Reihe nach gespeichert, auch bei schnellem Tippen.
let warteschlange = Promise.resolve();

// Solange ein Training läuft, bleiben Meldungen mit „spaeter“ verborgen.
const merkeAnzeige = (training) => document.body.classList.toggle('im-training', Boolean(training));

// Antwort: das laufende Training oder undefined
export function laufendesTraining() {
  geladen ??= liesEinstellung('training').then((training) => {
    merkeAnzeige(training);
    return training;
  }).catch((fehler) => {
    geladen = undefined;
    throw fehler;
  });
  return geladen;
}

// Ohne Angabe ist das Training vorbei.
export function merkeTraining(training) {
  geladen = Promise.resolve(training);
  merkeAnzeige(training);
  warteschlange = warteschlange.then(() => setzeEinstellung('training', training)).catch((fehler) => zeigeMeldung({
    id: 'training',
    text: `Der Timer konnte nicht gesichert werden (${fehler?.name}). Er läuft weiter, solange die App offen bleibt.`,
  }));
  return warteschlange;
}

// Ton und wacher Bildschirm. Muss direkt bei einem Tipp aufgerufen werden, sonst lehnt das iPhone ab.
// Antwort: true, wenn der Bildschirm an bleibt. Der Timer läuft auch ohne beides richtig.
export function machBereit() {
  try {
    schalteTonFrei('ambient');
  } catch { /* Ohne Ton bleiben rote Anzeige und Blinken. */ }
  return bildschirmAn().then(() => true, () => false);
}

export function starteTraining(training) {
  machBereit();
  merkeTraining(training);
  location.replace('#/training');
}
