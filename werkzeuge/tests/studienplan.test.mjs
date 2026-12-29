// Prüft, wann welcher Test dran ist: Startphase, Zyklusende, Kurztest und lange Zyklen (Auftrag, Anhang 1, Teile 1, 5 und 8).
import test from 'node:test';
import assert from 'node:assert/strict';
import { startphasenlage } from '../../app/startphase.js';
import { angeboteneArten, faelliges, zyklusende } from '../../app/studienplan.js';
import { fruehesterBeginn } from '../../app/testplanung.js';

const mittag = (tag) => new Date(`${tag}T12:00:00`);
const termin = (art, datum, rolle = 'regulaer', mehr = {}) => ({ id: `${art}-${datum}`, art, rolle, datum, beginn: mittag(datum).toISOString(), ende: mittag(datum).toISOString(), ...mehr });
const START = ['2026-10-01', '2026-10-04', '2026-10-07', '2026-10-10', '2026-10-13'].map((datum, stelle) => termin('startphase', datum, stelle ? 'start' : 'uebung'));
const GANZER_START = [...START, termin('grosserTest', '2026-10-16', 'start')];
const training = (datum, mehr) => ({ id: `tr-${datum}`, art: 'programm', datum, beginn: mittag(datum).toISOString(), ende: mittag(datum).toISOString(), ...mehr });
const zyklus = (nummer, tage, ende) => ({ zyklus: nummer, bloecke: [{ plaetze: tage.length ? tage.map((datum) => ({ training: { datum } })) : [{}] }], ...(ende && { abschluss: { nummer, ende } }) });
const LAEUFT = (...tage) => ({ zyklus: 1, begonnen: true, lage: 'laeuft', zyklen: [zyklus(1, tage)] });
const PAUSE = (ende) => ({ zyklus: 2, begonnen: false, lage: 'laeuft', zyklen: [zyklus(1, ['2026-10-20', ende], ende), zyklus(2, [])] });

function dran(heute, { programm = LAEUFT(), termine = [], trainings = [], vorhersagen = [] } = {}) {
  const jetzt = mittag(heute).getTime();
  return faelliges({ programm, termine, trainings, buchtests: [], vorhersagen, startphase: startphasenlage(termine, []), jetzt });
}
const kurz = (faellig) => faellig && [faellig.art, ...(faellig.von ? [faellig.von, faellig.bis] : [])];

test('vor dem ersten Training ist die Startphase dran, danach nie mehr von selbst', () => {
  assert.deepEqual([dran('2026-10-01').art, dran('2026-10-01').nummer], ['startphase', 1]);
  assert.equal(dran('2026-10-01', { programm: LAEUFT('2026-09-01'), trainings: [training('2026-09-01')] }), undefined);
});

test('während der Startphase nennt die App den nächsten Termin und ab wann er sinnvoll ist', () => {
  const { nummer, ab } = dran('2026-10-05', { termine: START.slice(0, 2) });
  assert.equal(nummer, 3);
  assert.equal(ab, mittag('2026-10-06').getTime());
  assert.equal(dran('2026-10-06', { termine: START.slice(0, 2) }).ab, undefined, 'nach 48 Stunden geht es sofort');
});

test('wer nach einem Starttermin trainiert, wird nicht weiter erinnert', () => {
  const datum = '2026-10-08';
  assert.equal(dran('2026-10-20', { termine: START.slice(0, 2), trainings: [training(datum)], programm: LAEUFT(datum) }), undefined);
});

test('der früheste Beginn liegt 48 Stunden nach der letzten Belastung', () => {
  const jetzt = mittag('2026-10-05').getTime();
  assert.equal(fruehesterBeginn({ trainings: [], termine: [], buchtests: [] }, jetzt), undefined);
  assert.equal(fruehesterBeginn({ trainings: [training('2026-10-04')], termine: [termin('kurztest', '2026-10-02')], buchtests: [] }, jetzt), mittag('2026-10-06').getTime());
  assert.equal(fruehesterBeginn({ trainings: [training('2026-10-03')], termine: [], buchtests: [] }, jetzt), undefined);
});

test('nach der Startphase und vor Einheit 1 fehlt noch die Vorhersage', () => {
  assert.deepEqual([dran('2026-10-20', { termine: GANZER_START }).art, dran('2026-10-20', { termine: GANZER_START }).zyklus], ['vorhersage', 1]);
  assert.equal(dran('2026-10-20', { termine: GANZER_START, vorhersagen: [{ zyklus: 1 }] }), undefined);
  assert.equal(dran('2026-10-20', { termine: GANZER_START, programm: LAEUFT('2026-10-19'), trainings: [training('2026-10-19')] }), undefined);
});

test('nach dem Abschlusstest: 4 bis 7 leichte Tage, dann der Große Test', () => {
  const programm = PAUSE('2027-02-08');
  assert.deepEqual(kurz(dran('2027-02-09', { programm, termine: GANZER_START })), ['grosserTest', '2027-02-13', '2027-02-16']);
  assert.equal(dran('2027-02-09', { programm, termine: GANZER_START }).spaeter, true);
  assert.equal(dran('2027-02-13', { programm, termine: GANZER_START }).spaeter, false);
  assert.equal(dran('2027-02-25', { programm, termine: GANZER_START }).art, 'grosserTest', 'Er bleibt dran, bis der nächste Zyklus beginnt.');
});

test('nach dem Großen Test kommt freiwillig der Nachtest, dann die Vorhersage', () => {
  const programm = PAUSE('2027-02-08');
  const termine = [...GANZER_START, termin('grosserTest', '2027-02-13')];
  assert.deepEqual(kurz(dran('2027-02-14', { programm, termine })), ['nachtest', '2027-02-15', '2027-02-20']);
  assert.equal(dran('2027-02-21', { programm, termine }).art, 'vorhersage');
  assert.equal(dran('2027-02-17', { programm, termine: [...termine, termin('nachtest', '2027-02-16')] }).art, 'vorhersage');
  assert.equal(dran('2027-02-17', { programm, termine: [...termine, termin('nachtest', '2027-02-16')], vorhersagen: [{ zyklus: 2 }] }), undefined);
});

test('alles liegt in den 14 geschützten Tagen', () => {
  const programm = PAUSE('2027-02-08');
  const { nachtest } = zyklusende({ programm, termine: [termin('grosserTest', '2027-02-16')] });
  assert.deepEqual([nachtest.von, nachtest.bis], ['2027-02-18', '2027-02-21']);
});

test('ein abgebrochener Großer Test und Termin 6 der Startphase gelten hier nicht', () => {
  const programm = PAUSE('2027-02-08');
  const termine = [termin('grosserTest', '2027-02-13', 'regulaer', { abgebrochen: true }), termin('grosserTest', '2027-02-14', 'start')];
  assert.equal(zyklusende({ programm, termine }).grosserTest.termin, undefined);
});

test('außerhalb der Zykluspause gibt es keinen Ablauf am Zyklusende', () => {
  assert.equal(zyklusende({ programm: LAEUFT('2026-10-20'), termine: [] }), undefined);
});

test('dauert ein Zyklus länger als 20 Wochen, bietet die App einen Zwischentest an', () => {
  const programm = LAEUFT('2026-10-20', '2027-03-01');
  const trainings = [training('2026-10-20'), training('2027-03-01')];
  const lage = (heute, mehr = []) => dran(heute, { programm, trainings, termine: [...GANZER_START, ...mehr] })?.art;
  assert.equal(lage('2027-03-09'), 'kurztest', 'genau 20 Wochen sind noch nicht zu lang');
  assert.equal(lage('2027-03-10'), 'zwischentest');
  assert.equal(lage('2027-04-20', [termin('zwischentest', '2027-03-20')]), undefined);
  assert.equal(lage('2027-08-20', [termin('zwischentest', '2027-03-20')]), 'zwischentest', 'nach weiteren 20 Wochen wieder');
});

test('der Kurztest steht vom ersten Samstag bis zum Sonntag der Woche danach auf dem Startbildschirm', () => {
  const programm = LAEUFT('2026-10-20');
  const trainings = [training('2026-10-20')];
  const lage = (heute, mehr = []) => dran(heute, { programm, trainings, termine: [...GANZER_START, ...mehr] })?.art;
  assert.equal(lage('2026-12-04'), undefined);
  assert.equal(lage('2026-12-05'), 'kurztest');
  assert.equal(lage('2026-12-13'), 'kurztest');
  assert.equal(lage('2026-12-14'), undefined);
  assert.equal(lage('2026-12-06', [termin('kurztest', '2026-12-05')]), undefined);
  assert.equal(lage('2027-01-02'), 'kurztest');
  assert.equal(lage('2027-08-01', []), 'zwischentest');
  assert.equal(dran('2026-12-05', { programm, trainings }), undefined, 'Wer nie testet, wird nicht erinnert.');
});

test('am Ende des Programms wartet der Kurztest, weil der Große Test bevorsteht', () => {
  const programm = { ...LAEUFT('2026-10-20'), lage: 'geschafft' };
  assert.equal(dran('2026-12-05', { programm, trainings: [training('2026-10-20')], termine: GANZER_START }), undefined);
});

test('Nachtest und Zwischentest stehen nur zur Wahl, wenn sie passen', () => {
  const arten = (heute, mehr) => angeboteneArten({ programm: LAEUFT('2026-10-20'), termine: [], heute, ...mehr });
  assert.deepEqual(arten('2026-11-01'), ['kurztest', 'grosserTest', 'zusatztag']);
  assert.deepEqual(arten('2027-04-01'), ['kurztest', 'grosserTest', 'zwischentest', 'zusatztag']);
  assert.deepEqual(arten('2027-02-15', { termine: [termin('grosserTest', '2027-02-13')] }), ['kurztest', 'grosserTest', 'nachtest', 'zusatztag']);
  assert.ok(!arten('2027-02-21', { termine: [termin('grosserTest', '2027-02-13')] }).includes('nachtest'));
  assert.ok(!arten('2027-02-15', { termine: [termin('grosserTest', '2027-02-13'), termin('nachtest', '2027-02-15')] }).includes('nachtest'));
});
