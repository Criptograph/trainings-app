// Prüft Summen, Vergleich und Werte vom letzten Mal (Konzept, Kapitel 4.3, 4.4, 7.2 und Annahme 10).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  baueHistorie, letzteNachbrennerDauer, letzteReihe, letztesGleiches, summeVon, trainierteSekunden, trainierteVarianten, vergleiche,
} from '../../app/auswertung.js';

const PLAN = [{ dauerSekunden: 450, uebungen: [{ varianteId: 'a', buchtext: 'A' }] }];
const ANDERER_PLAN = [{ dauerSekunden: 450, uebungen: [{ varianteId: 'b', buchtext: 'B' }] }];

// Ein gespeichertes Training. reihen: [Variante, Stelle, Zahlen]
function training(id, tag, reihen, mehr = {}) {
  return {
    id, einheitId: 'e1', methode: 'stufenintervall', beginn: `2026-12-${tag}T08:00:00.000Z`, plan: PLAN, tatsaechlich: PLAN,
    saetze: reihen.flatMap(([varianteId, stelle, zahlen], gruppe) => zahlen.map((wiederholungen, platz) =>
      ({ id: `${id}-${gruppe}-${stelle}-${platz}`, trainingId: id, varianteId, gruppe, stelle, nummer: platz + 1, wiederholungen }))),
    ...mehr,
  };
}
const einseitig = (varianteId) => varianteId === 'links-rechts';

// Historie

test('die Historie beginnt mit dem neuesten Training und ordnet die Sätze zu', () => {
  const { saetze: vonAlt, ...alt } = training('alt', '01', [['a', 0, [1, 2]]]);
  const { saetze: vonNeu, ...neu } = training('neu', '02', [['a', 0, [3]]]);
  const historie = baueHistorie([alt, neu], [...vonNeu, ...vonAlt]);
  assert.deepEqual(historie.map(({ id }) => id), ['neu', 'alt']);
  assert.deepEqual(historie[1].saetze.map(({ wiederholungen }) => wiederholungen), [1, 2]);
});

test('Sätze ohne ihr Training stören nicht', () => {
  assert.deepEqual(baueHistorie([], training('x', '01', [['a', 0, [1]]]).saetze), []);
});

// Summen

test('die Summe zählt alle Wiederholungen', () => {
  assert.equal(summeVon('stufenintervall', training('x', '01', [['a', 0, [1, 2, 3]], ['b', 0, [4]]]).saetze, einseitig), 10);
});

test('bei einseitigen Übungen zählt die Summe beide Seiten', () => {
  assert.equal(summeVon('stufenintervall', training('x', '01', [['links-rechts', 0, [1, 2, 3]], ['a', 0, [4]]]).saetze, einseitig), 16);
});

test('im Zirkel gilt die Zahl aus dem Buch insgesamt, auch bei einseitigen Übungen', () => {
  assert.equal(summeVon('zirkel', training('x', '01', [['links-rechts', 0, [12, 12]]]).saetze, einseitig), 24);
});

test('die Trainingszeit ist die Summe der tatsächlichen Dauern ohne Ausgelassenes', () => {
  assert.equal(trainierteSekunden([{ trainiertSekunden: 462 }, { ausgelassen: true }, { trainiertSekunden: 615 }]), 1077);
});

// Letztes Mal, für die Vorschläge

test('Vorschläge kommen aus dem letzten Training mit derselben Variante und Methode', () => {
  const historie = [
    training('4', '04', [['b', 0, [9]]]),
    training('3', '03', [['a', 0, [7, 6]]], { methode: 'intervallsatz' }),
    training('2', '02', [['a', 0, [12, 10, 9]]]),
    training('1', '01', [['a', 0, [5]]]),
  ];
  const zahlen = (methode, varianteId) =>
    letzteReihe(historie, { methode, varianteId, stelle: 0 })?.map(({ wiederholungen }) => wiederholungen);
  assert.deepEqual(zahlen('stufenintervall', 'a'), [12, 10, 9]);
  assert.deepEqual(zahlen('intervallsatz', 'a'), [7, 6]);
  assert.equal(zahlen('supersatz', 'a'), undefined);
});

test('beim Supersatz zählt nur derselbe Platz im Übungspaar, weil dort andere Zahlen gelten', () => {
  const historie = [training('1', '01', [['a', 1, [12, 11]]], { methode: 'supersatz' })];
  assert.equal(letzteReihe(historie, { methode: 'supersatz', varianteId: 'a', stelle: 0 }), undefined);
  assert.equal(letzteReihe(historie, { methode: 'supersatz', varianteId: 'a', stelle: 1 }).length, 2);
});

test('kommt eine Übung im Training zweimal vor, werden die Reihen nicht vermischt', () => {
  const historie = [training('1', '01', [['a', 0, [12, 11]], ['a', 0, [8, 7]]], { methode: 'intervallsatz' })];
  assert.deepEqual(letzteReihe(historie, { methode: 'intervallsatz', varianteId: 'a', stelle: 0 }),
    [{ nummer: 1, wiederholungen: 12 }, { nummer: 2, wiederholungen: 11 }]);
});

test('eine Übung ohne Zahlen wird übersprungen, es gilt das Training davor', () => {
  const historie = [training('2', '02', [['a', 0, []]]), training('1', '01', [['a', 0, [5]]])];
  assert.equal(letzteReihe(historie, { methode: 'stufenintervall', varianteId: 'a', stelle: 0 })[0].wiederholungen, 5);
});

// Nachbrenner

test('der Nachbrenner beginnt mit 10 Minuten, danach gilt die zuletzt benutzte Dauer', () => {
  const paar = (dauerSekunden, mehr) => ({ dauerSekunden, uebungen: [{ varianteId: 'a' }, { varianteId: 'b' }], ...mehr });
  assert.equal(letzteNachbrennerDauer([training('1', '01', [])]), 600);
  assert.equal(letzteNachbrennerDauer([
    training('3', '03', [], { tatsaechlich: [paar(900, { ausgelassen: true })] }),
    training('2', '02', [], { tatsaechlich: [PLAN[0], paar(720, { trainiertSekunden: 735 })] }),
    training('1', '01', [], { tatsaechlich: [paar(660, { trainiertSekunden: 660 })] }),
  ]), 720);
});

test('ein Supersatz ist kein Nachbrenner', () => {
  const tatsaechlich = [{ dauerSekunden: 480, uebungen: [{ varianteId: 'a' }, { varianteId: 'b' }], trainiertSekunden: 480 }];
  assert.equal(letzteNachbrennerDauer([training('1', '01', [], { methode: 'supersatz', tatsaechlich })]), 600);
});

// Vergleich mit derselben Einheit

const heute = (mehr) => training('heute', '20', [['a', 0, [5, 5]]], mehr);

test('verglichen wird mit dem letzten Training derselben Einheit', () => {
  const historie = [training('2', '02', [['a', 0, [6]]]), training('1', '01', [['a', 0, [5]]])];
  assert.equal(letztesGleiches(historie, heute()).id, '2');
});

test('eine andere Einheit mit denselben Übungen im Plan zählt als dieselbe', () => {
  const mitAnderemText = [{ dauerSekunden: 450, uebungen: [{ varianteId: 'a', buchtext: 'anders geschrieben' }] }];
  assert.equal(letztesGleiches([training('1', '01', [['a', 0, [5]]], { einheitId: 'e3', plan: mitAnderemText })], heute()).id, '1');
});

test('andere Übungen oder eine andere Methode sind nicht vergleichbar', () => {
  assert.equal(letztesGleiches([training('1', '01', [['a', 0, [5]]], { einheitId: 'e2', plan: ANDERER_PLAN })], heute()), undefined);
  assert.equal(letztesGleiches([training('1', '01', [['a', 0, [5]]], { einheitId: 'e2', methode: 'intervallsatz' })], heute()), undefined);
});

test('dieselbe Einheit bleibt vergleichbar, auch wenn ihr Plan inzwischen geändert ist', () => {
  assert.equal(letztesGleiches([training('1', '01', [['a', 0, [5]]], { plan: ANDERER_PLAN })], heute()).id, '1');
});

test('ein Training wird nie mit sich selbst oder einem späteren verglichen', () => {
  assert.equal(letztesGleiches([training('spaeter', '21', [['a', 0, [5]]]), heute()], heute()), undefined);
});

test('ein geändertes Training wird nicht mit seiner alten Fassung verglichen, auch wenn es auf später verlegt ist', () => {
  const alteFassung = training('heute', '10', [['a', 0, [5]]]);
  assert.equal(letztesGleiches([alteFassung], heute()), undefined);
});

test('ein Training ohne Zahlen taugt nicht zum Vergleich', () => {
  assert.equal(letztesGleiches([training('2', '02', [['a', 0, []]]), training('1', '01', [['a', 0, [5]]])], heute()).id, '1');
});

// Freie Einheiten und Kurztrainings haben keine Einheit im Programm. Als Plan gilt, was der Nutzer zusammengestellt hat.
const frei = (id, tag, mehr) => training(id, tag, [['a', 0, [5]]], { art: 'frei', einheitId: undefined, ...mehr });

test('zwei freie Trainings mit verschiedenen Übungen sind nicht dieselbe Einheit', () => {
  assert.equal(letztesGleiches([frei('1', '01', { plan: ANDERER_PLAN })], frei('2', '02')), undefined);
});

test('freie Trainings mit gleichen Übungen, gleicher Methode und Dauer werden verglichen', () => {
  assert.equal(letztesGleiches([frei('1', '01')], frei('2', '02')).id, '1');
  assert.equal(letztesGleiches([frei('1', '01', { methode: 'intervallsatz' })], frei('2', '02')), undefined);
});

test('eine freie Wiederholung einer Programmeinheit wird mit dieser verglichen', () => {
  assert.equal(letztesGleiches([training('1', '01', [['a', 0, [5]]])], frei('2', '02')).id, '1');
});

test('der Vergleich nennt den Unterschied der Wiederholungen', () => {
  const historie = [training('1', '01', [['a', 0, [3, 3]]])];
  assert.deepEqual(vergleiche(historie, heute(), einseitig), { summe: 10, unterschied: 4, gleicheVarianten: true });
  assert.deepEqual(vergleiche([], heute(), einseitig), { summe: 10, unterschied: undefined, gleicheVarianten: undefined });
});

test('ohne eingetragene Zahlen gibt es keinen Vergleich', () => {
  const historie = [training('1', '01', [['a', 0, [3, 3]]])];
  assert.deepEqual(vergleiche(historie, { ...heute(), saetze: [] }, einseitig), { summe: 0, unterschied: undefined, gleicheVarianten: undefined });
});

test('der Vergleich sagt, wenn beim letzten Mal andere Varianten dabei waren', () => {
  const schwerer = [{ dauerSekunden: 450, uebungen: [{ varianteId: 'a-5-kg' }] }];
  const historie = [training('1', '01', [['a', 0, [3, 3]]])];
  assert.equal(vergleiche(historie, { ...heute(), tatsaechlich: schwerer }, einseitig).gleicheVarianten, false);
});

test('trainierte Varianten sind alle, die nicht ausgelassen wurden', () => {
  const tatsaechlich = [
    { trainiertSekunden: 450, uebungen: [{ varianteId: 'a' }, { varianteId: 'b' }] },
    { ausgelassen: true, uebungen: [{ varianteId: 'c' }] },
    { trainiertSekunden: 450, uebungen: [{ varianteId: 'a' }] },
  ];
  assert.deepEqual([...trainierteVarianten({ tatsaechlich })], ['a', 'b']);
});
