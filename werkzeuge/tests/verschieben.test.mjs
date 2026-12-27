// Prüft das Verschieben von Übungen in der Vorschau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { verschiebeEintrag, verschiebeGruppe, verschiebeUebung, weichtAb } from '../../app/einheit.js';
import { zielStelle } from '../../app/verschieben.js';

const gruppen = () => ['a', 'b', 'c', 'd'].map((varianteId, i) => ({ dauerSekunden: 60 * (i + 1), uebungen: [{ varianteId }] }));
const zirkel = () => [{
  dauerSekunden: 1200,
  uebungen: [{ varianteId: 'a', wiederholungen: 6 }, { varianteId: 'b', wiederholungen: 12 }, { varianteId: 'c', wiederholungen: 8 }],
}];
const ids = (alle) => alle.map(({ uebungen }) => uebungen.map(({ varianteId }) => varianteId).join('+')).join(' ');

// Reihenfolge

test('ein Eintrag wandert nach unten, die anderen rücken auf', () => {
  assert.deepEqual(verschiebeEintrag(['a', 'b', 'c', 'd'], 0, 2), ['b', 'c', 'a', 'd']);
});

test('ein Eintrag wandert nach oben, die anderen rücken nach', () => {
  assert.deepEqual(verschiebeEintrag(['a', 'b', 'c', 'd'], 3, 1), ['a', 'd', 'b', 'c']);
});

test('eine verschobene Übung behält ihre Dauer', () => {
  const neu = verschiebeGruppe(gruppen(), 0, 3);
  assert.equal(ids(neu), 'b c d a');
  assert.equal(neu[3].dauerSekunden, 60);
});

test('ein Übungspaar wird als Ganzes verschoben', () => {
  const paare = [
    { dauerSekunden: 480, uebungen: [{ varianteId: 'a' }, { varianteId: 'b' }] },
    { dauerSekunden: 480, uebungen: [{ varianteId: 'c' }, { varianteId: 'd' }] },
  ];
  assert.equal(ids(verschiebeGruppe(paare, 1, 0)), 'c+d a+b');
});

test('im Zirkel wandert die Übung innerhalb der Runde und behält ihre Wiederholungen', () => {
  const neu = verschiebeUebung(zirkel(), 0, 2, 0);
  assert.equal(ids(neu), 'c+a+b');
  assert.equal(neu[0].uebungen[0].wiederholungen, 8);
});

test('Verschieben lässt den Buchplan unverändert', () => {
  const plan = gruppen();
  const rund = zirkel();
  verschiebeGruppe(plan, 0, 3);
  verschiebeUebung(rund, 0, 0, 2);
  assert.deepEqual(plan, gruppen());
  assert.deepEqual(rund, zirkel());
});

test('eine andere Reihenfolge zählt als Abweichung vom Plan, zurückgeschoben nicht mehr', () => {
  const neu = verschiebeGruppe(gruppen(), 0, 1);
  assert.equal(weichtAb(gruppen(), neu), true);
  assert.equal(weichtAb(gruppen(), verschiebeGruppe(neu, 1, 0)), false);
});

// Wohin der Eintrag beim Loslassen gehört. Karten: 70 hoch, 10 Abstand.

const karten = [0, 80, 160, 240].map((oben) => ({ oben, hoehe: 70 }));

test('ohne nennenswerte Bewegung bleibt der Eintrag an seiner Stelle', () => {
  assert.equal(zielStelle(karten, 1, 0), 1);
  assert.equal(zielStelle(karten, 1, 40), 1);
  assert.equal(zielStelle(karten, 1, -40), 1);
});

test('der Platz wechselt, sobald die Kante die Mitte des Nachbarn erreicht', () => {
  assert.equal(zielStelle(karten, 1, 46), 2);
  assert.equal(zielStelle(karten, 1, -46), 0);
});

test('weites Ziehen überspringt mehrere Einträge und endet am Rand', () => {
  assert.equal(zielStelle(karten, 0, 170), 2);
  assert.equal(zielStelle(karten, 0, 2000), 3);
  assert.equal(zielStelle(karten, 3, -2000), 0);
});

test('eine hohe, offene Karte wechselt den Platz genauso früh', () => {
  const mitOffener = [{ oben: 0, hoehe: 230 }, { oben: 240, hoehe: 70 }, { oben: 320, hoehe: 70 }];
  assert.equal(zielStelle(mitOffener, 0, 46), 1);
  assert.equal(zielStelle(mitOffener, 2, -46), 1);
});
