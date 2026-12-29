// Merkt sich das laufende Training auf dem Gerät. Schließt sich die App, geht es an derselben Stelle weiter.
// Es steht nicht im Export. Erst schliesseTrainingAb() macht daraus ein gespeichertes Training.
import { baueHistorie } from './auswertung.js';
import { ergaenzeBegleitdaten } from './begleitdaten.js';
import { entwuerfe } from './entwurf.js';
import { schluesselVon } from './fortschritt.js';
import { schliesseMeldung, zeigeMeldung } from './meldung.js';
import { alle, liesEinstellung, setzeEinstellung, speichereZusammen } from './speicher.js';
import { schalteTonFrei } from './ton.js';
import { alsEintraege, ergaenzeAltes } from './training.js';
import { bildschirmAn } from './wach.js';
import { holeWetter } from './wetterabruf.js';

let geladen;
// Änderungen werden der Reihe nach gespeichert, auch bei schnellem Tippen.
let warteschlange = Promise.resolve();

// Solange ein Training läuft, bleiben Meldungen mit „spaeter“ verborgen.
const merkeAnzeige = (training) => document.body.classList.toggle('im-training', Boolean(training));

// Antwort: das laufende Training oder undefined
export function laufendesTraining() {
  geladen ??= liesEinstellung('training').then((training) => {
    merkeAnzeige(training);
    return training && ergaenzeAltes(training);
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
    text: `Dein Training konnte nicht gesichert werden (${fehler?.name}). Es läuft weiter, solange die App offen bleibt.`,
  }));
  return warteschlange;
}

// Speichert das fertige Training. Im selben Vorgang enden das laufende Training und der Entwurf aus der Vorschau.
// So kann es weder verloren gehen noch doppelt entstehen, auch wenn sich die App genau dabei schließt.
// weitere: Einträge, die dazugehören, zum Beispiel eine Änderung am persönlichen Plan
export async function schliesseTrainingAb(training, weitere = []) {
  if (training.teiler) throw new Error('Der Schnelltest wird nie gespeichert.');
  await warteschlange;
  const { eintrag, saetze } = alsEintraege(await ergaenzeBegleitdaten(training));
  await speichereZusammen(
    [['trainings', eintrag], ...saetze.map((satz) => ['saetze', satz]), ...weitere],
    { training: undefined, [entwuerfe.name]: await entwuerfe.ohne(schluesselVon(training)) },
  );
  geladen = Promise.resolve();
  merkeAnzeige();
  holeWetter(); // Läuft nebenher und stört nie, auch ohne Internet.
}

// Alle gespeicherten Trainings mit ihren Sätzen, das neueste zuerst
export async function ladeHistorie() {
  const [trainings, saetze] = await Promise.all([alle('trainings'), alle('saetze')]);
  return baueHistorie(trainings, saetze);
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
  schliesseMeldung('training-ende'); // Ihr „Rückgängig“ würde das neue Training ersetzen.
  merkeTraining(training);
  location.replace('#/training');
}
