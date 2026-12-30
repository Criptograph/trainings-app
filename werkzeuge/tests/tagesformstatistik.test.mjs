// Prüft S28 bis S34 und S53 (Auftrag, Anhang 2, Teil 5 und 8).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bisZurTagesform, formenVon, haerteBeiGleicherArbeit, muskelkaterkarte, nachBonus, nachEnergie, nachRuhetagen, nachSchlaf, trainingslast,
} from '../../app/tagesformstatistik.js';

const katalog = { varianteVon: (id) => ({ uebungId: id }), istEinseitig: () => false };
const training = (id, datum, zahlen = [], mehr = {}) => ({
  id, methode: 'intervallsatz', datum, beginn: `${datum}T10:00:00.000Z`,
  tatsaechlich: [{ dauerSekunden: 540, trainiertSekunden: 540, uebungen: [{ varianteId: 'a' }] }],
  saetze: zahlen.map((wiederholungen, stelle) => ({ varianteId: 'a', gruppe: 0, stelle: 0, nummer: stelle + 1, wiederholungen })), ...mehr,
});
const zirkel = (id, datum, runden) => ({
  ...training(id, datum), methode: 'zirkel',
  tatsaechlich: [{ dauerSekunden: 1200, trainiertSekunden: 1200, uebungen: [{ varianteId: 'a', wiederholungen: 5 }] }],
  saetze: Array.from({ length: runden }, (_, stelle) => ({ varianteId: 'a', gruppe: 0, stelle: 0, nummer: stelle + 1, wiederholungen: 5 })),
});
const tag = (nummer) => `2026-11-${String(nummer).padStart(2, '0')}`;
const wiedervorne = (liste) => liste.toReversed();
const form = (id, datum, wert = 0) => ({ id, datum, beginn: `${datum}T10:00:00.000Z`, wert });
const kurz = (gruppen) => gruppen.map(({ werte }) => werte.map(({ id }) => id));

test('S28: Übungen und Zirkel bekommen eine Tagesform, vorher steht da, wie viele Trainings fehlen', () => {
  const saetze = wiedervorne([1, 2, 3, 4, 5, 6].map((nummer) => training(`t${nummer}`, tag(nummer), [10, 10, nummer === 6 ? 12 : 10])));
  assert.deepEqual(formenVon(saetze, katalog).map(({ id, wert }) => [id, wert]), [['t6', 2]]);
  const runden = wiedervorne([1, 2, 3, 4, 5, 6].map((nummer) => zirkel(`z${nummer}`, tag(nummer), nummer === 6 ? 7 : 8)));
  assert.deepEqual(formenVon(runden, katalog).map(({ id, wert }) => [id, wert]), [['z6', -1]]);
  assert.equal(bisZurTagesform(saetze, katalog), 0);
  assert.equal(bisZurTagesform(saetze.slice(2), katalog), 2);
  assert.equal(bisZurTagesform([], katalog), 6);
});

test('S29: Ruhetage zählen ganze Tage ohne Training davor, ab drei gehören sie zusammen', () => {
  const tage = [1, 2, 2, 4, 7, 11, 25];
  const historie = wiedervorne(tage.map((nummer, stelle) => ({ ...training(`t${stelle}`, tag(nummer)), beginn: `${tag(nummer)}T1${stelle}:00:00.000Z` })));
  const formen = historie.map(({ id, datum, beginn }) => ({ id, datum, beginn, wert: 0 })).reverse();
  assert.deepEqual(kurz(nachRuhetagen(formen, historie)), [['t1', 't2'], ['t3'], ['t4'], ['t5', 't6']]);
});

test('S30: 6 mal 40 Minuten sind 240, je Woche zusammengezählt', () => {
  const minuten = (zahl) => ({ tatsaechlich: [{ trainiertSekunden: zahl * 60, uebungen: [] }] });
  const historie = wiedervorne([
    training('alt', '2026-11-20', [], minuten(30)), // vor der ersten Angabe
    training('a', '2026-12-01', [], { anstrengung: 6, ...minuten(40) }),
    training('b', '2026-12-03', [], { anstrengung: 0, ...minuten(40) }),
    training('c', '2026-12-15', [], minuten(40)),
    training('d', '2026-12-22', [], { anstrengung: 5, ...minuten(30) }), training('e', '2026-12-23', [], minuten(30)),
  ]);
  assert.deepEqual(trainingslast(historie, '2026-12-29'), [
    { ab: '2026-11-30', last: 240, ohne: 0 },
    { ab: '2026-12-07', last: 0, ohne: 0 }, // nicht trainiert
    { ab: '2026-12-14', last: undefined, ohne: 1 }, // trainiert, aber ohne Angabe: nicht null
    { ab: '2026-12-21', last: 150, ohne: 1 },
    { ab: '2026-12-28', last: 0, ohne: 0 },
  ]);
  assert.deepEqual(trainingslast([training('x', '2026-12-01')], '2026-12-29'), []);
});

test('S31: gleicher Inhalt und höchstens 5 % Abweichung bei der Gesamtzahl', () => {
  const mit = (id, nummer, zahl, anstrengung, mehr) => training(id, tag(nummer), [zahl], { anstrengung, ...mehr });
  const andere = { tatsaechlich: [{ dauerSekunden: 540, trainiertSekunden: 540, uebungen: [{ varianteId: 'b' }] }] };
  const historie = wiedervorne([
    mit('zu-wenig', 1, 94, 9), mit('a', 2, 95, 8), mit('b', 3, 100, 7), mit('c', 4, 105, 6), mit('zu-viel', 5, 111, 5),
    mit('ohne', 6, 100, undefined), mit('anderer', 7, 100, 4, andere),
  ]);
  const [erste, zweite] = haerteBeiGleicherArbeit(historie, () => false);
  assert.deepEqual(erste.punkte.map(({ id, wert }) => [id, wert]), [['a', 8], ['b', 7], ['c', 6]]);
  assert.deepEqual([erste.gesamtzahl, erste.methode], [100, 'intervallsatz']);
  assert.deepEqual(zweite.punkte.map(({ id }) => id), ['anderer']);
});

test('S31: Bei Gleichstand gelten die neueren Trainings, und reine Halteübungen fehlen', () => {
  const mit = (id, nummer, zahl) => training(id, tag(nummer), [zahl], { anstrengung: 5 });
  assert.deepEqual(haerteBeiGleicherArbeit(wiedervorne([mit('a', 1, 50), mit('b', 2, 80)]), () => false)[0].punkte.map(({ id }) => id), ['b']);
  assert.deepEqual(haerteBeiGleicherArbeit([training('h', tag(1), [], { anstrengung: 5 })], () => false), []);
});

test('S32: Energie 1 bis 2, 3 und 4 bis 5, ohne Angabe fehlt das Training', () => {
  const historie = [1, 2, 3, 4, 5, undefined].map((energieVorher, stelle) => training(`t${stelle}`, tag(stelle + 1), [], { energieVorher }));
  assert.deepEqual(kurz(nachEnergie(historie.map(({ id, datum }) => form(id, datum)), historie)), [['t0', 't1'], ['t2'], ['t3', 't4']]);
});

test('S33: unter 7 Stunden und ab 7 Stunden, vom selben Tag', () => {
  const formen = [form('a', tag(1)), form('b', tag(2)), form('c', tag(3)), form('d', tag(4))];
  const tageswerte = [{ datum: tag(1), schlafStunden: 6.9 }, { datum: tag(2), schlafStunden: 7 }, { datum: tag(3), stress: 2 }];
  assert.deepEqual(kurz(nachSchlaf(formen, tageswerte)), [['a'], ['b']]);
});

test('S34: Muskelkater nach den Bereichen des vorigen Trainings, höchstens 3 Tage zurück', () => {
  const uebungVon = (id) => ({ bereich: { a: 'Drücken', b: 'Beine' }[id] });
  const mit = (id, nummer, varianten, muskelkaterVorher) => training(id, tag(nummer), [], {
    muskelkaterVorher, tatsaechlich: [{ uebungen: varianten.map((varianteId) => ({ varianteId })) }, { ausgelassen: true, uebungen: [{ varianteId: 'b' }] }] });
  const historie = wiedervorne([mit('1', 1, ['a'], 5), mit('2', 4, ['a', 'b', 'a'], 2), mit('3', 5, ['a'], 4), mit('4', 9, ['a'], 5), mit('5', 10, ['a'])]);
  assert.deepEqual(muskelkaterkarte(historie, uebungVon), {
    zahl: 2, bereiche: [{ bereich: 'Drücken', zahl: 2, mittel: 3 }, { bereich: 'Beine', zahl: 1, mittel: 4 }],
  });
});

test('S53: der Tag nach einem Bonus und sonst', () => {
  const formen = [form('a', tag(1)), form('b', tag(2)), form('c', tag(3))];
  assert.deepEqual(kurz(nachBonus(formen, [{ datum: tag(1) }, { datum: tag(1) }, { datum: tag(3) }])), [['b'], ['a', 'c']]);
});
