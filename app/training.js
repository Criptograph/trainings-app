// Ablauf eines Trainings: eine Gruppe nach der anderen, jede mit eigenem Timer (Konzept, Kapitel 9.4).
//
// Alle Funktionen geben ein neues Training zurück. Gespeichert wird es in laufend.js.
// dauern: tatsächliche Sekunden der fertigen Gruppen. Ihre Anzahl sagt, welche Gruppe an der Reihe ist.
// timer: nur vorhanden, solange eine Übung läuft oder angehalten ist
// teiler: nur im Schnelltest, verkürzt alle Zeiten
import { halteAn, neuerTimer, setzeFort, vergangen, zeitplan } from './timer.js';

export function neuesTraining({ id, methode }, gruppen, { jetzt, teiler }) {
  return { einheitId: id, methode, gruppen: structuredClone(gruppen), beginn: jetzt, teiler, dauern: [], timer: undefined };
}

export const aktuelleGruppe = ({ gruppen, dauern }) => gruppen[dauern.length];
export const istFertig = ({ gruppen, dauern }) => dauern.length >= gruppen.length;

// Ohne Angabe für die Gruppe, die gerade an der Reihe ist
export const zeitplanVon = ({ methode, gruppen, dauern, teiler }, stelle = dauern.length) =>
  zeitplan(methode, gruppen[stelle].dauerSekunden, teiler);

export const starteUebung = (training, jetzt) => ({ ...training, timer: neuerTimer(jetzt) });
export const brichVorlaufAb = (training) => ({ ...training, timer: undefined });
export const halteUebungAn = (training, jetzt) => ({ ...training, timer: halteAn(training.timer, jetzt) });
export const setzeUebungFort = (training, jetzt) => ({ ...training, timer: setzeFort(training.timer, jetzt) });

export function beendeUebung(training, jetzt) {
  const sekunden = Math.max(0, Math.floor(vergangen(training.timer, jetzt) / 1000));
  return { ...training, timer: undefined, dauern: [...training.dauern, sekunden] };
}

export const korrigiereDauer = (training, stelle, sekunden) =>
  ({ ...training, dauern: training.dauern.with(stelle, sekunden) });
