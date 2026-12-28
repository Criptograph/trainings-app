// Prüft die Kalenderwochen im Verlauf (Konzept, Kapitel 9.1 und Annahme 1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { beschreibeWoche, montagVon, nachWochen } from '../../app/kalender.js';

test('die Woche läuft von Montag bis Sonntag', () => {
  assert.equal(montagVon('2026-12-28'), '2026-12-28'); // Montag
  assert.equal(montagVon('2026-12-30'), '2026-12-28');
  assert.equal(montagVon('2027-01-03'), '2026-12-28'); // Sonntag, schon im neuen Jahr
  assert.equal(montagVon('2026-12-27'), '2026-12-21');
});

test('die Umstellung auf Sommerzeit verschiebt keinen Tag', () => {
  assert.equal(montagVon('2026-03-29'), '2026-03-23');
  assert.equal(montagVon('2026-03-30'), '2026-03-30');
});

test('die laufende und die letzte Woche haben einen Namen', () => {
  assert.equal(beschreibeWoche('2026-12-28', '2026-12-30'), 'Diese Woche');
  assert.equal(beschreibeWoche('2026-12-21', '2026-12-30'), 'Letzte Woche');
});

test('ältere Wochen stehen mit Datum da, in anderen Jahren mit Jahreszahl', () => {
  assert.equal(beschreibeWoche('2026-12-07', '2026-12-30'), '7. bis 13. Dezember');
  assert.equal(beschreibeWoche('2026-11-30', '2026-12-30'), '30. November bis 6. Dezember');
  assert.equal(beschreibeWoche('2026-11-30', '2027-02-01'), '30. November bis 6. Dezember 2026');
});

test('Trainings werden nach Wochen zusammengefasst, die Reihenfolge bleibt', () => {
  const trainings = [{ id: 'c', datum: '2026-12-29' }, { id: 'b', datum: '2026-12-28' }, { id: 'a', datum: '2026-12-27' }];
  assert.deepEqual(nachWochen(trainings).map(({ montag, trainings: diese }) => [montag, diese.map(({ id }) => id)]),
    [['2026-12-28', ['c', 'b']], ['2026-12-21', ['a']]]);
});
