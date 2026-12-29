// Prüft den Test vor und nach jedem Zyklus (Konzept, Kapitel 7.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  beschreibeErgebnis, beschreibeUnterschied, liesErgebnis, nenneTest, neuerTest, neuesFernziel, ordneTests, pruefeTest,
  testPlaetze, vergleicheTests,
} from '../../app/testregeln.js';

const DRUECKEN = { id: 'testaufgabe-druecken', art: 'aufgabe', nummer: 1, bereich: 'Drücken', einheit: 'wiederholungen', verlangt: 10 };
const BEINE = { id: 'testaufgabe-beine', art: 'aufgabe', nummer: 3, bereich: 'Beine', einheit: 'wiederholungen', zusatz: 'pro Bein', verlangt: 15 };
const CORE = { id: 'testaufgabe-core', art: 'aufgabe', nummer: 4, bereich: 'Core', einheit: 'sekunden', verlangt: 60 };
const starttest = neuerTest(1, '2026-11-01', { [DRUECKEN.id]: 8, [CORE.id]: 55 });
const abschlusstest = neuerTest(2, '2026-12-20', { [DRUECKEN.id]: 12, [BEINE.id]: 15, [CORE.id]: 90 });

const zyklus = (nummer, mehr) => ({ zyklus: nummer, lage: 'laeuft', ...mehr });
const ERLEDIGT = { nummer: 1, ende: '2026-12-20' };

// Ordnen

test('der Bereich „tests“ enthält Aufgaben, Tests und erreichte Fernziele', () => {
  const fernziel = neuesFernziel(CORE, '2026-12-01');
  const geordnet = ordneTests([abschlusstest, CORE, fernziel, DRUECKEN, starttest, BEINE]);
  assert.deepEqual(geordnet.aufgaben, [DRUECKEN, BEINE, CORE]);
  assert.deepEqual(geordnet.tests, [starttest, abschlusstest]);
  assert.equal(geordnet.fernzielVon(CORE), fernziel);
  assert.equal(geordnet.fernzielVon(BEINE), undefined);
});

test('unbekannte Einträge aus einer neueren Version stören nicht', () => {
  assert.deepEqual(ordneTests([{ id: 'x', art: 'etwas-neues' }, starttest]).tests, [starttest]);
});

test('feste Kennungen verhindern doppelte Tests und Fernziele', () => {
  assert.equal(neuerTest(1, '2026-11-05', {}).id, starttest.id);
  assert.notEqual(starttest.id, abschlusstest.id);
  assert.equal(neuesFernziel(CORE, '2026-12-01').id, neuesFernziel(CORE, '2026-12-05').id);
});

test('Namen: Starttest, danach Abschlusstest mit der Nummer des Zyklus', () => {
  assert.deepEqual([1, 2, 3].map(nenneTest), ['Starttest', 'Abschlusstest Zyklus 1', 'Abschlusstest Zyklus 2']);
});

// Welche Tests gibt es?

test('im laufenden ersten Zyklus lässt sich nur der Starttest eintragen', () => {
  assert.deepEqual(testPlaetze({ zyklen: [zyklus(1)] }, []), [{ vorZyklus: 1, test: undefined }]);
});

test('der Abschlusstest kommt dazu, sobald alle Einheiten geschafft sind', () => {
  assert.deepEqual(testPlaetze({ zyklen: [zyklus(1, { lage: 'geschafft' })] }, [starttest]),
    [{ vorZyklus: 1, test: starttest }, { vorZyklus: 2, test: undefined }]);
});

test('auch nach dem Abschluss und im nächsten Zyklus lässt er sich nachtragen', () => {
  const programm = { zyklen: [zyklus(1, { abschluss: ERLEDIGT }), zyklus(2)] };
  assert.deepEqual(testPlaetze(programm, [starttest]).map(({ vorZyklus }) => vorZyklus), [1, 2]);
});

test('ein eingetragener Abschlusstest bleibt, auch wenn wieder eine Einheit offen ist', () => {
  assert.deepEqual(testPlaetze({ zyklen: [zyklus(1)] }, [abschlusstest]),
    [{ vorZyklus: 1, test: undefined }, { vorZyklus: 2, test: abschlusstest }]);
});

// Eingaben

test('Wiederholungen sind eine ganze Zahl, auch 0 zählt', () => {
  assert.equal(liesErgebnis(DRUECKEN, { zahl: ' 12 ' }), 12);
  assert.equal(liesErgebnis(DRUECKEN, { zahl: '0' }), 0);
  assert.equal(liesErgebnis(DRUECKEN, { zahl: '' }), undefined);
  assert.ok(Number.isNaN(liesErgebnis(DRUECKEN, { zahl: '12,5' })));
  assert.ok(Number.isNaN(liesErgebnis(DRUECKEN, { zahl: '-3' })));
  assert.ok(Number.isNaN(liesErgebnis(DRUECKEN, { zahl: '1200' })));
});

test('Zeiten bestehen aus Minuten und Sekunden, eines davon reicht', () => {
  assert.equal(liesErgebnis(CORE, { minuten: '1', sekunden: '5' }), 65);
  assert.equal(liesErgebnis(CORE, { minuten: '', sekunden: '90' }), 90);
  assert.equal(liesErgebnis(CORE, { minuten: '2', sekunden: '' }), 120);
  assert.equal(liesErgebnis(CORE, { minuten: '', sekunden: '' }), undefined);
  assert.ok(Number.isNaN(liesErgebnis(CORE, { minuten: '1', sekunden: 'x' })));
});

test('ein Test darf in der Vergangenheit liegen, aber nicht in der Zukunft', () => {
  const pruefe = (datum) => pruefeTest({ datum, ergebnisse: { [DRUECKEN.id]: 8 } }, [DRUECKEN, CORE], '2026-12-20');
  assert.equal(pruefe('2026-11-01'), '');
  assert.equal(pruefe('2026-12-20'), '');
  assert.equal(pruefe('2026-12-21'), 'Dieser Tag liegt in der Zukunft.');
  assert.equal(pruefe(''), 'Trage ein Datum ein.');
  assert.equal(pruefe('0026-11-01'), 'Prüfe das Jahr.');
});

test('mindestens ein Ergebnis muss da sein, und jede Zahl muss stimmen', () => {
  const pruefe = (ergebnisse) => pruefeTest({ datum: '2026-11-01', ergebnisse }, [DRUECKEN, CORE], '2026-12-20');
  assert.equal(pruefe({}), 'Trage mindestens ein Ergebnis ein.');
  assert.equal(pruefe({ [DRUECKEN.id]: undefined }), 'Trage mindestens ein Ergebnis ein.');
  assert.equal(pruefe({ [CORE.id]: 0 }), '');
  assert.equal(pruefe({ [DRUECKEN.id]: 8, [CORE.id]: NaN }), 'Prüfe die Zahl bei „Core“.');
});

test('leere Felder werden nicht gespeichert', () => {
  assert.deepEqual(neuerTest(1, '2026-11-01', { a: 0, b: undefined }).ergebnisse, { a: 0 });
});

// Vergleich

test('verglichen wird mit dem Test davor und mit dem, was verlangt ist', () => {
  assert.deepEqual(vergleicheTests(DRUECKEN, [starttest, abschlusstest]), [
    { vorZyklus: 1, datum: '2026-11-01', wert: 8, unterschied: undefined, geschafft: false },
    { vorZyklus: 2, datum: '2026-12-20', wert: 12, unterschied: 4, geschafft: true },
  ]);
});

test('fehlt eine Aufgabe in einem Test, zählt der letzte mit einem Wert', () => {
  const dritter = neuerTest(3, '2027-02-01', { [CORE.id]: 60, [DRUECKEN.id]: 12 });
  const zweiter = neuerTest(2, '2026-12-20', { [DRUECKEN.id]: 12 });
  assert.deepEqual(vergleicheTests(CORE, [starttest, zweiter, dritter]).map(({ vorZyklus, unterschied }) => [vorZyklus, unterschied]),
    [[1, undefined], [3, 5]]);
  assert.deepEqual(vergleicheTests(BEINE, [starttest]), []);
});

test('Ergebnisse als Text', () => {
  assert.equal(beschreibeErgebnis(DRUECKEN, 12), '12');
  assert.equal(beschreibeErgebnis(BEINE, 15), '15 pro Bein');
  assert.equal(beschreibeErgebnis(CORE, 65), '1:05\u00a0min');
});

test('Unterschiede als Text', () => {
  assert.equal(beschreibeUnterschied(DRUECKEN, 4), '+4');
  assert.equal(beschreibeUnterschied(DRUECKEN, -2), '−2');
  assert.equal(beschreibeUnterschied(DRUECKEN, 0), 'gleich');
  assert.equal(beschreibeUnterschied(CORE, 75), '+1:15\u00a0min');
  assert.equal(beschreibeUnterschied(CORE, -5), '−0:05\u00a0min');
});
