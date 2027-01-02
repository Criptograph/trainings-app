// Prüft Stammdaten, Tageswerte, Ruhepuls, Körpermaße und Hub-Messungen (Auftrag, Kapitel 3 und Schritt A2).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aendereStammdaten, beschreibeKoerpermass, beschreibeTageswert, freierTag, liesZahl, mittelVon, pruefeHubmessung, pruefeKoerpermass, pruefeRuhepuls,
  pruefeStammwert, pruefeTageswert, schlafAenderung, STAMMFELDER, stammwertVon, tagesAenderung, verstelleSchlaf,
} from '../../app/messwerte.js';

const HEUTE = '2026-12-29';
const feld = (name) => STAMMFELDER.find((eines) => eines.name === name);

// Zahlen lesen

test('Zahlen gehen mit Komma und mit Punkt, leer heißt nicht erfasst', () => {
  assert.equal(liesZahl('84,5'), 84.5);
  assert.equal(liesZahl(' 84.5 '), 84.5);
  assert.equal(liesZahl(''), null);
  assert.equal(liesZahl('0'), 0);
  for (const text of ['acht', '8,', '-3', '1,2,3', '8 kg']) assert.equal(liesZahl(text), undefined, text);
});

// Stammdaten

test('Höhen haben einen geschätzten Startwert, bis der Nutzer misst', () => {
  assert.deepEqual(stammwertVon(undefined, feld('hoheGriffeCm')), { wert: 12, herkunft: 'geschätzt' });
  assert.deepEqual(stammwertVon({ id: 'ich', hoheGriffeCm: 13.5 }, feld('hoheGriffeCm')), { wert: 13.5 });
  assert.deepEqual(['flacheGriffeCm', 'fussauflageCm', 'handauflageCm', 'kisteCm'].map((name) => stammwertVon({}, feld(name)).wert), [4, 45, 45, 45]);
  assert.deepEqual(stammwertVon({}, feld('teststufeCm')), { wert: 30, herkunft: 'Vorschlag' });
});

test('für den Körper wird nichts geschätzt', () => {
  for (const name of ['groesseCm', 'armlaengeCm', 'beinlaengeLinksCm', 'beinlaengeRechtsCm', 'dominanteHand', 'dominantesBein']) {
    assert.deepEqual(stammwertVon({}, feld(name)), { wert: undefined }, name);
  }
});

test('Schätzwerte werden nie gespeichert, leere Angaben fehlen', () => {
  assert.deepEqual(aendereStammdaten(undefined, 'groesseCm', 183), ['stammdaten', { id: 'ich', groesseCm: 183 }]);
  const bisher = { id: 'ich', groesseCm: 183, kisteCm: 50, heimatort: { name: 'x' } };
  assert.deepEqual(aendereStammdaten(bisher, 'kisteCm', undefined), ['stammdaten', { id: 'ich', groesseCm: 183, heimatort: { name: 'x' } }]);
});

test('unmögliche Längen werden abgefangen', () => {
  assert.equal(pruefeStammwert(feld('groesseCm'), 183), '');
  assert.match(pruefeStammwert(feld('groesseCm'), 18), /100 bis 230/);
  assert.match(pruefeStammwert(feld('groesseCm'), undefined), /Zahl/);
  assert.equal(pruefeStammwert(feld('groesseCm'), null), '');
});

// Je Tag ein Eintrag

test('für jeden Tag gibt es einen Eintrag, ein neues Datum zieht ihn um', () => {
  assert.deepEqual(tagesAenderung('ruhepuls', undefined, { datum: HEUTE, schlaege: 55 }), [['ruhepuls', { id: `ruhepuls-${HEUTE}`, datum: HEUTE, schlaege: 55 }]]);
  const bisher = { id: 'ruhepuls-2026-12-28', datum: '2026-12-28', schlaege: 55 };
  assert.deepEqual(tagesAenderung('ruhepuls', bisher, { datum: HEUTE, schlaege: 54 }), [
    ['ruhepuls', { ...bisher, geloescht: true }],
    ['ruhepuls', { id: `ruhepuls-${HEUTE}`, datum: HEUTE, schlaege: 54 }],
  ]);
});

test('nicht erfasste Felder fehlen im Tageswert', () => {
  assert.deepEqual(tagesAenderung('tageswerte', undefined, { datum: HEUTE, schlafStunden: 7.5, schlafqualitaet: undefined, stress: undefined }),
    [['tageswerte', { id: `tageswerte-${HEUTE}`, datum: HEUTE, schlafStunden: 7.5 }]]);
});

test('ein Tageswert braucht mindestens eine Angabe', () => {
  assert.equal(pruefeTageswert({ datum: HEUTE, schlafStunden: 7.5 }, HEUTE), '');
  assert.equal(pruefeTageswert({ datum: HEUTE, schlafStunden: null, stress: 2 }, HEUTE), '');
  assert.match(pruefeTageswert({ datum: HEUTE, schlafStunden: null }, HEUTE), /mindestens eine/);
  assert.match(pruefeTageswert({ datum: HEUTE, schlafStunden: 25 }, HEUTE), /0 bis 24/);
  assert.match(pruefeTageswert({ datum: '2026-12-30', schlafStunden: null, stress: 2 }, HEUTE), /Zukunft/);
  assert.match(pruefeTageswert({ datum: HEUTE, schlafStunden: liesZahl('acht'), stress: 2 }, HEUTE), /Zahl/);
});

test('der Tageswert steht in einer Zeile', () => {
  assert.equal(beschreibeTageswert({ schlafStunden: 7.5, schlafqualitaet: 4, stress: 2 }), '7,5\u00a0h Schlaf, Schlafqualität 4, Stress 2');
  assert.equal(beschreibeTageswert({ stress: 1 }), 'Stress 1');
  assert.equal(beschreibeTageswert(undefined), '');
});

test('die Schlafdauer geht in halben Stunden, der erste Tipp beginnt bei 7', () => {
  assert.equal(verstelleSchlaf(undefined, 1), 7);
  assert.equal(verstelleSchlaf(undefined, -1), 7);
  assert.equal(verstelleSchlaf(7, 1), 7.5);
  assert.equal(verstelleSchlaf(7.2, -1), 7);
  assert.equal(verstelleSchlaf(0, -1), 0);
  assert.equal(verstelleSchlaf(24, 1), 24);
});

test('der Ruhepuls wird geprüft', () => {
  assert.equal(pruefeRuhepuls({ datum: HEUTE, schlaege: 55 }, HEUTE), '');
  assert.match(pruefeRuhepuls({ datum: HEUTE, schlaege: null }, HEUTE), /Ruhepuls/);
  assert.match(pruefeRuhepuls({ datum: HEUTE, schlaege: 5 }, HEUTE), /25 bis 150/);
});

// Körpermaße

const mass = (mehr) => ({ datum: HEUTE, stelle: 'Bauch', werte: [84, 85], einheit: 'cm', ...mehr });

test('aus zwei Messungen wird das Mittel, gespeichert bleiben beide', () => {
  assert.equal(mittelVon([84, 85]), 84.5);
  assert.equal(mittelVon([84]), 84);
  assert.equal(beschreibeKoerpermass(mass()), '84,5\u00a0cm');
  assert.equal(beschreibeKoerpermass(mass({ werte: [18.2], einheit: 'prozent' })), '18,2\u00a0%');
});

test('Körpermaße werden geprüft, die zweite Messung ist freiwillig', () => {
  assert.equal(pruefeKoerpermass(mass(), HEUTE), '');
  assert.equal(pruefeKoerpermass(mass({ werte: [84, null] }), HEUTE), '');
  assert.match(pruefeKoerpermass(mass({ werte: [null, 84] }), HEUTE), /erste Messung/);
  assert.match(pruefeKoerpermass(mass({ werte: [84, undefined] }), HEUTE), /Zahl/);
  assert.match(pruefeKoerpermass(mass({ werte: [120, null], einheit: 'prozent' }), HEUTE), /1 bis 80/);
});

// Hub

test('eine Hub-Messung braucht Weg, Messpunkt und Tag', () => {
  assert.equal(pruefeHubmessung({ datum: HEUTE, cm: 45, punkt: 'schulter' }, HEUTE), '');
  assert.match(pruefeHubmessung({ datum: HEUTE, cm: null, punkt: 'schulter' }, HEUTE), /Weg/);
  assert.match(pruefeHubmessung({ datum: HEUTE, cm: 45 }, HEUTE), /Schulter oder Hüfte/);
  assert.match(pruefeHubmessung({ datum: HEUTE, cm: 400, punkt: 'huefte' }, HEUTE), /1 bis 200/);
});

// Schlaf aus der Vorschau

test('der Schlaf aus der Vorschau ergänzt den Tageswert und lässt den Rest stehen', () => {
  const id = `tageswerte-${HEUTE}`;
  const bisher = { id, datum: HEUTE, schlafStunden: 7, stress: 2 };
  assert.deepEqual(schlafAenderung(undefined, HEUTE, undefined), []);
  assert.deepEqual(schlafAenderung(bisher, HEUTE, 7), []);
  assert.deepEqual(schlafAenderung(undefined, HEUTE, 7.5), [['tageswerte', { id, datum: HEUTE, schlafStunden: 7.5 }]]);
  assert.deepEqual(schlafAenderung(bisher, HEUTE, 8), [['tageswerte', { ...bisher, schlafStunden: 8 }]]);
  assert.deepEqual(schlafAenderung(bisher, HEUTE, undefined), [['tageswerte', { id, datum: HEUTE, stress: 2 }]]);
});

test('bleibt nach dem Entfernen nichts übrig, ist der Tageswert gelöscht', () => {
  const bisher = { id: `tageswerte-${HEUTE}`, datum: HEUTE, schlafStunden: 7 };
  assert.deepEqual(schlafAenderung(bisher, HEUTE, undefined), [['tageswerte', { ...bisher, geloescht: true }]]);
});

test('ein neuer Tageswert schlägt den letzten Tag ohne Eintrag vor, damit keiner verschoben wird', () => {
  const am = (...tage) => tage.map((datum) => ({ datum }));
  assert.equal(freierTag([], HEUTE), HEUTE);
  assert.equal(freierTag(am('2026-12-27'), HEUTE), HEUTE);
  assert.equal(freierTag(am(HEUTE), HEUTE), '2026-12-28');
  assert.equal(freierTag(am(HEUTE, '2026-12-28', '2026-12-26'), HEUTE), '2026-12-27');
});
