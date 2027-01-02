// Prüft den Testaufbau und seine Versionen (Auftrag, Schritt A3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { AUFBAUFELDER, aktuellerAufbau, beschreibeFeld, fehlendeAngaben, hatAnderenAufbau, istGleich, neueVersion, nimmSchwerereStufe, passenderEntwurf, pruefeAufbau } from '../../app/testaufbau.js';
import { TESTS } from '../../app/testkatalog.js';

const LEER = Object.fromEntries(AUFBAUFELDER.map(({ name }) => [name, null])); // So liest das Formular leere Felder.

test('jedes Feld, das ein Test braucht, gibt es im Aufbau', () => {
  const felder = AUFBAUFELDER.map(({ name }) => name);
  for (const [name, { aufbau = [] }] of Object.entries(TESTS)) for (const feld of aufbau) assert.ok(felder.includes(feld), `${name}: ${feld}`);
});

test('der erste Aufbau ist Version 1 und hält die Takte fest', () => {
  assert.deepEqual(neueVersion(undefined, { ...LEER, griffe: 'hohe Griffe', griffhoeheCm: 12.5 }), {
    id: 'aufbau-1', version: 1, griffe: 'hohe Griffe', griffhoeheCm: 12.5, takte: { stufentest: 96, liegestuetze: 60, wadenheben: 60, stepdown: 60 },
  });
});

test('eine Änderung legt eine neue Version an und lässt die alte, wie sie ist', () => {
  const erste = { ...neueVersion(undefined, { ...LEER, griffhoeheCm: 12, schuhe: 'blau' }), erstellt: 'x', geaendert: 'x' };
  const zweite = neueVersion(erste, { ...LEER, griffhoeheCm: 13 });
  assert.equal(zweite.id, 'aufbau-2');
  assert.equal(zweite.version, 2);
  assert.equal(zweite.griffhoeheCm, 13);
  assert.equal('schuhe' in zweite, false, 'Ein geleertes Feld fehlt.');
  assert.equal('erstellt' in zweite, false);
  assert.equal(erste.griffhoeheCm, 12);
});

test('ohne Änderung entsteht keine neue Version', () => {
  const erste = { ...neueVersion(undefined, { ...LEER, griffhoeheCm: 12 }), erstellt: 'x', geaendert: 'x' };
  assert.equal(istGleich(erste, { ...LEER, griffhoeheCm: 12 }), true);
  assert.equal(istGleich(erste, { ...LEER, griffhoeheCm: 12, schuhe: 'blau' }), false);
  assert.equal(istGleich(undefined, LEER), false);
});

test('es gilt die höchste Version', () => {
  assert.equal(aktuellerAufbau([]), undefined);
  assert.equal(aktuellerAufbau([{ version: 2 }, { version: 10 }, { version: 9 }]).version, 10);
});

test('die schwerere Stufe steht im Aufbau und bleibt bei weiteren Änderungen', () => {
  const erste = neueVersion(undefined, { ...LEER, griffhoeheCm: 12 });
  const zweite = nimmSchwerereStufe(erste, 'liegestuetze');
  assert.deepEqual([zweite.version, zweite.griffhoeheCm, zweite.stufen], [2, 12, { liegestuetze: 2 }]);
  assert.deepEqual(neueVersion(zweite, { ...LEER, griffhoeheCm: 13 }).stufen, { liegestuetze: 2 });
  assert.deepEqual(nimmSchwerereStufe(zweite, 'hang').stufen, { liegestuetze: 2, hang: 2 });
  assert.equal(istGleich(zweite, { ...LEER, griffhoeheCm: 12 }), true, 'Ohne Angabe bleiben die Stufen.');
});

test('eine schwerere Stufe lässt sich in einer neuen Version wieder weglassen', () => {
  const zweite = nimmSchwerereStufe(neueVersion(undefined, { ...LEER, griffhoeheCm: 12 }), 'liegestuetze');
  assert.equal(istGleich(zweite, { ...LEER, griffhoeheCm: 12 }, {}), false);
  assert.equal('stufen' in neueVersion(zweite, { ...LEER, griffhoeheCm: 12 }, {}), false);
});

test('Zahlen werden geprüft, leere Felder sind erlaubt', () => {
  assert.equal(pruefeAufbau(LEER), '');
  assert.equal(pruefeAufbau({ ...LEER, griffhoeheCm: 12 }), '');
  assert.match(pruefeAufbau({ ...LEER, teststufeCm: 300 }), /Teststufe/);
  assert.match(pruefeAufbau({ ...LEER, teststufeCm: undefined }), /Teststufe/);
});

test('vor einem Termin steht da, was dafür noch fehlt', () => {
  const aufbau = neueVersion(undefined, { ...LEER, griffe: 'hohe Griffe', griffhoeheCm: 12, stangenhoeheCm: 220, schuhe: 'blau', untergrund: 'Parkett' });
  assert.deepEqual(fehlendeAngaben(aufbau, 'kurztest'), ['Tiefenmarke', 'Griffbreite an der Stange']);
  assert.ok(fehlendeAngaben(aufbau, 'zusatztag').includes('Step-down-Stufe'));
  assert.equal(fehlendeAngaben(aufbau, 'zusatztag').includes('Tiefenmarke'), false);
});

test('Felder lesen sich mit Einheit', () => {
  const feld = (name) => AUFBAUFELDER.find((eines) => eines.name === name);
  assert.equal(beschreibeFeld(feld('griffhoeheCm'), 12.5), '12,5\u00a0cm');
  assert.equal(beschreibeFeld(feld('schuhe'), 'blau'), 'blau');
});

test('ein anderer Aufbau fällt nur bei den Tests auf, die ihn brauchen', () => {
  const aufbauten = [{ version: 1, griffhoeheCm: 12, schuhe: 'blau' }, { version: 2, griffhoeheCm: 14, schuhe: 'blau', untergrund: 'Matte' }];
  assert.equal(hatAnderenAufbau('liegestuetze', 1, 2, aufbauten), true);
  assert.equal(hatAnderenAufbau('wadenheben', 1, 2, aufbauten), false);
  assert.equal(hatAnderenAufbau('knieZurWand', 1, 2, aufbauten), false);
  assert.equal(hatAnderenAufbau('seitstuetz', 1, 2, aufbauten), false, 'Nur ergänzt ist nicht geändert.');
  assert.equal(hatAnderenAufbau('liegestuetze', 1, 7, aufbauten), false, 'Fehlt die Version, lässt sich nichts sagen.');
});

test('ein angefangener Aufbau gilt nur für die Version, zu der er gehört', () => {
  const entwurf = { version: 1, felder: { schuhe: 'Laufschuhe' }, stufen: [] };
  assert.equal(passenderEntwurf(entwurf, { version: 1 }), entwurf);
  assert.equal(passenderEntwurf(entwurf, { version: 2 }), undefined, 'Inzwischen gibt es eine neuere Version.');
  assert.equal(passenderEntwurf(entwurf, undefined), undefined);
  assert.deepEqual(passenderEntwurf({ version: 0, felder: {} }, undefined), { version: 0, felder: {} }, 'das erste Einrichten');
  assert.equal(passenderEntwurf(undefined, undefined), undefined);
});
