// Prüft Rauschband, Aussagen und neue Bänder nach einem Sprung (Auftrag, Anhang 2, Teil 1). Die ersten vier Tests sind Pflicht.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bandVon, bewerteReihe, TEXTE } from '../../app/rauschband.js';

const alsPunkte = (werte, wiederholung = 1) => werte.map((wert) => ({ wert, wiederholung }));
const gerundet = (wert) => Math.round(wert * 10) / 10;
const aussagen = (werte) => werte.map((_, stelle) => bewerteReihe(alsPunkte(werte.slice(0, stelle + 1))).aussage);

test('22, 24, 23, 21, 23: Mittel 22,6 und Band 19,1 bis 26,1', () => {
  const { mittel, von, bis } = bandVon(alsPunkte([22, 24, 23, 21, 23]));
  assert.deepEqual([mittel, von, bis].map(gerundet), [22.6, 19.1, 26.1]);
});

test('fünfmal 12: Das Band ist mindestens eine Wiederholung breit, 11 bis 13', () => {
  const { von, bis } = bandVon(alsPunkte([12, 12, 12, 12, 12]));
  assert.deepEqual([von, bis], [11, 13]);
});

test('nach 22, 24, 23, 21, 23 kommen 27 und 27: erst „einmal darüber“, dann „echter Sprung“', () => {
  assert.deepEqual(aussagen([22, 24, 23, 21, 23, 27, 27]).slice(5), [TEXTE.darueber, TEXTE.sprung]);
  assert.equal(TEXTE.sprung, 'Zweimal darüber: echter Sprung');
});

test('im Band und darunter steht nie „schlechter“', () => {
  assert.equal(aussagen([22, 24, 23, 21, 23, 25]).at(-1), 'Im üblichen Bereich');
  assert.equal(aussagen([22, 24, 23, 21, 23, 10]).at(-1), 'Im üblichen Bereich schwankt das');
  assert.doesNotMatch(Object.values(TEXTE).join(), /schlechter/);
});

test('beim Stufenintervall ist die Mindestbreite eine Wiederholung geteilt durch die Minuten', () => {
  const { von, bis } = bandVon(alsPunkte([4, 4, 4, 4, 4], 0.125));
  assert.deepEqual([von, bis], [3.875, 4.125]);
});

test('das Band erscheint ab dem sechsten Wert, bis dahin gibt es einen Countdown', () => {
  assert.deepEqual([1, 5, 6].map((zahl) => {
    const { baender, fehlen, aussage } = bewerteReihe(alsPunkte(Array(zahl).fill(12)));
    return [baender.length, fehlen, aussage];
  }), [[0, 5, undefined], [0, 1, undefined], [1, 0, 'Im üblichen Bereich']]);
  assert.equal(bewerteReihe([]).fehlen, 6);
});

test('einmal darüber und dann wieder im Band ist kein Sprung', () => {
  const { baender, aussage } = bewerteReihe(alsPunkte([22, 24, 23, 21, 23, 27, 25, 27]));
  assert.equal(baender.length, 1);
  assert.equal(aussage, TEXTE.darueber);
});

test('nach einem Sprung entsteht ein neues Band aus fünf Werten, die beiden bestätigenden zählen mit', () => {
  const werte = [22, 24, 23, 21, 23, 27, 27, 28, 26, 27, 27];
  const { baender, punkte, fehlen, aussage } = bewerteReihe(alsPunkte(werte));
  assert.deepEqual(baender.map(({ ab, bisStelle }) => [ab, bisStelle]), [[0, 4], [5, 10]]);
  assert.equal(baender[1].mittel, 27);
  assert.deepEqual(punkte.map(({ lage }) => lage).slice(5), ['darueber', 'sprung', undefined, undefined, undefined, 'im']);
  assert.deepEqual([fehlen, aussage], [0, TEXTE.im]);
});

test('solange das neue Band entsteht, bleibt das alte stehen und die App zählt herunter', () => {
  const { baender, fehlen, aussage } = bewerteReihe(alsPunkte([22, 24, 23, 21, 23, 27, 27, 28]));
  assert.deepEqual([baender.length, fehlen, aussage], [1, 3, undefined]);
});
