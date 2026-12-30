// Prüft S45 bis S52 (Auftrag, Anhang 2, Teil 8).
import test from 'node:test';
import assert from 'node:assert/strict';
import { blockprofil, bonusJeJahr, comebacks, meilensteine, superwochenJeJahr, tempovergleich, zyklenvergleich } from '../../app/langzeit.js';
import { verschiebeTag } from '../../app/kalender.js';

const nie = () => false;
const training = (id, datum, zahlen = [], mehr = {}) => ({
  id, methode: 'intervallsatz', datum, beginn: `${datum}T10:00:00.000Z`,
  plan: [{ uebungen: [{ varianteId: 'a' }] }, { uebungen: [{ varianteId: 'b' }] }],
  tatsaechlich: [{ trainiertSekunden: 540, uebungen: [{ varianteId: 'a' }] }, { ausgelassen: true, uebungen: [{ varianteId: 'b' }] }],
  saetze: zahlen.map((wiederholungen, stelle) => ({ varianteId: 'a', gruppe: 0, stelle: 0, nummer: stelle + 1, wiederholungen })), ...mehr,
});
const neuesteZuerst = (liste) => liste.toSorted((a, b) => (a.beginn < b.beginn ? 1 : -1));

test('S45: Trainings je Woche in den letzten 90 und 365 Tagen', () => {
  const heute = '2026-12-29';
  // Tag 90 und Tag 365 zählen mit (heute ist Tag 1), Tag 366 nicht mehr.
  const historie = [0, 10, 89, 90, 364, 365, 400].map((tage) => training(`t${tage}`, verschiebeTag(heute, -tage)));
  const { kurz, lang, fehlen } = tempovergleich(historie, heute);
  assert.deepEqual([kurz.trainings, lang.trainings, lang.tage, fehlen], [3, 5, 365, 0]);
  assert.equal(kurz.jeWoche, 3 / (90 / 7));
  assert.equal(lang.jeWoche, 5 / (365 / 7));
});

test('S45: ab 6 Monaten, vor einem Jahr zählt nur die Zeit seit dem ersten Training', () => {
  const nach = (tage) => tempovergleich([training('a', verschiebeTag('2026-12-29', -tage))], '2026-12-29');
  assert.equal(nach(181).fehlen, 1);
  assert.equal(nach(182).fehlen, 0);
  assert.equal(nach(199).lang.tage, 200);
  assert.equal(tempovergleich([], '2026-12-29').fehlen, 182);
});

const platz = (eintrag) => ({ training: eintrag && { id: eintrag.id } });
const block = (nummer, ...eintraege) => ({ nummer, name: `Block ${nummer}`, plaetze: eintraege.map(platz) });

test('S46: Plantreue, Gesamtzahl und Übungszeit je Block, die Zyklen nebeneinander', () => {
  const [a, b, c, d] = [training('a', '2025-01-01', [10, 10, 10]), training('b', '2025-01-03', [20]), training('c', '2026-01-01', [50]),
    training('d', '2025-02-01', [5], { tatsaechlich: [{ trainiertSekunden: 300, uebungen: [{ varianteId: 'a' }, { varianteId: 'b' }] }] })];
  const zyklen = [{ zyklus: 1, bloecke: [block(1, a, b), block(2, d)] }, { zyklus: 2, bloecke: [block(1, c, undefined), block(2, undefined)] }];
  assert.deepEqual(zyklenvergleich(zyklen, neuesteZuerst([a, b, c, d]), nie), { fehlen: 0, bloecke: [
    { nummer: 1, name: 'Block 1', zyklen: [
      { zyklus: 1, einheiten: 2, geplant: 2, treue: 0.5, wiederholungen: 50, sekunden: 1080 },
      { zyklus: 2, einheiten: 1, geplant: 2, treue: 0.5, wiederholungen: 50, sekunden: 540 }] },
    { nummer: 2, name: 'Block 2', zyklen: [{ zyklus: 1, einheiten: 1, geplant: 1, treue: 1, wiederholungen: 5, sekunden: 300 }] },
  ] });
});

test('S46 und S47: erst mit zwei begonnenen Zyklen', () => {
  const a = training('a', '2025-01-01', [10]);
  const zyklen = [{ zyklus: 1, bloecke: [block(1, a)] }, { zyklus: 2, bloecke: [block(1, undefined)] }];
  assert.equal(zyklenvergleich(zyklen, [a], nie).fehlen, 1);
  assert.equal(blockprofil(zyklen, [a], nie).fehlen, 1);
  assert.equal(zyklenvergleich([{ zyklus: 1, bloecke: [block(1, undefined)] }], [], nie).fehlen, 2);
});

test('S47: Wiederholungen je Training und Halten je Block, über alle Zyklen', () => {
  const [a, b, c] = [training('a', '2025-01-01', [10, 10, 5]), training('b', '2026-01-01', [20, 18, 20]), training('c', '2025-02-01', [40], { methode: 'supersatz' })];
  const zyklen = [{ zyklus: 1, bloecke: [block(1, a), block(2, c)] }, { zyklus: 2, bloecke: [block(1, b), block(2, undefined)] }];
  assert.deepEqual(blockprofil(zyklen, neuesteZuerst([a, b, c]), nie).bloecke, [
    { nummer: 1, name: 'Block 1', trainings: 2, wiederholungen: 41.5, halten: 0.75, reihen: 2 },
    { nummer: 2, name: 'Block 2', trainings: 1, wiederholungen: 40, halten: undefined, reihen: 0 },
  ]);
});

test('S49: Wochen je 1.000 Wiederholungen, ab dem ersten Training', () => {
  const historie = neuesteZuerst([training('a', '2026-01-01', [600]), training('b', '2026-01-15', [500]), training('c', '2026-01-29', [900]), training('d', '2026-02-05', [900])]);
  // 1.000 am 15. Januar nach 2 Wochen, 2.000 genau am 29. Januar nach weiteren 2 Wochen
  assert.deepEqual(meilensteine(historie, nie).punkte.map(({ ziel, datum, wert }) => [ziel, datum, wert]), [[1000, '2026-01-15', 2], [2000, '2026-01-29', 2]]);
  assert.equal(meilensteine(historie, nie).fehlen, 0);
  assert.equal(meilensteine(historie.slice(2), nie).fehlen, 900);
});

const form = (id, wert) => ({ id, wert });
const schutz = (art, beginn, ende) => ({ art, beginn, ende });

test('S50: nach mindestens 10 Tagen ohne Training zählen die Einheiten, bis die Tagesform wieder bei null liegt', () => {
  const historie = neuesteZuerst(['2026-01-01', '2026-01-12', '2026-01-14', '2026-01-16', '2026-01-26'].map((datum, stelle) => training(`t${stelle}`, datum)));
  const formen = [form('t0', 1), form('t1', -1), form('t3', 0), form('t4', 2)];
  // 2. bis 11. Januar sind zehn Tage. Vom 17. bis 25. sind es nur neun. t2 hat keine Tagesform, ist aber eine Einheit.
  assert.deepEqual(comebacks(historie, [], formen), [{ arten: [], beginn: '2026-01-02', ende: '2026-01-11', einheiten: 3, fertig: true }]);
});

test('S50: Krankheit und Urlaub zählen auch, wenn sie kurz sind, die neueste Pause zuerst', () => {
  const historie = neuesteZuerst(['2026-01-01', '2026-01-05', '2026-02-01', '2026-02-10'].map((datum, stelle) => training(`t${stelle}`, datum)));
  const zeitraeume = [schutz('krankheit', '2026-01-02', '2026-01-03'), schutz('urlaub', '2026-01-10', '2026-01-20'), schutz('zykluspause', '2026-02-02', '2026-02-08'), schutz('krankheit', '2026-02-11')];
  assert.deepEqual(comebacks(historie, zeitraeume, [form('t1', 0.5), form('t2', -0.1)]), [
    { arten: ['urlaub'], beginn: '2026-01-06', ende: '2026-01-31', einheiten: 2, fertig: false },
    { arten: ['krankheit'], beginn: '2026-01-02', ende: '2026-01-03', einheiten: 1, fertig: true },
  ]);
});

test('S50: Ohne Training davor oder danach gibt es kein Comeback', () => {
  assert.deepEqual(comebacks([training('a', '2026-01-10')], [schutz('krankheit', '2026-01-01', '2026-01-05'), schutz('urlaub', '2026-01-11', '2026-01-20')], []), []);
});

test('S51: Eine Superwoche gehört zu dem Jahr, in dem die meisten ihrer Tage liegen', () => {
  const woche = (montag, superwoche = true) => ({ montag, superwoche });
  assert.deepEqual(superwochenJeJahr([woche('2025-12-22'), woche('2025-12-29'), woche('2026-01-05'), woche('2026-01-12', false)]), [{ jahr: 2026, zahl: 2 }, { jahr: 2025, zahl: 1 }]);
  assert.deepEqual(superwochenJeJahr([woche('2026-01-05', false)]), []);
});

test('S52: Bonus je Art und Jahr, das neueste Jahr zuerst', () => {
  const bonus = [['x', '2025-05-01'], ['x', '2026-05-01'], ['y', '2026-05-01'], ['y', '2026-05-02']].map(([artId, datum]) => ({ artId, datum }));
  assert.deepEqual(bonusJeJahr(bonus, { nameVon: (id) => id.toUpperCase() }), [
    { jahr: 2026, arten: [{ name: 'Y', zahl: 2 }, { name: 'X', zahl: 1 }] }, { jahr: 2025, arten: [{ name: 'X', zahl: 1 }] }]);
});
