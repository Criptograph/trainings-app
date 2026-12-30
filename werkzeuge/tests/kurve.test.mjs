// Prüft Maße und Beschriftung der Kurven. Wie sie aussehen, steht in layout.css und im Design.
import test from 'node:test';
import assert from 'node:assert/strict';
import { berechneKurve, beschreibeKurve, naechsterPunkt } from '../../app/kurve.js';

const TAG = 24 * 60 * 60 * 1000;
const START = Date.parse('2026-12-01T12:00:00.000Z');
const werte = (...paare) => paare.map(([tag, wert]) => ({ zeit: START + tag * TAG, wert }));
const MASSE = { breite: 340, hoehe: 160 };
const kurve = (liste, mehr) => berechneKurve(liste, { ...MASSE, ...mehr });
const imRahmen = ({ punkte, rahmen }) => punkte.every(({ x, y }) =>
  x >= rahmen.links && x <= rahmen.rechts && y >= rahmen.oben && y <= rahmen.unten);

test('ein einziger Wert steht in der Mitte', () => {
  const { punkte, rahmen, striche } = kurve(werte([0, 30]));
  assert.equal(punkte[0].x, (rahmen.links + rahmen.rechts) / 2);
  assert.ok(punkte[0].y > rahmen.oben && punkte[0].y < rahmen.unten);
  assert.ok(striche.length >= 3);
});

test('Lücken bleiben sichtbar: Der Abstand entspricht der Zeit dazwischen', () => {
  const { punkte: [a, b, c] } = kurve(werte([0, 30], [2, 31], [22, 34]));
  assert.ok(Math.abs((c.x - b.x) - 10 * (b.x - a.x)) < 0.001);
});

test('höhere Werte stehen weiter oben, alles bleibt im Rahmen', () => {
  const ergebnis = kurve(werte([0, 30], [1, 45], [2, 12]));
  const [a, b, c] = ergebnis.punkte;
  assert.ok(b.y < a.y && a.y < c.y);
  assert.ok(imRahmen(ergebnis));
});

test('gleiche Werte ergeben eine waagerechte Linie im Rahmen', () => {
  const ergebnis = kurve(werte([0, 10], [3, 10], [6, 10]));
  assert.equal(new Set(ergebnis.punkte.map(({ y }) => y)).size, 1);
  assert.ok(imRahmen(ergebnis));
});

test('zwei Werte zur selben Zeit machen keinen Fehler', () => {
  const ergebnis = kurve(werte([0, 10], [0, 12]));
  assert.ok(ergebnis.punkte.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)));
  assert.ok(imRahmen(ergebnis));
});

test('die Striche haben runde Zahlen, für ganze Werte ist der kleinste Schritt 1', () => {
  const zahlen = (liste, mehr) => kurve(liste, mehr).striche.map(({ wert }) => wert);
  assert.deepEqual(zahlen(werte([0, 5], [1, 6]), { schritt: 1 }), [4, 5, 6, 7]);
  assert.deepEqual(zahlen(werte([0, 78.4], [1, 82.1])), [78, 80, 82, 84]);
  assert.ok(zahlen(werte([0, 4.8], [1, 5.1])).every((wert) => String(wert).length <= 4));
});

test('unter null geht keine Skala', () => {
  assert.equal(kurve(werte([0, 0], [1, 1]), { schritt: 1 }).striche[0].wert, 0);
  assert.equal(kurve(werte([0, 1]), { schritt: 1 }).striche[0].wert, 0);
});

test('höchstens fünf Striche, auch bei großen Unterschieden', () => {
  for (const liste of [werte([0, 1], [1, 999]), werte([0, 3], [1, 17]), werte([0, 80], [1, 80.1]), werte([0, 0.3], [1, 12.7])]) {
    const { striche } = kurve(liste);
    assert.ok(striche.length >= 3 && striche.length <= 5, `${striche.map(({ wert }) => wert)}`);
  }
});

test('bei vielen Werten bleibt nur der letzte Punkt sichtbar', () => {
  const viele = Array.from({ length: 200 }, (_, tag) => [tag, 20 + (tag % 7)]);
  const ergebnis = kurve(werte(...viele));
  assert.ok(imRahmen(ergebnis));
  assert.deepEqual(ergebnis.sichtbare, [ergebnis.punkte.at(-1)]);
  assert.equal(kurve(werte([0, 1], [5, 2], [9, 3])).sichtbare.length, 3);
});

test('unter der Achse stehen der erste und der letzte Tag, bei einem Tag nur einer', () => {
  assert.deepEqual(kurve(werte([0, 1], [5, 2], [9, 3])).enden.map(({ zeit }) => (zeit - START) / TAG), [0, 9]);
  assert.equal(kurve(werte([0, 1])).enden.length, 1);
  assert.equal(kurve(werte([0, 1], [0, 2])).enden.length, 1);
});

test('beim Ablesen gilt der nächste Wert', () => {
  const { punkte } = kurve(werte([0, 1], [5, 2], [9, 3]));
  assert.equal(naechsterPunkt(punkte, -50), 0);
  assert.equal(naechsterPunkt(punkte, punkte[1].x + 3), 1);
  assert.equal(naechsterPunkt(punkte, 9999), 2);
});

test('die Textfassung nennt Zahl, Zeitraum und die wichtigsten Werte', () => {
  const mitDatum = (...paare) => paare.map(([datum, wert]) => ({ zeit: Date.parse(datum), datum, wert }));
  const beschreibe = (wert) => `Stufe ${wert}`;
  assert.equal(beschreibeKurve('Höchste Stufe', mitDatum(['2024-12-01', 5], ['2024-12-05', 9], ['2024-12-20', 8]), beschreibe),
    'Höchste Stufe: 3 Werte vom 1. Dezember 2024 bis 20. Dezember 2024. Erster Wert Stufe 5, letzter Stufe 8, niedrigster Stufe 5, höchster Stufe 9.');
  assert.equal(beschreibeKurve('Höchste Stufe', mitDatum(['2024-12-01', 5]), beschreibe), 'Höchste Stufe: ein Wert, Stufe 5 am 1. Dezember 2024.');
});

test('Band und Startwert liegen auf derselben Skala wie die Werte und ganz im Rahmen', () => {
  const { band, mitte, rahmen, punkte } = kurve(werte([0, 22], [3, 24]), { band: { von: 19.1, bis: 26.1 }, mitte: 22 });
  assert.equal(mitte, punkte[0].y);
  assert.ok(band.oben < punkte[1].y && band.unten > punkte[0].y);
  assert.ok(band.oben >= rahmen.oben && band.unten <= rahmen.unten);
  const ohne = kurve(werte([0, 22], [3, 24]));
  assert.deepEqual([ohne.band, ohne.mitte], [undefined, undefined]);
});

test('ein Band unter null endet am unteren Rand bei null', () => {
  const { band, striche, rahmen } = kurve(werte([0, 1], [3, 2]), { band: { von: -3, bis: 5 }, mitte: 1.5 });
  assert.equal(striche[0].wert, 0);
  assert.equal(band.unten, rahmen.unten);
});

test('zwei Kurven mit demselben Zeitraum stehen genau übereinander', () => {
  const zeitraum = { von: START, bis: START + 10 * TAG };
  const { punkte: [a, b], enden } = kurve(werte([5, 30], [10, 31]), { zeitraum });
  const ganze = kurve(werte([0, 30], [5, 30], [10, 31]));
  assert.deepEqual([a.x, b.x], [ganze.punkte[1].x, ganze.punkte[2].x]);
  assert.equal(enden.length, 2);
  assert.equal(enden[0].x, ganze.punkte[0].x, 'Der erste Tag des Zeitraums steht links.');
  assert.equal(enden[0].datum, '2026-12-01');
});

test('mehrere Bänder teilen sich die Breite, das alte bleibt neben dem neuen stehen', () => {
  const [a, b, c, d] = werte([0, 10], [1, 11], [2, 20], [3, 21]);
  const baender = [{ ab: 0, bisStelle: 1, von: 9, bis: 12 }, { ab: 2, bisStelle: 3, von: 18, bis: 23 }];
  const { baender: [alt, neu], punkte, rahmen, striche } = kurve([a, b, c, d], { baender });
  assert.equal(alt.links, rahmen.links);
  assert.equal(neu.rechts, rahmen.rechts);
  assert.ok(alt.rechts > punkte[1].x && alt.rechts < punkte[2].x && Math.abs(alt.rechts - neu.links) < 0.001);
  assert.ok(neu.oben < neu.unten && neu.unten < alt.oben);
  assert.ok(striche[0].wert <= 9 && striche.at(-1).wert >= 23, 'Beide Bänder passen in die Skala.');
});

test('endet ein Band vor den letzten Werten, hört es dort auf', () => {
  const ergebnis = kurve(werte([0, 10], [1, 11], [2, 20]), { baender: [{ ab: 0, bisStelle: 1, von: 9, bis: 12 }] });
  assert.ok(ergebnis.baender[0].rechts < ergebnis.punkte[2].x);
});

test('eine eigene Linie liegt auf derselben Skala und Zeit wie die Punkte', () => {
  const einzelne = werte([0, 10], [1, 30], [2, 20]);
  const { linie, punkte } = kurve(einzelne, { linie: [{ ...einzelne[1], wert: 20 }, einzelne[2]] });
  assert.equal(linie[0].x, punkte[1].x);
  assert.equal(linie[0].y, punkte[2].y);
});

test('Stufen haben Namen statt Tage', () => {
  const stufen = [2, 3, 4].map((nummer) => ({ zeit: nummer, name: `Stufe ${nummer}`, wert: nummer * 5 }));
  assert.deepEqual(kurve(stufen).enden.map(({ name }) => name), ['Stufe 2', 'Stufe 4']);
  assert.match(beschreibeKurve('Zeit', stufen, (wert) => `${wert} s`), /^Zeit: 3 Werte von Stufe 2 bis Stufe 4\. /);
});

test('Die Mitte ist immer zu sehen, auch wenn alle Werte darüber oder darunter liegen', () => {
  const { striche, mitte, rahmen } = kurve(werte([0, 0.6], [3, 1.4]), { mitte: 0 });
  assert.ok(striche[0].wert <= 0);
  assert.ok(mitte <= rahmen.unten && mitte >= rahmen.oben);
  assert.ok(kurve(werte([0, -1.2], [3, -0.4]), { mitte: 0 }).striche.at(-1).wert >= 0);
});

test('Eine eigene Linie darf Lücken haben oder ganz fehlen', () => {
  const punkte = werte([0, 30], [3, 40], [9, 35]);
  assert.deepEqual(kurve(punkte, { linie: [{ ...punkte[0], neu: true }, { ...punkte[2], neu: true }] }).linie.map(({ neu }) => neu), [true, true]);
  assert.deepEqual(kurve(punkte, { linie: [] }).linie, []);
});

test('Eine Skala mit festen Enden geht nicht über sie hinaus', () => {
  const { striche, punkte, rahmen } = kurve(werte([0, 10], [3, 4]), { feste: [0, 5, 10] });
  assert.deepEqual(striche.map(({ wert }) => wert), [0, 5, 10]);
  assert.equal(punkte[0].y, rahmen.oben);
});
