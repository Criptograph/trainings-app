// Prüft Messrauschen und Schwellen (Auftrag, Anhang 1, Teil 6). Die Beispiele aus dem Anhang sind Pflicht.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bereichAus, grenzenVon, rauschenVon, schwellenVon, tWert } from '../../app/messrauschen.js';

const BEISPIEL = [22, 24, 23, 21, 23];
const nah = (wert, soll, genau = 0.005) => assert.ok(Math.abs(wert - soll) <= genau, `${wert} statt ${soll}`);

test('Pflichtbeispiel Liegestütze: Mittel 22,6, Rauschen 1,140, Schwellen 3,47 und 4,48', () => {
  const { mittel, s } = rauschenVon(BEISPIEL);
  nah(mittel, 22.6, 1e-9);
  nah(s, 1.140, 0.0005);
  const { start, zwischen, eigene } = schwellenVon('liegestuetze', { werte: BEISPIEL });
  nah(start, 3.47);
  nah(zwischen, 4.48);
  assert.equal(eigene, true);
  assert.equal(grenzenVon('liegestuetze', mittel, start).besserAb, 27);
});

test('Pflichtbeispiel ohne Schwankung: Die Untergrenze greift, Fortschritt ab 13', () => {
  const werte = [12, 12, 12, 12, 12];
  assert.equal(rauschenVon(werte).s, 0);
  const { start, zwischen } = schwellenVon('liegestuetze', { werte });
  assert.deepEqual([start, zwischen], [1, 1]);
  assert.equal(grenzenVon('liegestuetze', 12, start).besserAb, 13);
});

test('die Untergrenze ist 1 Wiederholung, 1 Sekunde, 0,5 cm oder 1 Schlag', () => {
  const untergrenze = (name) => schwellenVon(name, { werte: [50, 50, 50] }).start;
  assert.deepEqual(['klimmzuege', 'seitstuetz', 'knieZurWand', 'stufentest'].map(untergrenze), [1, 1, 0.5, 1]);
});

test('die t-Werte stehen wie in der Tabelle, danach geht es weiter und nie unter 2,042', () => {
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8, 9].map(tWert), [4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262]);
  assert.equal(tWert(10), 2.228);
  assert.equal(tWert(30), 2.042);
  assert.equal(tWert(200), 2.042);
  for (let grade = 3; grade <= 40; grade += 1) assert.ok(tWert(grade) <= tWert(grade - 1));
});

test('mit drei Werten gilt der größere t-Wert, und die Schwelle ist noch grob', () => {
  const drei = schwellenVon('liegestuetze', { werte: [22, 24, 23] });
  nah(drei.start, 4.303 * 1 * Math.sqrt(4 / 3));
  assert.equal(drei.grob, true);
  assert.equal(schwellenVon('liegestuetze', { werte: [22, 24, 23, 21] }).grob, true);
  assert.equal(schwellenVon('liegestuetze', { werte: BEISPIEL }).grob, false);
});

test('ein Paar aus Großem Test und Nachtest verfeinert das Rauschen', () => {
  const { s, freiheitsgrade } = rauschenVon(BEISPIEL, [2]);
  nah(s, Math.sqrt((4 * 1.3 + 2) / 5), 1e-9);
  assert.equal(freiheitsgrade, 5);
  nah(schwellenVon('liegestuetze', { werte: BEISPIEL, paare: [2] }).start, 2.571 * 1.2 * Math.sqrt(1.2));
  assert.equal(schwellenVon('liegestuetze', { werte: [22, 24, 23], paare: [1, -1] }).grob, false);
});

test('unter drei Werten gelten die vorläufigen Schwellen', () => {
  assert.equal(rauschenVon([22, 24]), undefined);
  const { start, zwischen, eigene } = schwellenVon('liegestuetze', { werte: [22, 24] });
  assert.deepEqual([start, zwischen, eigene], [5, 7, false]);
  const vorlaeufig = (name, mehr = {}) => schwellenVon(name, { werte: [], ...mehr })?.zwischen;
  assert.equal(vorlaeufig('klimmzuege'), 2);
  assert.equal(vorlaeufig('wadenheben'), 6);
  assert.equal(vorlaeufig('stufentest'), 14);
  assert.equal(vorlaeufig('knieZurWand'), 1.1);
  assert.equal(vorlaeufig('sitAndReach'), 13);
  assert.equal(vorlaeufig('schuerzengriff'), 3);
});

test('Anteile beziehen sich auf den Wert, mit dem verglichen wird', () => {
  const vorlaeufig = (name, bezug, mehr) => schwellenVon(name, { werte: [], bezug, ...mehr })?.zwischen;
  assert.equal(vorlaeufig('seitstuetz', 60), 24);
  assert.equal(vorlaeufig('bruecke', 60), 30);
  assert.equal(vorlaeufig('hang', 50), 10);
  assert.equal(vorlaeufig('seitstuetz', 1), 1, 'nie unter einer Sekunde');
  assert.equal(schwellenVon('seitstuetz', { werte: [50, 70] }).start, 24, 'ohne Angabe zählt das Mittel');
});

test('beim Sprung sinkt die vorläufige Schwelle nach drei Terminen', () => {
  assert.equal(schwellenVon('sprung', { werte: [], termine: 2 }).zwischen, 29);
  assert.equal(schwellenVon('sprung', { werte: [], termine: 3 }).zwischen, 10);
});

test('Y-Balance hat nur in Prozent der Beinlänge eine Schwelle, manche Tests gar keine', () => {
  assert.equal(schwellenVon('yBalance', { werte: [], einheit: 'prozent' }).zwischen, 12);
  assert.equal(schwellenVon('yBalance', { werte: [], einheit: 'cm' }), undefined);
  for (const name of ['einbeinstand', 'brustheben', 'stepdown']) assert.equal(schwellenVon(name, { werte: [] }), undefined);
});

test('beim Stufentest ist weniger besser, die Grenzen drehen sich', () => {
  assert.deepEqual(grenzenVon('stufentest', 104, 7.2), { besserAb: 96, schlechterAb: 112 });
  assert.deepEqual(grenzenVon('liegestuetze', 22.6, 3.47), { besserAb: 27, schlechterAb: 19 });
});

test('Zentimeter haben Grenzen auf eine Stelle, ohne Rundungsfehler', () => {
  assert.deepEqual(grenzenVon('knieZurWand', 10, 0.5), { besserAb: 10.5, schlechterAb: 9.5 });
  assert.deepEqual(grenzenVon('knieZurWand', 10.23, 1.1), { besserAb: 11.4, schlechterAb: 9.1 });
});

test('der übliche Bereich reicht vom letzten Wert unten bis zum letzten Wert oben, nie unter null', () => {
  assert.deepEqual(bereichAus('liegestuetze', { besserAb: 27, schlechterAb: 19 }), { von: 20, bis: 26 });
  assert.deepEqual(bereichAus('stufentest', { besserAb: 96, schlechterAb: 112 }), { von: 97, bis: 111 });
  assert.deepEqual(bereichAus('knieZurWand', { besserAb: 11.4, schlechterAb: 9.1 }), { von: 9.2, bis: 11.3 });
  assert.deepEqual(bereichAus('klimmzuege', { besserAb: 4, schlechterAb: -1 }), { von: 0, bis: 3 });
});
