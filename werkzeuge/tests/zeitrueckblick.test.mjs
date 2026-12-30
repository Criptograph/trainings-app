// Prüft den Monats- und Jahresrückblick (Auftrag, Anhang 2, S44).
import test from 'node:test';
import assert from 'node:assert/strict';
import { baueZeitrueckblick, kennungenVon, letzterMonat } from '../../app/zeitrueckblick.js';

const training = (id, datum, zahl = 10) => ({
  id, methode: 'intervallsatz', datum, beginn: `${datum}T10:00:00.000Z`, tatsaechlich: [{ trainiertSekunden: 540, uebungen: [] }],
  saetze: [{ varianteId: 'a', gruppe: 0, stelle: 0, nummer: 1, wiederholungen: zahl }],
});
const an = (...tage) => tage.map((datum, stelle) => training(`t${stelle}`, datum)).reverse();

test('Monate und Jahre vom ersten Training bis heute, der älteste zuerst', () => {
  const historie = an('2025-11-30', '2026-01-02');
  assert.deepEqual(kennungenVon('monat', historie, '2026-02-01'), ['2025-11', '2025-12', '2026-01', '2026-02']);
  assert.deepEqual(kennungenVon('jahr', historie, '2026-02-01'), ['2025', '2026']);
  assert.deepEqual(kennungenVon('monat', [], '2026-02-01'), []);
});

test('Der letzte Rückblick ist der jüngste abgeschlossene Monat mit Training, sonst der laufende', () => {
  assert.equal(letzterMonat(an('2026-09-30', '2026-12-02'), '2026-12-29'), '2026-09');
  assert.equal(letzterMonat(an('2026-11-30', '2026-12-02'), '2026-12-29'), '2026-11');
  assert.equal(letzterMonat(an('2026-12-02'), '2026-12-29'), '2026-12');
});

const daten = {
  historie: an('2026-10-31', '2026-11-01', '2026-11-30', '2026-12-01'), istEinseitig: () => false,
  rekorde: [{ datum: '2026-11-30' }, { datum: '2026-11-30' }, { datum: '2026-10-31' }], levelups: [{ datum: '2026-11-01' }],
  // F9-1 wurde schon im Oktober erreicht und zählt im November nicht noch einmal als neu.
  treffer: [{ fakt: 'F9', fund: 'F9-1', datum: '2026-10-31' }, { fakt: 'F7', fund: 'F7', datum: '2026-11-01' }, { fakt: 'F9', fund: 'F9-1', datum: '2026-11-30' }, { fakt: 'F9', fund: 'F9-5', datum: '2026-11-30' }],
  // Die Woche ab dem 30. November liegt zum größten Teil im Dezember.
  wochen: [{ montag: '2026-10-26', superwoche: true }, { montag: '2026-11-16', superwoche: true }, { montag: '2026-11-30', superwoche: true }], heute: '2026-12-29',
};

test('alle Zahlen eines Monats neben denen des Monats davor', () => {
  const { von, bis, laeuft, werte, davor } = baueZeitrueckblick('2026-11', daten);
  assert.deepEqual([von, bis, laeuft], ['2026-11-01', '2026-11-30', false]);
  assert.deepEqual(werte, { trainings: 2, wiederholungen: 20, sekunden: 1080, rekorde: 2, levelups: 1, superwochen: 1, funfacts: 2 });
  assert.deepEqual(davor, { kennung: '2026-10', werte: { trainings: 1, wiederholungen: 10, sekunden: 540, rekorde: 1, levelups: 0, superwochen: 1, funfacts: 1 } });
});

test('Der laufende Zeitraum ist als solcher zu erkennen, vor dem ersten Training gibt es keinen Vergleich', () => {
  assert.equal(baueZeitrueckblick('2026-12', daten).laeuft, true);
  assert.equal(baueZeitrueckblick('2026-10', daten).davor, undefined);
  const jahr = baueZeitrueckblick('2026', daten);
  assert.deepEqual([jahr.von, jahr.bis, jahr.laeuft, jahr.davor, jahr.werte.trainings], ['2026-01-01', '2026-12-31', true, undefined, 4]);
});

test('Monate enden richtig, auch im Schaltjahr, und der Januar folgt auf den Dezember', () => {
  const historie = an('2027-12-31', '2028-02-29');
  const mit = { ...daten, historie, rekorde: [], levelups: [], wochen: [], heute: '2028-03-01' };
  assert.deepEqual([baueZeitrueckblick('2028-02', mit).bis, baueZeitrueckblick('2028-02', mit).werte.trainings], ['2028-02-29', 1]);
  assert.equal(baueZeitrueckblick('2028-01', mit).davor.kennung, '2027-12');
});
