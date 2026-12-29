// Prüft die Kalenderwochen im Verlauf (Konzept, Kapitel 9.1 und Annahme 1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { beschreibeWoche, beschreibeZeitraum, montagVon, nachWochen, tageZwischen } from '../../app/kalender.js';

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

test('Einträge werden nach Wochen zusammengefasst, die Reihenfolge bleibt', () => {
  const eintraege = [{ id: 'c', datum: '2026-12-29' }, { id: 'b', datum: '2026-12-28' }, { id: 'a', datum: '2026-12-27' }];
  assert.deepEqual([...nachWochen(eintraege)].map(([montag, diese]) => [montag, diese.map(({ id }) => id)]),
    [['2026-12-28', ['c', 'b']], ['2026-12-21', ['a']]]);
});

test('ein Zeitraum steht mit Anfang und Ende da', () => {
  const heute = '2026-12-30';
  assert.equal(beschreibeZeitraum({ beginn: '2026-12-07', ende: '2026-12-13' }, heute), '7. bis 13. Dezember');
  assert.equal(beschreibeZeitraum({ beginn: '2026-12-29', ende: '2027-01-02' }, heute), '29. Dezember bis 2. Januar 2027');
  assert.equal(beschreibeZeitraum({ beginn: '2026-12-29', ende: '2026-12-29' }, heute), '29. Dezember');
  assert.equal(beschreibeZeitraum({ beginn: '2025-12-29', ende: '2025-12-29' }, heute), '29. Dezember 2025');
});

test('ein Zeitraum ohne Ende steht mit „seit“ da, in der Zukunft mit „ab“', () => {
  assert.equal(beschreibeZeitraum({ beginn: '2026-12-29' }, '2026-12-30'), 'seit 29. Dezember');
  assert.equal(beschreibeZeitraum({ beginn: '2026-12-31' }, '2026-12-30'), 'ab 31. Dezember');
});

test('Tage zwischen zwei Daten, auch über Schaltjahr und Zeitumstellung', () => {
  assert.equal(tageZwischen('2027-01-05', '2027-01-07'), 2);
  assert.equal(tageZwischen('2028-02-28', '2028-03-01'), 2);
  assert.equal(tageZwischen('2027-03-27', '2027-03-29'), 2);
  assert.equal(tageZwischen('2027-01-07', '2027-01-05'), -2);
});
