// Prüft die Eingaben zu Krankheit und Urlaub (Konzept, Kapitel 6.5 und 6.6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { offeneKrankheit, pruefeZeitraum, vorschlagFuerEnde } from '../../app/zeitraum.js';

const HEUTE = '2026-12-30';
const pruefe = (angaben, andere = []) => pruefeZeitraum(angaben, andere, HEUTE);

test('Krankheit darf offen bleiben, rückwirkend sein und in der Zukunft enden', () => {
  assert.equal(pruefe({ art: 'krankheit', beginn: '2026-12-28' }), '');
  assert.equal(pruefe({ art: 'krankheit', beginn: '2026-11-02', ende: '2026-11-04' }), '');
  assert.equal(pruefe({ art: 'krankheit', beginn: '2026-12-29', ende: '2027-01-02' }), '');
});

test('Urlaub braucht ein Ende und darf in der Zukunft liegen', () => {
  assert.match(pruefe({ art: 'urlaub', beginn: '2026-12-28' }), /letzten Urlaubstag/);
  assert.equal(pruefe({ art: 'urlaub', beginn: '2027-02-01', ende: '2027-02-14' }), '');
});

test('ein einzelner Tag ist möglich, ein Ende vor dem Beginn nicht', () => {
  assert.equal(pruefe({ art: 'krankheit', beginn: '2026-12-28', ende: '2026-12-28' }), '');
  assert.match(pruefe({ art: 'krankheit', beginn: '2026-12-28', ende: '2026-12-27' }), /vor dem ersten/);
});

test('ohne Beginn oder mit vertipptem Jahr geht es nicht', () => {
  assert.match(pruefe({ art: 'krankheit', beginn: '' }), /ersten Krankheitstag/);
  assert.match(pruefe({ art: 'urlaub', beginn: '0026-12-28', ende: '2026-12-29' }), /Jahr/);
  assert.match(pruefe({ art: 'urlaub', beginn: '2026-12-28', ende: '20266-12-29' }), /Jahr/);
});

test('Krankheit kann nicht erst in der Zukunft beginnen', () => {
  assert.match(pruefe({ art: 'krankheit', beginn: '2026-12-31' }), /Zukunft/);
});

test('dieselben Tage lassen sich nicht zweimal eintragen', () => {
  const krank = { id: 'k', art: 'krankheit', beginn: '2026-12-20', ende: '2026-12-24' };
  assert.match(pruefe({ art: 'krankheit', beginn: '2026-12-24', ende: '2026-12-26' }, [krank]), /schon eingetragen/);
  assert.match(pruefe({ art: 'krankheit', beginn: '2026-12-01' }, [krank]), /schon eingetragen/);
  assert.equal(pruefe({ art: 'krankheit', beginn: '2026-12-25', ende: '2026-12-26' }, [krank]), '');
  assert.equal(pruefe({ id: 'k', art: 'krankheit', beginn: '2026-12-21', ende: '2026-12-26' }, [krank]), ''); // er selbst
  assert.equal(pruefe({ art: 'urlaub', beginn: '2026-12-20', ende: '2026-12-26' }, [krank]), ''); // im Urlaub krank
});

test('eine laufende Krankheit ohne Ende wird gefunden', () => {
  const offen = { id: 'o', art: 'krankheit', beginn: '2026-12-28' };
  const fertig = { id: 'f', art: 'krankheit', beginn: '2026-12-01', ende: '2026-12-02' };
  assert.equal(offeneKrankheit([fertig, offen]), offen);
  assert.equal(offeneKrankheit([fertig]), undefined);
});

test('wieder gesund: vorgeschlagen wird gestern, aber nie vor dem Beginn', () => {
  assert.equal(vorschlagFuerEnde({ beginn: '2026-12-28' }, HEUTE), '2026-12-29');
  assert.equal(vorschlagFuerEnde({ beginn: HEUTE }, HEUTE), HEUTE);
});
