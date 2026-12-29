// Prüft Tests und Termine gegen die Tabellen im Auftrag (Anhang 1, Teile 1 bis 3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { KERNWERTE, TERMINARTEN, TESTS, testsIn } from '../../app/testkatalog.js';

test('die Reihenfolge je Termin steht wie im Auftrag', () => {
  assert.deepEqual(TERMINARTEN.kurztest.stationen, ['aufwaermen', 'wadenheben', 'klimmzuege', 'knieZurWand', 'liegestuetze']);
  assert.deepEqual(TERMINARTEN.grosserTest.stationen, [
    'sitzen', 'stufentest', 'knieZurWand', 'einbeinstand', 'sprung', 'klimmzuege', 'schuerzengriff', 'liegestuetze', 'sitAndReach', 'seitstuetz', 'bruecke',
  ]);
  assert.deepEqual(TERMINARTEN.zusatztag.stationen, ['wadenheben', 'hang', 'brustheben', 'stepdown', 'yBalance']);
});

test('Startphase, Nachtest und Zwischentest sind der Große Test mit nur den sechs Kernwerten', () => {
  assert.deepEqual([...KERNWERTE].sort(), ['bruecke', 'klimmzuege', 'knieZurWand', 'liegestuetze', 'seitstuetz', 'stufentest']);
  for (const art of ['startphase', 'nachtest', 'zwischentest']) {
    assert.deepEqual(TERMINARTEN[art].stationen, TERMINARTEN.grosserTest.stationen.filter((name) => name === 'sitzen' || KERNWERTE.includes(name)));
  }
});

test('Startphase, Großer Test und Nachtest teilen eine Linie, Kurztest und Zusatztag haben je eine eigene', () => {
  const linien = Object.fromEntries(Object.entries(TERMINARTEN).map(([art, { linie }]) => [art, linie]));
  assert.equal(new Set([linien.startphase, linien.grosserTest, linien.nachtest]).size, 1);
  assert.equal(new Set(Object.values(linien)).size, 3);
});

test('zu jedem Termin steht da, wann er passt und was bereitliegt', () => {
  for (const { wann, bereit, dauer } of Object.values(TERMINARTEN)) assert.ok(wann && bereit.length > 0 && dauer > 0);
});

test('Versuche, Proben, Takte und Grenzen stimmen mit der Tabelle überein', () => {
  const werte = (name) => {
    const { versuche, proben, takt, hoechstens, dauer, seiten = false } = TESTS[name];
    return Object.fromEntries(Object.entries({ versuche, proben, bpm: takt?.bpm, hoechstens, dauer, seiten }).filter(([, wert]) => wert !== undefined));
  };
  assert.deepEqual(werte('stufentest'), { versuche: 1, bpm: 96, dauer: 180, seiten: false });
  assert.deepEqual(werte('knieZurWand'), { versuche: 3, proben: 1, seiten: true });
  assert.deepEqual(werte('einbeinstand'), { versuche: 2, hoechstens: 45, seiten: true });
  assert.deepEqual(werte('sprung'), { versuche: 3, proben: 2, seiten: false });
  assert.deepEqual(werte('klimmzuege'), { versuche: 1, seiten: false });
  assert.deepEqual(werte('schuerzengriff'), { versuche: 2, seiten: true });
  assert.deepEqual(werte('liegestuetze'), { versuche: 1, bpm: 60, seiten: false });
  assert.deepEqual(werte('sitAndReach'), { versuche: 3, seiten: true });
  assert.deepEqual(werte('seitstuetz'), { versuche: 1, seiten: true });
  assert.deepEqual(werte('bruecke'), { versuche: 1, seiten: true });
  assert.deepEqual(werte('wadenheben'), { versuche: 1, bpm: 60, seiten: true });
  assert.deepEqual(werte('hang'), { versuche: 1, seiten: false });
  assert.deepEqual(werte('brustheben'), { versuche: 1, hoechstens: 300, seiten: false });
  assert.deepEqual(werte('stepdown'), { versuche: 1, bpm: 60, seiten: true });
  assert.deepEqual(werte('yBalance'), { versuche: 3, proben: 4, seiten: true });
});

test('die Takte haben die Bewegung aus dem Auftrag', () => {
  assert.deepEqual(TESTS.stufentest.takt.worte, ['rauf', 'rauf', 'runter', 'runter']);
  assert.deepEqual(TESTS.liegestuetze.takt.worte, ['runter', 'rauf']);
  assert.deepEqual(TESTS.wadenheben.takt.worte, ['rauf', 'runter']);
  assert.deepEqual(TESTS.stepdown.takt.worte, ['runter', 'runter', 'rauf']);
});

test('ein Test ist zu leicht ab mehr als 40 Wiederholungen, 180 s oder beim Brustheben 240 s', () => {
  const grenzen = Object.fromEntries(Object.entries(TESTS).filter(([, { schwerer }]) => schwerer).map(([name, { zuLeichtAb }]) => [name, zuLeichtAb]));
  assert.deepEqual(grenzen, { klimmzuege: 41, liegestuetze: 41, seitstuetz: 180, bruecke: 180, wadenheben: 41, hang: 180, brustheben: 240, stepdown: 41 });
});

test('jeder Test hat Namen, Anleitung und ein Ende, und jeder kommt in einem Termin vor', () => {
  for (const [name, { name: titel, anleitung, ende, seiten, seite }] of Object.entries(TESTS)) {
    assert.ok(titel && anleitung.length > 0 && ende, name);
    assert.equal(Boolean(seite), Boolean(seiten), `${name}: Bei Seiten muss dastehen, was links und rechts heißt.`);
    assert.ok(Object.keys(TERMINARTEN).some((art) => testsIn(art).includes(name)), name);
  }
});

test('testsIn lässt Aufwärmen und Sitzen weg', () => {
  assert.deepEqual(testsIn('kurztest'), ['wadenheben', 'klimmzuege', 'knieZurWand', 'liegestuetze']);
});
