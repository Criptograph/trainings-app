// Prüft die Fun Facts F25 bis F58 (Auftrag, Anhang 3, Teil 9 bis 13).
import test from 'node:test';
import assert from 'node:assert/strict';
import { berechneTreffer, FAKTEN } from '../../app/funfacts.js';
import { jahrFuerRueckblick } from '../../app/fundzeit.js';
import { hubarbeitKj } from '../../app/last.js';
import { texte as winter } from '../../designs/winter/texte.js';
import { daten, training, verschiebe } from './fundhelfer.mjs';

const T0 = '2026-01-05'; // ein Montag
const STUNDE = 3600;
const alleVon = (id, trainings, mehr) => berechneTreffer(daten(trainings, mehr)).filter(({ fakt }) => fakt === id);
const saetzeVon = (id, trainings, mehr) => alleVon(id, trainings, mehr).map(({ satz }) => satz);
const stufenVon = (id, trainings, mehr) => alleVon(id, trainings, mehr).map(({ stufe }) => stufe);
const eines = (datum, mehr, uebungen = [['twist', [5]]]) => training(datum, uebungen, { zeitzone: 'UTC', ...mehr });
const reihe = (zahl, bau) => Array.from({ length: zahl }, (_, stelle) => bau(stelle));

// Teil 9: Zeit und Kalender

test('F25: ganze Tage Übungszeit bei 1, 2, 5 und 10', () => {
  const trainings = reihe(41, (stelle) => eines(verschiebe(T0, stelle), { sekunden: 6 * STUNDE }));
  assert.deepEqual(alleVon('F25', trainings).map(({ stufe, datum }) => [stufe, datum]),
    [[1, verschiebe(T0, 3)], [2, verschiebe(T0, 7)], [5, verschiebe(T0, 19)], [10, verschiebe(T0, 39)]]);
  assert.deepEqual(saetzeVon('F25', trainings).slice(0, 2), ['Du hast schon einen ganzen Tag geübt.', 'Du hast schon 2 ganze Tage geübt.']);
});

test('F26: 100 Stunden Übungszeit sind zu Fuß 500 km und 11,8 Marathons', () => {
  const trainings = ['2025-03-10', '2025-06-01', '2026-03-10'].map((tag, stelle) => eines(tag, { sekunden: [40, 40, 20][stelle] * STUNDE }));
  assert.deepEqual(saetzeVon('F26', trainings), ['In deiner Übungszeit wärst du zu Fuß rund 500\u00a0km weit gekommen: 11,8 Marathons.']);
});

test('F27: früheste Zeit ab 5 Uhr, nachgetragene zählen nicht, Karte ab dem fünften Wert', () => {
  const uhren = [['10:00'], ['04:30'], ['06:00', { nachgetragen: true }], ['09:00'], ['11:00'], ['12:00'], ['06:12']];
  const trainings = uhren.map(([uhr, mehr], stelle) => eines(verschiebe(T0, stelle), { uhr, ...mehr }));
  assert.deepEqual(alleVon('F27', trainings).map(({ satz, zeigbar }) => [satz, zeigbar]), [
    ['Dein Training begann um 9:00\u00a0Uhr, deine bisher früheste Zeit.', false], ['Dein Training begann um 6:12\u00a0Uhr, deine bisher früheste Zeit.', true],
  ]);
});

test('F27: Es zählt die Uhr am Ort des Trainings', () => {
  const trainings = reihe(5, (stelle) => eines(verschiebe(T0, stelle), { uhr: stelle === 4 ? '09:00' : '10:00', zeitzone: 'Europe/Berlin' }));
  assert.match(saetzeVon('F27', trainings)[0], /um 10:00\u00a0Uhr/);
});

test('F28: Lieblingsstunde alle 3 Monate, nur bei einem klaren Sieger', () => {
  const uhr = (stelle) => (stelle % 3 === 0 ? '07:15' : '17:40');
  const trainings = reihe(95, (stelle) => eines(verschiebe(T0, stelle * 2), { uhr: uhr(stelle) }));
  assert.deepEqual(alleVon('F28', trainings).map(({ datum }) => datum), ['2026-04-05', '2026-07-06']);
  assert.equal(saetzeVon('F28', trainings)[0], 'Deine Lieblingsstunde ist 17\u00a0Uhr: 30-mal begonnen.');
  assert.deepEqual(saetzeVon('F28', trainings.map((einer) => ({ ...einer, nachgetragen: true }))), []);
  const gleichauf = reihe(94, (stelle) => eines(verschiebe(T0, stelle), { uhr: stelle % 2 ? '07:00' : '17:00' })).slice(0, 92);
  assert.equal(alleVon('F28', gleichauf).length, 1, 'erst wenn eine Stunde vorn liegt');
});

test('F29: Klimmzugtag ab 100 Klimmzügen, alle 3 Monate', () => {
  const trainings = (zahl) => reihe(14, (woche) => [
    eines(verschiebe(T0, woche * 7), {}, [['klimmzug', [zahl]]]), eines(verschiebe(T0, woche * 7 + 2), {}, [['klimmzug', [zahl / 2]]]),
  ]).flat();
  const [erster, ...weitere] = alleVon('F29', trainings(6));
  assert.deepEqual([erster.datum, erster.satz, weitere.length], ['2026-04-06', 'Montag ist dein Klimmzugtag: 68\u00a0% aller Klimmzüge.', 0]);
  assert.equal(alleVon('F29', trainings(4)).length, 0, 'unter 100');
});

test('F30: jeder Wochentag früh, mittags und abends, nur einmal', () => {
  const trainings = reihe(21, (stelle) => eines(verschiebe(T0, stelle), { uhr: ['10:59', '11:00', '17:00'][Math.floor(stelle / 7)] }));
  assert.equal(alleVon('F30', trainings.slice(0, 20)).length, 0);
  assert.deepEqual(saetzeVon('F30', [...trainings, eines('2026-02-10')]), ['Jetzt hast du an jedem Wochentag früh, mittags und abends trainiert.']);
  assert.equal(alleVon('F30', trainings.with(3, { ...trainings[3], nachgetragen: true })).length, 0);
});

test('F31: gleiche Reihe vor 365 ± 3 Tagen, nur wenn es heute mehr sind', () => {
  const paar = (tag, alt, neu, mehr) => saetzeVon('F31', [eines('2025-03-10', {}, [['klimmzug', [alt]]]), eines(tag, mehr, [['klimmzug', [neu]]])]);
  assert.deepEqual(paar('2026-03-10', 20, 26), ['Heute vor einem Jahr bei „Klimmzug“: 20. Heute: 26.']);
  assert.deepEqual(paar('2026-03-13', 20, 26), ['Vor einem Jahr bei „Klimmzug“: 20. Heute: 26.']);
  assert.deepEqual(paar('2026-03-07', 20, 26).length, 1);
  assert.deepEqual([paar('2026-03-14', 20, 26), paar('2026-03-10', 20, 20), paar('2026-03-10', 20, 26, { methode: 'supersatz' })], [[], [], []]);
});

test('F32: Trainingsgeburtstag, am Tag selbst oder beim nächsten Training danach, Einzahl und Mehrzahl', () => {
  const trainings = ['2025-03-10', '2026-03-10', '2027-03-12'].map((tag) => eines(tag));
  assert.deepEqual(saetzeVon('F32', trainings), [
    'Heute ist dein Trainingsgeburtstag: 1 Jahr, 2 Trainings.', 'Dein Trainingsgeburtstag war am 10. März: 2 Jahre, 3 Trainings.',
  ]);
});

test('F33: 100, 500, 1.000 und dann alle 500 Tage', () => {
  const trainings = [0, 99, 100, 501, 1000, 1499, 1500, 2000].map((tage) => eines(verschiebe(T0, tage)));
  assert.deepEqual(stufenVon('F33', trainings), [100, 500, 1000, 1500, 2000]);
  assert.deepEqual(saetzeVon('F33', trainings).slice(0, 3), [
    'Seit deinem ersten Training sind 100 Tage vergangen: eine runde Zahl.', 'Seit deinem ersten Training sind mehr als 500 Tage vergangen: eine runde Zahl.',
    'Seit deinem ersten Training sind 1.000 Tage vergangen: eine runde Zahl.',
  ]);
});

test('F34: nur am 29. Februar', () => {
  assert.deepEqual(saetzeVon('F34', ['2028-02-28', '2028-02-29', '2028-03-01'].map((tag) => eines(tag))),
    ['Du hast am 29. Februar trainiert. Nächste Chance erst in vier Jahren.']);
});

// Teil 10: Serien, Zyklen, Level

const wochen = (zahl) => reihe(zahl, (woche) => [0, 2].map((tag) => eines(verschiebe(T0, woche * 7 + tag)))).flat();

test('F35: Streak bei 4 ohne Monate, dann 13, 26 und 52, beim Training, das die Woche schafft', () => {
  const heute = verschiebe(T0, 52 * 7);
  assert.deepEqual(saetzeVon('F35', wochen(52), { heute }), [
    '4 Wochen Streak.', '13 Wochen Streak: so lang wie 3 Monate.', '26 Wochen Streak: so lang wie 6 Monate.', '52 Wochen Streak: so lang wie 12 Monate.',
  ]);
  assert.equal(alleVon('F35', wochen(4), { heute: verschiebe(T0, 25) })[0].datum, verschiebe(T0, 23), 'das zweite Training der vierten Woche');
  assert.equal(alleVon('F35', wochen(4).slice(0, -1), { heute: verschiebe(T0, 25) }).length, 0);
});

test('F36: ab 10 Tagen Abstand, ohne Zahl', () => {
  assert.deepEqual(alleVon('F36', [0, 9, 19].map((tage) => eines(verschiebe(T0, tage)))).map(({ datum, satz }) => [datum, satz]),
    [[verschiebe(T0, 19), 'Schön, dass du wieder da bist.']]);
});

const bonus = (artId, datum, mehr) => ({ id: `b-${artId}-${datum}`, artId: `bonusart-${artId}`, datum, tageslimit: 1, erstellt: `${datum}T20:00:00.000Z`, ...mehr });

test('F37: Superwochen gezählt, beim Eintrag, der die Woche golden macht', () => {
  const vier = reihe(5, (tag) => eines(verschiebe(T0, tag)));
  assert.deepEqual(alleVon('F37', vier).map(({ anker, satz }) => [anker, satz]), [[vier[3].id, 'Superwoche Nummer 1!']]);
  const drei = reihe(3, (tag) => eines(verschiebe(T0, 7 + tag)));
  const zwei = [bonus('yoga', verschiebe(T0, 8)), bonus('joggen', verschiebe(T0, 13))];
  assert.deepEqual(alleVon('F37', [...vier, ...drei], { bonus: zwei }).map(({ anker, stufe }) => [anker, stufe]), [[vier[3].id, 1], [zwei[1].id, 2]]);
  // Am Sonntag für Dienstag eingetragen: Erst dieser Eintrag macht die Woche golden.
  const spaet = [zwei[0], bonus('joggen', verschiebe(T0, 8), { erstellt: `${verschiebe(T0, 13)}T20:00:00.000Z` })];
  assert.equal(alleVon('F37', drei, { bonus: spaet })[0].anker, spaet[1].id);
});

const programm = (datum, nummer, mehr, uebungen) => eines(datum, { art: 'programm', einheitId: `e${nummer}`, runde: 1, ...mehr }, uebungen);

test('F38: Zyklus mit den Summen seiner Programmeinheiten, ohne Gewicht ohne Tonnen', () => {
  const trainings = [
    programm('2026-01-05', 1, {}, [['klimmzug', [100]]]), programm('2026-01-07', 2, {}, [['klimmzug', [100]]]),
    eines('2026-01-08', { art: 'frei' }, [['klimmzug', [100]]]), programm('2026-02-07', 1, { zyklus: 2 }, [['klimmzug', [100]]]),
  ];
  const zyklen = [{ id: 'zyklus-1', nummer: 1, ende: '2026-01-10' }];
  assert.deepEqual(alleVon('F38', trainings, { zyklen }).map(({ anker, datum, satz }) => [anker, datum, satz]),
    [['zyklus-1', '2026-01-10', 'Zyklus 1 ist voll: 2 Einheiten, 15,2 Tonnen, 90 Höhenmeter.']]);
  assert.deepEqual(saetzeVon('F38', trainings, { zyklen, gewichte: [] }), ['Zyklus 1 ist voll: 2 Einheiten, 90 Höhenmeter.']);
  assert.deepEqual(saetzeVon('F38', trainings), []);
});

test('F39: jedes Level-up gezählt, mit beiden Namen', () => {
  const trainings = [eines(T0), eines('2026-01-07')];
  const levelup = (trainingId, neueVarianteId) => ({ trainingId, alteVarianteId: 'liegestuetz', neueVarianteId });
  assert.deepEqual(saetzeVon('F39', trainings, { levelups: [levelup(trainings[1].id, 'liegestuetz-erhoeht'), levelup(trainings[0].id, 'klimmzug'), levelup('weg', 'twist')] }), [
    'Level-up Nummer 1: „Liegestütz“ war gestern, jetzt „Klimmzug“.', 'Level-up Nummer 2: „Liegestütz“ war gestern, jetzt „Liegestütz, Füße erhöht“.',
  ]);
});

test('F40: verschiedene Varianten bei 10, 20, 30 und 50', () => {
  const trainings = reihe(50, (stelle) => eines(verschiebe(T0, stelle), {}, [[`v${stelle}`, [5]], ['twist', [5]]]));
  assert.deepEqual(stufenVon('F40', trainings), [10, 20, 30, 50]);
  assert.equal(saetzeVon('F40', trainings)[0], 'Du hast inzwischen 10 verschiedene Varianten trainiert.');
});

// Teil 11: Körper, Physik, Tests

test('F41: Last je Liegestütz, einmal je Variante, nur mit Gewicht', () => {
  const trainings = ['liegestuetz', 'liegestuetz', 'liegestuetz-erhoeht'].map((id, stelle) => eines(verschiebe(T0, stelle), {}, [[id, [5]]]));
  assert.deepEqual(alleVon('F41', trainings).map(({ fund, satz }) => [fund, satz]), [
    ['F41-liegestuetz', 'Bei jedem Liegestütz drücken deine Hände rund 51\u00a0kg.'],
    ['F41-liegestuetz-erhoeht', 'Bei jedem Liegestütz drücken deine Hände rund 58\u00a0kg. Variante: „Liegestütz, Füße erhöht“.'],
  ]);
  assert.equal(alleVon('F41', trainings, { gewichte: [] }).length, 0);
});

test('F42: erhöhte Füße gegen dieselben Griffe am Boden, beim ersten Mal', () => {
  const trainings = reihe(2, (stelle) => eines(verschiebe(T0, stelle), {}, [['liegestuetz-erhoeht', [5]]]));
  assert.deepEqual(saetzeVon('F42', trainings), ['Mit erhöhten Füßen drückst du 6\u00a0kg mehr als normal.']);
});

test('F43: Handyladungen aus der Hubarbeit, 54 kJ je Ladung', () => {
  assert.equal(Math.round(hubarbeitKj(80, 450)), 353);
  assert.equal(Math.round((hubarbeitKj(80, 450) / 54) * 10) / 10, 6.5);
  const mit = (zahl) => alleVon('F43', [eines(T0, {}, [['klimmzug', [zahl]]])]);
  assert.deepEqual([152, 153, 1529, 1530].map((zahl) => mit(zahl).map(({ stufe }) => stufe)), [[], [1], [1], [10]]);
  assert.equal(mit(153)[0].satz, 'Deine Hubarbeit seit Beginn würde rechnerisch ein Handy laden.');
  assert.equal(mit(1530)[0].satz, 'Deine Hubarbeit seit Beginn würde rechnerisch 10 Handys laden.');
});

const termin = (id, datum, mehr) => ({ id, art: 'grosserTest', datum, beginn: `${datum}T09:00:00.000Z`, ...mehr });
const versuch = (terminId, test, wert, mehr) => ({ terminId, test, stufe: 1, wert, gueltig: true, messgroesse: 'haltezeit', einheit: 'sekunden', ...mehr });
const halten = (datum, id, sekunden) => {
  const grund = eines(datum, {}, [[id, [1]]]);
  return { ...grund, saetze: grund.saetze.map(({ wiederholungen: _, ...satz }) => ({ ...satz, sekunden })) };
};

test('F44: Hängen aus Training und Test bei 10, 30 und 60 Minuten', () => {
  const trainings = [halten('2026-01-05', 'hang', 500), halten('2026-01-07', 'twist', 5000), halten('2026-01-20', 'klimmzug', 1200)];
  const stand = { termine: [termin('t1', '2026-01-10')], versuche: [versuch('t1', 'hang', 100), versuch('t1', 'hang', 900, { gueltig: false })] };
  assert.deepEqual(alleVon('F44', trainings, stand).map(({ anker, satz }) => [anker, satz]),
    [['t1', 'Alle Hängezeiten zusammen: 10 Minuten an der Stange.'], [trainings[2].id, 'Alle Hängezeiten zusammen: 30 Minuten an der Stange.']]);
});

const testreihe = (werte, bau) => ({
  termine: werte.map((_, stelle) => termin(`t${stelle}`, verschiebe(T0, stelle * 30))),
  versuche: werte.flatMap((wert, stelle) => bau(`t${stelle}`, wert)),
});

test('F45: neuer Bestwert im Seitstütz, die schwächere Seite zählt, Karte ab dem fünften Wert', () => {
  const stand = testreihe([60, 70, 65, 70, 76], (id, wert) =>
    [versuch(id, 'seitstuetz', wert + 10, { seite: 'links' }), versuch(id, 'seitstuetz', wert, { seite: 'rechts' })]);
  assert.deepEqual(alleVon('F45', [eines(T0)], stand).map(({ anker, zeigbar, satz }) => [anker, zeigbar, satz]), [
    ['t1', false, 'Neuer Bestwert im Seitstütz: 70\u00a0s. So lang wie 18 Atemzüge.'], ['t4', true, 'Neuer Bestwert im Seitstütz: 76\u00a0s. So lang wie 19 Atemzüge.'],
  ]);
  const schwerer = { ...stand, versuche: stand.versuche.map((einer) => (einer.terminId === 't4' ? { ...einer, stufe: 2 } : einer)) };
  assert.equal(alleVon('F45', [eines(T0)], schwerer).length, 1, 'andere Stufe, andere Reihe');
});

test('F46: Standweitsprung im Verhältnis zur Körpergröße', () => {
  const stand = testreihe([200, 190, 216], (id, wert) => [versuch(id, 'sprung', wert, { messgroesse: 'weite', einheit: 'cm' }), versuch(id, 'sprung', wert - 5, { messgroesse: 'weite', einheit: 'cm' })]);
  assert.deepEqual(saetzeVon('F46', [eines(T0)], { ...stand, ich: { groesseCm: 180 } }), ['Dein Standweitsprung: 216\u00a0cm, also 1,2-mal deine Körpergröße.']);
  assert.deepEqual(saetzeVon('F46', [eines(T0)], stand), [], 'ohne Körpergröße');
});

test('F47: links und rechts einzeln eingetragen, Unterschied höchstens 2 %', () => {
  const mit = (links, rechts) => {
    const grund = eines(T0, {}, [['ausfall', [links]]]);
    return saetzeVon('F47', [{ ...grund, saetze: grund.saetze.map((satz) => ({ ...satz, seiten: { links, rechts } })) }]);
  };
  assert.deepEqual(mit(50, 49), ['Links und rechts zusammen: 99 × Ausfallschritt, Unterschied nur 1.']);
  assert.deepEqual(mit(30, 30), ['Links und rechts zusammen: 60 × Ausfallschritt, ganz ohne Unterschied.']);
  assert.deepEqual([mit(48, 47), mit(0, 0)], [[], []]);
  assert.deepEqual(saetzeVon('F47', [eines(T0, {}, [['ausfall', [50]]])]), [], 'ohne einzelne Seiten');
});

// Teil 12: Bonus, Wetter, Bild

const jedenTag = (artId, zahl, mehr) => reihe(zahl, (stelle) => bonus(artId, verschiebe(T0, stelle), mehr));

test('F48, F49 und F50: gezählte Bonusaktivitäten', () => {
  assert.deepEqual(stufenVon('F48', [eines(T0)], { bonus: jedenTag('eisbaden', 60) }), [5, 10, 25, 50]);
  assert.equal(saetzeVon('F48', [eines(T0)], { bonus: jedenTag('eisbaden', 5) })[0], 'Eisbad Nummer 5. Kurz und klar gezählt.');
  assert.deepEqual(stufenVon('F49', [eines(T0)], { bonus: jedenTag('schwimmen', 60) }), [5, 10, 25]);
  assert.equal(saetzeVon('F49', [eines(T0)], { bonus: jedenTag('schwimmen', 5) })[0], '5-mal Schwimmen: Deine Bonusliste hat ein Seepferdchen verdient.');
  assert.deepEqual(stufenVon('F50', [eines(T0)], { bonus: jedenTag('schritte', 60) }), [5, 10, 25, 50]);
  assert.equal(saetzeVon('F50', [eines(T0)], { bonus: jedenTag('schritte', 10) })[1], '10 Tage mit 20.000 Schritten: rund 140\u00a0km.');
  const doppelt = [...jedenTag('schritte', 4), bonus('schritte', T0, { id: 'zweiter' })];
  assert.deepEqual(stufenVon('F50', [eines(T0)], { bonus: doppelt }), [], 'derselbe Tag zählt einmal');
});

test('F48 bis F51 fallen weg, wenn die Bonusart gelöscht ist', () => {
  const alle = ['eisbaden', 'schwimmen', 'schritte', 'yoga', 'joggen'];
  const liste = alle.flatMap((artId) => jedenTag(artId, 10));
  const gespeicherteArten = (geloeschte) => geloeschte.map((artId) => ({ id: `bonusart-${artId}`, name: artId, tageslimit: 1, geloescht: true }));
  const fakten = (geloeschte) => [...new Set(berechneTreffer(daten([eines(T0)], { bonus: liste, gespeicherteArten: gespeicherteArten(geloeschte) }))
    .map(({ fakt }) => fakt))].filter((id) => ['F48', 'F49', 'F50', 'F51'].includes(id)).sort();
  assert.deepEqual(fakten([]), ['F48', 'F49', 'F50', 'F51']);
  assert.deepEqual(fakten(['eisbaden']), ['F49', 'F50']);
  assert.deepEqual(fakten(['schwimmen', 'schritte']), ['F48']);
  const umbenannt = [{ id: 'bonusart-schritte', name: '8.000 Schritte', tageslimit: 1 }];
  assert.deepEqual(saetzeVon('F50', [eines(T0)], { bonus: liste, gespeicherteArten: umbenannt }), [], 'andere Schrittzahl');
});

test('F51: alle fünf Bonusarten in 30 Tagen, höchstens einmal im Jahr', () => {
  const arten = ['eisbaden', 'yoga', 'schritte', 'joggen', 'schwimmen'];
  const an = (tage) => arten.map((artId, stelle) => bonus(artId, verschiebe(T0, tage[stelle])));
  assert.deepEqual(saetzeVon('F51', [eines(T0)], { bonus: an([0, 5, 10, 20, 29]) }), ['Alle fünf Bonusarten in einem Monat: Sammlerstück!']);
  assert.equal(alleVon('F51', [eines(T0)], { bonus: an([0, 5, 10, 20, 30]) }).length, 0);
  assert.equal(alleVon('F51', [eines(T0)], { bonus: [...an([0, 1, 2, 3, 4]), ...an([100, 101, 102, 103, 104])] }).length, 1);
  assert.equal(alleVon('F51', [eines(T0)], { bonus: [...an([0, 1, 2, 3, 4]), ...an([370, 371, 372, 373, 374])] }).length, 2);
});

const wetterZu = ({ id, datum, beginn }, mehr) => ({ trainingId: id, datum, stunde: beginn.replace(/:\d\d:\d\d/, ':00:00'), temperatur: 10, breite: 50, ...mehr });

test('F52: neuer kältester Trainingstag, Karte ab dem fünften Wert', () => {
  const trainings = reihe(5, (stelle) => eines(verschiebe(T0, stelle), {}, [['twist', [40]]]));
  const wetter = trainings.map((einer, stelle) => wetterZu(einer, { temperatur: [5, 3, 8, 3, -4.2][stelle] }));
  assert.deepEqual(alleVon('F52', trainings, { wetter }).map(({ zeigbar, satz }) => [zeigbar, satz]), [
    [false, 'Draußen waren 3\u00a0°C, du hast 40 Wiederholungen gemacht.'], [true, 'Draußen waren -4\u00a0°C, du hast 40 Wiederholungen gemacht.'],
  ]);
});

test('F53: 20. bis 22. Dezember mit der Tageslänge, nicht auf der Südhalbkugel', () => {
  const mit = (datum, sekunden) => { const einer = eines(datum); return saetzeVon('F53', [einer], { wetter: [wetterZu(einer, { tageslaengeSekunden: sekunden })] }); };
  assert.deepEqual(mit('2026-12-21', 28500), ['Kürzester Tag, 7,9 Stunden Licht, und du hast trainiert.']);
  assert.deepEqual(['2026-12-19', '2026-12-20', '2026-12-22', '2026-12-23'].map((tag) => mit(tag, 28500).length), [0, 1, 1, 0]);
  assert.deepEqual([mit('2026-12-21', undefined), mit('2026-12-21', 52000)], [[], []]);
});

test('F54: Regen, Schnee und Sonne, einmal', () => {
  const trainings = reihe(5, (stelle) => eines(verschiebe(T0, stelle)));
  const mit = (codes) => alleVon('F54', trainings, { wetter: codes.map((code, stelle) => wetterZu(trainings[stelle], { code })) });
  assert.deepEqual(mit([61, 3, 75, 0, 80]).map(({ datum, satz }) => [datum, satz]),
    [[verschiebe(T0, 3), 'Du hast schon bei Regen, Schnee und Sonne trainiert: Wettertrio komplett.']]);
  assert.deepEqual([mit([61, 3, 75, 2]), mit([45, 71, 1])], [[], []]);
});

test('F55: jede 10. Einheit im Zyklus, der Satz kommt aus dem Design', () => {
  const trainings = [
    ...reihe(21, (stelle) => programm(verschiebe(T0, stelle), stelle)), programm(verschiebe(T0, 21), 3), // schon gemacht
    ...reihe(10, (stelle) => programm(verschiebe(T0, 30 + stelle), stelle, { zyklus: 2 })),
  ];
  assert.deepEqual(alleVon('F55', trainings).map(({ fund, satz }) => [fund, satz]), [
    ['F55-1.10', 'Dein Bild wächst: Heute kam das 10. Teil dazu.'], ['F55-1.20', 'Dein Bild wächst: Heute kam das 20. Teil dazu.'], ['F55-2.10', 'Dein Bild wächst: Heute kam das 10. Teil dazu.'],
  ]);
  assert.equal(saetzeVon('F55', trainings, { texte: winter })[0], 'Dein Winterbild wächst: Heute kam das 10. Teil dazu.');
  assert.equal(alleVon('F55', reihe(12, (stelle) => programm(verschiebe(T0, stelle), stelle, { runde: 2 }))).length, 0, 'Zusatz-Einheiten sind Details, keine Teile');
});

test('F56: Last vom 1. Dezember bis Ende Februar, beim ersten Training im März', () => {
  const tage = ['2026-11-30', '2026-12-01', '2027-02-28', '2027-03-04', '2027-03-06'];
  const trainings = tage.map((tag) => eines(tag, {}, [['klimmzug', [100]]]));
  assert.deepEqual(alleVon('F56', trainings).map(({ datum, satz }) => [datum, satz]), [['2027-03-04', 'Seit dem 1. Dezember hast du 15,2 Tonnen bewegt.']]);
  assert.match(saetzeVon('F56', trainings, { texte: winter })[0], /Winter.*15,2 Tonnen/);
  assert.equal(alleVon('F56', [eines('2027-02-28', {}, [['klimmzug', [100]]]), eines('2027-04-01')]).length, 0);
});

// Teil 13: Jahresrückblick

test('F57 und F58: das Jahr ab dem 31. Dezember, F58 nur auf der Seite', () => {
  const trainings = [
    eines('2026-03-01', { sekunden: 2700 }, [['klimmzug', [75]], ['twist', [25]]]), eines('2026-12-30', { sekunden: 5400 }, [['klimmzug', [100]]]),
    eines('2027-01-02', {}, [['twist', [500]]]),
  ];
  const mit = (heute, mehr) => berechneTreffer(daten(trainings, { heute, ...mehr })).filter(({ fakt }) => ['F57', 'F58'].includes(fakt));
  assert.deepEqual(mit('2026-12-30'), []);
  assert.deepEqual(mit('2026-12-31').map(({ anker, datum, fund, zeigbar, satz }) => [anker, datum, fund, zeigbar, satz]), [
    ['jahr-2026', '2026-12-31', 'F57-2026', true, 'Dein Jahr 2026: 2 Trainings, 13,3 Tonnen, 79 Höhenmeter, 3 Stunden Übungszeit.'],
    ['jahr-2026', '2026-12-31', 'F58-2026', false, 'Deine häufigste Übung des Jahres: „Klimmzug“, 88\u00a0% aller Wiederholungen.'],
  ]);
  assert.equal(mit('2026-12-31', { gewichte: [] })[0].satz, 'Dein Jahr 2026: 2 Trainings, 79 Höhenmeter, 3 Stunden Übungszeit.');
});

test('Der Jahresrückblick kommt vom 31. Dezember bis Ende Januar als Karte, ältere Jahre stehen still in der Sammlung', () => {
  assert.deepEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-31', '2027-02-01'].map(jahrFuerRueckblick), [undefined, '2026', '2026', '2026', undefined]);
});

// „Fertig, wenn“ aus dem Auftrag: Jeder der 58 Fun Facts wurde mindestens einmal ausgelöst.
test('Alle 58 Fun Facts werden ausgelöst', () => {
  const viele = (tag, stelle) => programm(tag, stelle, {
    methode: 'intervallsatz', sekunden: 7200, uhr: ['06:00', '12:00', '18:00'][Math.floor(stelle / 7) % 3],
  }, [['liegestuetz', [60]], ['klimmzug', [120]], ['kniebeuge', [stelle < 30 ? 50 : 170]], [`v${stelle % 60}`, [5]]]);
  const taeglich = reihe(1160, (stelle) => viele(verschiebe('2025-12-01', stelle), stelle));
  const stufen = eines('2029-03-01', { methode: 'stufenintervall' }, reihe(1, () => ['klimmzug', [1, 2, 3, 2, 1]]));
  const seiten = eines('2029-03-03', {}, [['ausfall', [30]]]);
  const rueckkehr = eines('2029-04-20', {}, [['liegestuetz-erhoeht', [20]], ['klimmzug', [900]], ['kniebeuge', [900]]]);
  const frueh = eines('2029-04-21', { uhr: '05:10' });
  const trainings = [...taeglich, stufen, { ...seiten, saetze: seiten.saetze.map((satz) => ({ ...satz, seiten: { links: 30, rechts: 30 } })) }, rueckkehr, frueh,
    halten('2029-04-22', 'hang', 700)];
  const wetter = taeglich.map((einer, stelle) => wetterZu(einer, { temperatur: 10 - stelle / 100, code: [0, 63, 73][stelle % 3], tageslaengeSekunden: 28800 }));
  const tests = testreihe([50, 60], (id, wert) => [
    versuch(id, 'seitstuetz', wert, { seite: 'links' }), versuch(id, 'seitstuetz', wert, { seite: 'rechts' }), versuch(id, 'sprung', wert + 100, { messgroesse: 'weite', einheit: 'cm' }),
  ]);
  const gross = daten(trainings, {
    ...tests, ich: { groesseCm: 180 }, wetter, heute: '2029-04-22', zyklen: [{ id: 'zyklus-1', nummer: 1, ende: '2029-04-22' }],
    levelups: [{ trainingId: frueh.id, alteVarianteId: 'liegestuetz', neueVarianteId: 'liegestuetz-erhoeht' }],
    bonus: ['eisbaden', 'yoga', 'schritte', 'joggen', 'schwimmen'].flatMap((artId) => jedenTag(artId, 5)),
  });
  // Genaue Treffer und Führungswechsel brauchen eigene, kleine Beispiele.
  const kleine = [
    [eines(T0, {}, [['klimmzug', [111]]])], // Schnapszahl
    [eines(T0, {}, [['twist', [1001]]])], // Spiegelzahl und Primzahl-Umfeld
    [eines(T0, {}, [['twist', [101]]])], // Primzahl
    [eines(T0, {}, [['twist', [100]]])], // Quadratzahl
    [eines(T0, {}, [['twist', [110]]]), eines('2026-01-07', {}, [['klimmzug', [120]]])], // überholt
  ].map((einige) => daten(einige));
  const ausgeloest = new Set([gross, ...kleine].flatMap(berechneTreffer).map(({ fakt }) => fakt));
  assert.deepEqual(FAKTEN.map(({ id }) => id).filter((id) => !ausgeloest.has(id)), []);
  assert.equal(ausgeloest.size, 58);
});
