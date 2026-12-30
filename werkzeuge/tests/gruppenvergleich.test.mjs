// Prüft den gemeinsamen Baustein für S29, S32, S33, S34, S38 und S53 (Auftrag, Anhang 2, Teil 1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { beschreibeGruppen, vergleicheGruppen } from '../../app/gruppenvergleich.js';

const tag = (nummer) => new Date(Date.UTC(2026, 0, nummer)).toISOString().slice(0, 10);
const gruppe = (wann, zahl, wert, ab = 1) => ({ wann, werte: Array.from({ length: zahl }, (_, stelle) => ({ datum: tag(ab + stelle), wert })) });
const satz = (...gruppen) => beschreibeGruppen(vergleicheGruppen(gruppen));

test('das Beispiel aus dem Auftrag, Wort für Wort', () => {
  assert.equal(satz(gruppe('nach unter 7 Stunden Schlaf', 12, -0.5), gruppe('sonst', 31, 0)),
    'Nach unter 7 Stunden Schlaf (12 Tage) lagst du im Mittel etwas unter deinem Üblichen, sonst (31 Tage) genau darauf. Das ist eine Beobachtung, keine Ursache.');
});

test('erst ab 10 Werten je Gruppe und 30 insgesamt', () => {
  assert.equal(vergleicheGruppen([gruppe('a', 10, 0), gruppe('b', 20, 0)]).fehlen, 0);
  assert.equal(vergleicheGruppen([gruppe('a', 9, 0), gruppe('b', 40, 0)]).fehlen, 1);
  assert.equal(vergleicheGruppen([gruppe('a', 10, 0), gruppe('b', 19, 0)]).fehlen, 1);
  assert.equal(vergleicheGruppen([gruppe('a', 0, 0), gruppe('b', 0, 0)]).fehlen, 30);
  assert.equal(vergleicheGruppen([gruppe('a', 2, 0), gruppe('b', 25, 0)]).fehlen, 8);
});

test('eine Gruppe mit zu wenigen Werten fehlt im Vergleich, die anderen warten nicht auf sie', () => {
  const vergleich = vergleicheGruppen([gruppe('ohne Ruhetag', 3, 5), gruppe('nach 1 Ruhetag', 15, 0), gruppe('nach 2 Ruhetagen', 15, 0.9)]);
  assert.equal(vergleich.fehlen, 0);
  assert.deepEqual(vergleich.gruppen.map(({ genug, zahl }) => [genug, zahl]), [[false, 3], [true, 15], [true, 15]]);
  assert.equal(beschreibeGruppen(vergleich),
    'Nach 1 Ruhetag (15 Tage) lagst du im Mittel genau auf deinem Üblichen, nach 2 Ruhetagen (15 Tage) deutlich darüber. Das ist eine Beobachtung, keine Ursache.');
});

test('„etwas“ ab 0,3, „deutlich“ ab 0,8', () => {
  const lage = (wert) => satz(gruppe('a', 15, wert), gruppe('sonst', 15, 0)).match(/Mittel (.*?) deinem/)[1];
  assert.deepEqual([0.3, 0.79, 0.8, -0.3, -0.79, -0.8].map(lage), ['etwas über', 'etwas über', 'deutlich über', 'etwas unter', 'etwas unter', 'deutlich unter']);
});

test('unter 0,3 Unterschied steht da, dass keiner zu sehen ist', () => {
  assert.equal(satz(gruppe('bei Energie 1 bis 2', 15, 0.29), gruppe('bei Energie 3', 15, 0.02), gruppe('bei Energie 4 bis 5', 15, 0.1)),
    'Bei Energie 1 bis 2 (15 Tage), bei Energie 3 (15 Tage) und bei Energie 4 bis 5 (15 Tage) ist kein Unterschied zu sehen. Das ist eine Beobachtung, keine Ursache.');
  // Beide liegen etwas über dem Üblichen, aber gleich weit.
  assert.match(satz(gruppe('a', 15, 0.5), gruppe('sonst', 15, 0.4)), /kein Unterschied zu sehen/);
});

test('ein Unterschied, bei dem beide nahe am Üblichen oder in derselben Stufe liegen, geht nicht verloren', () => {
  assert.equal(satz(gruppe('nach einem Bonus', 15, 0.2), gruppe('sonst', 15, -0.2)),
    'Nach einem Bonus (15 Tage) lagst du im Mittel etwas höher als sonst (15 Tage). Das ist eine Beobachtung, keine Ursache.');
  assert.equal(satz(gruppe('nach einem Bonus', 15, 0.9), gruppe('sonst', 15, 1.8)),
    'Sonst (15 Tage) lagst du im Mittel deutlich höher als nach einem Bonus (15 Tage). Das ist eine Beobachtung, keine Ursache.');
});

test('zwei Trainings an einem Tag sind ein Tag, aber zwei Werte', () => {
  const doppelt = { wann: 'a', werte: [...gruppe('', 5, 0).werte, ...gruppe('', 5, 0).werte] };
  const [erste] = vergleicheGruppen([doppelt, gruppe('b', 20, 0)]).gruppen;
  assert.deepEqual([erste.genug, erste.zahl, erste.tage], [true, 10, 5]);
});
