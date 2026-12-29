// Prüft, was aus den Versuchen eines Termins wird (Auftrag, Anhang 1, Teile 1 und 3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { beschreibeErgebnis, beschreibeVersuch, ergebnisseVon, frueheresErgebnis, wertProMinute, zuLeichte } from '../../app/testwertung.js';

const versuch = (test, wert, mehr) => ({ terminId: 't', test, stufe: 1, nummer: 1, messgroesse: 'x', einheit: 'cm', wert, gueltig: true, ...mehr });
const kurz = (versuche, mehr) => ergebnisseVon(versuche, mehr).map(({ seite, wert, mittel }) => [seite, wert, ...(mittel === undefined ? [] : [mittel])]);

test('Knie zur Wand zählt das Mittel der gültigen Versuche, je Seite', () => {
  const reihe = (seite, ...werte) => werte.map((wert) => versuch('knieZurWand', wert, { seite, messgroesse: 'abstand' }));
  assert.deepEqual(kurz([...reihe('links', 9.5, 10, 10.5), ...reihe('rechts', 11, 11.5)]), [['links', 10], ['rechts', 11.25]]);
  const ungueltig = versuch('knieZurWand', 20, { seite: 'links', messgroesse: 'abstand', gueltig: false, grund: 'Falsch gezählt oder gemessen' });
  assert.deepEqual(kurz([...reihe('links', 9, 10), ungueltig]), [['links', 9.5]]);
});

test('Sprung, Schürzengriff und Sit-and-Reach zählen den besten Versuch, eine Lücke ist weniger als eine Überlappung', () => {
  assert.deepEqual(kurz([180, 195, 190].map((wert) => versuch('sprung', wert))), [[undefined, 195]]);
  assert.deepEqual(kurz([-3, -1.5].map((wert) => versuch('schuerzengriff', wert, { seite: 'links' }))), [['links', -1.5]]);
  assert.deepEqual(kurz([-1, 2].map((wert) => versuch('sitAndReach', wert, { seite: 'rechts' }))), [['rechts', 2]]);
});

test('beim Einbeinstand stehen bester Versuch und Mittel da', () => {
  assert.deepEqual(kurz([12, 45].map((wert) => versuch('einbeinstand', wert, { seite: 'links', einheit: 'sekunden' }))), [['links', 45, 28.5]]);
});

test('links steht vor rechts, auch wenn rechts begonnen hat', () => {
  assert.deepEqual(kurz([versuch('seitstuetz', 50, { seite: 'rechts' }), versuch('seitstuetz', 60, { seite: 'links' })]), [['links', 60], ['rechts', 50]]);
});

test('Puls von Hand mal vier, von der Uhr wie abgelesen', () => {
  assert.equal(wertProMinute({ einheit: 'schlaegeIn15s', wert: 27 }), 108);
  assert.equal(wertProMinute({ einheit: 'schlaegeProMinute', wert: 108 }), 108);
  const puls = (messgroesse, wert) => versuch('stufentest', wert, { messgroesse, einheit: 'schlaegeIn15s', messart: 'gezaehlt' });
  const ergebnisse = ergebnisseVon([puls('pulsSofort', 34), puls('pulsNach60', 26)]);
  assert.deepEqual(ergebnisse.map(({ messgroesse, wert, einheit }) => [messgroesse, wert, einheit]),
    [['pulsSofort', 136, 'schlaegeProMinute'], ['pulsNach60', 104, 'schlaegeProMinute']]);
});

test('Y-Balance: bester Wert je Richtung in Prozent der Beinlänge, ohne Beinlänge in cm', () => {
  const versuche = [60, 63, 62].map((wert) => versuch('yBalance', wert, { seite: 'links', messgroesse: 'vorne' }));
  const mit = ergebnisseVon(versuche, { beinlaengeLinksCm: 90 });
  assert.deepEqual([mit[0].wert, mit[0].einheit], [70, 'prozent']);
  const ohne = ergebnisseVon(versuche, { beinlaengeRechtsCm: 90 });
  assert.deepEqual([ohne[0].wert, ohne[0].einheit], [63, 'cm']);
});

test('ein ungültiger einziger Versuch ergibt kein Ergebnis', () => {
  assert.deepEqual(ergebnisseVon([versuch('klimmzuege', 8, { gueltig: false, grund: 'Schmerz' })]), []);
});

const TERMINE = [
  { id: 'jetzt', art: 'grosserTest', beginn: '2026-12-29T09:00:00.000Z', datum: '2026-12-29' },
  { id: 'start', art: 'startphase', beginn: '2026-10-01T09:00:00.000Z', datum: '2026-10-01' },
  { id: 'kurz', art: 'kurztest', beginn: '2026-12-01T09:00:00.000Z', datum: '2026-12-01' },
  { id: 'nach', art: 'grosserTest', beginn: '2027-01-29T09:00:00.000Z', datum: '2027-01-29' },
];
const frueher = (mehr, versuche) => frueheresErgebnis(ergebnisseVon([versuch('liegestuetze', 25, mehr)])[0], TERMINE[0], TERMINE, versuche)?.wert;

test('verglichen wird nur mit früheren Terminen derselben Linie', () => {
  const in_ = (terminId, wert, mehr) => versuch('liegestuetze', wert, { terminId, ...mehr });
  assert.equal(frueher({}, [in_('kurz', 30), in_('nach', 31)]), undefined, 'Der Kurztest hat eine eigene Linie, und später zählt nicht.');
  assert.equal(frueher({}, [in_('start', 22), in_('kurz', 30)]), 22);
  assert.equal(frueher({}, [in_('start', 22, { gueltig: false })]), undefined);
  assert.equal(frueher({ stufe: 2 }, [in_('start', 22)]), undefined, 'Eine neue Stufe ist eine neue Linie.');
});

test('verschiedene Messarten beim Puls kommen nie in dieselbe Linie', () => {
  const puls = (messart, wert, terminId = 't') => versuch('stufentest', wert, { terminId, messart, messgroesse: 'pulsNach60', einheit: 'schlaegeProMinute' });
  const ergebnis = ergebnisseVon([puls('uhr', 104)])[0];
  assert.equal(frueheresErgebnis(ergebnis, TERMINE[0], TERMINE, [puls('gurt', 110, 'start')]), undefined);
  const treffer = frueheresErgebnis(ergebnis, TERMINE[0], TERMINE, [puls('uhr', 112, 'start')]);
  assert.deepEqual([treffer.wert, treffer.datum], [112, '2026-10-01']);
});

test('zu leicht ist ein Test erst, wenn auch die schwächere Seite darüber liegt', () => {
  const wdh = (test, wert, mehr) => versuch(test, wert, { einheit: 'wiederholungen', ...mehr });
  assert.deepEqual(zuLeichte([wdh('liegestuetze', 40)]), []);
  assert.deepEqual(zuLeichte([wdh('liegestuetze', 41)]), ['liegestuetze']);
  assert.deepEqual(zuLeichte([wdh('wadenheben', 45, { seite: 'links' }), wdh('wadenheben', 38, { seite: 'rechts' })]), []);
  assert.deepEqual(zuLeichte([versuch('hang', 180, { einheit: 'sekunden' }), versuch('brustheben', 239, { einheit: 'sekunden' })]), ['hang']);
  assert.deepEqual(zuLeichte([versuch('einbeinstand', 45, { seite: 'links' })]), [], 'Dafür gibt es keine schwerere Stufe.');
  assert.deepEqual(zuLeichte([wdh('liegestuetze', 45, { stufe: 2 })]), []);
});

test('Ergebnisse lesen sich mit Einheit', () => {
  const text = (test, einheit, wert, mehr) => beschreibeErgebnis({ test, einheit, wert, ...mehr });
  assert.equal(text('liegestuetze', 'wiederholungen', 23), '23 Wiederholungen');
  assert.equal(text('klimmzuege', 'wiederholungen', 1), '1 Wiederholung');
  assert.equal(text('seitstuetz', 'sekunden', 47), '47\u00a0s');
  assert.equal(text('seitstuetz', 'sekunden', 72), '1:12\u00a0min');
  assert.equal(text('einbeinstand', 'sekunden', 45, { mittel: 28.5 }), '45\u00a0s, im Mittel 28,5\u00a0s');
  assert.equal(text('knieZurWand', 'cm', 10.1666), '10,2\u00a0cm');
  assert.equal(text('schuerzengriff', 'cm', -3), '3\u00a0cm Lücke');
  assert.equal(text('schuerzengriff', 'cm', 2.5), '2,5\u00a0cm Überlappung');
  assert.equal(text('schuerzengriff', 'cm', 0), '0\u00a0cm');
  assert.equal(text('sitAndReach', 'cm', 5), '5\u00a0cm darüber hinaus');
  assert.equal(text('yBalance', 'prozent', 70.04), '70\u00a0% der Beinlänge');
  assert.equal(text('stufentest', 'schlaegeProMinute', 104), '104 Schläge pro Minute');
});

test('ein einzelner Versuch zeigt den Rohwert', () => {
  assert.equal(beschreibeVersuch({ test: 'stufentest', einheit: 'schlaegeIn15s', wert: 26 }), '26 Schläge in 15\u00a0s');
  assert.equal(beschreibeVersuch({ test: 'yBalance', einheit: 'cm', wert: 63 }), '63\u00a0cm');
});
