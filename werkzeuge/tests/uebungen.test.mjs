import test from 'node:test';
import assert from 'node:assert/strict';
import { variantenName } from '../../app/uebungen.js';

const liegestuetz = { name: 'Liegestütz' };

test('nennt alle Bausteine in fester Reihenfolge', () => {
  assert.equal(variantenName(liegestuetz, { winkel: 'Füße erhöht', untergrund: 'Gymnastikball', gewichtKg: 5 }),
    'Liegestütz, Füße erhöht, Gymnastikball, 5\u00a0kg');
});

test('kennzeichnet die Haltezeit und trennt die Einheit nie von der Zahl', () => {
  assert.equal(variantenName(liegestuetz, { haltezeit: '1–3 s' }), 'Liegestütz, Halt 1–3\u00a0s');
});

test('schreibt das Gewicht mit Komma', () => {
  assert.equal(variantenName(liegestuetz, { gewichtKg: 2.5 }), 'Liegestütz, 2,5\u00a0kg');
});

test('ohne Bausteine bleibt nur die Übung', () => {
  assert.equal(variantenName(liegestuetz, { gewichtKg: null, winkel: null, untergrund: null, haltezeit: null }), 'Liegestütz');
});
