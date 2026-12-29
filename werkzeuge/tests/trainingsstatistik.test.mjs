// Prüft S1 bis S8, S15 und S16 (Auftrag, Anhang 2, Teil 2 und 3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { baueJahr, jahreVon } from '../../app/jahreskalender.js';
import { bewerteWochen } from '../../app/streak.js';
import {
  bereicheZuletzt, lieblingszeit, methodenmix, plantreue, rundenzeiten, trainingsJeWoche, wiederholungenJeMonat, zeitJe,
} from '../../app/trainingsstatistik.js';

const training = (id, datum, mehr = {}) => ({
  id, art: 'programm', methode: 'intervallsatz', datum, beginn: `${datum}T16:30:00.000Z`, zeitzone: 'Europe/Berlin',
  plan: [{ uebungen: [{ varianteId: 'a' }] }], tatsaechlich: [{ trainiertSekunden: 540, uebungen: [{ varianteId: 'a' }] }], saetze: [], ...mehr,
});
const anTagen = (...tage) => tage.map((datum, stelle) => training(`t${stelle}`, datum)).reverse();
const nurRechts = () => false;
const stand = (trainings, bonus = [], zeitraeume = [], heute = '2026-12-29') =>
  ({ trainings, bonus, zeitraeume, heute, ...bewerteWochen({ trainings, bonus, zeitraeume }, heute) });
const tagIm = (monate, tag) => monate.flatMap(({ tage }) => tage).find((einer) => einer.tag === tag);

// S1

test('S1: Das Jahr hat 12 Monate und 365 Tage, der erste Tag steht unter seinem Wochentag', () => {
  const monate = baueJahr(stand(anTagen('2026-12-28')), 2026);
  assert.equal(monate.length, 12);
  assert.equal(monate.flatMap(({ tage }) => tage).length, 365);
  assert.deepEqual([monate[0].versatz, monate[10].versatz, monate[11].versatz], [3, 6, 1]); // Do, So, Di
});

test('S1: Trainings, Bonus, Schutzzeiten und Superwochen stehen am richtigen Tag', () => {
  const trainings = anTagen('2026-12-14', '2026-12-15', '2026-12-17', '2026-12-19', '2026-12-28');
  const zeitraeume = [{ art: 'krankheit', beginn: '2026-12-22', ende: '2026-12-23' }, { art: 'urlaub', beginn: '2026-12-23', ende: '2026-12-24' }];
  const monate = baueJahr(stand(trainings, [{ id: 'b', artId: 'x', datum: '2026-12-20' }], zeitraeume), 2026);
  assert.deepEqual(tagIm(monate, '2026-12-14').trainings.length, 1);
  assert.equal(tagIm(monate, '2026-12-20').bonus.length, 1);
  assert.deepEqual(['2026-12-20', '2026-12-21', '2026-12-28'].map((tag) => tagIm(monate, tag).superwoche), [true, false, false]);
  assert.deepEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'].map((tag) => tagIm(monate, tag).zeitraum), [undefined, 'krankheit', 'krankheit', 'urlaub']);
  assert.deepEqual(['2026-12-29', '2026-12-30'].map((tag) => tagIm(monate, tag).kuenftig), [false, true]);
});

test('S1: Wählbar sind alle Jahre seit dem ersten Eintrag, das neueste zuerst', () => {
  assert.deepEqual(jahreVon(stand(anTagen('2024-12-30', '2026-12-28'))), [2026, 2025, 2024]);
  assert.deepEqual(jahreVon(stand([])), [2026]);
});

// S2

test('S2: das Mittel der abgeschlossenen Wochen, ab vier', () => {
  const drei = trainingsJeWoche(stand(anTagen('2026-12-07', '2026-12-09', '2026-12-14', '2026-12-21', '2026-12-28')));
  assert.deepEqual([drei.punkte, drei.fehlen], [[], 1]);
  const vier = trainingsJeWoche(stand(anTagen('2026-11-30', '2026-12-07', '2026-12-09', '2026-12-14', '2026-12-28')));
  // 1, 2, 1, 0: Die Woche ab dem 28. läuft noch.
  assert.deepEqual(vier.punkte.map(({ datum, wert }) => [datum, wert]), [['2026-12-21', 1]]);
});

test('S2: Es zählen höchstens acht Wochen', () => {
  const montage = Array.from({ length: 10 }, (_, stelle) => new Date(Date.UTC(2026, 9, 19 + 7 * stelle)).toISOString().slice(0, 10));
  const trainings = anTagen(montage[0], montage[0], ...montage.slice(0, 10));
  assert.deepEqual(trainingsJeWoche(stand(trainings, [], [], '2026-12-29')).punkte.at(-1).wert, 1);
  assert.equal(trainingsJeWoche(stand(trainings, [], [], '2026-12-29')).punkte[0].wert, 1.5);
});

test('S2: Ganz geschützte Wochen fehlen, halb geschützte zählen', () => {
  const trainings = anTagen('2026-11-23', '2026-11-30', '2026-12-08', '2026-12-22');
  const ganz = trainingsJeWoche(stand(trainings, [], [{ art: 'krankheit', beginn: '2026-12-13', ende: '2026-12-20' }]));
  assert.deepEqual(ganz.punkte.map(({ datum, wert }) => [datum, wert]), [['2026-12-21', 1]]);
});

test('S2: Urlaub schützt nicht, eine Urlaubswoche ohne Training zählt als null', () => {
  const trainings = anTagen('2026-11-23', '2026-11-30', '2026-12-08');
  const { punkte } = trainingsJeWoche(stand(trainings, [], [{ art: 'urlaub', beginn: '2026-12-14', ende: '2026-12-20' }], '2026-12-22'));
  assert.deepEqual(punkte.map(({ wert }) => wert), [0.75]);
});

// S3 und S4

test('S3: Übungszeit je Woche und je Monat, Lücken stehen als null da', () => {
  const historie = anTagen('2026-11-30', '2026-12-01', '2026-12-15');
  const kurz = (balken) => balken.map(({ ab, sekunden }) => [ab, sekunden]);
  assert.deepEqual(kurz(zeitJe('woche', historie, '2026-12-22')), [['2026-11-30', 1080], ['2026-12-07', 0], ['2026-12-14', 540], ['2026-12-21', 0]]);
  assert.deepEqual(kurz(zeitJe('monat', historie, '2026-12-22')), [['2026-11-01', 540], ['2026-12-01', 1080]]);
  assert.deepEqual(zeitJe('monat', [], '2026-12-22'), []);
});

test('S3: Über den Jahreswechsel folgt auf Dezember der Januar', () => {
  assert.deepEqual(zeitJe('monat', anTagen('2026-11-30'), '2027-02-01').map(({ ab }) => ab), ['2026-11-01', '2026-12-01', '2027-01-01', '2027-02-01']);
});

test('S4: Wiederholungen je Monat, der Zirkelanteil steht einzeln da, Halteübungen fehlen', () => {
  const historie = [
    training('b', '2026-12-02', { methode: 'zirkel', saetze: [{ varianteId: 'a', wiederholungen: 10 }, { varianteId: 'b', sekunden: 30 }] }),
    training('a', '2026-12-01', { saetze: [{ varianteId: 'a', wiederholungen: 8, seiten: { links: 10, rechts: 8 } }] }),
    training('c', '2026-11-01', { saetze: [{ varianteId: 'a', wiederholungen: 10 }] }),
  ];
  assert.deepEqual(wiederholungenJeMonat(historie, () => true, '2026-12-05'), [
    { ab: '2026-11-01', summe: 20, zirkel: 0 }, { ab: '2026-12-01', summe: 28, zirkel: 10 },
  ]);
});

// S5

test('S5: Wochentag und Stunde des Beginns in der Zeitzone des Trainings, ohne nachgetragene', () => {
  const montags = Array.from({ length: 15 }, (_, stelle) => training(`m${stelle}`, '2026-12-14'));
  const freitags = Array.from({ length: 5 }, (_, stelle) => training(`f${stelle}`, '2026-12-18', { zeitzone: 'Asia/Tokyo', beginn: '2026-12-17T22:10:00.000Z' }));
  const { felder, haeufigste, fehlen } = lieblingszeit([...montags, ...freitags, training('n', '2026-12-16', { nachgetragen: true })]);
  assert.deepEqual(felder, [{ tag: 0, stunde: 17, zahl: 15 }, { tag: 4, stunde: 7, zahl: 5 }]);
  assert.deepEqual([haeufigste, fehlen], [[{ tag: 0, stunde: 17, zahl: 15 }], 0]);
  assert.equal(lieblingszeit(montags).fehlen, 5);
});

// S6 bis S8

const UEBUNGEN = { a: { id: 'ua', bereich: 'Drücken' }, b: { id: 'ub', bereich: 'Ziehen' } };
const katalog = { uebungVon: (id) => UEBUNGEN[id[0]] };
const mitUebungen = (id, datum, ...varianten) => training(id, datum, { tatsaechlich: varianten.map((varianteId) => ({ trainiertSekunden: 60, uebungen: [{ varianteId }] })) });

test('S6: Übungseinsätze der letzten 28 Tage, jede Übung einmal je Training', () => {
  const historie = [mitUebungen('1', '2026-12-29', 'a', 'a5', 'b'), mitUebungen('2', '2026-12-02', 'a'), mitUebungen('3', '2026-12-01', 'a')];
  assert.deepEqual(bereicheZuletzt(historie, katalog, '2026-12-29'), {
    trainings: 2, bereiche: [{ bereich: 'Drücken', zahl: 2 }, { bereich: 'Ziehen', zahl: 1 }, { bereich: 'Beine', zahl: 0 }, { bereich: 'Core', zahl: 0 }],
  });
});

const gruppen = (...lagen) => lagen.map((lage, stelle) => ({ uebungen: [{ varianteId: `${lage}${stelle}` }], ...(lage === 'aus' && { ausgelassen: true }) }));

test('S7: Getauschte Übungen gelten als erledigt, ausgelassene und entfernte nicht', () => {
  const plan = gruppen('p', 'p', 'p', 'p', 'p', 'p');
  const eines = training('1', '2026-12-29', { plan, tatsaechlich: gruppen('p', 'neu', 'p', 'p', 'p', 'aus') });
  assert.deepEqual(plantreue([eines]).letzte, { gemacht: 5, geplant: 6 });
  assert.deepEqual(plantreue([{ ...eines, tatsaechlich: gruppen('p', 'p') }]).letzte, { gemacht: 2, geplant: 6 });
});

test('S7: Mehr als geplant bleibt voll, das Mittel nimmt die letzten zehn', () => {
  const halb = training('h', '2026-12-29', { plan: gruppen('p', 'p'), tatsaechlich: gruppen('p', 'aus') });
  const voll = training('v', '2026-12-28', { plan: gruppen('p'), tatsaechlich: gruppen('p', 'dazu') });
  assert.deepEqual(plantreue([halb, voll]), { letzte: { gemacht: 1, geplant: 2 }, mittel: 0.75, zahl: 2 });
  assert.equal(plantreue([...Array(10).fill(voll), halb]).mittel, 1);
  assert.equal(plantreue([]), undefined);
});

test('S8: Anteil der Trainings je Methode, die häufigste zuerst', () => {
  const historie = [training('1', '2026-12-01', { methode: 'zirkel' }), training('2', '2026-12-02'), training('3', '2026-12-03'), training('4', '2026-12-04')];
  assert.deepEqual(methodenmix(historie), [{ methode: 'intervallsatz', zahl: 3, anteil: 0.75 }, { methode: 'zirkel', zahl: 1, anteil: 0.25 }]);
});

// S15

const um = (sekunden) => new Date(Date.UTC(2026, 11, 1, 10, 0, sekunden)).toISOString();

test('S15: im Zirkel der Abstand der Runden', () => {
  const saetze = [0, 130, 250].flatMap((zeit, runde) => [0, 1].map((stelle) => ({ gruppe: 0, stelle, varianteId: 'a', nummer: runde + 1, wiederholungen: 5, zeit: um(zeit) })));
  assert.deepEqual(rundenzeiten(training('z', '2026-12-01', { methode: 'zirkel', saetze })), [{ gruppe: 0, sekunden: [130, 120], median: 125 }]);
});

test('S15: im Supersatz der Abstand der Einträge, je Paar für sich', () => {
  const eintrag = (gruppe, stelle, nummer, zeit) => ({ gruppe, stelle, nummer, varianteId: 'a', wiederholungen: 5, zeit: um(zeit) });
  const saetze = [eintrag(0, 0, 1, 0), eintrag(0, 1, 1, 60), eintrag(0, 0, 2, 240), eintrag(1, 0, 1, 600), eintrag(1, 1, 1, 650)];
  assert.deepEqual(rundenzeiten(training('s', '2026-12-01', { methode: 'supersatz', saetze })).map(({ sekunden }) => sekunden), [[60, 180], [50]]);
});

test('S15: nie im Hochintensitätssatz, nie nachgetragen, nie ohne Uhrzeit', () => {
  const saetze = [1, 2].map((nummer) => ({ gruppe: 0, stelle: 0, nummer, varianteId: 'a', wiederholungen: 5, zeit: um(nummer * 60) }));
  assert.deepEqual(rundenzeiten(training('h', '2026-12-01', { methode: 'hochintensitaet', saetze })), []);
  assert.deepEqual(rundenzeiten(training('n', '2026-12-01', { methode: 'zirkel', saetze, nachgetragen: true })), []);
  assert.deepEqual(rundenzeiten(training('o', '2026-12-01', { methode: 'zirkel', saetze: saetze.map(({ zeit, ...satz }) => satz) })), []);
});
