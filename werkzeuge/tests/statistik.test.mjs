// Prüft die Zahlen der Statistikseite (Konzept, Kapitel 7.3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { stelleArtenZusammen } from '../../app/bonus.js';
import { bonusZahlen, gesamtZahlen, reihenAus, uebungenNachBereich, verlaufVon } from '../../app/statistik.js';

const UEBUNGEN = {
  liegestuetz: { id: 'liegestuetz', name: 'Liegestütz', bereich: 'Drücken' },
  dip: { id: 'dip', name: 'Dip', bereich: 'Drücken' },
  ausfall: { id: 'ausfall', name: 'Ausfallschritt', bereich: 'Beine', einseitig: true },
};
const VARIANTEN = {
  l: { id: 'l', uebungId: 'liegestuetz' }, l5: { id: 'l5', uebungId: 'liegestuetz', gewichtKg: 5 },
  d: { id: 'd', uebungId: 'dip' }, a: { id: 'a', uebungId: 'ausfall' },
};
const uebungVon = (id) => UEBUNGEN[VARIANTEN[id]?.uebungId];
const katalog = { uebungVon, varianteVon: (id) => VARIANTEN[id], istEinseitig: (id) => Boolean(uebungVon(id)?.einseitig) };

// teile: { [Variante]: [Zahlen] }, jede Übung in einer eigenen Gruppe mit fünf Minuten
const training = (tag, methode, teile, mehr = {}) => ({
  id: `t-${tag}`, methode, datum: tag, beginn: `${tag}T08:00:00.000Z`,
  tatsaechlich: Object.keys(teile).map((varianteId) => ({ trainiertSekunden: 300, uebungen: [{ varianteId }] })),
  saetze: Object.entries(teile).flatMap(([varianteId, zahlen], gruppe) =>
    zahlen.map((wiederholungen, stelle) => ({ gruppe, stelle: 0, varianteId, nummer: stelle + 1, wiederholungen }))),
  ...mehr,
});
// Wie baueHistorie(): das neueste zuerst
const HISTORIE = [
  training('2026-12-20', 'intervallsatz', { l5: [8, 7, 6] }),
  training('2026-12-10', 'intervallsatz', { l: [10, 10, 10], a: [6, 6, 6] }),
  training('2026-12-03', 'stufenintervall', { l: [1, 2, 3, 4], d: [1, 2] }),
  training('2026-12-01', 'intervallsatz', { l: [12, 9, 8] }),
];

// Gesamtzahlen

test('zählt Trainings, Wiederholungen und Zeit, einseitige Übungen doppelt', () => {
  assert.deepEqual(gesamtZahlen(HISTORIE, katalog.istEinseitig), {
    trainings: 4, wiederholungen: 21 + 30 + 2 * 18 + 10 + 3 + 29, sekunden: 6 * 300,
  });
});

test('ohne Trainings steht überall null', () => {
  assert.deepEqual(gesamtZahlen([], katalog.istEinseitig), { trainings: 0, wiederholungen: 0, sekunden: 0 });
  assert.deepEqual(uebungenNachBereich([], katalog), []);
});

// Übungen

test('ordnet trainierte Übungen nach Bereich und Namen, alle Varianten zusammen', () => {
  assert.deepEqual(uebungenNachBereich(HISTORIE, katalog), [
    { bereich: 'Drücken', uebungen: [
      { id: 'dip', name: 'Dip', male: 1, zuletzt: '2026-12-03' },
      { id: 'liegestuetz', name: 'Liegestütz', male: 4, zuletzt: '2026-12-20' },
    ] },
    { bereich: 'Beine', uebungen: [{ id: 'ausfall', name: 'Ausfallschritt', male: 1, zuletzt: '2026-12-10' }] },
  ]);
});

test('ausgelassene und unbekannte Übungen fehlen, zwei Varianten in einem Training zählen einmal', () => {
  const ausgelassen = training('2026-12-22', 'intervallsatz', { d: [] });
  ausgelassen.tatsaechlich[0].ausgelassen = true;
  const doppelt = training('2026-12-23', 'intervallsatz', { l: [5], l5: [5], weg: [5] });
  assert.deepEqual(uebungenNachBereich([doppelt, ausgelassen], katalog),
    [{ bereich: 'Drücken', uebungen: [{ id: 'liegestuetz', name: 'Liegestütz', male: 1, zuletzt: '2026-12-23' }] }]);
});

// Verlauf

test('trennt nach Variante und Methode, das zuletzt Trainierte zuerst', () => {
  const verlauf = verlaufVon(HISTORIE, 'liegestuetz', katalog);
  assert.deepEqual(verlauf.map(({ varianteId, methoden }) => [varianteId, methoden.map(({ methode }) => methode)]),
    [['l5', ['intervallsatz']], ['l', ['intervallsatz', 'stufenintervall']]]);
  assert.deepEqual(verlauf[1].methoden[0].punkte.map(({ datum, leistung }) => [datum, leistung]),
    [['2026-12-01', { summe: 29 }], ['2026-12-10', { summe: 30 }]]);
  assert.deepEqual(verlauf[1].methoden[0].beste, { summe: 30 });
});

test('ein einziges Training ergibt einen Verlauf mit einem Punkt', () => {
  const [{ methoden: [{ punkte }] }] = verlaufVon(HISTORIE, 'dip', katalog);
  assert.deepEqual(punkte.map(({ id, leistung }) => [id, leistung]), [['t-2026-12-03', { stufe: 2, proMinute: 0.6 }]]);
});

test('steht eine Variante zweimal in einem Training, zählt das bessere Ergebnis', () => {
  const zweimal = training('2026-12-24', 'zirkel', { d: [10, 10, 10] });
  zweimal.saetze.push({ gruppe: 1, stelle: 0, varianteId: 'd', nummer: 1, wiederholungen: 10 });
  assert.deepEqual(verlaufVon([zweimal], 'dip', katalog)[0].methoden[0].punkte.map(({ leistung }) => leistung), [{ runden: 3 }]);
});

test('Trainings ohne Zahlen ergeben keinen Punkt', () => {
  assert.deepEqual(verlaufVon([training('2026-12-24', 'intervallsatz', { d: [0, 0, 0] })], 'dip', katalog), []);
  assert.deepEqual(verlaufVon(HISTORIE, 'gibt-es-nicht', katalog), []);
});

test('jede Größe bekommt eine eigene Kurve, fehlende Werte bleiben weg', () => {
  const punkte = [
    { beginn: '2026-12-01T08:00:00.000Z', datum: '2026-12-01', leistung: { stufe: 5 } },
    { beginn: '2026-12-03T08:00:00.000Z', datum: '2026-12-03', leistung: { stufe: 6, proMinute: 4.8 } },
  ];
  assert.deepEqual(reihenAus('stufenintervall', punkte), [
    { groesse: 'stufe', name: 'Höchste Stufe', werte: [
      { zeit: Date.parse('2026-12-01T08:00:00.000Z'), datum: '2026-12-01', wert: 5 },
      { zeit: Date.parse('2026-12-03T08:00:00.000Z'), datum: '2026-12-03', wert: 6 },
    ] },
    { groesse: 'proMinute', name: 'Wiederholungen pro Minute', werte: [
      { zeit: Date.parse('2026-12-03T08:00:00.000Z'), datum: '2026-12-03', wert: 4.8 },
    ] },
  ]);
  const name = (methode, leistung) => reihenAus(methode, [{ ...punkte[0], leistung }])[0].name;
  assert.equal(name('intervallsatz', { summe: 30 }), 'Wiederholungen in drei Sätzen');
  assert.equal(name('hochintensitaet', { summe: 80 }), 'Wiederholungen in acht Runden');
  assert.equal(name('supersatz', { summe: 20 }), 'Wiederholungen');
  assert.equal(name('zirkel', { runden: 9 }), 'Runden');
});

// Bonus

test('zählt Bonusaktivitäten je Art, die häufigste zuerst', () => {
  const bonus = ['bonusart-yoga', 'bonusart-eisbaden', 'bonusart-yoga', 'bonusart-joggen'].map((artId) => ({ artId }));
  assert.deepEqual(bonusZahlen(bonus, stelleArtenZusammen([])), [
    { name: 'Yoga', zahl: 2 }, { name: 'Eisbaden', zahl: 1 }, { name: 'Joggen', zahl: 1 },
  ]);
});
