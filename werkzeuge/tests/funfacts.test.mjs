// Prüft die Fun Facts F1 bis F24 (Auftrag, Anhang 3, Teil 4 und 6 bis 8).
import test from 'node:test';
import assert from 'node:assert/strict';
import { zaehlerstufe } from '../../app/fundhilfen.js';
import { berechneTreffer, FAKTEN } from '../../app/funfacts.js';
import { daten, katalog, training, verschiebe } from './fundhelfer.mjs';

const T0 = '2026-01-05'; // ein Montag
const alleVon = (id, trainings, mehr) => berechneTreffer(daten(trainings, mehr)).filter(({ fakt }) => fakt === id);
const satzVon = (id, trainings, mehr) => alleVon(id, trainings, mehr).at(-1)?.satz;
const einmal = (uebung, zahl) => [training(T0, [[uebung, [zahl]]])];

// Ab wie vielen Wiederholungen in einem einzigen Training kommt der Fun Fact?
const pruefeGrenze = (id, uebung, zahl) => {
  assert.equal(alleVon(id, einmal(uebung, zahl - 1)).length, 0, `${id} zu früh`);
  assert.equal(alleVon(id, einmal(uebung, zahl)).length, 1, `${id} fehlt bei ${zahl}`);
};

test('F1 bis F58 sind da, jede Nummer einmal', () => {
  assert.deepEqual(FAKTEN.map(({ id }) => id), Array.from({ length: 58 }, (_, stelle) => `F${stelle + 1}`));
});

test('F1: Eiffelturm ab 734 Klimmzügen, nur ein einziges Mal', () => {
  pruefeGrenze('F1', 'klimmzug', 734);
  assert.equal(alleVon('F1', [training(T0, [['klimmzug', [734]]]), training('2026-01-07', [['klimmzug', [734]]])]).length, 1);
  assert.equal(satzVon('F1', einmal('klimmzug', 734)), 'Du hast den Eiffelturm in Klimmzügen erklommen.');
});

test('F2: Kölner Dom ab 350 Klimmzügen, dann bei 2, 5, 10 und 25', () => {
  pruefeGrenze('F2', 'klimmzug', 350);
  assert.equal(satzVon('F2', einmal('klimmzug', 350)), 'Mit deinen Klimmzügen warst du jetzt einmal oben auf dem Kölner Dom.');
  const viele = Array.from({ length: 30 }, (_, stelle) => training(verschiebe(T0, stelle), [['klimmzug', [350]]]));
  assert.deepEqual(alleVon('F2', viele).map(({ stufe }) => stufe), [1, 2, 5, 10, 25]);
  assert.match(satzVon('F2', viele), /jetzt 25-mal oben/);
});

test('F3 und F4: Zugspitze ab 7.405 Kniebeugen, Seilbahn ab 1.945 m', () => {
  const stufen = (zahl) => alleVon('F3', einmal('kniebeuge', zahl)).map(({ stufe }) => stufe);
  assert.deepEqual([stufen(7404), stufen(7405)], [[75], [100]]);
  assert.equal(satzVon('F3', einmal('kniebeuge', 7405)), 'Alle Übungen zusammen haben dich 2.962\u00a0m hochgehoben: 100\u00a0% der Zugspitze.');
  pruefeGrenze('F4', 'kniebeuge', 4863);
});

test('F5: Mount Everest ab 8.848,86 m', () => pruefeGrenze('F5', 'kniebeuge', 22123));

test('F6 und F14: am Jahrestag des ersten Trainings oder beim nächsten Training danach, danach erst wieder im Jahr darauf', () => {
  const tage = ['2025-03-10', '2026-03-09', '2026-03-12', '2026-03-14', '2027-03-10'];
  const trainings = tage.map((tag) => training(tag, [['klimmzug', [100]]]));
  assert.deepEqual(alleVon('F6', trainings).map(({ datum }) => datum), ['2026-03-12', '2027-03-10']);
  assert.deepEqual(alleVon('F14', trainings).map(({ datum }) => datum), ['2026-03-12', '2027-03-10']);
  assert.equal(alleVon('F6', trainings)[0].satz, 'Bis zum Weltraum fehlen dir noch 99,9\u00a0km. Du bist schon bei 0,1\u00a0%.');
  assert.match(alleVon('F14', trainings)[0].satz, /^Vom Stahl des Eiffelturms hast du 0,3\u00a0% bewegt\.$/);
});

test('Der Jahrestag eines Starts am 29. Februar kommt in anderen Jahren am 1. März', () => {
  const trainings = ['2028-02-29', '2029-02-28', '2029-03-01', '2032-02-29'].map((tag) => training(tag, [['klimmzug', [100]]]));
  assert.deepEqual(alleVon('F6', trainings).map(({ datum }) => datum), ['2029-03-01', '2032-02-29']);
});

test('F7: höchster Tag, erst ab dem fünften Tag zum Zeigen, zwei Trainings am selben Tag zählen zusammen', () => {
  const zahlen = [10, 20, 15, 12];
  const trainings = zahlen.map((zahl, stelle) => training(verschiebe(T0, stelle), [['klimmzug', [zahl]]]));
  assert.deepEqual(alleVon('F7', trainings).map(({ datum, zeigbar }) => [datum, zeigbar]), [['2026-01-06', false]]);
  const doppelt = ['08:00', '18:00'].map((uhr) => training('2026-01-10', [['klimmzug', [15]]], { uhr, id: uhr }));
  const [, neuer] = alleVon('F7', [...trainings, ...doppelt]);
  assert.deepEqual([neuer.anker, neuer.zeigbar, neuer.satz], ['18:00', true, 'Heute ging es für dich 14\u00a0m nach oben: etwa 4 Stockwerke.']);
});

test('F8: Treppen im Eiffelturm, 1.665 Stufen zu je 17 cm', () => {
  pruefeGrenze('F8', 'klimmzug', 629);
  assert.equal(satzVon('F8', einmal('klimmzug', 1573)), 'Deine Höhenmeter entsprechen 2,5-mal der Treppe im Eiffelturm.');
});

test('F9: ein Elefant ab 118 Liegestützen, 40 ab 4.688', () => {
  const stufen = (zahl) => alleVon('F9', einmal('liegestuetz', zahl)).map(({ stufe }) => stufe);
  assert.deepEqual([stufen(117), stufen(118), stufen(4687), stufen(4688)], [[], [1], [25], [40]]);
  assert.equal(satzVon('F9', einmal('liegestuetz', 118)), 'Du hast insgesamt einen Elefanten bewegt.');
  assert.equal(satzVon('F9', einmal('liegestuetz', 4688)), 'Du hast insgesamt 40 Elefanten bewegt.');
});

test('F10: ein Auto ab 30 Liegestützen an einem Tag', () => {
  pruefeGrenze('F10', 'liegestuetz', 30);
  assert.equal(alleVon('F10', [training(T0, [['liegestuetz', [20]]]), training('2026-01-06', [['liegestuetz', [20]]])]).length, 0);
  assert.equal(alleVon('F10', ['08:00', '18:00'].map((uhr) => training(T0, [['liegestuetz', [20]]], { uhr, id: uhr }))).length, 1);
});

test('F11 und F13: Blauwal ab 180 t, ICE ab 670 t', () => {
  pruefeGrenze('F11', 'liegestuetz', 3516);
  pruefeGrenze('F13', 'liegestuetz', 13086);
});

test('F12: Petersglocke ab 338 Kniebeugen', () => {
  pruefeGrenze('F12', 'kniebeuge', 338);
  assert.equal(satzVon('F12', einmal('kniebeuge', 338)), 'Die Petersglocke des Kölner Doms hast du jetzt einmal bewegt.');
});

test('F15: Wochenrekord von Montag bis Sonntag, erst ab der fünften Woche zum Zeigen', () => {
  const trainings = [100, 90, 80, 70, 60].map((zahl, stelle) => training(verschiebe(T0, 7 * stelle), [['liegestuetz', [zahl]]]));
  const sonntag = training(verschiebe(T0, 34), [['liegestuetz', [41]]]);
  assert.equal(alleVon('F15', trainings).length, 0);
  const [rekord] = alleVon('F15', [...trainings, sonntag]);
  assert.deepEqual([rekord.zeigbar, rekord.satz], [true, 'Diese Woche waren es 5,2 Tonnen: dein neuer Wochenrekord.']);
  assert.equal(alleVon('F15', [...trainings, training(verschiebe(T0, 35), [['liegestuetz', [41]]])]).length, 0, 'Montag gehört zur nächsten Woche');
});

test('F16: Die Tonne wird auch dann gezählt, wenn nur eine Rundung fehlt', () => {
  const hoch = { ...katalog, varianteVon: (id) => { const variante = katalog.varianteVon(id); return id === 'liegestuetz' ? { ...variante, griffe: 'hohe Griffe' } : variante; } };
  const eines = training(T0, [['liegestuetz', [4]], ['kniebeuge', [13]]]);
  assert.equal(satzVon('F16', [eines], { katalog: hoch, gewichte: [{ datum: '2000-01-01', kg: 71.5 }] }), 'Deine 1. Tonne ist voll, geschafft mit „Kniebeuge“.');
});

test('F16: Die Übung, bei der die Tonne voll wird, nach Platz und Satz und nicht nach Uhrzeit', () => {
  const eines = training(T0, [['liegestuetz', [10]], ['klimmzug', [6]], ['kniebeuge', [10]]]);
  eines.saetze.reverse();
  assert.equal(satzVon('F16', [eines]), 'Deine 1. Tonne ist voll, geschafft mit „Kniebeuge“.');
  assert.equal(satzVon('F16', [training(T0, [['liegestuetz', [10]], ['klimmzug', [7]], ['kniebeuge', [10]]])]), 'Deine 1. Tonne ist voll, geschafft mit „Klimmzug“.');
});

test('F17: 100, 500, 1.000, 5.000, 10.000, dann alle 10.000', () => {
  const stufe = (zahl) => alleVon('F17', einmal('twist', zahl))[0]?.stufe;
  assert.deepEqual([99, 100, 499, 500, 1000, 5000, 9999, 10000, 19999, 20000, 35000].map(stufe),
    [undefined, 100, 100, 500, 1000, 5000, 5000, 10000, 10000, 20000, 30000]);
  assert.equal(satzVon('F17', einmal('twist', 1001)), 'Wiederholung Nummer 1.000 ist geschafft.');
});

const pyramide = (bis) => [...Array.from({ length: bis }, (_, stelle) => stelle + 1), ...Array.from({ length: bis - 1 }, (_, stelle) => bis - 1 - stelle)];
const stufen = (tag, uebung, zahlen) => training(tag, [[uebung, zahlen]], { methode: 'stufenintervall' });

test('F18: 1 bis 8 und zurück sind 64, nur bei der genauen Pyramide und nur bei einer neuen höchsten Stufe', () => {
  assert.equal(satzVon('F18', [stufen(T0, 'liegestuetz', pyramide(8))]), 'Stufe 8 rauf und runter sind genau 8² Wiederholungen. Heute: 64.');
  assert.equal(satzVon('F18', [stufen(T0, 'ausfall', pyramide(8))]).slice(-3), '64.', 'Zahl je Seite');
  assert.equal(alleVon('F18', [stufen(T0, 'liegestuetz', [...pyramide(8), 1])]).length, 0);
  assert.equal(alleVon('F18', [stufen(T0, 'liegestuetz', pyramide(8).slice(0, -1))]).length, 0);
  const mehrere = [5, 5, 4, 3, 6].map((bis, stelle) => stufen(verschiebe(T0, stelle), 'liegestuetz', pyramide(bis)));
  assert.deepEqual(alleVon('F18', mehrere).map(({ zeigbar }) => zeigbar), [false, true]);
});

test('F19: Aufstieg 1 bis 10 sind 55, ohne Lücke ab 1', () => {
  assert.equal(satzVon('F19', [stufen(T0, 'liegestuetz', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 9])]), 'Dein Aufstieg war eine Dreieckszahl: 1 bis 10 sind 55.');
  assert.equal(alleVon('F19', [stufen(T0, 'liegestuetz', [2, 3, 4, 5])]).length, 0);
  assert.match(satzVon('F19', [stufen(T0, 'liegestuetz', [1, 2, 3, 5, 6])]), /1 bis 3 sind 6\.$/);
});

test('F20: Primzahl ab 101 aus allen Wiederholungen einer Übung', () => {
  assert.equal(satzVon('F20', einmal('twist', 101)), '101 × Twist: eine Primzahl, nur durch 1 und sich selbst teilbar.');
  for (const zahl of [97, 102, 121, 169]) assert.equal(alleVon('F20', einmal('twist', zahl)).length, 0, zahl);
});

test('F21: Schnapszahl nur beim genauen Treffer', () => {
  assert.equal(satzVon('F21', einmal('klimmzug', 222)), 'Schnapszahl! Genau 222 Klimmzüge insgesamt.');
  for (const zahl of [99, 110, 112, 1112]) assert.equal(alleVon('F21', einmal('klimmzug', zahl)).length, 0, zahl);
  assert.equal(alleVon('F21', einmal('klimmzug', 1111)).length, 1);
  assert.equal(alleVon('F21', [...einmal('klimmzug', 222), training('2026-01-07', [['twist', [5]]])]).length, 1, 'ohne neue Klimmzüge nicht noch einmal');
});

test('F22: vorwärts wie rückwärts ab 1.001', () => {
  assert.equal(satzVon('F22', einmal('twist', 1221)), 'Deine Gesamtzahl liest sich vorwärts wie rückwärts: 1.221.');
  for (const zahl of [999, 1000, 1231]) assert.equal(alleVon('F22', einmal('twist', zahl)).length, 0, zahl);
});

test('F23: Quadratzahl, nur für die Sammlung', () => {
  const [treffer] = alleVon('F23', einmal('twist', 144));
  assert.deepEqual([treffer.satz, treffer.zeigbar], ['Heute hast du die Quadratzahl 12² voll.', false]);
});

test('F24: Führungswechsel auf Platz 1 bis 3, beide ab 100', () => {
  const erstes = training(T0, [['liegestuetz', [120]], ['klimmzug', [110]], ['kniebeuge', [90]]]);
  const danach = (...uebungen) => alleVon('F24', [erstes, training('2026-01-07', uebungen)]).map(({ satz }) => satz);
  assert.deepEqual(danach(['klimmzug', [11]]), ['„Klimmzug“ hat „Liegestütz“ überholt: 121 zu 120.']);
  assert.deepEqual(danach(['klimmzug', [10]]), [], 'Gleichstand ist noch kein Überholen');
  assert.deepEqual(danach(['kniebeuge', [21]]), ['„Kniebeuge“ hat „Klimmzug“ überholt: 111 zu 110.']);
  assert.deepEqual(danach(['kniebeuge', [40]]), ['„Kniebeuge“ hat „Liegestütz“ überholt: 130 zu 120.']);
});

test('Ohne Körpergewicht gibt es keine Last-Fakten, die Höhe zählt trotzdem', () => {
  const fakten = new Set(berechneTreffer(daten(einmal('klimmzug', 5000), { gewichte: [] })).map(({ fakt }) => fakt));
  for (const id of ['F9', 'F10', 'F11', 'F12', 'F13', 'F16']) assert.equal(fakten.has(id), false, id);
  assert.equal(fakten.has('F1'), true);
});

test('Zirkel zählen mit, einseitige Übungen zählen beide Seiten, Halteübungen gar nicht', () => {
  const zahl = (eines) => alleVon('F17', [eines]).length;
  assert.equal(zahl(training(T0, [['ausfall', [50]]])), 1);
  assert.equal(zahl(training(T0, [['ausfall', [50]]], { methode: 'zirkel' })), 0);
  assert.equal(zahl(training(T0, [['twist', [100]]], { methode: 'zirkel' })), 1);
  const halten = training(T0, [['twist', [100]]]);
  halten.saetze = halten.saetze.map(({ wiederholungen, ...satz }) => ({ ...satz, sekunden: wiederholungen }));
  assert.equal(zahl(halten), 0);
});

test('Was ein Training erreicht hat, hängt nie von späteren Trainings ab', () => {
  const trainings = Array.from({ length: 40 }, (_, stelle) => training(verschiebe(T0, 9 * stelle), [['klimmzug', [20 + (stelle % 7)]], ['liegestuetz', [30 + stelle]]]));
  const ganz = berechneTreffer(daten(trainings));
  for (const bis of [1, 5, 17, 39]) assert.deepEqual(berechneTreffer(daten(trainings.slice(0, bis))), ganz.filter(({ anker }) => trainings.slice(0, bis).some(({ id }) => id === anker)));
});

test('Zähler ohne eigene Stufen: 1, 2,5, 5, 10 und die Zehnfachen davon', () => {
  assert.deepEqual([0.9, 1, 2.4, 2.5, 7, 10, 24, 25, 99, 100, 260].map(zaehlerstufe), [undefined, 1, 1, 2.5, 5, 10, 10, 25, 50, 100, 250]);
});
