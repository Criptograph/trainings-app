import test from 'node:test';
import assert from 'node:assert/strict';
import { aendereUebung, entferneUebungsart, pruefeUebungsname, variantenName } from '../../app/uebungen.js';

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

// Eigene Übungen (vom Nutzer gewünscht, siehe STAND.md)

const BUCH = [{ id: 'uebung-klimmzug', name: 'Klimmzug', bereich: 'Ziehen', einseitig: false }];
const neue = (mehr) => ({ name: 'Klimmzug mit Handtuch', bereich: 'Ziehen', einseitig: false, ...mehr });

test('eine eigene Übung bekommt eine Kennung aus ihrem Namen und eine Variante ohne Bausteine', () => {
  assert.deepEqual(aendereUebung(neue(), BUCH), [
    ['uebungen', { id: 'uebung-klimmzug-mit-handtuch', name: 'Klimmzug mit Handtuch', bereich: 'Ziehen', einseitig: false, eigen: true }],
    ['varianten', {
      id: 'variante-klimmzug-mit-handtuch', uebungId: 'uebung-klimmzug-mit-handtuch', eigen: true,
      gewichtKg: null, winkel: null, untergrund: null, haltezeit: null,
    }],
  ]);
});

test('zwei Geräte geben derselben eigenen Übung dieselbe Kennung', () => {
  const [[, a]] = aendereUebung(neue({ name: 'Klimmzug mit Handtuch' }), BUCH);
  const [[, b]] = aendereUebung(neue({ name: ' klimmzug  mit Handtuch' }), []);
  assert.equal(a.id, b.id);
});

test('Umbenennen behält die Kennung und legt keine zweite Variante an', () => {
  const alte = { id: 'uebung-klimmzug-mit-handtuch', eigen: true, ...neue() };
  assert.deepEqual(aendereUebung({ ...alte, name: 'Handtuch-Klimmzug', einseitig: true }, [...BUCH, alte]),
    [['uebungen', { ...alte, name: 'Handtuch-Klimmzug', einseitig: true }]]);
});

test('eine gelöschte Übung kommt mit ihrer alten Kennung zurück', () => {
  const geloeschte = { id: 'uebung-handtuch', geloescht: true, eigen: true, ...neue() };
  const [[, eintrag]] = aendereUebung(neue({ name: 'klimmzug mit handtuch' }), [...BUCH, geloeschte]);
  assert.equal(eintrag.id, 'uebung-handtuch');
  assert.equal(Object.hasOwn(eintrag, 'geloescht'), false);
});

test('ist die Kennung durch eine umbenannte Übung vergeben, entsteht eine andere', () => {
  const umbenannte = { id: 'uebung-klimmzug-mit-handtuch', eigen: true, ...neue({ name: 'Handtuch-Klimmzug' }) };
  const [[, uebung], [, variante]] = aendereUebung(neue(), [...BUCH, umbenannte]);
  assert.notEqual(uebung.id, umbenannte.id);
  assert.equal(variante.uebungId, uebung.id);
  assert.notEqual(variante.id, 'variante-klimmzug-mit-handtuch');
});

test('der Name darf nicht leer sein und nicht doppelt vorkommen', () => {
  assert.notEqual(pruefeUebungsname('  ', BUCH), '');
  assert.notEqual(pruefeUebungsname('!!', BUCH), '');
  assert.match(pruefeUebungsname(' klimmzug ', BUCH), /gibt es schon/);
  assert.equal(pruefeUebungsname('Klimmzug eng', BUCH), '');
  assert.equal(pruefeUebungsname('Klimmzug', BUCH, 'uebung-klimmzug'), '');
});

test('Löschen markiert die Übung nur, damit alte Trainings ihren Namen behalten', () => {
  const eigene = { id: 'uebung-x', eigen: true, ...neue() };
  assert.deepEqual(entferneUebungsart(eigene), [['uebungen', { ...eigene, geloescht: true }]]);
});
