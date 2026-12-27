// Prüft das Eintragen der Wiederholungen (Konzept, Kapitel 4.3 und 4.4).
import test from 'node:test';
import assert from 'node:assert/strict';
import { neuesTraining } from '../../app/training.js';
import {
  baueNachbrennerEin, beschreibeReihe, kannZurueck, loescheZahl, nimmZurueck, offenerPlatz, reiheVon, schlageVor, trageEin, trageRundeEin,
} from '../../app/zahlen.js';

const JETZT = Date.UTC(2026, 11, 28, 8);
const DAUER = { stufenintervall: 450, intervallsatz: 540, supersatz: 480, hochintensitaet: 240, zirkel: 1200 };

function neu(methode, uebungen = 1) {
  const gruppe = {
    dauerSekunden: DAUER[methode],
    uebungen: Array.from({ length: uebungen }, (_, stelle) =>
      ({ varianteId: `v${stelle}`, ...(methode === 'zirkel' && { wiederholungen: 6 + stelle }) })),
  };
  return neuesTraining({ id: 'e', methode, gruppen: [gruppe] }, [gruppe, gruppe], { jetzt: JETZT });
}
const tippe = (training, ...zahlen) => zahlen.reduce((bisher, wiederholungen) =>
  trageEin(bisher, { gruppe: 0, stelle: 0, wiederholungen }, JETZT), training);
const werte = (training, stelle = 0, gruppe = 0) =>
  reiheVon(training, gruppe, stelle).map(({ wiederholungen }) => wiederholungen);
const vorschlag = (training, mehr = {}) => schlageVor(training, { gruppe: 0, stelle: 0, ...mehr });

// Stufenintervall

test('Stufen: Zu Beginn stehen 1, 2 und 3 bereit, hervorgehoben ist die 1', () => {
  assert.deepEqual(vorschlag(neu('stufenintervall')), { zahlen: [1, 2, 3], wahrscheinlich: 1 });
});

test('Stufen: Nach einer 6 stehen 5, 6 und 7 bereit, aufwärts ist die 7 hervorgehoben', () => {
  assert.deepEqual(vorschlag(tippe(neu('stufenintervall'), 5, 6)), { zahlen: [5, 6, 7], wahrscheinlich: 7 });
});

test('Stufen: Ging es abwärts, ist die niedrigere Zahl hervorgehoben', () => {
  assert.deepEqual(vorschlag(tippe(neu('stufenintervall'), 7, 6)), { zahlen: [5, 6, 7], wahrscheinlich: 5 });
});

test('Stufen: Nach der ersten Stufe geht es aufwärts', () => {
  assert.deepEqual(vorschlag(tippe(neu('stufenintervall'), 1)), { zahlen: [1, 2, 3], wahrscheinlich: 2 });
});

test('Stufen: Eine wiederholte Stufe ändert die Richtung nicht', () => {
  assert.equal(vorschlag(tippe(neu('stufenintervall'), 5, 6, 6)).wahrscheinlich, 7);
  assert.equal(vorschlag(tippe(neu('stufenintervall'), 7, 6, 6)).wahrscheinlich, 5);
});

test('Stufen: Ein Sprung von 6 auf 4 ist erlaubt und zählt als abwärts', () => {
  assert.deepEqual(vorschlag(tippe(neu('stufenintervall'), 5, 6, 4)), { zahlen: [3, 4, 5], wahrscheinlich: 3 });
});

test('Stufen: Unten angekommen geht es wieder aufwärts', () => {
  assert.deepEqual(vorschlag(tippe(neu('stufenintervall'), 3, 2, 1)), { zahlen: [1, 2, 3], wahrscheinlich: 2 });
});

test('Stufen: Die Reihe wächst mit jeder Zahl, ohne leere Plätze', () => {
  assert.deepEqual(werte(neu('stufenintervall')), []);
  assert.deepEqual(werte(tippe(neu('stufenintervall'), 1, 2, 3, 2)), [1, 2, 3, 2]);
});

// Sätze

test('Intervallsatz: Ohne Vorgeschichte stehen 8, 10 und 12 bereit', () => {
  assert.deepEqual(vorschlag(neu('intervallsatz')), { zahlen: [8, 10, 12], wahrscheinlich: 10 });
});

test('Intervallsatz: Vorgeschlagen wird der Wert vom letzten Mal für genau diesen Satz', () => {
  const zuletzt = [{ nummer: 1, wiederholungen: 12 }, { nummer: 2, wiederholungen: 9 }];
  assert.deepEqual(vorschlag(neu('intervallsatz'), { zuletzt }), { zahlen: [11, 12, 13], wahrscheinlich: 12 });
  assert.deepEqual(vorschlag(tippe(neu('intervallsatz'), 12), { zuletzt }), { zahlen: [8, 9, 10], wahrscheinlich: 9 });
});

test('Intervallsatz: Fehlt der Satz vom letzten Mal, gilt der letzte davor', () => {
  const zuletzt = [{ nummer: 1, wiederholungen: 12 }, { nummer: 2, wiederholungen: 9 }];
  assert.equal(vorschlag(tippe(neu('intervallsatz'), 12, 9), { zuletzt }).wahrscheinlich, 9);
});

test('Intervallsatz: Ohne letztes Mal hilft der Satz von eben', () => {
  assert.deepEqual(vorschlag(tippe(neu('intervallsatz'), 6)), { zahlen: [5, 6, 7], wahrscheinlich: 6 });
});

test('Intervallsatz: Drei Plätze stehen von Anfang an da', () => {
  assert.deepEqual(werte(tippe(neu('intervallsatz'), 8)), [8, undefined, undefined]);
});

test('Intervallsatz: Ein ausgelassener Satz bleibt leer, danach geht es dahinter weiter', () => {
  let training = trageEin(neu('intervallsatz'), { gruppe: 0, stelle: 0, nummer: 2, wiederholungen: 9 }, JETZT);
  assert.equal(offenerPlatz(training, 0, 0), 3);
  training = tippe(training, 7);
  assert.deepEqual(werte(training), [undefined, 9, 7]);
  assert.equal(offenerPlatz(training, 0, 0), 1);
});

test('Intervallsatz: Ein zusätzlicher vierter Satz ist möglich', () => {
  assert.deepEqual(werte(tippe(neu('intervallsatz'), 10, 9, 8, 7)), [10, 9, 8, 7]);
});

test('Supersatz: Beide Übungen haben eigene Startwerte und eigene Zahlen', () => {
  let training = neu('supersatz', 2);
  assert.deepEqual(vorschlag(training), { zahlen: [3, 4, 5], wahrscheinlich: 4 });
  assert.deepEqual(vorschlag(training, { stelle: 1 }), { zahlen: [8, 10, 12], wahrscheinlich: 10 });
  training = tippe(training, 4);
  training = trageEin(training, { gruppe: 0, stelle: 1, wiederholungen: 11 }, JETZT);
  assert.deepEqual(werte(training, 0), [4, undefined]);
  assert.deepEqual(werte(training, 1), [11, undefined]);
});

test('Vorschläge fallen nie unter 1', () => {
  assert.deepEqual(vorschlag(tippe(neu('intervallsatz'), 1)), { zahlen: [1, 2, 3], wahrscheinlich: 1 });
  assert.deepEqual(vorschlag(tippe(neu('intervallsatz'), 0)), { zahlen: [1, 2, 3], wahrscheinlich: 1 });
});

// Hochintensitätssatz

test('Hochintensität: Eine Zahl füllt alle 8 Runden', () => {
  assert.deepEqual(vorschlag(neu('hochintensitaet')), { zahlen: [8, 10, 12], wahrscheinlich: 10 });
  assert.deepEqual(werte(tippe(neu('hochintensitaet'), 9)), Array(8).fill(9));
});

test('Hochintensität: Eine einzelne Runde lässt sich ändern', () => {
  const training = trageEin(tippe(neu('hochintensitaet'), 9), { gruppe: 0, stelle: 0, nummer: 8, wiederholungen: 6 }, JETZT);
  assert.deepEqual(werte(training), [9, 9, 9, 9, 9, 9, 9, 6]);
});

test('Hochintensität: Vorgeschlagen wird der Durchschnitt vom letzten Mal', () => {
  const zuletzt = [10, 10, 10, 9, 9, 8, 8, 7].map((wiederholungen, stelle) => ({ nummer: stelle + 1, wiederholungen }));
  assert.deepEqual(vorschlag(neu('hochintensitaet'), { zuletzt }), { zahlen: [8, 9, 10], wahrscheinlich: 9 });
});

// Zirkel

test('Zirkel: Eine Runde trägt alle Übungen mit ihrer Zahl ein', () => {
  const training = trageRundeEin(trageRundeEin(neu('zirkel', 3), 0, JETZT), 0, JETZT);
  assert.deepEqual([0, 1, 2].map((stelle) => werte(training, stelle)), [[6, 6], [7, 7], [8, 8]]);
});

test('Zirkel: Eine Runde wird als Ganzes gelöscht', () => {
  let training = neu('zirkel', 2);
  for (let runde = 0; runde < 3; runde += 1) training = trageRundeEin(training, 0, JETZT);
  training = loescheZahl(training, { gruppe: 0, stelle: 0, nummer: 2 });
  assert.deepEqual([0, 1].map((stelle) => reiheVon(training, 0, stelle).map(({ nummer }) => nummer)), [[1, 2], [1, 2]]);
});

// Ändern und löschen

test('Zum Ändern steht die eingetragene Zahl hervorgehoben in der Mitte', () => {
  assert.deepEqual(vorschlag(tippe(neu('stufenintervall'), 1, 2, 5), { nummer: 3 }), { zahlen: [4, 5, 6], wahrscheinlich: 5 });
});

test('Eine geänderte Zahl behält ihre Uhrzeit', () => {
  const training = trageEin(tippe(neu('stufenintervall'), 3), { gruppe: 0, stelle: 0, nummer: 1, wiederholungen: 4 }, JETZT + 60000);
  assert.deepEqual(training.saetze, [{ gruppe: 0, stelle: 0, nummer: 1, wiederholungen: 4, zeit: JETZT }]);
});

test('Eine gelöschte Stufe hinterlässt keine Lücke', () => {
  const training = loescheZahl(tippe(neu('stufenintervall'), 1, 2, 2, 3), { gruppe: 0, stelle: 0, nummer: 2 });
  assert.deepEqual(reiheVon(training, 0, 0), [
    { nummer: 1, wiederholungen: 1 }, { nummer: 2, wiederholungen: 2 }, { nummer: 3, wiederholungen: 3 },
  ]);
});

test('Ein gelöschter Satz lässt seinen Platz leer', () => {
  assert.deepEqual(werte(loescheZahl(tippe(neu('intervallsatz'), 10, 9, 8), { gruppe: 0, stelle: 0, nummer: 2 })), [10, undefined, 8]);
});

test('Die Zahlen einer Übung lassen die anderen Übungen in Ruhe', () => {
  let training = tippe(neu('stufenintervall'), 1, 2);
  training = trageEin(training, { gruppe: 1, stelle: 0, wiederholungen: 5 }, JETZT);
  training = loescheZahl(training, { gruppe: 0, stelle: 0, nummer: 1 });
  assert.deepEqual(werte(training, 0, 0), [2]);
  assert.deepEqual(werte(training, 0, 1), [5]);
});

// Rückgängig

test('Rückgängig nimmt jeden Tipp einzeln zurück', () => {
  let training = tippe(neu('stufenintervall'), 1, 2);
  assert.equal(kannZurueck(training), true);
  training = nimmZurueck(training);
  assert.deepEqual(werte(training), [1]);
  training = nimmZurueck(training);
  assert.deepEqual(werte(training), []);
  assert.equal(kannZurueck(training), false);
});

test('Rückgängig nimmt auch das Füllen aller Runden, eine Änderung und eine Runde im Zirkel zurück', () => {
  const gefuellt = tippe(neu('hochintensitaet'), 9);
  const geaendert = trageEin(gefuellt, { gruppe: 0, stelle: 0, nummer: 8, wiederholungen: 6 }, JETZT);
  assert.deepEqual(werte(nimmZurueck(geaendert)), Array(8).fill(9));
  assert.deepEqual(werte(nimmZurueck(nimmZurueck(geaendert))), Array(8).fill(undefined));
  assert.deepEqual(werte(nimmZurueck(trageRundeEin(neu('zirkel', 2), 0, JETZT)), 1), []);
});

// Nachbrenner während des Timers

test('Ein Nachbrenner ergänzt die zweite Übung und die Dauer, die Zahlen bleiben', () => {
  const training = baueNachbrennerEin(tippe(neu('stufenintervall'), 1, 2), 0, 'curl', 600);
  assert.deepEqual(training.gruppen[0], { dauerSekunden: 600, uebungen: [{ varianteId: 'v0' }, { varianteId: 'curl' }] });
  assert.equal(training.gruppen[1].dauerSekunden, 450);
  assert.deepEqual(werte(training, 0), [1, 2]);
  assert.deepEqual(vorschlag(training, { stelle: 1 }), { zahlen: [1, 2, 3], wahrscheinlich: 1 });
});

test('Der Nachbrenner lässt sich mit Rückgängig wieder ausbauen', () => {
  const vorher = tippe(neu('stufenintervall'), 1);
  assert.deepEqual(nimmZurueck(baueNachbrennerEin(vorher, 0, 'curl', 600)), vorher);
});

// Anzeige

test('eine Reihe liest sich als Zahlenfolge, ausgelassene Plätze als Strich', () => {
  const reihe = [{ nummer: 1, wiederholungen: 10 }, { nummer: 3, wiederholungen: 8 }];
  assert.equal(beschreibeReihe('intervallsatz', reihe), '10 · – · 8');
  assert.equal(beschreibeReihe('intervallsatz', reihe, true), '10 · – · 8 pro Seite');
  assert.equal(beschreibeReihe('intervallsatz', reiheVon(tippe(neu('intervallsatz'), 9), 0, 0)), '9 · – · –');
});

test('im Zirkel zählt die Zahl der Runden', () => {
  assert.equal(beschreibeReihe('zirkel', [{ nummer: 1, wiederholungen: 6 }]), '1 Runde');
  assert.equal(beschreibeReihe('zirkel', [{ nummer: 1, wiederholungen: 6 }, { nummer: 2, wiederholungen: 6 }], true), '2 Runden');
});

test('ohne eine einzige Zahl gibt es nichts zu beschreiben', () => {
  assert.equal(beschreibeReihe('intervallsatz', reiheVon(neu('intervallsatz'), 0, 0)), '');
  assert.equal(beschreibeReihe('zirkel', []), '');
});
