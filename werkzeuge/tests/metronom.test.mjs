// Prüft den Takt des Metronoms (Auftrag, Schritt A3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { schlaegeZwischen, stelleIm, vorzaehlerVon } from '../../app/metronom.js';

const SECHZIG = { bpm: 60, worte: ['runter', 'rauf'] };
const STUFE = { bpm: 96, worte: ['rauf', 'rauf', 'runter', 'runter'] };

test('60 Schläge pro Minute kommen jede Sekunde, der erste jeder Wiederholung ist betont', () => {
  assert.deepEqual(schlaegeZwischen(SECHZIG, 0, 4), [
    { zeit: 0, betont: true }, { zeit: 1, betont: false }, { zeit: 2, betont: true }, { zeit: 3, betont: false },
  ]);
});

test('96 Schläge pro Minute sind genau 288 in drei Minuten und hören dann auf', () => {
  const alle = schlaegeZwischen({ ...STUFE, dauer: 180 }, 0, 1000);
  assert.equal(alle.length, 288);
  assert.equal(alle.at(-1).zeit, 179.375);
  assert.equal(alle.filter(({ betont }) => betont).length, 72);
});

test('in Häppchen geplant entsteht derselbe Takt, ohne Lücke und ohne doppelten Schlag', () => {
  const grenzen = [-3, -2.4, -0.1, 0, 0.625, 1.3, 1.31, 7, 12.5, 20];
  const gestueckelt = grenzen.slice(1).flatMap((bis, stelle) => schlaegeZwischen(STUFE, grenzen[stelle], bis));
  assert.deepEqual(gestueckelt, schlaegeZwischen(STUFE, -3, 20));
});

test('vor dem Start zählt das Metronom ganze Wiederholungen ein, mindestens drei Schläge', () => {
  assert.deepEqual([SECHZIG, STUFE, { bpm: 60, worte: ['runter', 'runter', 'rauf'] }].map(vorzaehlerVon), [4, 4, 3]);
  assert.deepEqual(schlaegeZwischen(SECHZIG, -10, 0.5).map(({ zeit }) => zeit), [-4, -3, -2, -1, 0]);
  assert.equal(schlaegeZwischen(STUFE, -10, 0)[0].zeit, -2.5);
  assert.equal(schlaegeZwischen(STUFE, -10, 0)[0].betont, true);
});

test('stelleIm nennt das Wort, das gerade dran ist', () => {
  assert.deepEqual([0, 0.99, 1, 2, 3.5].map((sekunden) => stelleIm(SECHZIG, sekunden)), [0, 0, 1, 0, 1]);
  assert.deepEqual([0, 0.625, 1.25, 1.875, 2.5].map((sekunden) => stelleIm(STUFE, sekunden)), [0, 1, 2, 3, 0]);
  assert.equal(stelleIm(SECHZIG, -1), 1, 'auch beim Einzählen');
  assert.equal(stelleIm(SECHZIG, -5), undefined, 'davor ist Ruhe');
});
