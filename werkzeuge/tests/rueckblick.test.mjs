// Prüft, was im Verlauf in welcher Woche steht (Konzept, Kapitel 9.1 und 9.6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { stelleRueckblickZusammen } from '../../app/rueckblick.js';
import { bewerteWochen } from '../../app/streak.js';
import { verschiebeTag } from '../../app/kalender.js';
import { baueWochen, bonus, normal, zeitraum } from './beispielwochen.mjs';

const [MO, DI, MI, DO, FR, SA, SO] = [0, 1, 2, 3, 4, 5, 6];
const START = '2026-08-03';
const tag = (woche, wochentag = MO) => verschiebeTag(START, woche * 7 + wochentag);
const GUT = [normal(MO), normal(DO)];
const blicke = (wochen, heute) => {
  const daten = baueWochen(START, wochen);
  return stelleRueckblickZusammen(daten, bewerteWochen(daten, heute).wochen, heute);
};
const nummern = ({ wochen }) => wochen.map(({ montag }) => (Date.parse(montag) - Date.parse(START)) / (7 * 24 * 60 * 60 * 1000));

test('die neueste Woche steht oben, jede mit ihren Einträgen und ihrer Wertung', () => {
  const { wochen, geplant } = blicke([[...GUT, bonus('a', FR)], [normal(DI)]], tag(1, MI));
  assert.deepEqual(wochen.map((woche) => [woche.montag, woche.wertung.ergebnis, woche.trainings.length, woche.bonus.length]),
    [[tag(1), 'offen', 1, 0], [tag(0), 'geschafft', 2, 1]]);
  assert.deepEqual(geplant, []);
});

test('die laufende Woche steht immer da, auch ohne Einträge', () => {
  assert.deepEqual(nummern(blicke([], tag(0, MI))), [0]);
});

test('in einer langen Trainingspause steht nur die Woche, in der der Streak gerissen ist', () => {
  assert.deepEqual(nummern(blicke([GUT, [], [], [], []], tag(5))), [5, 1, 0]);
});

test('ein Zeitraum steht in jeder Woche, die er berührt', () => {
  const { wochen } = blicke([GUT, [zeitraum('krankheit', DO, 9)], [], []], tag(4));
  assert.deepEqual(wochen.map(({ zeitraeume }) => zeitraeume.length), [0, 0, 1, 1, 0]);
});

test('Krankheit mit offenem Ende steht bis zur laufenden Woche', () => {
  const { wochen, geplant } = blicke([GUT, [zeitraum('krankheit', DO)]], tag(2, SO));
  assert.deepEqual(wochen.map(({ zeitraeume }) => zeitraeume.length), [1, 1, 0]);
  assert.deepEqual(geplant, []);
});

test('was erst nach dieser Woche beginnt, steht unter „Geplant“, das Nächste zuerst', () => {
  const { wochen, geplant } = blicke([GUT, [], [zeitraum('urlaub', MO, SO)], [zeitraum('urlaub', DI, DI)]], tag(1, SA));
  assert.deepEqual(geplant.map(({ beginn }) => beginn), [tag(2, MO), tag(3, DI)]);
  assert.equal(wochen.every(({ zeitraeume }) => zeitraeume.length === 0), true);
});

test('ein Zeitraum vor dem ersten Training bleibt auffindbar', () => {
  const { wochen } = blicke([[zeitraum('urlaub', MO, 9)], [], [], GUT], tag(4));
  const seine = wochen.filter(({ zeitraeume }) => zeitraeume.length > 0);
  assert.deepEqual(seine.map(({ montag, wertung }) => [montag, wertung]), [[tag(1), undefined]]);
});

test('Trainings mit Datum in der Zukunft verschwinden nicht', () => {
  const { wochen } = blicke([GUT, [], [normal(MI)]], tag(1));
  assert.deepEqual(wochen.map(({ montag, trainings }) => [montag, trainings.length]), [[tag(2), 1], [tag(1), 0], [tag(0), 2]]);
});
