// Prüft Leistungswert, Reihe und Stand (Auftrag, Anhang 2, Teil 1), soweit sie „Training neben Test“ (S43) braucht.
import test from 'node:test';
import assert from 'node:assert/strict';
import { medianVon, passendeReihe, standVerlauf, trainingsreihen } from '../../app/reihen.js';

const katalog = { istEinseitig: () => false, varianteVon: (id) => ({ uebungId: id.split('/')[0] }) };
const tag = (nummer) => `2026-11-${String(nummer).padStart(2, '0')}`;
// gruppen: [[[varianteId, ...zahlen], …], …]
function training(nummer, methode, gruppen, sekunden = 300) {
  return {
    id: `t${nummer}`, methode, datum: tag(nummer), beginn: `${tag(nummer)}T10:00:00.000Z`,
    tatsaechlich: gruppen.map((uebungen) => ({ trainiertSekunden: sekunden, uebungen: uebungen.map(([varianteId]) => ({ varianteId })) })),
    saetze: gruppen.flatMap((uebungen, gruppe) => uebungen.flatMap(([varianteId, ...zahlen], stelle) =>
      zahlen.map((wiederholungen, platz) => ({ gruppe, stelle, varianteId, nummer: platz + 1, wiederholungen })))),
  };
}
const werte = (historie) => trainingsreihen(historie, katalog, new Set(['a'])).map(({ methode, punkte }) => [methode, punkte.map(({ wert }) => wert)]);

test('Median von 10, 12, 30, 11, 12 ist 12, bei gerader Zahl die Mitte', () => {
  assert.equal(medianVon([10, 12, 30, 11, 12]), 12);
  assert.equal(medianVon([10, 14]), 12);
});

test('Leistungswert je Methode', () => {
  assert.deepEqual(werte([training(1, 'stufenintervall', [[['a/1', 1, 2, 3, 4]]])]), [['stufenintervall', [2]]]);
  assert.deepEqual(werte([training(1, 'intervallsatz', [[['a/1', 10, 9, 8, 7]]])]), [['intervallsatz', [27]]]);
  assert.deepEqual(werte([training(1, 'hochintensitaet', [[['a/1', 9, 9, 9, 9, 9, 9, 9, 9]]])]), [['hochintensitaet', [9]]]);
  assert.deepEqual(werte([training(1, 'zirkel', [[['a/1', 5, 5]]])]), [], 'Im Zirkel sind die Wiederholungen nicht gezählt.');
});

test('Variante, Methode, Platz im Paar und Nachbrenner trennen die Reihen', () => {
  const supersatz = (nummer, erste, zweite) => training(nummer, 'supersatz', [[[erste, 5], [zweite, 15]]]);
  assert.deepEqual(werte([supersatz(2, 'b/1', 'a/1'), supersatz(1, 'a/1', 'b/1')]), [['supersatz', [5]], ['supersatz', [15]]]);
  const nachbrenner = training(1, 'stufenintervall', [[['a/1', 10], ['b/1', 10]], [['a/1', 20]]]);
  assert.deepEqual(werte([nachbrenner]), [['stufenintervall', [2]], ['stufenintervall', [4]]]);
  assert.equal(werte([training(1, 'intervallsatz', [[['a/1', 5]], [['a/2', 5]]])]).length, 2);
});

test('der älteste Wert steht vorn, ein Training gibt je Reihe einen Wert', () => {
  assert.deepEqual(werte([training(3, 'intervallsatz', [[['a/1', 12]]]), training(1, 'intervallsatz', [[['a/1', 10]], [['a/1', 8]]])]), [['intervallsatz', [10, 12]]]);
});

test('der Stand ist der Median der letzten fünf Werte, ab dem dritten Wert', () => {
  const punkte = [10, 12, 30, 11, 12, 20].map((wert, stelle) => ({ datum: tag(stelle + 1), wert }));
  assert.deepEqual(standVerlauf(punkte).map(({ datum, wert }) => [datum, wert]), [[tag(3), 12], [tag(4), 11.5], [tag(5), 12], [tag(6), 12]]);
  assert.deepEqual(standVerlauf(punkte.slice(0, 2)), []);
});

test('zu einem Kernwert passt die Reihe mit den meisten Werten, wenn es drei gibt', () => {
  const uebungen = [{ id: 'a', kernwert: 'liegestuetze' }, { id: 'b' }];
  const viele = [1, 2, 3].map((nummer) => training(nummer, 'intervallsatz', [[['a/1', nummer]], [['b/1', 9]]])).reverse();
  const finde = (historie, name = 'liegestuetze') => passendeReihe(historie, { ...katalog, alleUebungen: uebungen }, name);
  assert.deepEqual(finde([training(4, 'supersatz', [[['a/1', 5], ['b/1', 5]]]), ...viele]).punkte.map(({ wert }) => wert), [1, 2, 3]);
  assert.equal(finde(viele.slice(1)), undefined);
  assert.equal(finde(viele, 'seitstuetz'), undefined);
});
