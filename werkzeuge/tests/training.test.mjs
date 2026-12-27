// Prüft den Ablauf eines laufenden Trainings (Konzept, Kapitel 4.1 und 9.4).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aktuelleGruppe, beendeUebung, brichVorlaufAb, halteUebungAn, istFertig, korrigiereDauer, neuesTraining,
  setzeUebungFort, starteUebung, zeitplanVon,
} from '../../app/training.js';

const UM_ACHT = Date.UTC(2026, 11, 28, 8);
const nach = (sekunden) => UM_ACHT + sekunden * 1000;

const einheit = { id: 'einheit-1', methode: 'stufenintervall', gruppen: [] };
const gruppen = () => [
  { dauerSekunden: 450, uebungen: [{ varianteId: 'b' }] },
  { dauerSekunden: 300, uebungen: [{ varianteId: 'a' }] },
];
const neu = (mehr) => neuesTraining(einheit, gruppen(), { jetzt: UM_ACHT, ...mehr });
const name = (training) => aktuelleGruppe(training)?.uebungen[0].varianteId;

test('trainiert wird in der Reihenfolge, die der Nutzer eingestellt hat', () => {
  let training = neu();
  assert.equal(name(training), 'b');
  training = beendeUebung(starteUebung(training, nach(0)), nach(100));
  assert.equal(name(training), 'a');
});

test('spätere Änderungen an der Vorschau ändern das laufende Training nicht', () => {
  const liste = gruppen();
  const training = neuesTraining(einheit, liste, { jetzt: UM_ACHT });
  liste[0].uebungen[0].varianteId = 'x';
  assert.equal(name(training), 'b');
});

test('ein neues Training beginnt ohne laufenden Timer, der Nutzer startet selbst', () => {
  assert.equal(neu().timer, undefined);
});

test('jede Übung hat ihre eigene geplante Dauer', () => {
  let training = neu();
  assert.equal(zeitplanVon(training).dauer, 450);
  training = beendeUebung(starteUebung(training, nach(0)), nach(100));
  assert.equal(zeitplanVon(training).dauer, 300);
});

test('der Schnelltest verkürzt jede Dauer', () => {
  assert.equal(zeitplanVon(neu({ teiler: 15 })).dauer, 30);
});

test('festgehalten wird die tatsächliche Dauer ohne Vorlauf und ohne Pausen', () => {
  let training = starteUebung(neu(), nach(0)); // läuft ab 5 s
  training = halteUebungAn(training, nach(105)); // 1:40
  training = setzeUebungFort(training, nach(300));
  training = beendeUebung(training, nach(662.9)); // noch 6:02,9
  assert.deepEqual(training.dauern, [462]);
  assert.equal(training.timer, undefined);
});

test('auch angehalten lässt sich eine Übung beenden', () => {
  const training = halteUebungAn(starteUebung(neu(), nach(0)), nach(65));
  assert.deepEqual(beendeUebung(training, nach(500)).dauern, [60]);
});

test('ein abgebrochener Vorlauf hinterlässt keine Spuren', () => {
  const vorher = neu();
  assert.deepEqual(brichVorlaufAb(starteUebung(vorher, nach(0))), vorher);
});

test('nach der letzten Übung ist das Training fertig', () => {
  let training = neu();
  for (const beginn of [0, 1000]) {
    assert.equal(istFertig(training), false);
    training = beendeUebung(starteUebung(training, nach(beginn)), nach(beginn + 455));
  }
  assert.equal(istFertig(training), true);
  assert.equal(aktuelleGruppe(training), undefined);
  assert.deepEqual(training.dauern, [450, 450]);
});

test('eine Dauer lässt sich danach korrigieren, die anderen bleiben', () => {
  const training = { ...neu(), dauern: [3600, 300] };
  assert.deepEqual(korrigiereDauer(training, 0, 450).dauern, [450, 300]);
  assert.deepEqual(training.dauern, [3600, 300]);
});
