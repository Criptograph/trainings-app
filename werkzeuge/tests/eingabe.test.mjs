// Prüft, welche Übung mit ihrer Zahl dran ist, und die Zahlenreihen unter dem Timer (Konzept, Kapitel 9.4).
import test from 'node:test';
import assert from 'node:assert/strict';
import { werIstDran, zeichneEingabe } from '../../app/eingabe.js';
import { neuesTraining } from '../../app/training.js';
import { baueNachbrennerEin, trageEin, trageRundeEin } from '../../app/zahlen.js';

const JETZT = Date.UTC(2026, 11, 28, 8);
const EINSEITIG = 'ausfallschritt';
const katalog = {
  istEinseitig: (id) => id === EINSEITIG, artenVon: (id) => ({ einseitig: id === EINSEITIG, halteuebung: false }), alsHtml: ({ varianteId }) => varianteId,
};

function neu(methode, ...uebungen) {
  const gruppe = { dauerSekunden: methode === 'intervallsatz' ? 540 : 480, uebungen: uebungen.map((varianteId) => ({ varianteId, ...(methode === 'zirkel' && { wiederholungen: 6 }) })) };
  return neuesTraining({ id: 'e', methode, gruppen: [gruppe] }, [gruppe], { jetzt: JETZT });
}
// stellen: für welche Übung der Reihe nach eine Zahl kommt
const tippe = (training, ...stellen) => stellen.reduce((bisher, stelle) => trageEin(bisher, {
  gruppe: 0, stelle, wiederholungen: 5, einseitig: katalog.istEinseitig(bisher.gruppen[0].uebungen[stelle].varianteId),
}, JETZT), training);
const dran = (training, wahl) => werIstDran(training, 0, wahl);
const zeichne = (training, mehr = {}) => zeichneEingabe({ training, gruppe: 0, katalog, zuletzt: () => [], ...mehr });

test('im Supersatz wechselt es zwischen beiden Übungen, bis keine Zahl mehr fehlt', () => {
  const paar = neu('supersatz', 'a', 'b');
  assert.deepEqual(dran(paar), { stelle: 0, art: 'fehlt' });
  assert.deepEqual(dran(tippe(paar, 0)), { stelle: 1, art: 'fehlt' });
  assert.deepEqual(dran(tippe(paar, 0, 1)), { stelle: 0, art: 'fehlt' });
  assert.deepEqual(dran(tippe(paar, 0, 1, 0)), { stelle: 1, art: 'fehlt' });
  assert.equal(dran(tippe(paar, 0, 1, 0, 1)), undefined);
});

test('wer die zweite Übung zuerst einträgt, bekommt danach die erste', () => {
  assert.deepEqual(dran(tippe(neu('supersatz', 'a', 'b'), 1)), { stelle: 0, art: 'fehlt' });
  assert.deepEqual(dran(tippe(neu('supersatz', 'a', 'b'), 1, 1)), { stelle: 0, art: 'fehlt' });
});

test('fehlt die Zahl für rechts, geht sie vor', () => {
  assert.deepEqual(dran(tippe(neu('supersatz', 'a', EINSEITIG), 1)), { stelle: 1, art: 'fehlt' });
  assert.deepEqual(dran(tippe(neu('stufenintervall', EINSEITIG), 0)), { stelle: 0, art: 'fehlt' });
});

test('eine angetippte Zahl ist dran, auch wenn woanders eine fehlt', () => {
  assert.deepEqual(dran(tippe(neu('supersatz', 'a', 'b'), 0), { stelle: 0, nummer: 1 }), { stelle: 0, art: 'gewaehlt' });
});

test('Intervallsatz: nach drei Zahlen fehlt keine mehr', () => {
  const training = neu('intervallsatz', 'a');
  assert.deepEqual(dran(tippe(training, 0, 0)), { stelle: 0, art: 'fehlt' });
  assert.equal(dran(tippe(training, 0, 0, 0)), undefined);
});

test('Stufen und Zirkelrunden haben kein festes Ende, beim Nachbrenner gilt die zuletzt eingetragene Übung', () => {
  assert.deepEqual(dran(tippe(neu('stufenintervall', 'a'), 0, 0)), { stelle: 0, art: 'offen' });
  assert.deepEqual(dran(trageRundeEin(neu('zirkel', 'a', 'b'), 0, JETZT)), { stelle: 0, art: 'offen' });
  const mitNachbrenner = baueNachbrennerEin(neu('stufenintervall', 'a'), 0, 'b', 480);
  assert.equal(mitNachbrenner.gruppen[0].uebungen.length, 2);
  assert.deepEqual(dran(tippe(mitNachbrenner, 0, 1)), { stelle: 1, art: 'offen' });
});

test('nie ist mehr als eine Reihe dran', () => {
  for (const training of [neu('supersatz', 'a', EINSEITIG), tippe(neu('supersatz', 'a', EINSEITIG), 1), neu('intervallsatz', 'a'), neu('zirkel', 'a', 'b')]) {
    assert.equal(zeichne(training, { mitLeiste: true }).match(/data-dran=/g).length, 1);
  }
});

test('mit der Leiste unter dem Timer stehen „Rückgängig“ und „Löschen“ kein zweites Mal da', () => {
  const training = tippe(neu('intervallsatz', 'a'), 0);
  for (const wahl of [undefined, { stelle: 0, nummer: 1 }]) {
    assert.doesNotMatch(zeichne(training, { wahl, mitLeiste: true }), /data-aktion="(rueckgaengig|loeschen)"|eingabe-mehr/);
    assert.match(zeichne(training, { wahl }), /data-aktion="(rueckgaengig|loeschen)"/);
  }
});

test('„Rechts überspringen“ steht genau einmal da, solange die Zahl für rechts fehlt', () => {
  const wartet = tippe(neu('supersatz', EINSEITIG, 'b'), 0);
  for (const mitLeiste of [true, false]) {
    assert.equal(zeichne(wartet, { mitLeiste }).match(/data-aktion="ohneRechts"/g).length, 1);
    assert.doesNotMatch(zeichne(tippe(wartet, 0), { mitLeiste }), /ohneRechts/);
  }
});

test('„Nachbrenner“ ist unter dem Timer immer zu sehen, wenn er möglich ist', () => {
  const training = tippe(neu('stufenintervall', 'a'), 0);
  assert.match(zeichne(training, { mitLeiste: true, nachbrenner: true, wahl: { stelle: 0, nummer: 1 } }), /data-aktion="nachbrenner"/);
  assert.doesNotMatch(zeichne(training, { mitLeiste: true, nachbrenner: false }), /nachbrenner/);
});
