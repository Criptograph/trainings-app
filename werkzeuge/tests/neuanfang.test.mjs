// Prüft die Regeln für „Neu anfangen“ (Auftrag, Schritt A10).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { bleibendeEinstellungen, istBestaetigt } from '../../app/neuanfang.js';

test('nur das Wort NEU bestätigt', () => {
  assert.ok(istBestaetigt('NEU'));
  for (const text of ['', ' ', 'NE', 'NEUE', 'JA', 'N E U', undefined]) assert.equal(istBestaetigt(text), false, String(text));
});

test('Leerzeichen am Rand und kleine Buchstaben kommen von der Tastatur und stören nicht', () => {
  for (const text of ['NEU ', ' NEU', 'Neu', 'neu']) assert.ok(istBestaetigt(text), text);
});

test('es bleiben nur Einstellungen des Geräts, auch wenn sie ausgeschaltet sind', () => {
  assert.deepEqual(bleibendeEinstellungen({
    erinnerung: false, massverlauf: true, training: { id: 'a' }, testtermin: { id: 'b' }, entwuerfe: {}, offenerFund: {},
    sicherheitGelesen: 'x', letzterExport: 'x', ersteAenderung: 'x', letzteAenderung: 'x', 'erst später erfunden': 1,
  }), { erinnerung: false, massverlauf: true });
  assert.deepEqual(bleibendeEinstellungen({ training: {} }), {});
});

test('die Namen der bleibenden Einstellungen gibt es in der App wirklich', () => {
  const ordner = new URL('../../app/bildschirme/', import.meta.url);
  const quelle = readdirSync(ordner).map((datei) => readFileSync(new URL(datei, ordner), 'utf8')).join('\n');
  for (const name of Object.keys(bleibendeEinstellungen({ erinnerung: 1, massverlauf: 1 }))) assert.ok(quelle.includes(`'${name}'`), name);
});
