// Prüft, welche Stufe des wachsenden Bildes gezeigt wird (Konzept, Kapitel 8.3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { berechneBildstand } from '../../app/bildstand.js';
import { berechneFortschritt, persoenlicherPlan } from '../../app/fortschritt.js';
import { bewerteWochen } from '../../app/streak.js';
import { verschiebeTag } from '../../app/kalender.js';
import { baueWochen, normal } from './beispielwochen.mjs';

// Das ganze Programm: Blöcke mit 8, 8, 8 und 20 Einheiten, Block 4 mit 5 Einheiten pro Planwoche
const blockVon = (i) => (i < 24 ? Math.floor(i / 8) + 1 : 4);
const BUCH = Array.from({ length: 44 }, (_, i) => ({
  id: `e${i + 1}`, nummer: i + 1, block: blockVon(i), blockName: `Block ${blockVon(i)}`,
  planwoche: i < 24 ? Math.floor(i / 4) + 1 : 7 + Math.floor((i - 24) / 5), methode: 'stufenintervall', gruppen: [],
}));
const machte = (...einheiten) => einheiten.map((einheitId, i) => {
  const [id, runde] = String(einheitId).split('/');
  return {
    id: `t${i}`, art: 'programm', einheitId: `e${id}`, beginn: new Date(Date.UTC(2026, 0, 1) + i * 3600000).toISOString(),
    ...(runde ? { runde: Number(runde) } : {}),
  };
});
const bis = (zahl) => Array.from({ length: zahl }, (_, i) => i + 1);
const zu = (...nummern) => nummern.map((block) => ({ id: `zyklus-1-block-${block}`, block, abgeschlossen: true }));

const OHNE_WOCHEN = { wochen: [], streak: 0 };
const stand = (trainings, entscheidungen = [], wochen = OHNE_WOCHEN) =>
  berechneBildstand(berechneFortschritt(persoenlicherPlan(BUCH, []), entscheidungen, trainings), wochen);
const stufe = (...angaben) => stand(...angaben).stufe;

// Stufe

test('ohne Training und ohne Plan ist das Bild leer', () => {
  assert.equal(stufe([]), 0);
  assert.equal(berechneBildstand(berechneFortschritt([], [], []), OHNE_WOCHEN).stufe, 0);
});

test('jede erledigte Programmeinheit lässt das Bild um genau eine Stufe wachsen, bis 44', () => {
  for (const zahl of bis(44)) assert.equal(stufe(machte(...bis(zahl))), zahl);
});

test('nach 8, 16, 24 und 44 Einheiten ist ein Abschnitt fertig, auch wenn der Block noch nicht entschieden ist', () => {
  for (const zahl of [8, 16, 24, 44]) assert.equal(stufe(machte(...bis(zahl))), zahl);
});

test('ein weitergeführter Block ändert die Stufe nicht, wenn alle Einheiten erledigt sind', () => {
  assert.equal(stufe(machte(...bis(8)), zu(1)), 8);
});

test('schließt der Nutzer einen Block früher ab, springt das Bild zum Ende des Abschnitts', () => {
  assert.equal(stufe(machte(1, 2, 3), zu(1)), 8);
  assert.equal(stufe(machte(...bis(10)), zu(1, 2)), 16);
  assert.equal(stufe(machte(...bis(18)), zu(1, 2, 3)), 24);
  assert.equal(stufe(machte(...bis(25)), zu(1, 2, 3, 4)), 44);
});

test('nach einem früheren Abschluss wächst das Bild von dort aus weiter', () => {
  assert.equal(stufe(machte(1, 2, 9), zu(1)), 9);
  assert.equal(stufe(machte(1, 2, 9, 10), zu(1)), 10);
});

test('eine nachgeholte Einheit aus einem abgeschlossenen Block zählt nicht doppelt', () => {
  assert.equal(stufe(machte(1, 2, 9, 3), zu(1)), 9);
});

test('das Bild wird im ganzen Programm nie kleiner, egal wann ein Block abgeschlossen wird', () => {
  for (const schluss of bis(8)) {
    let vorher = 0;
    const einheiten = [...bis(schluss), ...bis(44).slice(8)];
    for (let zahl = 1; zahl <= einheiten.length; zahl += 1) {
      const fertige = [1, 2, 3, 4].filter((block) => block < blockVon(einheiten[zahl - 1] - 1));
      const jetzt = stufe(machte(...einheiten.slice(0, zahl)), zu(...fertige));
      assert.ok(jetzt >= vorher, `nach ${zahl} Einheiten: ${jetzt} statt mindestens ${vorher}`);
      vorher = jetzt;
    }
    assert.equal(vorher, 44);
  }
});

test('Wiederholungen und Trainings außerhalb des Programms lassen das Bild nicht wachsen', () => {
  assert.equal(stufe(machte(1, 1, 1)), 1);
  assert.equal(stufe([...machte(1), { id: 'f', art: 'frei', beginn: '2026-02-01T08:00:00.000Z' }]), 1);
});

// Zusatz-Einheiten

test('Zusatz-Einheiten ändern die Stufe nicht, sie zählen für die kleinen Details', () => {
  const { stufe: hoehe, zusatz } = stand(machte(...bis(8), '5/2', '6/2'));
  assert.deepEqual({ hoehe, zusatz }, { hoehe: 8, zusatz: 2 });
});

test('Zusatz-Einheiten zählen erst, wenn sie erledigt sind', () => {
  const entscheidung = [{ id: 'zyklus-1-block-1', block: 1, zusatz: 4 }];
  assert.equal(stand(machte(...bis(8)), entscheidung).zusatz, 0);
  assert.equal(stand(machte(...bis(8), '5/2'), entscheidung).zusatz, 1);
});

test('Details bleiben, wenn der verlängerte Block abgeschlossen ist', () => {
  assert.equal(stand(machte(...bis(8), '5/2', 9), zu(1)).zusatz, 1);
});

// Streak-Bonus

const MONTAG = '2026-08-03';
const GUT = [normal(0), normal(3)];
const SUPER = [normal(0), normal(1), normal(3), normal(5)];
const nachWochen = (...wochen) =>
  stand([], [], bewerteWochen(baueWochen(MONTAG, wochen), verschiebeTag(MONTAG, wochen.length * 7)));

test('der Streak-Bonus zeigt den echten Streak', () => {
  assert.equal(nachWochen(GUT, GUT, GUT).streak, 3);
});

test('jede Superwoche im laufenden Streak wird golden', () => {
  assert.equal(nachWochen(GUT, SUPER, GUT, SUPER).superwochen, 2);
});

test('reißt der Streak, beginnen Streak-Bonus und Gold von vorne', () => {
  const { streak, superwochen } = nachWochen(SUPER, SUPER, [], GUT);
  assert.deepEqual({ streak, superwochen }, { streak: 1, superwochen: 0 });
});

test('gleich nach dem Riss ist nichts mehr golden', () => {
  const { streak, superwochen } = nachWochen(SUPER, SUPER, []);
  assert.deepEqual({ streak, superwochen }, { streak: 0, superwochen: 0 });
});

test('eine Superwoche in der laufenden Woche zählt sofort', () => {
  const bewertung = bewerteWochen(baueWochen(MONTAG, [GUT, SUPER]), verschiebeTag(MONTAG, 12));
  assert.equal(stand([], [], bewertung).superwochen, 1);
});
