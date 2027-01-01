// Prüft, wann das Feuerwerk kommt: nach jedem Block genau einmal (Konzept, Kapitel 9.5).
import test from 'node:test';
import assert from 'node:assert/strict';
import { findeBlockfeier } from '../../app/feierregel.js';
import { berechneFortschritt, persoenlicherPlan } from '../../app/fortschritt.js';

// Vier Blöcke zu zwei Einheiten: e1 und e2, e3 und e4, …
const BUCH = Array.from({ length: 8 }, (_, i) => ({
  id: `e${i + 1}`, nummer: i + 1, block: Math.floor(i / 2) + 1, blockName: ['Ausdauer', 'Kraft', 'Schnellkraft', 'Alles'][Math.floor(i / 2)],
  planwoche: Math.floor(i / 2) + 1, tag: (i % 2) + 1, methode: 'stufenintervall', gruppen: [{ dauerSekunden: 450, uebungen: [{ varianteId: 'a' }] }],
}));
const trainings = (anzahl) => Array.from({ length: anzahl }, (_, i) => ({
  id: `t${i}`, art: 'programm', einheitId: `e${i + 1}`, methode: 'stufenintervall', beginn: new Date(Date.UTC(2026, 11, 1 + i, 18)).toISOString(),
}));
const fertig = (nummer) => ({ id: `zyklus-1-block-${nummer}`, block: nummer, abgeschlossen: '2026-12-20T18:00:00.000Z' });
const stand = (anzahl, entscheidungen = []) => ({ zyklus: 1, ...berechneFortschritt(persoenlicherPlan(BUCH, []), entscheidungen, trainings(anzahl)) });

test('mitten im Block und ohne Plan gibt es kein Feuerwerk', () => {
  assert.equal(findeBlockfeier(stand(0)), undefined);
  assert.equal(findeBlockfeier(stand(1)), undefined);
  assert.equal(findeBlockfeier({ zyklus: 1, ...berechneFortschritt([], [], []) }), undefined);
});

test('am Ende von Block 1 kommt das Feuerwerk von Block 1', () => {
  const feier = findeBlockfeier(stand(2));
  assert.deepEqual([feier.kennung, feier.farbe, feier.titel, feier.name, feier.weiter], ['1-1', 1, 'Block 1 geschafft', 'Ausdauer', 'Weiter mit Block 2']);
  assert.equal(feier.zahl, '2 von 2 Einheiten');
});

test('jedes Feuerwerk kommt nur einmal', () => {
  assert.equal(findeBlockfeier(stand(2), ['1-1']), undefined);
  assert.ok(findeBlockfeier(stand(2), ['1-2']));
  assert.equal(findeBlockfeier({ ...stand(2), zyklus: 2 }, ['1-1']).kennung, '2-1'); // Im nächsten Zyklus wird wieder gefeiert.
});

test('nach Block 4 feiert das Feuerwerk das ganze Programm', () => {
  const programm = stand(8);
  const mitAllem = programm.lage === 'geschafft' ? programm : stand(8, [1, 2, 3, 4].map(fertig));
  assert.equal(mitAllem.lage, 'geschafft');
  const feier = findeBlockfeier(mitAllem);
  assert.deepEqual([feier.kennung, feier.farbe, feier.name, feier.weiter, feier.zahl], ['1-4', 4, 'Das ganze Programm', 'Abschlusstest eintragen', '8 von 8 Einheiten']);
});
