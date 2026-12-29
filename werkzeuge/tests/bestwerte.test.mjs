// Prüft die Bestwerte je Variante und Methode (Konzept, Kapitel 5.2 und Annahme 10).
import test from 'node:test';
import assert from 'node:assert/strict';
import { beschreibeBestwert, beschreibeVergleich, bestwertVon, beurteile } from '../../app/bestwerte.js';

const einseitig = (varianteId) => varianteId === 'links-rechts';

// Ein gespeichertes Training. gruppen: [[Sekunden, { Variante: Zahlen, … }], …], jede Variante ist eine Stelle der Gruppe
function training(id, tag, methode, gruppen, mehr = {}) {
  return {
    id, methode, beginn: `2026-12-${tag}T08:00:00.000Z`,
    tatsaechlich: gruppen.map(([trainiertSekunden, reihen]) =>
      ({ dauerSekunden: 450, trainiertSekunden, uebungen: Object.keys(reihen).map((varianteId) => ({ varianteId })) })),
    saetze: gruppen.flatMap(([, reihen], gruppe) => Object.entries(reihen).flatMap(([varianteId, zahlen], stelle) =>
      zahlen.flatMap((wiederholungen, platz) => (wiederholungen === undefined ? [] : [{ varianteId, gruppe, stelle, nummer: platz + 1, wiederholungen }])))),
    ...mehr,
  };
}
const best = (historie, methode, varianteId = 'a') => bestwertVon(historie, { methode, varianteId, istEinseitig: einseitig });

// Die Tabelle aus Kapitel 5.2

test('Stufenintervall: höchste Stufe und Wiederholungen pro Minute', () => {
  // 1 bis 6 und wieder herunter sind 36 Wiederholungen in 7:30
  assert.deepEqual(best([training('1', '01', 'stufenintervall', [[450, { a: [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1] }]])], 'stufenintervall'),
    { stufe: 6, proMinute: 4.8 });
});

test('Stufenintervall: beide Werte können aus verschiedenen Trainings kommen', () => {
  assert.deepEqual(best([
    training('2', '02', 'stufenintervall', [[600, { a: [8] }]]),
    training('1', '01', 'stufenintervall', [[60, { a: [5, 5] }]]),
  ], 'stufenintervall'), { stufe: 8, proMinute: 10 });
});

test('Stufenintervall: es zählt die tatsächliche Dauer, nicht die geplante', () => {
  assert.equal(best([training('1', '01', 'stufenintervall', [[600, { a: [10, 10] }]])], 'stufenintervall').proMinute, 2);
});

test('Intervallsatz: Summe der drei Sätze, zusätzliche Sätze zählen nicht mit', () => {
  assert.deepEqual(best([training('1', '01', 'intervallsatz', [[540, { a: [12, 10, 8] }]])], 'intervallsatz'), { summe: 30 });
  assert.deepEqual(best([training('1', '01', 'intervallsatz', [[720, { a: [12, 10, 8, 12] }]])], 'intervallsatz'), { summe: 30 });
  assert.deepEqual(best([training('1', '01', 'intervallsatz', [[540, { a: [12, undefined, 8] }]])], 'intervallsatz'), { summe: 20 });
});

test('Supersatz: Summe je Übung', () => {
  const historie = [training('1', '01', 'supersatz', [[480, { a: [5, 4], b: [12, 11] }]])];
  assert.deepEqual(best(historie, 'supersatz', 'a'), { summe: 9 });
  assert.deepEqual(best(historie, 'supersatz', 'b'), { summe: 23 });
});

test('Hochintensitätssatz: Summe der acht Runden', () => {
  assert.deepEqual(best([training('1', '01', 'hochintensitaet', [[240, { a: [10, 10, 10, 9, 9, 8, 8, 8] }]])], 'hochintensitaet'), { summe: 72 });
  assert.deepEqual(best([training('1', '01', 'hochintensitaet', [[300, { a: Array(10).fill(10) }]])], 'hochintensitaet'), { summe: 80 });
});

test('Zirkel: Zahl der Runden, für jede Übung darin', () => {
  const historie = [training('1', '01', 'zirkel', [[1200, { a: [6, 6, 6], 'links-rechts': [12, 12, 12] }]])];
  assert.deepEqual(best(historie, 'zirkel', 'a'), { runden: 3 });
  assert.deepEqual(best(historie, 'zirkel', 'links-rechts'), { runden: 3 });
});

// Nachbrenner und einseitige Übungen

test('Nachbrenner: jede Übung hat ihren Wert, gerechnet über die ganze Dauer', () => {
  const historie = [training('1', '01', 'stufenintervall', [[600, { a: [1, 2, 3, 4], b: [5, 5, 5, 5] }]])];
  assert.deepEqual(best(historie, 'stufenintervall', 'a'), { stufe: 4, proMinute: 1 });
  assert.deepEqual(best(historie, 'stufenintervall', 'b'), { stufe: 5, proMinute: 2 });
});

test('einseitige Übungen: Summen zählen beide Seiten, die Stufe ist die eingetragene Zahl', () => {
  assert.deepEqual(best([training('1', '01', 'intervallsatz', [[540, { 'links-rechts': [8, 8, 8] }]])], 'intervallsatz', 'links-rechts'), { summe: 48 });
  assert.deepEqual(best([training('1', '01', 'stufenintervall', [[600, { 'links-rechts': [4, 6] }]])], 'stufenintervall', 'links-rechts'), { stufe: 6, proMinute: 2 });
});

// Nur Gleiches mit Gleichem

test('jede Variante hat pro Methode einen eigenen Bestwert', () => {
  const historie = [
    training('3', '03', 'intervallsatz', [[540, { schwer: [6, 6, 6] }]]),
    training('2', '02', 'supersatz', [[480, { a: [40, 40] }]]),
    training('1', '01', 'intervallsatz', [[540, { a: [12, 12, 12] }]]),
  ];
  assert.deepEqual(best(historie, 'intervallsatz', 'schwer'), { summe: 18 });
  assert.deepEqual(best(historie, 'intervallsatz', 'a'), { summe: 36 });
  assert.equal(best(historie, 'zirkel', 'a'), undefined);
});

test('kommt eine Variante im Training zweimal vor, zählt die bessere Gruppe, nicht beide zusammen', () => {
  assert.deepEqual(best([training('1', '01', 'intervallsatz', [[540, { a: [10, 10, 10] }], [540, { a: [9, 9, 9] }]])], 'intervallsatz'), { summe: 30 });
});

test('ohne Zahlen, ohne Dauer oder mit lauter Nullen entsteht kein falscher Bestwert', () => {
  assert.equal(best([training('1', '01', 'intervallsatz', [[540, { a: [] }]])], 'intervallsatz'), undefined);
  assert.equal(best([training('1', '01', 'intervallsatz', [[540, { a: [0, 0] }]])], 'intervallsatz'), undefined);
  assert.deepEqual(best([training('1', '01', 'stufenintervall', [[0, { a: [3, 3] }]])], 'stufenintervall'), { stufe: 3 });
});

// Beurteilung eines Trainings

const wert = (urteile, gruppe = 0, stelle = 0) => urteile.find((urteil) => urteil.gruppe === gruppe && urteil.stelle === stelle);

test('verglichen wird nur mit Trainings davor und nie mit der alten Fassung', () => {
  const heute = training('heute', '10', 'intervallsatz', [[540, { a: [10, 10, 10] }]]);
  const historie = [
    training('spaeter', '11', 'intervallsatz', [[540, { a: [20, 20, 20] }]]),
    training('heute', '09', 'intervallsatz', [[540, { a: [15, 15, 15] }]]),
    training('davor', '01', 'intervallsatz', [[540, { a: [9, 9, 9] }]]),
  ];
  assert.deepEqual(wert(beurteile(heute, historie, einseitig)), { gruppe: 0, stelle: 0, leistung: { summe: 30 }, bisher: { summe: 27 } });
});

test('die zweite Gruppe mit derselben Variante muss auch die erste schlagen', () => {
  const heute = training('heute', '10', 'intervallsatz', [[540, { a: [10, 10, 10] }], [540, { a: [8, 8, 8] }]]);
  const urteile = beurteile(heute, [], einseitig);
  assert.equal(wert(urteile, 0).bisher, undefined);
  assert.deepEqual(wert(urteile, 1).bisher, { summe: 30 });
});

// Texte

test('Bestwerte in Worten', () => {
  assert.equal(beschreibeBestwert({ stufe: 6, proMinute: 4.8 }), 'Stufe 6 · 4,8 pro\u00a0Minute');
  assert.equal(beschreibeBestwert({ stufe: 6 }), 'Stufe 6');
  assert.equal(beschreibeBestwert({ summe: 1030 }), '1.030');
  assert.equal(beschreibeBestwert({ runden: 1 }), '1 Runde');
  assert.equal(beschreibeBestwert({ runden: 9 }), '9 Runden');
});

test('der Vergleich sagt, ob es ein erster, neuer oder der alte Bestwert ist', () => {
  assert.deepEqual(beschreibeVergleich({ summe: 30 }, undefined), { neu: true, text: 'Erster Bestwert: 30' });
  assert.deepEqual(beschreibeVergleich({ summe: 31 }, { summe: 30 }), { neu: true, text: 'Neuer Bestwert: 31 (bisher 30)' });
  assert.deepEqual(beschreibeVergleich({ summe: 30 }, { summe: 30 }), { neu: false, text: 'Bestwert: 30' });
  assert.deepEqual(beschreibeVergleich({ summe: 20 }, { summe: 30 }), { neu: false, text: 'Bestwert: 30' });
  assert.deepEqual(beschreibeVergleich({ runden: 9 }, { runden: 8 }), { neu: true, text: 'Neuer Bestwert: 9 Runden (bisher 8)' });
});

test('beim Stufenintervall steht nur da, was sich verbessert hat', () => {
  const bisher = { stufe: 6, proMinute: 4.8 };
  assert.equal(beschreibeVergleich({ stufe: 7, proMinute: 4 }, bisher).text, 'Neuer Bestwert: Stufe 7 (bisher 6)');
  assert.equal(beschreibeVergleich({ stufe: 5, proMinute: 5 }, bisher).text, 'Neuer Bestwert: 5 pro\u00a0Minute (bisher 4,8)');
  assert.equal(beschreibeVergleich({ stufe: 7, proMinute: 5 }, bisher).text, 'Neuer Bestwert: Stufe 7 (bisher 6) · 5 pro\u00a0Minute (bisher 4,8)');
  assert.deepEqual(beschreibeVergleich({ stufe: 5, proMinute: 4 }, bisher), { neu: false, text: 'Bestwert: Stufe 6 · 4,8 pro\u00a0Minute' });
  assert.equal(beschreibeVergleich({ stufe: 5, proMinute: 4 }, { stufe: 6 }).text, 'Neuer Bestwert: 4 pro\u00a0Minute');
});
