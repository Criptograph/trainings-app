// Prüft die Tagesform (Auftrag, Anhang 2, Teil 1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { einzelformen, tagesformen } from '../../app/tagesform.js';

const tag = (nummer) => `2026-11-${String(nummer).padStart(2, '0')}`;
const reihe = (werte, { ab = 1, wiederholung = 1 } = {}) => ({ punkte: werte.map((wert, stelle) => ({
  id: `t${ab + stelle}`, datum: tag(ab + stelle), beginn: `${tag(ab + stelle)}T10:00:00.000Z`, wert, wiederholung })) });
const gerundet = (wert) => Math.round(wert * 100) / 100;

test('Wert heute minus Median der fünf davor, geteilt durch ihre Streuung', () => {
  // Median 23, Streuung 1,14
  assert.deepEqual(tagesformen([reihe([22, 24, 23, 21, 23, 25])]).map(({ id, wert }) => [id, gerundet(wert)]), [['t6', 1.75]]);
});

test('die Streuung ist mindestens so groß wie eine Wiederholung', () => {
  assert.equal(tagesformen([reihe([12, 12, 12, 12, 12, 14])])[0].wert, 2);
  assert.equal(tagesformen([reihe([4, 4, 4, 4, 4, 4.5], { wiederholung: 0.25 })])[0].wert, 2);
});

test('es zählen nur die letzten fünf davor', () => {
  assert.equal(tagesformen([reihe([50, 12, 12, 12, 12, 12, 13])]).at(-1).wert, 1);
});

test('über alle passenden Reihen gemittelt, ohne passende Reihe gibt es keine', () => {
  const reihen = [reihe([12, 12, 12, 12, 12, 14]), reihe([8, 8, 8, 8, 8, 8]), reihe([5, 5, 5, 5], { ab: 3 })];
  assert.deepEqual(tagesformen(reihen).map(({ id, wert }) => [id, wert]), [['t6', 1]]);
  assert.deepEqual(tagesformen([reihe([1, 2, 3, 4, 5])]), []);
});

test('je Reihe steht auch die Abweichung vom Median als Anteil da', () => {
  const [eine] = einzelformen(reihe([10, 10, 10, 10, 10, 12]).punkte);
  assert.equal(eine.anteil, 0.2);
});
