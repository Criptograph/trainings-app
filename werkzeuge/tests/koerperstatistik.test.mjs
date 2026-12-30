// Prüft S25 bis S27 (Auftrag, Anhang 2, Teil 4).
import test from 'node:test';
import assert from 'node:assert/strict';
import { gewichtsmittel, massreihen, monatsvergleich } from '../../app/koerperstatistik.js';

const gewichte = (...paare) => paare.map(([datum, kg]) => ({ datum, kg }));

test('S25: Das Mittel der letzten 7 Tage steht nur da, wo in ihnen mindestens 4 Werte liegen', () => {
  const eintraege = gewichte(['2026-12-01', 80], ['2026-12-03', 81], ['2026-12-05', 79], ['2026-12-07', 80.4], ['2026-12-08', 82], ['2026-12-20', 81]);
  // 1. bis 7.: vier Werte, Mittel 80,1. 2. bis 8.: vier Werte (81, 79, 80,4, 82), Mittel 80,6.
  assert.deepEqual(gewichtsmittel(eintraege).map(({ datum, wert, neu }) => [datum, Math.round(wert * 100) / 100, neu]),
    [['2026-12-07', 80.1, true], ['2026-12-08', 80.6, false]]);
});

test('S25: Nach einer Lücke beginnt die Linie neu', () => {
  const woche = (monat) => ['01', '02', '03', '04', '05'].map((tag) => [`2026-${monat}-${tag}`, 80]);
  assert.deepEqual(gewichtsmittel(gewichte(...woche('10'), ...woche('11'))).map(({ datum, neu }) => [datum.slice(5), neu]),
    [['10-04', true], ['10-05', false], ['11-04', true], ['11-05', false]]);
  assert.deepEqual(gewichtsmittel(gewichte(['2026-12-01', 80])), []);
});

test('S26: Monatsmittel neben demselben Monat im Vorjahr, der neueste zuerst', () => {
  const { paare, fehlen } = monatsvergleich(gewichte(
    ['2025-11-03', 78], ['2025-12-01', 78], ['2025-12-20', 79], ['2026-06-01', 77], ['2026-11-05', 80], ['2026-12-02', 80], ['2026-12-28', 81]), '2026-12-29');
  assert.deepEqual(paare, [{ ab: '2026-12-01', wert: 80.5, vorjahr: 78.5 }, { ab: '2026-11-01', wert: 80, vorjahr: 78 }]);
  assert.equal(fehlen, 0);
});

test('S26: Vorher steht da, wie viele Monate noch fehlen', () => {
  assert.equal(monatsvergleich(gewichte(['2026-12-01', 80]), '2026-12-29').fehlen, 12);
  assert.equal(monatsvergleich(gewichte(['2026-01-31', 80]), '2026-12-29').fehlen, 1);
  // Der 13. Monat ist da, aber ohne Gewicht im selben Monat des Vorjahrs gibt es nichts zu vergleichen.
  assert.deepEqual(monatsvergleich(gewichte(['2025-10-01', 80], ['2026-12-01', 80]), '2026-12-29'), { paare: [], fehlen: 0 });
  assert.deepEqual(monatsvergleich([], '2026-12-29'), { paare: [], fehlen: 13 });
});

test('S27: je Stelle und Seite eine Reihe aus dem Mittel der beiden Messungen, der Bauch zuerst', () => {
  const mass = (stelle, datum, werte, mehr = {}) => ({ stelle, datum, werte, einheit: 'cm', uhrzeit: '07:00', ...mehr });
  const reihen = massreihen([
    mass('Oberarm', '2026-12-03', [33], { seite: 'rechts' }), mass('Bauch', '2026-12-10', [84, 85]), mass('Bauch', '2026-12-01', [85, 86]),
    mass('Oberarm', '2026-12-03', [32], { seite: 'links' }), mass('Bauch', '2026-12-20', [84]),
  ]);
  assert.deepEqual(reihen.map(({ stelle, seite, fehlen }) => [stelle, seite, fehlen]), [['Bauch', undefined, 0], ['Oberarm', 'links', 2], ['Oberarm', 'rechts', 2]]);
  assert.deepEqual(reihen[0].punkte.map(({ datum, wert }) => [datum, wert]), [['2026-12-01', 85.5], ['2026-12-10', 84.5], ['2026-12-20', 84]]);
});

test('S27: Eine Stelle, die es in der Auswahl nicht mehr gibt, steht am Ende', () => {
  const reihen = massreihen([{ stelle: 'Knie', datum: '2026-12-01', werte: [38], einheit: 'cm' }, { stelle: 'Wade', seite: 'links', datum: '2026-12-01', werte: [38], einheit: 'cm' }]);
  assert.deepEqual(reihen.map(({ stelle }) => stelle), ['Wade', 'Knie']);
});
