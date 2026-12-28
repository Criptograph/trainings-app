// Prüft die Worte für Woche und Streak (Konzept, Kapitel 7.2 und 9.2).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as text from '../../app/wochentext.js';
import { bewerteWochen } from '../../app/streak.js';
import { verschiebeTag } from '../../app/kalender.js';
import { baueWochen, bonus, kurz, normal, zeitraum } from './beispielwochen.mjs';

const [MO, DI, MI, DO, FR, SA, SO] = [0, 1, 2, 3, 4, 5, 6];
const START = '2026-08-03';
// Geschützte Leerzeichen halten nur die Zeile zusammen.
const [beschreibeErgebnis, beschreibeNachTraining, beschreibeStand] = [text.beschreibeErgebnis, text.beschreibeNachTraining, text.beschreibeStand]
  .map((beschreibe) => (...angaben) => beschreibe(...angaben).replaceAll('\u00a0', ' '));
const GUT = [normal(MO), normal(DO)];
const KRANK = [zeitraum('krankheit', MO, SO)];
// Die letzte der Wochen, laufend oder am Montag danach
const laufend = (...wochen) => bewerteWochen(baueWochen(START, wochen), verschiebeTag(START, wochen.length * 7 - 1)).wochen.at(-1);
const vorbei = (...wochen) => bewerteWochen(baueWochen(START, wochen), verschiebeTag(START, wochen.length * 7)).wochen.at(-2);

test('Start: sagt, wie viele Trainings noch fehlen', () => {
  assert.equal(beschreibeStand(laufend([])), 'Noch 2 Trainings, dann startet dein Streak.');
  assert.equal(beschreibeStand(laufend(GUT, [normal(MO)])), 'Noch 1 Training, dann wächst dein Streak.');
});

test('Start: im Urlaub zählen auch kurze Trainings', () => {
  assert.equal(beschreibeStand(laufend(GUT, [normal(MO)]), true), 'Noch 1 Training, auch ein kurzes, dann wächst dein Streak.');
  assert.equal(beschreibeStand(laufend(GUT, []), true), 'Noch 2 Trainings, auch kurze, dann wächst dein Streak.');
});

test('Start: in der Rückkehrwoche reicht ein leichtes Training', () => {
  assert.equal(beschreibeStand(laufend(GUT, KRANK, [])), 'Rückkehrwoche: Ein leichtes Training reicht für deinen Streak.');
});

test('Start: gesichert, mit dem Weg zur Superwoche, sobald nur noch ein Training fehlt', () => {
  assert.equal(beschreibeStand(laufend(GUT)), 'Streak gesichert.');
  assert.equal(beschreibeStand(laufend([...GUT, bonus('a', MO), bonus('a', DI)])), 'Streak gesichert. Noch 1 Training bis zur Superwoche.');
  assert.equal(beschreibeStand(laufend([...GUT, normal(FR)])), 'Streak gesichert. Noch 1 Training oder 2× Bonus bis zur Superwoche.');
  assert.equal(beschreibeStand(laufend([...GUT, normal(FR), bonus('a', MO)])), 'Streak gesichert. Noch 1 Training oder 1× Bonus bis zur Superwoche.');
  assert.equal(beschreibeStand(laufend([...GUT, normal(FR), normal(SA)])), 'Streak gesichert.');
});

test('Start: eingefroren, mit dem Grund', () => {
  assert.equal(beschreibeStand(laufend(GUT, [zeitraum('krankheit', DI)])), 'Krankheit: Dein Streak ist diese Woche eingefroren.');
  assert.equal(beschreibeStand(laufend(GUT, [zeitraum('zykluspause', DI)])), 'Zykluspause: Dein Streak ist diese Woche eingefroren.');
});

test('Verlauf: Zahl der Trainings, Bonus und Streak', () => {
  assert.equal(beschreibeErgebnis(vorbei([...GUT, bonus('a', MO), bonus('b', DI)])), '2 Trainings, 2× Bonus · Streak 1');
  assert.equal(beschreibeErgebnis(vorbei(GUT, [normal(MO), zeitraum('krankheit', DI, SO)])), '1 Training · Streak bleibt bei 1');
  assert.equal(beschreibeErgebnis(vorbei([normal(MO)], KRANK)), '0 Trainings');
  assert.equal(beschreibeErgebnis(vorbei(GUT, [normal(MO), kurz(DI)])), '1 von 2 Trainings, 1× Bonus · Streak gerissen');
  assert.equal(beschreibeErgebnis(laufend(GUT, [normal(MO)])), '1 von 2 Trainings');
});

test('Verlauf: ohne Streak kann auch keiner reißen', () => {
  assert.equal(beschreibeErgebnis(vorbei([normal(MO)])), '1 von 2 Trainings');
});

test('Verlauf: in der Rückkehrwoche ist ein Kurztraining ein Training und kein Bonus', () => {
  assert.equal(beschreibeErgebnis(vorbei(GUT, KRANK, [kurz(MI)])), 'Rückkehrwoche, 1 Training · Streak 2');
  assert.equal(beschreibeErgebnis(vorbei(GUT, KRANK, [kurz(MI), bonus('a', FR)])), 'Rückkehrwoche, 1 Training, 1× Bonus · Streak 2');
  assert.equal(beschreibeErgebnis(vorbei(GUT, KRANK, [])), 'Rückkehrwoche, 0 von 1 Training · Streak gerissen');
});

test('Zusammenfassung: wie im Beispiel aus Kapitel 7.2', () => {
  assert.equal(beschreibeNachTraining(laufend(GUT)), 'Woche: 2 von 2, Streak gesichert');
  assert.equal(beschreibeNachTraining(laufend([normal(MO)])), 'Woche: 1 von 2');
  assert.equal(beschreibeNachTraining(laufend([...GUT, normal(FR)])), 'Woche: 3 Trainings, Streak gesichert');
  assert.equal(beschreibeNachTraining(laufend(GUT, KRANK, [kurz(MO)])), 'Woche: 1 von 1, Streak gesichert');
  assert.equal(beschreibeNachTraining(laufend(GUT, [normal(MO), zeitraum('krankheit', DI, DI)])), 'Woche: 1 von 2, Streak eingefroren');
});
