// Prüft S9 bis S14 und S17 bis S24 (Auftrag, Anhang 2, Teil 3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { summeVon } from '../../app/auswertung.js';
import { trainingsreihen } from '../../app/reihen.js';
import {
  einstiegswerte, haltenUeberSaetze, langeNicht, letztePyramide, levelupWeg, lieblingsuebungen, platzwirkung, rekorde, reserveVerlauf,
  seitenvergleich, zeitBisLevelup,
} from '../../app/uebungsstatistik.js';

const tag = (nummer, monat = 11) => `2026-${monat}-${String(nummer).padStart(2, '0')}`;
const um = (sekunden) => new Date(Date.UTC(2026, 10, 1, 10, 0, sekunden)).toISOString();
// reihen: [[varianteId, [Zahl oder { … }, …]], …], jede in einer eigenen Gruppe
const training = (id, datum, reihen, mehr = {}) => ({
  id, methode: 'intervallsatz', datum, beginn: `${datum}T10:00:00.000Z`,
  tatsaechlich: reihen.map(([varianteId]) => ({ trainiertSekunden: 540, uebungen: [{ varianteId }] })),
  saetze: reihen.flatMap(([varianteId, werte], gruppe) => werte.map((wert, platz) =>
    ({ gruppe, stelle: 0, varianteId, nummer: platz + 1, ...(typeof wert === 'number' ? { wiederholungen: wert } : wert) }))),
  ...mehr,
});
const uebungen = { a: { id: 'a', name: 'A' }, b: { id: 'b', name: 'B' }, c: { id: 'c', name: 'C' } };
const katalog = { uebungVon: (id) => uebungen[id[0]], varianteVon: (id) => ({ id, uebungId: id[0] }), istEinseitig: () => false };
const seiten = (links, rechts) => ({ wiederholungen: Math.min(links, rechts), seiten: { links, rechts } });

// S9 und S10

test('S9: die Übung aus den meisten Trainings, insgesamt und in den letzten 12 Monaten', () => {
  const alt = [1, 2, 3].map((nummer) => training(`x${nummer}`, `2025-01-0${nummer}`, [['b1', [5]]]));
  const neu = [1, 2].map((nummer) => training(`n${nummer}`, tag(nummer), [['a1', [5]], ['a2', [5]]]));
  assert.deepEqual(lieblingsuebungen([...neu, ...alt], katalog, '2026-11-20'), { gesamt: { namen: ['B'], male: 3 }, jahr: { namen: ['A'], male: 2 } });
});

test('S9: Bei Gleichstand stehen alle da', () => {
  assert.deepEqual(lieblingsuebungen([training('1', tag(1), [['b1', [5]], ['a1', [5]]])], katalog, tag(2)).gesamt, { namen: ['A', 'B'], male: 1 });
});

test('S10: Tage seit dem letzten Mal, nur Übungen mit zwei Einsätzen, die ältesten zuerst', () => {
  const historie = [training('4', tag(20), [['a1', [5]]]), training('3', tag(10), [['b1', [5]], ['c1', [5]]]), training('2', tag(5), [['b1', [5]], ['a1', [5]]])];
  assert.deepEqual(langeNicht(historie, katalog, tag(25)), [{ id: 'b', name: 'B', tage: 15 }, { id: 'a', name: 'A', tage: 5 }]);
});

// S12

test('S12: Satz 3 geteilt durch Satz 1, nur mit allen drei Sätzen', () => {
  const historie = [
    training('3', tag(3), [['a1', [12, 13, 12]]]), training('2', tag(2), [['a1', [10, 9]]]), training('1', tag(1), [['a1', [10, 9, 8]]]),
    training('0', tag(1), [['a1', [10, 9, 8]]], { methode: 'supersatz' }),
  ];
  assert.deepEqual(haltenUeberSaetze(historie, 'a1').map(({ anteil, alleVoll }) => [anteil, alleVoll]), [[0.8, false], [1, true]]);
});

// S13 und S14

test('S13: die Stufen des letzten Stufenintervalls der Reihe nach, die höchste ist markiert', () => {
  const eines = training('1', tag(1), [['a1', [1, 2, 3, 2, 1]]], { methode: 'stufenintervall' });
  const { datum, stufen, hoechste } = letztePyramide([eines], 'a1');
  assert.deepEqual([datum, stufen.map(({ wert }) => wert), hoechste], [tag(1), [1, 2, 3, 2, 1], 3]);
  assert.equal(letztePyramide([training('1', tag(1), [['a1', [1, 2]]])], 'a1'), undefined);
});

test('S14: Sekunden zwischen den Einträgen, Median aufwärts und abwärts', () => {
  const werte = [[1, 0], [2, 10], [3, 30], [2, 70], [1, 90]].map(([wiederholungen, zeit]) => ({ wiederholungen, zeit: um(zeit) }));
  const { zeiten, aufwaerts, abwaerts } = letztePyramide([training('1', tag(1), [['a1', werte]], { methode: 'stufenintervall' })], 'a1');
  assert.deepEqual(zeiten, [{ nummer: 2, sekunden: 10 }, { nummer: 3, sekunden: 20 }, { nummer: 4, sekunden: 40 }, { nummer: 5, sekunden: 20 }]);
  assert.deepEqual([aufwaerts, abwaerts], [15, 30]);
});

test('S14: ohne Uhrzeit und bei nachgetragenen Trainings gibt es keine Zeiten', () => {
  const mitZeit = [1, 2].map((zahl) => ({ wiederholungen: zahl, zeit: um(zahl * 10) }));
  const zeitenVon = (werte, mehr) => letztePyramide([training('1', tag(1), [['a1', werte]], { methode: 'stufenintervall', ...mehr })], 'a1').zeiten;
  assert.deepEqual([zeitenVon([1, 2]), zeitenVon(mitZeit, { nachgetragen: true }), zeitenVon(mitZeit).length], [[], [], 1]);
});

// S17 und S18

const punkte = (werte, uebungsplatz = 1) => werte.map((wert, stelle) => ({ id: `t${stelle}`, datum: tag(stelle + 1), beginn: `${tag(stelle + 1)}T10:00:00.000Z`, wert, wiederholung: 1, uebungsplatz }));

test('S17: Abweichung vom Median der fünf davor nach Platz im Training, ab zehn Werten je Platz', () => {
  const erste = { punkte: punkte([...Array(5).fill(10), 12, ...Array(9).fill(10)]) };
  const zweite = { punkte: punkte(Array(14).fill(10), 2) };
  assert.deepEqual(platzwirkung([erste, zweite]).map(({ platz, zahl, anteil }) => [platz, zahl, Math.round(anteil * 1000) / 1000]), [[1, 10, 0.02], [2, 9, 0]]);
});

test('S18: jeder neue Bestwert je Reihe ab dem zweiten Wert, gefeiert ab dem fünften, der neueste zuerst', () => {
  const liste = rekorde([{ varianteId: 'a1', punkte: punkte([10, 12, 11, 12, 13]) }]);
  assert.deepEqual(liste.map(({ varianteId, datum, wert, bisher, gefeiert }) => [varianteId, datum, wert, bisher, gefeiert]),
    [['a1', tag(5), 13, 12, true], ['a1', tag(2), 12, 10, false]]);
  assert.deepEqual(rekorde([{ punkte: punkte([10]) }]), []);
});

// S19 bis S21

const LEVELUPS = [
  { id: 'l2', datum: tag(20), erstellt: '2', uebungId: 'a', trainingId: 't5', alteVarianteId: 'a2', neueVarianteId: 'a3' },
  { id: 'l1', datum: tag(15), erstellt: '1', uebungId: 'a', trainingId: 't3', alteVarianteId: 'a1', neueVarianteId: 'a2' },
  { id: 'lb', datum: tag(16), erstellt: '3', uebungId: 'b', trainingId: 't3', alteVarianteId: 'b1', neueVarianteId: 'b2' },
];
const WEG = [
  training('t5', tag(20), [['a3', [5]]]), training('t4', tag(17), [['a2', [6]]]), training('t3', tag(15), [['a2', [5]]]),
  training('t2', tag(8), [['a1', [9]]]), training('t1', tag(1), [['a1', [8]]]),
];

test('S19: die Varianten einer Übung mit Datum, die erste zuerst', () => {
  assert.deepEqual(levelupWeg(LEVELUPS, WEG, 'a').map(({ varianteId, datum, levelup }) => [varianteId, datum, levelup?.id]),
    [['a1', tag(1), undefined], ['a2', tag(15), 'l1'], ['a3', tag(20), 'l2']]);
  assert.deepEqual(levelupWeg(LEVELUPS, WEG, 'c'), []);
});

test('S20: vom ersten Training mit der alten Variante bis zum Level-up, in Wochen und Einheiten', () => {
  assert.deepEqual(zeitBisLevelup(LEVELUPS[1], WEG), { wochen: 2, einheiten: 2 });
  assert.deepEqual(zeitBisLevelup({ ...LEVELUPS[1], alteVarianteId: 'a9' }, WEG), undefined);
});

test('S21: der Median der ersten drei Werte neben den ersten drei der alten Variante, nur bei gleicher Methode', () => {
  const historie = [
    ...[5, 6, 7].map((wert, stelle) => training(`n${stelle}`, tag(20 + stelle), [['a2', [wert]]])),
    ...[9, 10, 14, 20].map((wert, stelle) => training(`v${stelle}`, tag(1 + stelle), [['a1', [wert]]])),
  ].toSorted((a, b) => (a.beginn < b.beginn ? 1 : -1));
  const vergleiche = (liste) => einstiegswerte(LEVELUPS[1], trainingsreihen(liste, katalog));
  assert.deepEqual(vergleiche(historie).map(({ methode, alt, neu, fehlen }) => [methode, alt, neu, fehlen]), [['intervallsatz', 10, 6, 0]]);
  assert.deepEqual(vergleiche(historie.slice(1)).map(({ neu, fehlen }) => [neu, fehlen]), [[undefined, 1]]);
});

// S22

test('S22: Median von links minus rechts und der Anteil am größeren Wert, alte Zahlen ohne Seiten zählen nicht', () => {
  const werte = [seiten(10, 8), seiten(10, 9), seiten(10, 8), 10];
  const { saetze, median, anteil, punkte: verlauf } = seitenvergleich([training('1', tag(1), [['a1', werte]])], new Set(['a1']));
  assert.deepEqual([saetze, median, anteil, verlauf.length], [3, 2, 0.2, 1]);
  assert.equal(summeVon('intervallsatz', [{ varianteId: 'a1', ...seiten(10, 8) }], () => true), 18);
  assert.equal(summeVon('intervallsatz', [{ varianteId: 'a1', wiederholungen: 10 }], () => true), 20);
});

test('S22: Ein Hinweis kommt erst, wenn dieselbe Seite dreimal nacheinander deutlich vorn liegt', () => {
  const hinweis = (...tage) => seitenvergleich(tage.map(([l, r], stelle) => training(`t${stelle}`, tag(stelle + 1), [['a1', [seiten(l, r)]]])).reverse(), new Set(['a1'])).hinweis;
  assert.deepEqual(hinweis([10, 10], [12, 9], [12, 9], [12, 9]), { seite: 'links', prozent: 25 });
  assert.equal(hinweis([12, 9], [12, 9]), undefined);
  assert.equal(hinweis([12, 9], [9, 12], [12, 9]), undefined);
  assert.equal(hinweis([12, 11], [12, 11], [12, 11]), undefined, 'unter 15 %');
  assert.equal(hinweis([5, 4], [5, 4], [5, 4]), undefined, 'nur eine Wiederholung Unterschied');
  assert.equal(hinweis([2, 20], [20, 2], [12, 9], [12, 9], [12, 9]), undefined, 'kleiner als das eigene Schwanken');
});

test('S22: Im Zirkel ist nichts gezählt', () => {
  assert.equal(seitenvergleich([training('1', tag(1), [['a1', [seiten(10, 8)]]], { methode: 'zirkel' })], new Set(['a1'])).saetze, 0);
});

// S24

test('S24: Reserve nach Satz 3 neben den Wiederholungen von Satz 3', () => {
  const historie = [training('2', tag(2), [['a1', [10, 9, { wiederholungen: 8, reserve: 0 }]]]), training('1', tag(1), [['a1', [10, 9, 8]]])];
  assert.deepEqual(reserveVerlauf(historie, 'a1').map(({ datum, reserve, wiederholungen }) => [datum, reserve, wiederholungen]), [[tag(2), 0, 8]]);
});
