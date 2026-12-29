// Prüft den Ablauf eines laufenden Trainings (Konzept, Kapitel 4.1 und 9.4).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aktuelleGruppe, aktuelleNummer, alsEintraege, beendeUebung, beendeVorzeitig, brichVorlaufAb, ergaenzeAltes,
  halteUebungAn, hatTrainiert, holeUebungZurueck, istFertig, korrigiereDauer, lassUebungAus, neuesTraining,
  setzeUebungFort, starteUebung, zeitplanVon,
} from '../../app/training.js';
import { kannZurueck, trageEin, vergissSchritte } from '../../app/zahlen.js';

const UM_ACHT = Date.UTC(2026, 11, 28, 8);
const nach = (sekunden) => UM_ACHT + sekunden * 1000;

const plan = () => [{ dauerSekunden: 450, uebungen: [{ varianteId: 'a', buchtext: 'A' }] }];
const einheit = { id: 'einheit-1', methode: 'stufenintervall', gruppen: plan() };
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

// Zahlen und Rückgängig

const tippe = (training, wiederholungen, sekunden) =>
  trageEin(training, { gruppe: aktuelleNummer(training), stelle: 0, wiederholungen }, nach(sekunden));

test('Rückgängig reicht nur bis zum Beginn der Übung', () => {
  const training = tippe(starteUebung(neu(), nach(0)), 1, 10);
  assert.equal(kannZurueck(training), true);
  assert.equal(kannZurueck(beendeUebung(training, nach(100))), false);
});

test('nachträglich geänderte Zahlen einer fertigen Übung kann die nächste Übung nicht rückgängig machen', () => {
  let training = beendeUebung(starteUebung(neu(), nach(0)), nach(100));
  training = trageEin(training, { gruppe: 0, stelle: 0, wiederholungen: 7 }, nach(110));
  assert.equal(kannZurueck(vergissSchritte(training)), false);
  assert.equal(kannZurueck(starteUebung(training, nach(120))), false);
});

// Auslassen

test('eine ausgelassene Übung hat keine Dauer, danach kommt die nächste', () => {
  const training = lassUebungAus(neu());
  assert.equal(name(training), 'a');
  assert.deepEqual(training.dauern, [null]);
  assert.equal(istFertig(lassUebungAus(training)), true);
});

test('eine ausgelassene Übung lässt sich zurückholen, auch nach späteren Übungen', () => {
  let training = beendeUebung(starteUebung(lassUebungAus(neu()), nach(0)), nach(305));
  assert.equal(istFertig(training), true);
  training = holeUebungZurueck(training, 0);
  assert.equal(name(training), 'b');
  training = beendeUebung(starteUebung(training, nach(400)), nach(855));
  assert.deepEqual(training.dauern, [450, 300]);
  assert.equal(istFertig(training), true);
});

test('nur Ausgelassenes zählt nicht als trainiert', () => {
  assert.equal(hatTrainiert(neu()), false);
  assert.equal(hatTrainiert(lassUebungAus(neu())), false);
  assert.equal(hatTrainiert(beendeUebung(starteUebung(neu(), nach(0)), nach(10))), true);
});

// Mittendrin aufhören

test('wer mittendrin aufhört, behält die laufende Übung, der Rest gilt als ausgelassen', () => {
  const training = beendeVorzeitig(starteUebung(neu(), nach(0)), nach(125));
  assert.deepEqual(training.dauern, [120, null]);
  assert.equal(istFertig(training), true);
  assert.equal(training.timer, undefined);
});

test('wer im Vorlauf aufhört, hat diese Übung nicht trainiert', () => {
  let training = beendeUebung(starteUebung(neu(), nach(0)), nach(455));
  training = beendeVorzeitig(starteUebung(training, nach(500)), nach(502));
  assert.deepEqual(training.dauern, [450, null]);
});

// Speichern

function fertiges() {
  let training = tippe(tippe(starteUebung(neu(), nach(0)), 1, 10), 2, 20);
  training = beendeUebung(training, nach(467));
  return lassUebungAus(training);
}

test('Plan und tatsächliches Training werden getrennt gespeichert', () => {
  const training = fertiges();
  const { eintrag } = alsEintraege(training);
  assert.deepEqual(eintrag, {
    id: training.id,
    art: 'programm',
    einheitId: 'einheit-1',
    methode: 'stufenintervall',
    datum: eintrag.datum,
    beginn: '2026-12-28T08:00:00.000Z',
    ende: '2026-12-28T08:07:47.000Z',
    plan: plan(),
    tatsaechlich: [
      { dauerSekunden: 450, uebungen: [{ varianteId: 'b' }], trainiertSekunden: 462 },
      { dauerSekunden: 300, uebungen: [{ varianteId: 'a' }], ausgelassen: true },
    ],
    zeitzone: eintrag.zeitzone, // siehe angaben.test.mjs
  });
});

test('eine Zusatz-Einheit merkt sich ihre Runde, eine normale Einheit nicht', () => {
  const zusatz = neuesTraining({ ...einheit, runde: 2 }, gruppen(), { jetzt: UM_ACHT });
  assert.equal(alsEintraege(zusatz).eintrag.runde, 2);
  assert.equal(Object.hasOwn(alsEintraege(neuesTraining({ ...einheit, runde: 1 }, gruppen(), { jetzt: UM_ACHT })).eintrag, 'runde'), false);
});

test('ein Training merkt sich seinen Zyklus, im ersten steht wie bisher nichts', () => {
  const eintragIn = (zyklus) => alsEintraege(neuesTraining({ ...einheit, zyklus }, gruppen(), { jetzt: UM_ACHT })).eintrag;
  assert.equal(eintragIn(2).zyklus, 2);
  assert.equal(Object.hasOwn(eintragIn(1), 'zyklus'), false);
});

test('freie Einheiten und Kurztrainings speichern ihre Art und gehören zu keiner Programmeinheit', () => {
  for (const art of ['frei', 'kurz']) {
    const training = neuesTraining({ art, methode: 'stufenintervall', gruppen: gruppen() }, gruppen(), { jetzt: UM_ACHT });
    const { eintrag } = alsEintraege(training);
    assert.equal(eintrag.art, art);
    assert.equal(Object.hasOwn(eintrag, 'einheitId'), false);
    assert.deepEqual(eintrag.plan, gruppen());
  }
});

test('das Datum ist der Kalendertag auf dem Gerät, nicht der in Weltzeit', () => {
  const kurzNachMitternacht = new Date(2026, 11, 28, 0, 10).getTime();
  const training = neuesTraining(einheit, gruppen(), { jetzt: kurzNachMitternacht });
  assert.equal(alsEintraege(training).eintrag.datum, '2026-12-28');
});

test('jeder Satz wird mit Variante, Platz und Uhrzeit gespeichert', () => {
  const training = fertiges();
  assert.deepEqual(alsEintraege(training).saetze, [
    { id: `${training.id}-0-0-1`, trainingId: training.id, varianteId: 'b', gruppe: 0, stelle: 0, nummer: 1, wiederholungen: 1, zeit: '2026-12-28T08:00:10.000Z' },
    { id: `${training.id}-0-0-2`, trainingId: training.id, varianteId: 'b', gruppe: 0, stelle: 0, nummer: 2, wiederholungen: 2, zeit: '2026-12-28T08:00:20.000Z' },
  ]);
});

test('zweimal gespeichert ergibt dieselben Kennungen, also kein doppeltes Training', () => {
  const training = fertiges();
  assert.deepEqual(alsEintraege(training), alsEintraege(structuredClone(training)));
  assert.notEqual(neu().id, neu().id);
});

test('das Ende richtet sich nach der korrigierten Dauer, wenn das Beenden vergessen wurde', () => {
  let training = beendeUebung(starteUebung(neu(), nach(0)), nach(3605));
  training = lassUebungAus(korrigiereDauer(training, 0, 450));
  assert.equal(alsEintraege(training).eintrag.ende, '2026-12-28T08:07:35.000Z');
});

test('eine Übung, die im Training ausgelassen und nicht nachgeholt wurde, hinterlässt keine Sätze', () => {
  const training = { ...fertiges(), dauern: [462, null] };
  training.saetze = [...training.saetze, { gruppe: 1, stelle: 0, nummer: 1, wiederholungen: 5, zeit: UM_ACHT }];
  assert.equal(alsEintraege(training).saetze.length, 2);
});

// Update der App mitten im Training

test('ein Training aus der Version ohne Zahlen läuft nach dem Update weiter', () => {
  const altes = {
    einheitId: 'einheit-1', methode: 'stufenintervall', gruppen: gruppen(), beginn: UM_ACHT, teiler: undefined,
    dauern: [450], timer: { start: nach(500) },
  };
  let training = ergaenzeAltes(altes);
  training = beendeUebung(tippe(training, 3, 510), nach(800));
  const { eintrag, saetze } = alsEintraege(training);
  assert.equal(eintrag.art, 'programm');
  assert.equal(eintrag.tatsaechlich[0].trainiertSekunden, 450);
  assert.equal(eintrag.ende, '2026-12-28T08:13:20.000Z');
  assert.equal(saetze.length, 1);
});

test('ein aktuelles Training bleibt beim Laden unverändert', () => {
  const training = fertiges();
  assert.deepEqual(ergaenzeAltes(training), training);
});
