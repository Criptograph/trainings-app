// Prüft, was vor einem Testtermin gilt: Reihenfolge, Startseite, Stufen und Hinweise (Auftrag, Anhang 1, Teile 1, 3 und 4).
import test from 'node:test';
import assert from 'node:assert/strict';
import { beschreibeAbstand, kurztestLage, letzteBelastung, letzteMessart, naechsteStartseite, planeStationen, verschiebeGruende } from '../../app/testplanung.js';

const STUNDE = 60 * 60 * 1000;
const JETZT = Date.UTC(2026, 11, 29, 9);
const vor = (stunden) => new Date(JETZT - stunden * STUNDE).toISOString();
const NICHTS = { trainings: [], termine: [], buchtests: [] };

test('liegt die letzte Belastung weniger als 48 Stunden zurück, sagt die App das', () => {
  assert.equal(letzteBelastung(NICHTS, JETZT), undefined);
  assert.equal(letzteBelastung({ ...NICHTS, trainings: [{ ende: vor(48) }] }, JETZT), undefined);
  assert.deepEqual(letzteBelastung({ ...NICHTS, trainings: [{ ende: vor(47.9) }, { ende: vor(60) }] }, JETZT), { art: 'training', stunden: 47 });
  assert.deepEqual(letzteBelastung({ ...NICHTS, trainings: [{ ende: vor(30) }], termine: [{ ende: vor(20) }] }, JETZT), { art: 'test', stunden: 20 });
});

test('der Buchtest zählt mit, er hat nur ein Datum', () => {
  const mit = (datum) => letzteBelastung({ ...NICHTS, buchtests: [{ datum }] }, JETZT);
  assert.deepEqual(mit('2026-12-29'), { art: 'test', stunden: 0 });
  assert.equal(mit('2026-12-28').art, 'test');
  assert.equal(mit('2026-12-26'), undefined);
});

test('der Hinweis zum Abstand ist ein ganzer Satz', () => {
  assert.equal(beschreibeAbstand({ art: 'training', stunden: 20 }), 'Dein letztes Training ist erst 20 Stunden her. Mit mindestens 48 Stunden Abstand sind die Werte besser vergleichbar.');
  assert.match(beschreibeAbstand({ art: 'test', stunden: 1 }), /^Dein letzter Test ist erst 1 Stunde her\./);
  assert.match(beschreibeAbstand({ art: 'test', stunden: 0 }), /^Dein letzter Test ist noch keine Stunde her\./);
});

test('bei Infekt und bei höchstens 6 Stunden Schlaf rät die App zum Verschieben', () => {
  assert.deepEqual(verschiebeGruende({}), []);
  assert.deepEqual(verschiebeGruende({ infekt: false, schlafStunden: 6.5 }), []);
  assert.equal(verschiebeGruende({ schlafStunden: 6 }).length, 1);
  assert.equal(verschiebeGruende({ schlafStunden: 0 }).length, 1);
  assert.equal(verschiebeGruende({ infekt: true, schlafStunden: 5 }).length, 2);
  assert.match(verschiebeGruende({ infekt: true })[0], /Infekt/);
});

test('der Kurztest entfällt, wenn ein Großer Test höchstens 10 Tage entfernt ist', () => {
  const lage = (...termine) => kurztestLage(termine, '2026-12-29').lage;
  assert.equal(lage(), 'offen');
  assert.equal(lage({ art: 'grosserTest', datum: '2026-12-19' }), 'entfaellt');
  assert.equal(lage({ art: 'grosserTest', datum: '2026-12-18' }), 'offen');
  assert.equal(lage({ art: 'grosserTest', datum: '2026-12-19', abgebrochen: true }), 'offen');
  assert.equal(lage({ art: 'kurztest', datum: '2026-12-01' }), 'gemacht');
  assert.equal(lage({ art: 'kurztest', datum: '2026-11-30' }), 'offen');
  assert.equal(lage({ art: 'kurztest', datum: '2026-12-01', abgebrochen: true }), 'offen');
});

test('die Startseite wechselt von Termin zu Termin, je Test', () => {
  const termine = [{ id: 'a', beginn: vor(900) }, { id: 'b', beginn: vor(100) }, { id: 'c', beginn: vor(50) }];
  const versuche = [
    { terminId: 'b', test: 'seitstuetz', startseite: 'rechts' }, { terminId: 'a', test: 'seitstuetz', startseite: 'links' },
    { terminId: 'c', test: 'bruecke', startseite: 'links' },
  ];
  assert.equal(naechsteStartseite('seitstuetz', termine, versuche), 'links');
  assert.equal(naechsteStartseite('bruecke', termine, versuche), 'rechts');
  assert.equal(naechsteStartseite('wadenheben', termine, versuche), 'links', 'beim ersten Mal');
  assert.equal(naechsteStartseite('klimmzuege', termine, versuche), undefined, 'ohne Seiten');
});

const namen = ({ stationen }) => stationen.map(({ name, stufe }) => (stufe > 1 ? `${name}/${stufe}` : name));

test('ohne schwerere Stufe steht jeder Test einmal im Ablauf, der Termin ist regulär', () => {
  const plan = planeStationen('kurztest', { version: 1 }, [], []);
  assert.deepEqual(namen(plan), ['aufwaermen', 'wadenheben', 'klimmzuege', 'knieZurWand', 'liegestuetze']);
  assert.equal(plan.rolle, 'regulaer');
  assert.deepEqual(plan.stationen[1], { name: 'wadenheben', stufe: 1, startseite: 'links' });
  assert.deepEqual(plan.stationen[0], { name: 'aufwaermen' });
});

test('an drei Terminen werden alte und neue Stufe gemessen, danach nur noch die neue', () => {
  const aufbau = { version: 2, stufen: { liegestuetze: 2 } };
  const termine = ['a', 'b', 'c'].map((id) => ({ id, beginn: vor(100) }));
  const beide = (terminId) => [1, 2].map((stufe) => ({ terminId, test: 'liegestuetze', stufe, gueltig: true }));
  const nach = (...ids) => planeStationen('kurztest', aufbau, termine, ids.flatMap(beide));
  assert.deepEqual(namen(nach()).slice(-2), ['liegestuetze', 'liegestuetze/2']);
  assert.equal(nach().rolle, 'ueberlappung');
  assert.equal(nach('a', 'b').rolle, 'ueberlappung');
  assert.deepEqual(namen(nach('a', 'b', 'c')).slice(-2), ['knieZurWand', 'liegestuetze/2']);
  assert.equal(nach('a', 'b', 'c').rolle, 'regulaer');
  const nurEine = [...beide('a'), ...beide('b'), beide('c')[1]];
  assert.equal(planeStationen('kurztest', aufbau, termine, nurEine).rolle, 'ueberlappung', 'Ein Termin mit nur einer Stufe zählt nicht.');
});

test('ein Starttermin behält seine Rolle, auch mit zwei Stufen am selben Tag', () => {
  const aufbau = { version: 1, stufen: { liegestuetze: 2 } };
  const plan = planeStationen('startphase', aufbau, [], [], 'start');
  assert.equal(plan.rolle, 'start');
  assert.deepEqual(namen(plan).filter((name) => name.startsWith('liegestuetze')), ['liegestuetze', 'liegestuetze/2']);
  assert.equal(planeStationen('startphase', { version: 1 }, [], [], 'uebung').rolle, 'uebung');
});

test('beim Puls ist die Messart vom letzten Mal vorgewählt, beim ersten Mal „von Hand“', () => {
  const termine = [{ id: 'a', beginn: vor(900) }, { id: 'b', beginn: vor(100) }];
  assert.equal(letzteMessart(termine, []), 'gezaehlt');
  assert.equal(letzteMessart(termine, [{ terminId: 'b', messart: 'uhr' }, { terminId: 'a', messart: 'gurt' }, { terminId: 'weg', messart: 'gurt' }]), 'uhr');
});
