// Namen von Trainings und die Auswahl „Zählt als“ über mehrere Zyklen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nenneTraining } from '../../app/bezeichnung.js';
import { findePlatz, liesZuordnung, zeichneZuordnung } from '../../app/zuordnung.js';
import { berechneProgramm } from '../../app/zyklus.js';

const einheit = (nummer, block, methode) => ({
  id: `e${nummer}`, nummer, block, blockName: `Name ${block}`, planwoche: block, tag: nummer, bereich: 'Drücken', methode,
  gruppen: [{ dauerSekunden: 300, uebungen: [{ varianteId: 'v1' }] }],
});
const buchplan = [einheit(1, 1, 'stufenintervall'), einheit(2, 2, 'zirkel')];
const training = (id, einheitId, tag, zyklus) =>
  ({ id, art: 'programm', einheitId, beginn: `${tag}T08:00:00.000Z`, datum: tag, ...(zyklus && { zyklus }) });
const ERSTER = [training('t1', 'e1', '2026-11-02'), training('t2', 'e2', '2026-11-04')];
const abschluss = (nummer, ende) => ({ id: `zyklus-${nummer}`, nummer, ende });

const programmMit = ({ trainings = ERSTER, zyklen = [] } = {}) =>
  berechneProgramm({ buchplan, abweichungen: [], entscheidungen: [], trainings, zyklen, levelups: [], varianten: [] });
const gruppenIn = (html) => [...html.matchAll(/<optgroup label="([^"]*)"/g)].map(([, name]) => name);

test('ab dem zweiten Zyklus steht er im Namen', () => {
  assert.equal(nenneTraining(training('a', 'e1', '2026-11-02'), buchplan), 'Einheit 1 · Drücken');
  assert.equal(nenneTraining(training('a', 'e1', '2026-12-02', 2), buchplan), 'Zyklus 2, Einheit 1 · Drücken');
  assert.equal(nenneTraining({ art: 'programm', einheitId: 'weg', zyklus: 2 }, buchplan), 'Zyklus 2, Programmeinheit');
  assert.equal(nenneTraining({ art: 'frei' }, buchplan), 'Freie Einheit');
});

test('im ersten Zyklus sieht die Auswahl aus wie bisher', () => {
  const html = zeichneZuordnung(programmMit(), { gewaehlt: 'e1' });
  assert.deepEqual(gruppenIn(html), ['Block 1: Name 1', 'Block 2: Name 2', 'Außerhalb des Programms']);
  assert.match(html, /<option value="e1" selected>Einheit 1 · Drücken, erledigt<\/option>/);
});

test('zur Auswahl stehen der neueste und der Zyklus davor, der neueste zuerst', () => {
  const programm = programmMit({ zyklen: [abschluss(1, '2026-11-05'), abschluss(2, '2026-12-05')] });
  assert.deepEqual(gruppenIn(zeichneZuordnung(programm, { gewaehlt: 'frei' })), [
    'Zyklus 3, Block 1: Name 1', 'Zyklus 3, Block 2: Name 2', 'Zyklus 2, Block 1: Name 1', 'Zyklus 2, Block 2: Name 2',
    'Außerhalb des Programms',
  ]);
});

test('ein Training aus einem älteren Zyklus behält seinen zur Auswahl', () => {
  const programm = programmMit({ zyklen: [abschluss(1, '2026-11-05'), abschluss(2, '2026-12-05')] });
  const html = zeichneZuordnung(programm, { gewaehlt: 'e1', ausser: 't1' });
  assert.ok(gruppenIn(html).includes('Zyklus 1, Block 1: Name 1'));
  assert.match(html, /<option value="e1" selected>Einheit 1 · Drücken<\/option>/);
});

// Das geschlossene Auswahlfeld zeigt auf dem iPhone nur den Namen, nicht die Überschrift darüber.
test('auch in der Auswahl steht der Zyklus im Namen', () => {
  const programm = programmMit({ zyklen: [abschluss(1, '2026-11-05')] });
  assert.match(zeichneZuordnung(programm, { gewaehlt: 'zyklus-2/e1' }), /selected>Zyklus 2, Einheit 1 · Drücken<\/option>/);
});

test('nur Einheiten mit derselben Methode stehen zur Auswahl', () => {
  assert.deepEqual(gruppenIn(zeichneZuordnung(programmMit(), { gewaehlt: 'e2', methode: 'zirkel' })),
    ['Block 2: Name 2', 'Außerhalb des Programms']);
});

test('eine Einheit, die im Plan fehlt, bleibt auswählbar', () => {
  assert.match(zeichneZuordnung(programmMit(), { gewaehlt: 'weg' }), /<option value="weg" selected>Programmeinheit<\/option>/);
});

test('die Wahl bringt Zyklus, Runde und Inhalt der Einheit mit', () => {
  const programm = programmMit({ zyklen: [abschluss(1, '2026-11-05')] });
  const alt = liesZuordnung(programm, 'e1');
  assert.deepEqual([alt.art, alt.einheitId, alt.zyklus, alt.runde, alt.methode], ['programm', 'e1', 1, undefined, 'stufenintervall']);
  assert.equal(liesZuordnung(programm, 'zyklus-2/e2').zyklus, 2);
  assert.deepEqual(liesZuordnung(programm, 'kurz'), { art: 'kurz' });
  assert.equal(liesZuordnung(programm, 'weg'), undefined);
});

test('ein Platz lässt sich in jedem Zyklus finden', () => {
  const programm = programmMit({ zyklen: [abschluss(1, '2026-11-05')] });
  assert.equal(findePlatz(programm, 'e1').training.id, 't1');
  assert.equal(findePlatz(programm, 'zyklus-2/e1').training, undefined);
});
