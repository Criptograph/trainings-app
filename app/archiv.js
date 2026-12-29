// Gespeicherte Trainings laden, ändern, löschen und zurückholen. Die Regeln stehen in korrektur.js.
import { ergaenzeBegleitdaten } from './begleitdaten.js';
import { bearbeitungen } from './entwurf.js';
import { baueEintraege, markiereGeloescht, unterschiede } from './korrektur.js';
import { gleicheLevelupsAb } from './levelup.js';
import { alle, speichereZusammen } from './speicher.js';
import { holeWetter } from './wetterabruf.js';

// Antwort: { eintrag, saetze, levelups } oder undefined
export async function ladeTraining(id) {
  const [trainings, ...teile] = await Promise.all([alle('trainings'), alle('saetze'), alle('levelups')]);
  const eintrag = trainings.find((training) => training.id === id);
  const [saetze, levelups] = teile.map((eintraege) => eintraege.filter(({ trainingId }) => trainingId === id));
  return eintrag && { eintrag, saetze, levelups };
}

// Level-ups gehören zu ihrem Training. Fehlt es, zum Beispiel nach einem Import, zählen sie nicht.
export async function ladeLevelups() {
  const [levelups, trainings] = await Promise.all([alle('levelups'), alle('trainings')]);
  const vorhandene = new Set(trainings.map(({ id }) => id));
  return levelups.filter(({ trainingId }) => vorhandene.has(trainingId));
}

// Schreibt nur, was sich geändert hat. Im selben Vorgang endet die Bearbeitung.
// neueLevelups: was der Nutzer eben als schwerer bestätigt hat
export async function speichereBearbeitung(bearbeitetes, neueLevelups = []) {
  const bisher = await ladeTraining(bearbeitetes.id);
  const training = bisher ? bearbeitetes : await ergaenzeBegleitdaten(bearbeitetes);
  const aenderungen = [
    ...unterschiede(training, bisher),
    ...gleicheLevelupsAb(baueEintraege(training).eintrag, bisher?.levelups ?? []),
    ...neueLevelups.map((levelup) => ['levelups', levelup]),
  ];
  if (aenderungen.length === 0) await bearbeitungen.merke(training.id, undefined);
  else await speichereZusammen(aenderungen, { [bearbeitungen.name]: await bearbeitungen.ohne(training.id) });
  holeWetter(); // Das Training kann neu sein oder zu einer anderen Zeit begonnen haben.
}

// Antwort: Funktion, die das Löschen rückgängig macht
export async function loescheTraining(id) {
  const gespeichert = await ladeTraining(id);
  await speichereZusammen(markiereGeloescht(gespeichert, true), { [bearbeitungen.name]: await bearbeitungen.ohne(id) });
  return () => speichereZusammen(markiereGeloescht(gespeichert, false));
}
