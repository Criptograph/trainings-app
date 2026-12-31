// Prüft den Satz über der Statistik (Konzept, Kapitel 7.3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { beurteileFortschritt, formuliereFortschritt, vergleiche } from '../../app/fortschrittssatz.js';
import { verschiebeTag } from '../../app/kalender.js';

const HEUTE = '2026-12-29';
const katalog = { varianteVon: (id) => ({ uebungId: id }), istEinseitig: () => false };
const UEBUNGEN = Array.from({ length: 24 }, (_, nummer) => `u${nummer}`);

// zahlen: { Übung: Wiederholungen in einem Satz }. Jede Übung steht in einer eigenen Gruppe.
function training(vorTagen, zahlen, mehr = {}) {
  const datum = verschiebeTag(HEUTE, -vorTagen);
  const uebungen = Object.keys(zahlen);
  const gruppen = uebungen.map((varianteId) => ({ dauerSekunden: mehr.dauer ?? 540, trainiertSekunden: 540, uebungen: [{ varianteId }] }));
  return {
    id: `t${vorTagen}`, methode: mehr.methode ?? 'intervallsatz', datum, beginn: `${datum}T10:00:00.000Z`, plan: gruppen, tatsaechlich: gruppen,
    saetze: uebungen.map((varianteId, gruppe) => ({ varianteId, gruppe, stelle: 0, nummer: 1, wiederholungen: zahlen[varianteId] })),
  };
}
// Alle 24 Übungen. mehr und weniger: so viele davon liegen eine Wiederholung über oder unter 10
const alle = (mehr = 0, weniger = 0) => Object.fromEntries(UEBUNGEN.map((id, nummer) => [id, nummer < mehr ? 11 : nummer < mehr + weniger ? 9 : 10]));
const beurteile = (historie, mehr = {}) => beurteileFortschritt({ historie, katalog, zeitraeume: [], levelups: [], heute: HEUTE, ...mehr });
// Vier Trainings nach der letzten Lücke, damit der Vergleich nicht ruht. Das neueste steht vorn.
const verlauf = (neu, davor = neu, alt = alle()) => [training(1, neu), training(4, davor), training(7, davor), training(10, davor), training(60, alt)];

test('verglichen wird mit dem jüngsten Wert, der mindestens 56 Tage zurückliegt', () => {
  const historie = [training(1, { a: 12 }), training(20, { a: 15 }), training(57, { a: 11 }), training(80, { a: 5 })];
  assert.deepEqual(vergleiche(historie, katalog, HEUTE), { mehr: 1, weniger: 0, gleich: 0, anzahl: 1, tage: 56 });
});

test('gibt es keinen so alten Wert, gilt der älteste', () => {
  assert.deepEqual(vergleiche([training(1, { a: 9 }), training(5, { a: 9 }), training(11, { a: 10 })], katalog, HEUTE),
    { mehr: 0, weniger: 1, gleich: 0, anzahl: 1, tage: 10 });
});

test('eine Übung, die seit mehr als 56 Tagen nicht dran war, zählt nicht mit', () => {
  assert.equal(vergleiche([training(57, { a: 9 }), training(70, { a: 10 })], katalog, HEUTE).anzahl, 0);
  assert.equal(vergleiche([training(56, { a: 9 }), training(70, { a: 10 })], katalog, HEUTE).anzahl, 1);
});

test('nach einer geänderten Übungsdauer wird nur mit gleicher Dauer verglichen, beim Stufenintervall ist sie egal', () => {
  const historie = (methode) => [training(1, { a: 12 }, { methode }), training(5, { a: 9 }, { methode, dauer: 300 })];
  assert.equal(vergleiche(historie('intervallsatz'), katalog, HEUTE).anzahl, 0);
  assert.equal(vergleiche(historie('stufenintervall'), katalog, HEUTE).anzahl, 1);
  assert.equal(vergleiche([...historie('intervallsatz'), training(9, { a: 12 })], katalog, HEUTE).gleich, 1);
});

test('ohne Training, mit wenigen Trainings und mit zu wenig Vergleichen gibt es kein Urteil', () => {
  assert.equal(beurteile([]).lage, 'leer');
  const einziges = beurteile([training(1, { a: 10 })]);
  assert.equal(einziges.lage, 'anfang');
  assert.equal(formuliereFortschritt(einziges).satz, 'Guter Anfang: 1\u00a0Training.');
  const neunzehn = Object.fromEntries(UEBUNGEN.slice(0, 19).map((id) => [id, 12]));
  assert.equal(beurteile(verlauf(neunzehn)).lage, 'anfang');
});

test('die Grenzen liegen bei einem Drittel und bei der Hälfte', () => {
  assert.equal(beurteile(verlauf(alle(12))).lage, 'staerker');
  assert.equal(beurteile(verlauf(alle(11))).lage, 'eher-staerker');
  assert.equal(beurteile(verlauf(alle(8))).lage, 'eher-staerker');
  assert.equal(beurteile(verlauf(alle(7))).lage, 'gleich');
  assert.equal(beurteile(verlauf(alle(0, 7))).lage, 'gleich');
  assert.equal(beurteile(verlauf(alle(0, 8))).lage, 'etwas-weniger');
  assert.equal(beurteile(verlauf(alle(0, 12))).lage, 'weniger');
});

test('ein einziges schlechtes Training führt nie zu „weniger“', () => {
  assert.equal(beurteile(verlauf(alle(0, 24), alle())).lage, 'gleich');
  assert.equal(beurteile(verlauf(alle(0, 24), alle(0, 8))).lage, 'etwas-weniger');
});

test('liegen die Werte im Mittel keine drei Wochen auseinander, steht dort nie „weniger“', () => {
  const kurz = (tage) => [training(1, alle(0, 24)), training(4, alle(0, 24)), training(7, alle(0, 24)), training(13, alle()), training(tage, alle())];
  assert.equal(beurteile(kurz(21)).lage, 'gleich');
  assert.equal(beurteile(kurz(22)).lage, 'weniger');
});

test('bei Krankheit und in den ersten drei Trainings nach einer Pause ruht der Vergleich', () => {
  const krank = [{ id: 'k', art: 'krankheit', beginn: verschiebeTag(HEUTE, -1) }];
  assert.equal(beurteile(verlauf(alle(24)), { zeitraeume: krank }).lage, 'krank');
  const historie = verlauf(alle(24));
  assert.equal(beurteile(historie).lage, 'staerker');
  assert.equal(beurteile(historie.toSpliced(1, 1)).lage, 'zurueck');
});

test('ein Urlaub mit Training ist keine Pause', () => {
  const urlaub = [{ id: 'u', art: 'urlaub', beginn: verschiebeTag(HEUTE, -5), ende: verschiebeTag(HEUTE, -3) }];
  assert.equal(beurteile(verlauf(alle(24)), { zeitraeume: urlaub }).lage, 'staerker');
  const ohne = [{ ...urlaub[0], beginn: verschiebeTag(HEUTE, -3), ende: verschiebeTag(HEUTE, -2) }];
  assert.equal(beurteile(verlauf(alle(24)), { zeitraeume: ohne }).lage, 'zurueck');
});

test('ohne klaren Unterschied stehen Level-ups und Trainings der letzten 8 Wochen vorn', () => {
  const levelups = [{ trainingId: 't1' }, { trainingId: 't60' }];
  const { satz, dazu } = formuliereFortschritt(beurteile(verlauf(alle(3, 2)), { levelups }));
  assert.equal(satz, '1\u00a0Level-up und 4\u00a0Trainings in 8 Wochen.');
  assert.equal(dazu, 'Du bist etwa auf deinem Niveau. Von 24 Vergleichen mit früher sind 3 höher, 2 niedriger und 19 gleich.');
});

test('kein Satz wertet ab', () => {
  const vergleich = { mehr: 5, weniger: 20, gleich: 0, anzahl: 25, tage: 40 };
  for (const lage of ['leer', 'krank', 'zurueck', 'anfang', 'gleich', 'staerker', 'eher-staerker', 'weniger', 'etwas-weniger']) {
    const { satz, dazu } = formuliereFortschritt({ lage, trainings: 30, vergleich, zuletzt: { trainings: 12, levelups: 1 } });
    assert.match(satz, /\.$/);
    assert.doesNotMatch(`${satz} ${dazu}`, /\b(nur|leider|verpasst|ich)\b|undefined|NaN/i);
  }
});

test('gibt es keinen Rückgang, steht auch keiner da', () => {
  const { satz, dazu } = formuliereFortschritt(beurteile(verlauf(alle(12))));
  assert.deepEqual([satz, dazu], ['Du wirst stärker.', 'Bei 12 von 24 Vergleichen schaffst du mehr als früher.']);
  assert.match(formuliereFortschritt(beurteile(verlauf(alle(20, 2)))).dazu, /, bei 2 weniger\.$/);
});
