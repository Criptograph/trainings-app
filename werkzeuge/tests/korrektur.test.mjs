// Prüft das Ändern und Nachtragen gespeicherter Trainings (Konzept, Kapitel 9.6 und 10.3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { summeVon } from '../../app/auswertung.js';
import {
  beginneNachtrag, entferneAus, ergaenzeIn, fuegeEin, holeZurueck, lassAus, markiereGeloescht, oeffne, ordneZu, setzeBeginn, setzeVariante, stelleWiederholungen,
  tausche, unterschiede, verschiebe,
} from '../../app/korrektur.js';
import { korrigiereDauer } from '../../app/training.js';
import { loescheZahl, reiheVon, trageEin, trageRundeEin } from '../../app/zahlen.js';

const zeit = (sekunden) => new Date(Date.UTC(2026, 11, 27, 9) + sekunden * 1000).toISOString();
const uebung = (varianteId, mehr) => ({ varianteId, ...mehr });

// Ein Training genau so, wie Schritt 5 es gespeichert hat
const PLAN = [
  { dauerSekunden: 450, uebungen: [uebung('a', { buchtext: 'A' })] },
  { dauerSekunden: 450, uebungen: [uebung('b', { buchtext: 'B' })] },
  { dauerSekunden: 450, uebungen: [uebung('c', { buchtext: 'C' })] },
];
const SATZ = (gruppe, nummer, wiederholungen, varianteId, sekunden) => ({
  id: `t1-${gruppe}-0-${nummer}`, trainingId: 't1', varianteId, gruppe, stelle: 0, nummer, wiederholungen, zeit: zeit(sekunden),
  erstellt: zeit(2000), geaendert: zeit(2000),
});
const gespeichert = () => ({
  eintrag: {
    id: 't1', art: 'programm', einheitId: 'e1', methode: 'stufenintervall', datum: '2026-12-27', beginn: zeit(0), ende: zeit(1500),
    plan: PLAN,
    tatsaechlich: [
      { ...PLAN[0], trainiertSekunden: 450 },
      { ...PLAN[1], trainiertSekunden: 460 },
      { ...PLAN[2], ausgelassen: true },
    ],
    erstellt: zeit(2000), geaendert: zeit(2000),
  },
  saetze: [SATZ(0, 1, 1, 'a', 10), SATZ(0, 2, 2, 'a', 20), SATZ(1, 1, 5, 'b', 700)],
});
const offen = () => oeffne(gespeichert());
const schreibt = (bearbeitung, bisher = gespeichert()) => unterschiede(bearbeitung, bisher);
const eintragAus = (aenderungen) => aenderungen.find(([bereich]) => bereich === 'trainings')?.[1];
const saetzeAus = (aenderungen) => aenderungen.filter(([bereich]) => bereich === 'saetze').map(([, satz]) => satz);
const kurz = (saetze) => saetze.map(({ id, varianteId, wiederholungen, geloescht }) => [id, varianteId, wiederholungen, Boolean(geloescht)]);

test('öffnen und unverändert speichern schreibt nichts', () => {
  assert.deepEqual(schreibt(offen()), []);
});

test('eine geänderte Zahl schreibt nur diesen Satz und das Training', () => {
  const neu = trageEin(offen(), { gruppe: 0, stelle: 0, nummer: 2, wiederholungen: 9 });
  const aenderungen = schreibt(neu);
  assert.deepEqual(kurz(saetzeAus(aenderungen)), [['t1-0-0-2', 'a', 9, false]]);
  assert.equal(saetzeAus(aenderungen)[0].zeit, zeit(20));
  // Der Rest des Trainings bleibt Wort für Wort gleich.
  assert.deepEqual(eintragAus(aenderungen), gespeichert().eintrag);
});

test('eine nachträglich ergänzte Zahl bekommt eine neue Kennung und keine erfundene Uhrzeit', () => {
  const [satz] = saetzeAus(schreibt(trageEin(offen(), { gruppe: 1, stelle: 0, wiederholungen: 6 })));
  assert.equal(satz.id, 't1-1-0-2');
  assert.equal(satz.wiederholungen, 6);
  assert.equal(Object.hasOwn(satz, 'zeit'), false);
});

test('eine gelöschte Zahl wird als gelöscht markiert', () => {
  const aenderungen = schreibt(loescheZahl(offen(), { gruppe: 1, stelle: 0, nummer: 1 }));
  assert.deepEqual(kurz(saetzeAus(aenderungen)), [['t1-1-0-1', 'b', 5, true]]);
});

test('unbekannte Angaben aus späteren Versionen bleiben beim Ändern erhalten', () => {
  const bisher = gespeichert();
  bisher.eintrag.koerpergewichtKg = 80;
  const neu = trageEin(oeffne(bisher), { gruppe: 0, stelle: 0, nummer: 1, wiederholungen: 3 });
  assert.equal(eintragAus(unterschiede(neu, bisher)).koerpergewichtKg, 80);
});

// Datum, Dauer, Notiz

test('ein anderer Beginn verschiebt Ende und Sätze mit, der Tag stimmt', () => {
  const neuerBeginn = new Date(2026, 11, 20, 18, 30).getTime();
  const neu = setzeBeginn(offen(), neuerBeginn);
  const aenderungen = schreibt(neu);
  const eintrag = eintragAus(aenderungen);
  assert.equal(eintrag.datum, '2026-12-20');
  assert.equal(Date.parse(eintrag.beginn), neuerBeginn);
  assert.equal(Date.parse(eintrag.ende) - Date.parse(eintrag.beginn), 1500000);
  assert.equal(Date.parse(saetzeAus(aenderungen)[0].zeit) - neuerBeginn, 10000);
});

test('ohne neuen Beginn bleibt der gespeicherte Tag, auch wenn das Gerät jetzt in einer anderen Zeitzone ist', () => {
  const bisher = gespeichert();
  bisher.eintrag.datum = '2026-12-28';
  const neu = { ...oeffne(bisher), notiz: 'im Urlaub' };
  assert.equal(eintragAus(unterschiede(neu, bisher)).datum, '2026-12-28');
});

test('eine korrigierte Dauer rückt das Ende um denselben Betrag', () => {
  const eintrag = eintragAus(schreibt(korrigiereDauer(offen(), 1, 400)));
  assert.equal(eintrag.tatsaechlich[1].trainiertSekunden, 400);
  assert.equal(eintrag.ende, zeit(1440));
});

test('eine Notiz wird gespeichert und lässt sich wieder entfernen', () => {
  const mit = eintragAus(schreibt({ ...offen(), notiz: '  Knie zwickt ' }));
  assert.equal(mit.notiz, 'Knie zwickt');
  const bisher = { ...gespeichert(), eintrag: { ...gespeichert().eintrag, notiz: 'Knie zwickt' } };
  assert.equal(oeffne(bisher).notiz, 'Knie zwickt');
  assert.equal(Object.hasOwn(eintragAus(unterschiede({ ...oeffne(bisher), notiz: '' }, bisher)), 'notiz'), false);
});

// Übungen

test('eine getauschte Übung behält ihre Zahlen', () => {
  const aenderungen = schreibt(tausche(offen(), 0, 0, 'x'));
  assert.deepEqual(eintragAus(aenderungen).tatsaechlich[0], { dauerSekunden: 450, uebungen: [{ varianteId: 'x' }], trainiertSekunden: 450 });
  assert.deepEqual(eintragAus(aenderungen).plan, PLAN);
  assert.deepEqual(kurz(saetzeAus(aenderungen)), [['t1-0-0-1', 'x', 1, false], ['t1-0-0-2', 'x', 2, false]]);
});

test('eine entfernte Übung nimmt ihre Zahlen mit, die der anderen bleiben bei ihrer Übung', () => {
  const neu = entferneAus(offen(), 0, 0);
  assert.deepEqual(neu.gruppen.map(({ uebungen }) => uebungen[0].varianteId), ['b', 'c']);
  assert.deepEqual(neu.dauern, [460, null]);
  assert.deepEqual(kurz(saetzeAus(schreibt(neu))),
    [['t1-0-0-1', 'b', 5, false], ['t1-0-0-2', 'a', 2, true], ['t1-1-0-1', 'b', 5, true]]);
});

test('eine neue Übung kommt ans Ende und hat zuerst die geplante Dauer', () => {
  const neu = fuegeEin(offen(), 'x');
  assert.deepEqual(neu.gruppen[3], { dauerSekunden: 450, uebungen: [{ varianteId: 'x' }] });
  assert.equal(neu.dauern[3], 450);
});

test('eine ausgelassene Übung lässt sich nachtragen, eine gemachte auslassen', () => {
  assert.equal(holeZurueck(offen(), 2).dauern[2], 450);
  const aenderungen = schreibt(lassAus(offen(), 0));
  assert.deepEqual(eintragAus(aenderungen).tatsaechlich[0], { ...PLAN[0], ausgelassen: true });
  assert.deepEqual(kurz(saetzeAus(aenderungen)), [['t1-0-0-1', 'a', 1, true], ['t1-0-0-2', 'a', 2, true]]);
});

test('beim Verschieben wandern Zahlen und Dauer mit der Übung', () => {
  const neu = verschiebe(offen(), 0, 2);
  assert.deepEqual(neu.gruppen.map(({ uebungen }) => uebungen[0].varianteId), ['b', 'c', 'a']);
  assert.deepEqual(neu.dauern, [460, null, 450]);
  assert.deepEqual(reiheVon(neu, 2, 0).map(({ wiederholungen }) => wiederholungen), [1, 2]);
  assert.deepEqual(reiheVon(neu, 0, 0).map(({ wiederholungen }) => wiederholungen), [5]);
});

test('im Übungspaar rücken die Zahlen der zweiten Übung nach, wenn die erste wegfällt', () => {
  let neu = ergaenzeIn(offen(), 0, 'x');
  neu = trageEin(neu, { gruppe: 0, stelle: 1, wiederholungen: 12 });
  neu = entferneAus(neu, 0, 0);
  assert.deepEqual(neu.gruppen[0].uebungen, [{ varianteId: 'x' }]);
  assert.deepEqual(reiheVon(neu, 0, 0).map(({ wiederholungen }) => wiederholungen), [12]);
});

// Zirkel

const zirkel = () => {
  const neu = beginneNachtrag({
    art: 'kurz', methode: 'zirkel', beginn: Date.UTC(2026, 11, 20),
    gruppen: [{ dauerSekunden: 540, uebungen: [uebung('a', { wiederholungen: 6 }), uebung('b', { wiederholungen: 12 })] }],
  });
  return trageRundeEin(trageRundeEin(neu, 0), 0);
};
const summe = (training) => summeVon('zirkel', training.saetze, () => false);

test('andere Wiederholungen im Zirkel gelten für alle eingetragenen Runden', () => {
  assert.equal(summe(zirkel()), 36);
  const neu = stelleWiederholungen(zirkel(), 0, 0, 1);
  assert.equal(neu.gruppen[0].uebungen[0].wiederholungen, 7);
  assert.equal(summe(neu), 38);
});

test('eine neue Übung im Zirkel zählt für alle eingetragenen Runden', () => {
  const neu = fuegeEin(zirkel(), 'x');
  assert.equal(neu.gruppen.length, 1);
  assert.deepEqual(neu.dauern, [540]);
  assert.equal(summe(neu), 56);
});

test('eine entfernte Übung im Zirkel fehlt in jeder Runde', () => {
  const neu = entferneAus(zirkel(), 0, 0);
  assert.equal(summe(neu), 24);
  assert.equal(reiheVon(neu, 0, 0).length, 2);
});

// Zuordnung

test('ein doppeltes Training lässt sich einer anderen Einheit zuordnen', () => {
  const eintrag = eintragAus(schreibt(ordneZu(offen(), { art: 'programm', einheitId: 'e3', gruppen: [PLAN[0]] })));
  assert.equal(eintrag.einheitId, 'e3');
  assert.deepEqual(eintrag.plan, [PLAN[0]]);
  assert.equal(Object.hasOwn(eintrag, 'runde'), false);
  assert.equal(eintragAus(schreibt(ordneZu(offen(), { art: 'programm', einheitId: 'e3', runde: 2, gruppen: [] }))).runde, 2);
});

test('wird aus einem Programmtraining eine freie Einheit, verliert es seine Zuordnung', () => {
  const bisher = gespeichert();
  bisher.eintrag.runde = 2;
  const eintrag = eintragAus(unterschiede(ordneZu(oeffne(bisher), { art: 'frei' }), bisher));
  assert.equal(eintrag.art, 'frei');
  assert.equal(Object.hasOwn(eintrag, 'einheitId'), false);
  assert.equal(Object.hasOwn(eintrag, 'runde'), false);
  assert.deepEqual(eintrag.plan, PLAN);
});

// Zyklus

const ausZyklus2 = () => {
  const bisher = gespeichert();
  bisher.eintrag.zyklus = 2;
  return bisher;
};

test('ein Training aus dem zweiten Zyklus bleibt beim Ändern dort', () => {
  assert.deepEqual(unterschiede(oeffne(ausZyklus2()), ausZyklus2()), []);
  assert.equal(eintragAus(unterschiede(korrigiereDauer(oeffne(ausZyklus2()), 0, 500), ausZyklus2())).zyklus, 2);
});

test('ein Training lässt sich einem anderen Zyklus zuordnen, eine freie Einheit gehört zu keinem', () => {
  const zurueck = eintragAus(unterschiede(ordneZu(oeffne(ausZyklus2()), { art: 'programm', einheitId: 'e1', zyklus: 1, gruppen: PLAN }), ausZyklus2()));
  assert.equal(Object.hasOwn(zurueck, 'zyklus'), false);
  assert.equal(eintragAus(schreibt(ordneZu(offen(), { art: 'programm', einheitId: 'e1', zyklus: 2, gruppen: PLAN }))).zyklus, 2);
  assert.equal(Object.hasOwn(eintragAus(unterschiede(ordneZu(oeffne(ausZyklus2()), { art: 'frei' }), ausZyklus2())), 'zyklus'), false);
});

test('auch ein Nachtrag merkt sich seinen Zyklus', () => {
  assert.equal(eintragAus(unterschiede(nachtrag({ zyklus: 2 }), undefined)).zyklus, 2);
  assert.equal(Object.hasOwn(eintragAus(unterschiede(nachtrag({ zyklus: 1 }), undefined)), 'zyklus'), false);
});

// Nachtragen

const nachtrag = (mehr) => beginneNachtrag({
  art: 'programm', einheitId: 'e2', methode: 'stufenintervall', gruppen: PLAN, beginn: new Date(2026, 11, 26, 12).getTime(), ...mehr,
});

test('ein Nachtrag beginnt mit den geplanten Zeiten und ohne Zahlen', () => {
  const neu = nachtrag();
  assert.deepEqual(neu.dauern, [450, 450, 450]);
  assert.deepEqual(neu.saetze, []);
  assert.equal(typeof neu.id, 'string');
});

test('ein Nachtrag wird wie jedes andere Training gespeichert und ist als nachgetragen erkennbar', () => {
  const neu = trageEin(nachtrag(), { gruppe: 0, stelle: 0, wiederholungen: 4 });
  const aenderungen = unterschiede(neu, undefined);
  const eintrag = eintragAus(aenderungen);
  assert.equal(eintrag.id, neu.id);
  assert.equal(eintrag.einheitId, 'e2');
  assert.equal(eintrag.datum, '2026-12-26');
  assert.equal(eintrag.nachgetragen, true);
  assert.equal(Date.parse(eintrag.ende) - Date.parse(eintrag.beginn), 1350000);
  assert.deepEqual(eintrag.plan, PLAN);
  assert.deepEqual(kurz(saetzeAus(aenderungen)), [[`${neu.id}-0-0-1`, 'a', 4, false]]);
});

test('bei einem freien Nachtrag gilt als Plan, was der Nutzer eingetragen hat', () => {
  const neu = fuegeEin(nachtrag({ art: 'frei', einheitId: undefined, gruppen: [] }), 'x');
  const eintrag = eintragAus(unterschiede(neu, undefined));
  assert.deepEqual(eintrag.plan, [{ dauerSekunden: 450, uebungen: [{ varianteId: 'x' }] }]);
});

test('ein gespeicherter Nachtrag lässt sich wieder öffnen, ohne sich zu ändern', () => {
  const aenderungen = unterschiede(trageEin(nachtrag(), { gruppe: 0, stelle: 0, wiederholungen: 4 }), undefined);
  const bisher = { eintrag: eintragAus(aenderungen), saetze: saetzeAus(aenderungen) };
  assert.deepEqual(unterschiede(oeffne(bisher), bisher), []);
});

// Löschen und zurückholen

test('Löschen markiert das Training und alle seine Sätze, Rückgängig stellt sie wieder her', () => {
  const geloescht = markiereGeloescht(gespeichert(), true);
  assert.equal(geloescht.length, 4);
  assert.ok(geloescht.every(([, eintrag]) => eintrag.geloescht === true));
  const zurueck = markiereGeloescht(gespeichert(), false);
  assert.ok(zurueck.every(([, eintrag]) => !Object.hasOwn(eintrag, 'geloescht')));
  assert.equal(zurueck[1][1].wiederholungen, 1);
});

test('ein Level-up gehört zu seinem Training und wird mit ihm gelöscht und zurückgeholt', () => {
  const mitLevelup = { ...gespeichert(), levelups: [{ id: 'levelup-t1-a', trainingId: 't1', neueVarianteId: 'a' }] };
  const levelups = (geloescht) => markiereGeloescht(mitLevelup, geloescht).filter(([bereich]) => bereich === 'levelups').map(([, eintrag]) => eintrag);
  assert.deepEqual(levelups(true), [{ id: 'levelup-t1-a', trainingId: 't1', neueVarianteId: 'a', geloescht: true }]);
  assert.deepEqual(levelups(false), [{ id: 'levelup-t1-a', trainingId: 't1', neueVarianteId: 'a' }]);
});

// Bausteine nachträglich setzen

test('andere Bausteine nach dem Training: die Zahlen bleiben und gehören zur neuen Variante', () => {
  const aenderungen = schreibt(setzeVariante(offen(), 0, 0, 'a-5kg'));
  assert.deepEqual(kurz(saetzeAus(aenderungen)), [['t1-0-0-1', 'a-5kg', 1, false], ['t1-0-0-2', 'a-5kg', 2, false]]);
  assert.equal(eintragAus(aenderungen).tatsaechlich[0].uebungen[0].varianteId, 'a-5kg');
  assert.deepEqual(eintragAus(aenderungen).plan, PLAN);
});
