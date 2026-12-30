// Aufteilung einer Seite in Bereiche für die MacBook-Ansicht (Konzept, Kapitel 9.7).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ordneInBereiche } from '../../app/bereiche.js';

const ordne = (namen) => ordneInBereiche(namen.split(' ').filter(Boolean).map((tagName) => ({ tagName })))
  .map(({ art, elemente }) => `${art}: ${elemente.map(({ tagName }) => tagName).join(' ')}`);

test('Jede Überschrift beginnt einen Bereich mit allem, was darunter steht', () => {
  assert.deepEqual(ordne('H2 P UL H2 DL'), ['bereich: H2 P UL', 'bereich: H2 DL']);
});

test('Was vor der ersten Überschrift steht, ist der Anfang der Seite', () => {
  assert.deepEqual(ordne('DL P H2 UL'), ['anfang: DL P', 'bereich: H2 UL']);
});

test('Ein eigener Abschnitt bleibt für sich, wie er ist', () => {
  assert.deepEqual(ordne('P SECTION SECTION H2 UL'), ['anfang: P', 'fertig: SECTION', 'fertig: SECTION', 'bereich: H2 UL']);
});

test('Eine Überschrift über mehreren Abschnitten steht über der ganzen Breite', () => {
  assert.deepEqual(ordne('H2 SECTION SECTION'), ['anfang: H2', 'fertig: SECTION', 'fertig: SECTION']);
  assert.deepEqual(ordne('H2 P SECTION SECTION'), ['anfang: H2 P', 'fertig: SECTION', 'fertig: SECTION']);
});

test('Was nach Abschnitten ohne Überschrift folgt, geht über die ganze Breite', () => {
  assert.deepEqual(ordne('SECTION P DETAILS H2 DL'), ['fertig: SECTION', 'anfang: P DETAILS', 'bereich: H2 DL']);
});

test('Eine leere Seite hat keine Bereiche', () => {
  assert.deepEqual(ordne(''), []);
});

test('Bereiche stehen fest abwechselnd links und rechts, damit beim Aufklappen keiner die Seite wechselt', () => {
  const spalten = (namen) => ordneInBereiche(namen.split(' ').map((tagName) => ({ tagName }))).map(({ spalte }) => spalte);
  assert.deepEqual(spalten('H2 P H2 H2'), [1, 2, 1]);
  assert.deepEqual(spalten('SECTION SECTION SECTION H2 UL'), [1, 2, 1, 2]);
  // Nach einem Teil über die ganze Breite geht es wieder links los.
  assert.deepEqual(spalten('P SECTION DETAILS H2 H2'), [undefined, 1, undefined, 1, 2]);
  assert.deepEqual(spalten('H2 UL H2 SECTION SECTION'), [1, undefined, 1, 2]);
});
