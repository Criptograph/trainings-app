// Prüft den Verlauf des Ruhepulses: Schwelle 5 Schläge im Wochenmittel, weniger ist besser (Auftrag, Anhang 1, Teile 6 und 7).
import test from 'node:test';
import assert from 'node:assert/strict';
import { beurteileRuhepuls } from '../../app/ruhepuls.js';

const eintraege = (...werte) => werte.map((schlaege, stelle) => ({ datum: `2027-01-${String(stelle * 7 + 1).padStart(2, '0')}`, schlaege })).reverse();
const aussage = (...werte) => beurteileRuhepuls(eintraege(...werte)).aussage;

test('verglichen wird mit dem ersten Wochenmittel, das Band ist 5 Schläge breit nach oben und unten', () => {
  const { punkte, start, band } = beurteileRuhepuls(eintraege(60, 58));
  assert.deepEqual(punkte.map(({ wert }) => wert), [60, 58]);
  assert.deepEqual([start, band], [60, { von: 55, bis: 65 }]);
});

test('mit einem Eintrag gibt es noch keine Aussage, ohne Eintrag nichts', () => {
  assert.equal(aussage(60), undefined);
  assert.equal(beurteileRuhepuls([]), undefined);
});

test('ab 5 Schlägen Unterschied ist es mehr als das übliche Schwanken, sicher erst beim zweiten Mal', () => {
  assert.equal(aussage(60, 56), 'Im üblichen Bereich.');
  assert.equal(aussage(60, 55), 'Einmal unter der Schwelle. Der nächste Wert zeigt, ob es bleibt.');
  assert.equal(aussage(60, 55, 54), 'Echter Fortschritt: 54 statt 60.');
  assert.equal(aussage(60, 65), 'Im üblichen Bereich schwankt das. Der nächste Wert zeigt mehr.');
  assert.equal(aussage(60, 65, 66), 'Zweimal über deinem Startbereich. Schau auf Schlaf, Pausen und Belastung.');
});
