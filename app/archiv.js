// Gespeicherte Trainings laden, ändern, löschen und zurückholen. Die Regeln stehen in korrektur.js.
import { bearbeitungen } from './entwurf.js';
import { markiereGeloescht, unterschiede } from './korrektur.js';
import { alle, speichereZusammen } from './speicher.js';

// Antwort: { eintrag, saetze } oder undefined
export async function ladeTraining(id) {
  const [trainings, saetze] = await Promise.all([alle('trainings'), alle('saetze')]);
  const eintrag = trainings.find((training) => training.id === id);
  return eintrag && { eintrag, saetze: saetze.filter(({ trainingId }) => trainingId === id) };
}

// Schreibt nur, was sich geändert hat. Im selben Vorgang endet die Bearbeitung.
export async function speichereBearbeitung(training) {
  const aenderungen = unterschiede(training, await ladeTraining(training.id));
  if (aenderungen.length === 0) await bearbeitungen.merke(training.id, undefined);
  else await speichereZusammen(aenderungen, { [bearbeitungen.name]: await bearbeitungen.ohne(training.id) });
}

// Antwort: Funktion, die das Löschen rückgängig macht
export async function loescheTraining(id) {
  const gespeichert = await ladeTraining(id);
  await speichereZusammen(markiereGeloescht(gespeichert, true), { [bearbeitungen.name]: await bearbeitungen.ohne(id) });
  return () => speichereZusammen(markiereGeloescht(gespeichert, false));
}
