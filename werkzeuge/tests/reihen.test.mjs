// Prüft Leistungswert, Reihe und Stand (Auftrag, Anhang 2, Teil 1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { beschreibeLeistungswert, medianVon, nenneReihe, passendeReihe, standVerlauf, trainingsreihen, zirkelreihen } from '../../app/reihen.js';

const katalog = { istEinseitig: () => false, varianteVon: (id) => ({ uebungId: id.split('/')[0] }) };
const tag = (nummer) => `2026-11-${String(nummer).padStart(2, '0')}`;
// gruppen: [[[varianteId, ...zahlen], …], …]
function training(nummer, methode, gruppen, sekunden = 300) {
  return {
    id: `t${nummer}`, methode, datum: tag(nummer), beginn: `${tag(nummer)}T10:00:00.000Z`,
    tatsaechlich: gruppen.map((uebungen) => ({ trainiertSekunden: sekunden, uebungen: uebungen.map(([varianteId]) => ({ varianteId })) })),
    saetze: gruppen.flatMap((uebungen, gruppe) => uebungen.flatMap(([varianteId, ...zahlen], stelle) =>
      zahlen.map((wiederholungen, platz) => ({ gruppe, stelle, varianteId, nummer: platz + 1, wiederholungen })))),
  };
}
const werte = (historie) => trainingsreihen(historie, katalog, new Set(['a'])).map(({ methode, punkte }) => [methode, punkte.map(({ wert }) => wert)]);

test('Median von 10, 12, 30, 11, 12 ist 12, bei gerader Zahl die Mitte', () => {
  assert.equal(medianVon([10, 12, 30, 11, 12]), 12);
  assert.equal(medianVon([10, 14]), 12);
});

test('Leistungswert je Methode', () => {
  assert.deepEqual(werte([training(1, 'stufenintervall', [[['a/1', 1, 2, 3, 4]]])]), [['stufenintervall', [2]]]);
  assert.deepEqual(werte([training(1, 'intervallsatz', [[['a/1', 10, 9, 8, 7]]])]), [['intervallsatz', [27]]]);
  assert.deepEqual(werte([training(1, 'hochintensitaet', [[['a/1', 9, 9, 9, 9, 9, 9, 9, 9]]])]), [['hochintensitaet', [9]]]);
  assert.deepEqual(werte([training(1, 'zirkel', [[['a/1', 5, 5]]])]), [], 'Im Zirkel sind die Wiederholungen nicht gezählt.');
});

test('Variante, Methode, Platz im Paar und Nachbrenner trennen die Reihen', () => {
  const supersatz = (nummer, erste, zweite) => training(nummer, 'supersatz', [[[erste, 5], [zweite, 15]]]);
  assert.deepEqual(werte([supersatz(2, 'b/1', 'a/1'), supersatz(1, 'a/1', 'b/1')]), [['supersatz', [5]], ['supersatz', [15]]]);
  const nachbrenner = training(1, 'stufenintervall', [[['a/1', 10], ['b/1', 10]], [['a/1', 20]]]);
  assert.deepEqual(werte([nachbrenner]), [['stufenintervall', [2]], ['stufenintervall', [4]]]);
  assert.equal(werte([training(1, 'intervallsatz', [[['a/1', 5]], [['a/2', 5]]])]).length, 2);
});

test('der älteste Wert steht vorn, ein Training gibt je Reihe einen Wert', () => {
  assert.deepEqual(werte([training(3, 'intervallsatz', [[['a/1', 12]]]), training(1, 'intervallsatz', [[['a/1', 10]], [['a/1', 8]]])]), [['intervallsatz', [10, 12]]]);
});

test('der Stand ist der Median der letzten fünf Werte, ab dem dritten Wert', () => {
  const punkte = [10, 12, 30, 11, 12, 20].map((wert, stelle) => ({ datum: tag(stelle + 1), wert }));
  assert.deepEqual(standVerlauf(punkte).map(({ datum, wert }) => [datum, wert]), [[tag(3), 12], [tag(4), 11.5], [tag(5), 12], [tag(6), 12]]);
  assert.deepEqual(standVerlauf(punkte.slice(0, 2)), []);
});

test('zu einem Kernwert passt die Reihe mit den meisten Werten, wenn es drei gibt', () => {
  const uebungen = [{ id: 'a', kernwert: 'liegestuetze' }, { id: 'b' }];
  const viele = [1, 2, 3].map((nummer) => training(nummer, 'intervallsatz', [[['a/1', nummer]], [['b/1', 9]]])).reverse();
  const finde = (historie, name = 'liegestuetze') => passendeReihe(historie, { ...katalog, alleUebungen: uebungen }, name);
  assert.deepEqual(finde([training(4, 'supersatz', [[['a/1', 5], ['b/1', 5]]]), ...viele]).punkte.map(({ wert }) => wert), [1, 2, 3]);
  assert.equal(finde(viele.slice(1)), undefined);
  assert.equal(finde(viele, 'seitstuetz'), undefined);
});

test('einseitig zählt die schwächere Seite für beide, eine Wiederholung mehr sind dann zwei', () => {
  const einseitig = { ...katalog, istEinseitig: () => true };
  const eines = training(1, 'intervallsatz', [[['a/1', 8]]]);
  eines.saetze[0].seiten = { links: 10, rechts: 8 };
  const [{ punkte: [punkt] }] = trainingsreihen([eines], einseitig);
  assert.deepEqual([punkt.wert, punkt.wiederholung], [16, 2]);
});

test('beim Stufenintervall ist eine Wiederholung ein Bruchteil: eine geteilt durch die Minuten', () => {
  const [{ punkte: [punkt] }] = trainingsreihen([training(1, 'stufenintervall', [[['a/1', 1, 2, 3, 4]]], 480)], katalog);
  assert.equal(punkt.wiederholung, 0.125);
});

test('jeder Punkt kennt sein Training, seine Leistung und den Platz der Übung darin', () => {
  const [erste, zweite] = trainingsreihen([training(1, 'intervallsatz', [[['a/1', 10]], [['b/1', 8]]])], katalog);
  assert.deepEqual([erste, zweite].map(({ punkte: [{ id, leistung, uebungsplatz }] }) => [id, leistung.summe, uebungsplatz]), [['t1', 10, 1], ['t1', 8, 2]]);
});

test('Ausgelassenes zählt beim Platz nicht mit', () => {
  const eines = training(1, 'intervallsatz', [[['b/1']], [['a/1', 10]]]);
  eines.tatsaechlich[0].ausgelassen = true;
  assert.equal(trainingsreihen([eines], katalog)[0].punkte[0].uebungsplatz, 1);
});

test('Halteübungen bilden eigene Reihen in Sekunden', () => {
  const eines = training(1, 'intervallsatz', [[['a/1', 0]]]);
  eines.saetze = [40, 55].map((sekunden, platz) => ({ gruppe: 0, stelle: 0, varianteId: 'a/1', nummer: platz + 1, sekunden }));
  assert.deepEqual(trainingsreihen([eines], katalog).map(({ art, punkte }) => [art, punkte[0].wert]), [['sekunden', 55]]);
  assert.equal(passendeReihe([eines, eines, eines], { ...katalog, alleUebungen: [{ id: 'a', kernwert: 'x' }] }, 'x'), undefined);
});

test('Zirkel mit gleichem Inhalt und gleicher Dauer bilden eine Reihe aus Runden', () => {
  const zirkel = (nummer, runden, dauerSekunden, menge = 10) => {
    const eines = training(nummer, 'zirkel', [[['a/1', ...Array(runden).fill(menge)], ['b/1', ...Array(runden).fill(5)]]]);
    eines.tatsaechlich[0] = { dauerSekunden, trainiertSekunden: dauerSekunden, uebungen: [{ varianteId: 'a/1', wiederholungen: menge }, { varianteId: 'b/1', wiederholungen: 5 }] };
    return eines;
  };
  const reihen = zirkelreihen([zirkel(4, 9, 1200, 12), zirkel(3, 7, 600), zirkel(2, 9, 1200), zirkel(1, 8, 1200)]);
  assert.deepEqual(reihen.map(({ punkte }) => punkte.map(({ wert }) => wert)), [[8, 9], [7], [9]]);
  assert.deepEqual(zirkelreihen([training(1, 'intervallsatz', [[['a/1', 5]]])]), []);
});

test('Zirkel zählen nach ihrer geplanten Dauer, ein paar Sekunden mehr trennen sie nicht', () => {
  const zirkel = (nummer, geplant, trainiert) => {
    const eines = training(nummer, 'zirkel', [[['a/1', 10, 10, 10]]]);
    eines.tatsaechlich[0] = { dauerSekunden: geplant, trainiertSekunden: trainiert, uebungen: [{ varianteId: 'a/1', wiederholungen: 10 }] };
    return eines;
  };
  const reihen = zirkelreihen([zirkel(4, 600, 1200), zirkel(3, 1200, 1201), zirkel(2, 1200, 1206), zirkel(1, 1200, 1202)]);
  assert.deepEqual(reihen.map(({ sekunden, punkte }) => [sekunden, punkte.length]), [[1200, 3], [600, 1]]);
});

test('beim Hochintensitätssatz ist es eine Zahl für alle Runden, eine Wiederholung mehr hebt den Wert um eins', () => {
  const [{ punkte: [punkt] }] = trainingsreihen([training(1, 'hochintensitaet', [[['a/1', 9, 9, 9, 9, 9, 9, 9, 9]]])], katalog);
  assert.deepEqual([punkt.wert, punkt.wiederholung], [9, 1]);
});

test('Werte und Reihen haben Namen, die ohne Vorwissen verständlich sind', () => {
  const text = (methode, wert, art = 'wiederholungen') => beschreibeLeistungswert({ methode, art }, wert).replaceAll('\u00a0', ' ');
  assert.deepEqual([text('stufenintervall', 4.83), text('intervallsatz', 30), text('hochintensitaet', 9.125), text('zirkel', 1), text('intervallsatz', 40, 'sekunden')],
    ['4,8 pro Minute', '30', '9,1 je Runde', '1 Runde', '40 s']);
  assert.deepEqual([['supersatz', 0], ['supersatz', 1], ['stufenintervall', 'nachbrenner'], ['intervallsatz']].map(([methode, platz]) => nenneReihe({ methode, platz })),
    ['Supersätze, vorne im Paar', 'Supersätze, hinten im Paar', 'Stufenintervalle, Nachbrenner', 'Intervallsätze']);
});

test('bei Halteübungen beginnt der Stand erst mit dem fünften Wert', () => {
  const punkte = [40, 50, 45, 60, 55, 70].map((wert, stelle) => ({ datum: tag(stelle + 1), wert }));
  assert.deepEqual(standVerlauf(punkte, 5).map(({ wert }) => wert), [50, 55]);
});
