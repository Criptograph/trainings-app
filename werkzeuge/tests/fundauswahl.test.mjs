// Prüft, welcher Fun Fact nach einem Training kommt und was in der Sammlung steht (Auftrag, Anhang 3, Teil 5).
import test from 'node:test';
import assert from 'node:assert/strict';
import { baueSammlung, brauchtRuecksicht, istZufallstag, neueFundeIn, waehleFund } from '../../app/fundauswahl.js';
import { berechneTreffer } from '../../app/funfacts.js';
import { alsEintraege, beendeUebung, neuesTraining, starteUebung } from '../../app/training.js';
import { daten, training, verschiebe } from './fundhelfer.mjs';

const TAG = '2026-06-10';
const treffer = (fakt, mehr) => ({ fakt, fund: fakt, anker: 't', datum: TAG, zeigbar: true, satz: fakt, ...mehr });
const mitStufe = (fakt, stufe) => treffer(fakt, { stufe, fund: `${fakt}-${stufe}` });
const waehle = (liste, mehr) => waehleFund(liste, { gezeigte: [], ausgeblendete: new Set(), ruecksicht: false, datum: TAG, ...mehr })?.fund;
const vor = (tage, fund) => ({ fund, datum: verschiebe(TAG, -tage) });
const zufallstag = Array.from({ length: 40 }, (_, stelle) => verschiebe(TAG, stelle)).find(istZufallstag);
const keinZufallstag = Array.from({ length: 40 }, (_, stelle) => verschiebe(TAG, stelle)).find((tag) => !istZufallstag(tag));

test('Reihenfolge: Meilenstein, Rekord, Jahrestag, Zufallsfund', () => {
  const alle = [treffer('F19'), treffer('F6'), treffer('F7'), mitStufe('F9', 5)];
  assert.equal(waehle(alle), 'F9-5');
  assert.equal(waehle(alle.slice(0, 3)), 'F7');
  assert.equal(waehle(alle.slice(0, 2)), 'F6');
  assert.equal(waehle([treffer('F19')], { datum: zufallstag }), 'F19');
  assert.equal(waehle([]), undefined);
});

test('Superwoche und Level-up kommen nach dem Jahrestag, dann Wetter, dann der Zufallsfund', () => {
  const alle = [treffer('F19'), treffer('F52'), mitStufe('F39', 3), treffer('F32')];
  assert.equal(waehle(alle, { datum: zufallstag }), 'F32');
  assert.equal(waehle(alle.slice(0, 3), { datum: zufallstag }), 'F39-3');
  assert.equal(waehle(alle.slice(0, 2), { datum: zufallstag }), 'F52');
  assert.equal(waehle([mitStufe('F37', 2), treffer('F36')]), 'F36');
});

test('Wetter kommt höchstens zweimal je Jahreszeit, der Dezember gehört zum Winter danach', () => {
  const am = (datum, ...gezeigte) => waehle([treffer('F52')], { datum, gezeigte: gezeigte.map(([tag, fund]) => ({ datum: tag, fund })) });
  assert.equal(am('2027-02-28', ['2026-12-20', 'F53'], ['2026-12-01', 'F52']), undefined);
  assert.equal(am('2027-02-28', ['2026-12-20', 'F53']), 'F52');
  assert.equal(am('2027-02-28', ['2026-11-30', 'F54'], ['2026-12-20', 'F53']), 'F52', 'November ist Herbst');
  assert.equal(am('2027-03-01', ['2026-12-20', 'F53'], ['2026-12-01', 'F52']), 'F52', 'März ist Frühling');
  assert.equal(am('2026-12-25', ['2026-01-10', 'F53'], ['2026-02-10', 'F52']), 'F52', 'der Winter davor');
});

test('Einmal je Variante: dieselbe nie wieder, eine andere erst nach 60 Tagen', () => {
  const variante = (name) => treffer('F41', { fund: `F41-${name}` });
  assert.equal(waehle([variante('a')], { gezeigte: [vor(400, 'F41-a')] }), undefined);
  assert.equal(waehle([variante('b')], { gezeigte: [vor(59, 'F41-a')] }), undefined);
  assert.equal(waehle([variante('b')], { gezeigte: [vor(60, 'F41-a')] }), 'F41-b');
});

test('Schmerz im Test zählt wie Schmerz im Training', () => {
  const heute = training(TAG, [['twist', [5]]]);
  const pruefe = (tage) => brauchtRuecksicht(heute, [heute], [], [verschiebe(TAG, -tage)]);
  assert.deepEqual([pruefe(0), pruefe(7), pruefe(8)], [true, true, false]);
});

test('Einmalige Meilensteine gehen vor Zählern', () => assert.equal(waehle([mitStufe('F9', 5), treffer('F11')]), 'F11'));

test('Zufallsfunde kommen etwa bei jedem 4. Tag und hängen nur am Datum', () => {
  const tage = Array.from({ length: 1000 }, (_, stelle) => verschiebe(TAG, stelle));
  const zahl = tage.filter(istZufallstag).length;
  assert.ok(zahl > 200 && zahl < 300, `${zahl} von 1000`);
  assert.equal(waehle([treffer('F19')], { datum: keinZufallstag }), undefined);
  const wahl = (datum) => waehle([treffer('F8'), treffer('F19'), treffer('F20')], { datum });
  assert.equal(wahl(zufallstag), wahl(zufallstag));
  assert.equal(new Set(tage.filter(istZufallstag).map(wahl)).size, 3, 'alle kommen vor');
});

test('Derselbe Fun Fact frühestens nach 60 Tagen, derselbe Vergleich nach 30', () => {
  assert.equal(waehle([treffer('F7')], { gezeigte: [vor(59, 'F7')] }), undefined);
  assert.equal(waehle([treffer('F7')], { gezeigte: [vor(60, 'F7')] }), 'F7');
  assert.equal(waehle([treffer('F14')], { gezeigte: [vor(29, 'F1')] }), undefined, 'beide Eiffelturm');
  assert.equal(waehle([treffer('F14')], { gezeigte: [vor(30, 'F1')] }), 'F14');
  assert.equal(waehle([treffer('F6'), treffer('F14')], { gezeigte: [vor(29, 'F6')] }), 'F14');
});

test('Eine neue Stufe eines Zählers darf früher kommen, dieselbe Stufe nie wieder', () => {
  assert.equal(waehle([mitStufe('F9', 10)], { gezeigte: [vor(2, 'F9-5')] }), 'F9-10');
  assert.equal(waehle([mitStufe('F9', 5)], { gezeigte: [vor(400, 'F9-5')] }), undefined);
  assert.equal(waehle([treffer('F1')], { gezeigte: [vor(400, 'F1')] }), undefined);
});

test('Gibt es mehrere Meilensteine, kommt zuerst einer, der länger nicht dran war', () => {
  assert.equal(waehle([mitStufe('F9', 10), mitStufe('F17', 500)], { gezeigte: [vor(2, 'F9-5')] }), 'F17-500');
});

test('Ausgeblendete und nur gesammelte kommen nie', () => {
  assert.equal(waehle([mitStufe('F9', 10)], { ausgeblendete: new Set(['F9']) }), undefined);
  assert.equal(waehle([treffer('F23', { zeigbar: false })]), undefined);
});

test('Nach einem Schmerzeintrag oder bei Krankheit kommen keine Rekorde', () => {
  assert.equal(waehle([treffer('F7'), treffer('F6')], { ruecksicht: true }), 'F6');
  const eines = (datum, mehr) => training(datum, [['twist', [5]]], mehr);
  // Aus dem echten Speichern, damit der Eintrag dort gesucht wird, wo er wirklich steht
  const gruppe = { dauerSekunden: 540, uebungen: [{ varianteId: 'twist' }] };
  const { schmerz: gespeicherter } = alsEintraege(beendeUebung(starteUebung(neuesTraining({ id: 'e', methode: 'intervallsatz', gruppen: [gruppe] },
    [gruppe], { jetzt: 0, angaben: { schmerz: { stelle: 'Knie', staerke: 3 } } }), 0), 540_000)).eintrag;
  assert.equal(gespeicherter.stelle, 'Knie');
  const schmerz = { schmerz: gespeicherter };
  const pruefe = (davor, zeitraeume = [], heute = eines(TAG)) => brauchtRuecksicht(heute, [heute, ...davor], zeitraeume);
  assert.equal(pruefe([]), false);
  assert.equal(pruefe([], [], eines(TAG, schmerz)), true);
  assert.equal(pruefe([eines(verschiebe(TAG, -7), schmerz)]), true);
  assert.equal(pruefe([eines(verschiebe(TAG, -8), schmerz)]), false);
  assert.equal(pruefe([], [{ art: 'krankheit', beginn: verschiebe(TAG, -3) }]), true, 'offene Krankheit');
  assert.equal(pruefe([], [{ art: 'krankheit', beginn: verschiebe(TAG, -3), ende: TAG }]), true);
  assert.equal(pruefe([], [{ art: 'krankheit', beginn: verschiebe(TAG, -3), ende: verschiebe(TAG, -1) }]), false);
  assert.equal(pruefe([], [{ art: 'urlaub', beginn: verschiebe(TAG, -3), ende: TAG }]), false);
});

test('Die Sammlung zeigt jeden Fund einmal mit dem neuesten Satz, dazu die Zahl der verborgenen', () => {
  const an = (tag, einer, satz) => ({ ...einer, datum: tag, satz });
  const { eintraege, verborgen } = baueSammlung([
    an('2026-01-01', mitStufe('F9', 1), 'eins'), an('2026-01-02', treffer('F7'), 'alt'), an('2026-02-01', mitStufe('F9', 5), 'fünf'), an('2026-03-01', treffer('F7'), 'neu'),
  ]);
  assert.deepEqual(eintraege.map(({ fund, satz, datum, zuerst }) => [fund, satz, datum, zuerst]),
    [['F7', 'neu', '2026-03-01', '2026-01-02'], ['F9-5', 'fünf', '2026-02-01', '2026-02-01'], ['F9-1', 'eins', '2026-01-01', '2026-01-01']]);
  assert.equal(verborgen, 56);
});

test('Neue Fun Facts eines Zeitraums: was dort zum ersten Mal erreicht wurde', () => {
  const liste = [{ ...treffer('F7'), datum: '2026-01-02' }, { ...treffer('F7'), datum: '2026-02-02' }, { ...mitStufe('F9', 1), datum: '2026-02-03' }];
  assert.deepEqual(['2026-01', '2026-02', '2026-03', '2026'].map((zeitraum) => neueFundeIn(liste, zeitraum)), [1, 1, 0, 2]);
});

// „Fertig, wenn“ aus dem Auftrag: 50 Trainings, der Reihe nach gespeichert, mit verschiedenen Zufallszahlen
test('In 50 simulierten Trainings nie zwei zugleich und nie derselbe innerhalb von 60 Tagen', () => {
  for (const start of [1, 7, 42, 99, 2026]) {
    let saat = start;
    const zufall = (bis) => { saat = (saat * 16807) % 2147483647; return saat % bis; };
    const trainings = []; const gezeigte = []; const jeTraining = [];
    for (let nummer = 0, tag = '2026-01-05'; nummer < 50; nummer += 1, tag = verschiebe(tag, 1 + zufall(4))) {
      trainings.push(training(tag, ['klimmzug', 'liegestuetz', 'kniebeuge', 'twist'].map((uebung) => [uebung, [5 + zufall(15), 5 + zufall(10), 3 + zufall(9)]])));
      const stand = daten(trainings);
      const seine = berechneTreffer(stand).filter(({ anker }) => anker === trainings.at(-1).id);
      const fund = waehleFund(seine, { gezeigte, ausgeblendete: new Set(), ruecksicht: false, datum: tag });
      jeTraining.push([fund].flat().filter(Boolean).length);
      if (!fund) continue;
      for (const frueher of gezeigte.filter(({ fund: anderer }) => anderer.split('-')[0] === fund.fakt)) {
        const tage = (Date.parse(tag) - Date.parse(frueher.datum)) / 864e5;
        assert.notEqual(frueher.fund, fund.stufe === undefined ? undefined : fund.fund, 'dieselbe Stufe kam zweimal');
        assert.ok(fund.stufe !== undefined || tage >= 60, `${fund.fund} schon nach ${tage} Tagen`);
      }
      gezeigte.push({ fund: fund.fund, datum: tag });
    }
    assert.ok(Math.max(...jeTraining) === 1 && gezeigte.length > 10, `${gezeigte.length} Fun Facts`);
  }
});
