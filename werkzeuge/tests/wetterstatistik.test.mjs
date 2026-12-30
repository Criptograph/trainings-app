// Prüft S35 bis S38 (Auftrag, Anhang 2, Teil 6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { jahreszeiten, mitWetter, nachTemperatur, tageslicht, wetterbuch } from '../../app/wetterstatistik.js';

const training = (id, datum, uhrzeit = '10:15', mehr = {}) => ({ id, datum, beginn: `${datum}T${uhrzeit}:00.000Z`, ...mehr });
const wetter = (trainingId, datum, mehr = {}, stunde = '10') => ({ trainingId, datum, stunde: `${datum}T${stunde}:00:00.000Z`, temperatur: 10, ...mehr });

test('S35: Trainings je Quartal, Jahre nebeneinander, nur begonnene Quartale ab dem ersten Training', () => {
  const trainings = ['2025-08-02', '2025-12-31', '2026-01-01', '2026-03-31', '2026-04-01'].map((datum, stelle) => training(`t${stelle}`, datum));
  const { quartale, fehlen } = jahreszeiten(trainings, '2026-08-10');
  assert.deepEqual(quartale.map(({ jahre }) => jahre), [
    [{ jahr: 2026, zahl: 2, laeuft: false }],
    [{ jahr: 2026, zahl: 1, laeuft: false }],
    [{ jahr: 2025, zahl: 1, laeuft: false }, { jahr: 2026, zahl: 0, laeuft: true }],
    [{ jahr: 2025, zahl: 1, laeuft: false }],
  ]);
  assert.equal(fehlen, 0);
});

test('S35: erst nach einem Jahr', () => {
  assert.equal(jahreszeiten([training('a', '2025-12-29')], '2026-12-28').fehlen, 1);
  assert.equal(jahreszeiten([training('a', '2025-12-29')], '2026-12-29').fehlen, 0);
  assert.equal(jahreszeiten([], '2026-12-29').fehlen, 365);
});

test('Wetter gehört nur zum Training, wenn Tag und Stunde passen', () => {
  const trainings = [training('a', '2026-12-01'), training('b', '2026-12-02'), training('c', '2026-12-03')];
  const paare = mitWetter(trainings, [wetter('a', '2026-12-01'), wetter('b', '2026-12-02', {}, '09')]);
  assert.deepEqual(paare.map((paar) => paar.training.id), ['a']);
});

test('S36: vor Sonnenaufgang, bei Tageslicht, nach Sonnenuntergang, ohne nachgetragene', () => {
  const sonne = { sonnenaufgang: '2026-12-01T07:00:00.000Z', sonnenuntergang: '2026-12-01T15:30:00.000Z' };
  const paar = (id, uhrzeit, mehr, werte = sonne) => ({ training: training(id, '2026-12-01', uhrzeit, mehr), wetter: werte });
  assert.deepEqual(tageslicht([
    paar('a', '06:59'), paar('b', '07:00'), paar('c', '15:30'), paar('d', '15:31'), paar('e', '20:00'), paar('f', '05:00', { nachgetragen: true }), paar('g', '05:00', {}, {}),
  ]), { zahl: 5, vorher: 1, hell: 2, nachher: 2 });
});

test('S37: kältester, wärmster, nassester und windigster Trainingstag', () => {
  const paare = mitWetter(['a', 'b', 'c'].map((id, stelle) => training(id, `2026-12-0${stelle + 1}`)), [
    wetter('a', '2026-12-01', { temperatur: -3, wind: 12, niederschlag: 0 }), wetter('b', '2026-12-02', { temperatur: 9, wind: 30, niederschlag: 0.4 }),
    wetter('c', '2026-12-03', { temperatur: 9, wind: 5 }),
  ]);
  const buch = wetterbuch(paare);
  // Bei Gleichstand gilt der erste Tag.
  assert.deepEqual(buch.map(({ art, training: { id }, wert }) => [art, id, wert]), [['kaeltester', 'a', -3], ['waermster', 'b', 9], ['nassester', 'b', 0.4], ['windigster', 'b', 30]]);
  assert.deepEqual(wetterbuch(paare.slice(0, 1)).map(({ art }) => art), ['kaeltester', 'waermster', 'windigster']); // trocken geblieben
});

test('S38: unter 5, 5 bis 15, 15 bis 25 und über 25 Grad, nur draußen', () => {
  const grade = [4.9, 5, 14.9, 15, 25, 25.1, 0];
  const trainings = grade.map((_, stelle) => training(`t${stelle}`, `2026-12-0${stelle + 1}`, '10:15', { draussen: stelle < 6 }));
  const paare = mitWetter(trainings, grade.map((temperatur, stelle) => wetter(`t${stelle}`, `2026-12-0${stelle + 1}`, { temperatur })));
  const formen = trainings.map(({ id, datum, beginn }) => ({ id, datum, beginn, wert: 0 }));
  assert.deepEqual(nachTemperatur(formen, paare).map(({ werte }) => werte.map(({ id }) => id)), [['t0'], ['t1', 't2'], ['t3', 't4'], ['t5']]);
});
