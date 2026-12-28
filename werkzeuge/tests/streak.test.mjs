// Prüft Wochenwertung, Streak und Superwoche (Konzept, Kapitel 6 und Annahmen 1 bis 7).
import test from 'node:test';
import assert from 'node:assert/strict';
import { bewerteWochen, ueberTageslimit, zaehltVoll } from '../../app/streak.js';
import { verschiebeTag } from '../../app/kalender.js';
import { baueWochen, bonus, frei, KETTE, EINZELFAELLE, kurz, normal, rechneEinzelfaelle, rechneKette, zeitraum } from './beispielwochen.mjs';

const [MO, DI, MI, DO, FR, SA, SO] = [0, 1, 2, 3, 4, 5, 6];
const START = '2026-08-03'; // ein Montag
const tag = (woche, wochentag = MO) => verschiebeTag(START, woche * 7 + wochentag);
const GUT = [normal(MO), normal(DO)];

// Bewertet die Wochen am Montag danach, also wenn alle vorbei sind.
const bewerte = (wochen, heute = tag(wochen.length)) => bewerteWochen(baueWochen(START, wochen), heute);
const ergebnisse = (bewertung) => bewertung.wochen.map(({ ergebnis }) => ergebnis);
const streaks = (bewertung) => bewertung.wochen.map(({ streak }) => streak);

// Kapitel 6.7, wörtlich

test('das Konzept nennt 13 Beispielwochen und 6 Einzelfälle', () => {
  assert.equal(KETTE.length, 13);
  assert.equal(EINZELFAELLE.length, 6);
});

for (const { name, text, erwartet, berechnet } of rechneKette()) {
  test(`${name}: ${text} → ${erwartet.ergebnis}, Streak ${erwartet.streak}`, () => assert.deepEqual(berechnet, erwartet));
}

for (const { name, text, erwartet, berechnet } of rechneEinzelfaelle()) {
  test(`${name}: ${text} → ${erwartet.ergebnis}`, () => assert.deepEqual(berechnet, erwartet));
}

test('nach dem ganzen Beispiel ist der Rekord 8, mit 4 Superwochen', () => {
  const { streak, rekord, superwochen } = bewerteWochen(
    baueWochen(START, KETTE.map(({ bausteine }) => bausteine)), tag(KETTE.length));
  assert.deepEqual({ streak, rekord, superwochen }, { streak: 1, rekord: 8, superwochen: 4 });
});

// Laufende Woche

test('die laufende Woche reißt noch nicht, auch nicht am Sonntag', () => {
  const bewertung = bewerte([GUT, [normal(MO)]], tag(1, SO));
  assert.deepEqual(ergebnisse(bewertung), ['geschafft', 'offen']);
  assert.equal(bewertung.streak, 1);
});

test('am Montag danach ist dieselbe Woche gerissen', () => {
  const bewertung = bewerte([GUT, [normal(MO)]], tag(2, MO));
  assert.deepEqual(ergebnisse(bewertung), ['geschafft', 'gerissen', 'offen']);
  assert.equal(bewertung.streak, 0);
  assert.equal(bewertung.rekord, 1);
});

test('der Streak steigt sofort mit dem zweiten Training', () => {
  assert.equal(bewerte([GUT, [normal(MO)]], tag(1, DI)).streak, 1);
  assert.equal(bewerte([GUT, [normal(MO), normal(DI)]], tag(1, DI)).streak, 2);
});

test('weitere Trainings in derselben Woche erhöhen den Streak nicht noch einmal', () => {
  assert.equal(bewerte([[normal(MO), normal(DI), normal(MI)]], tag(0, MI)).streak, 1);
});

test('die laufende Woche wird sofort golden', () => {
  const bewertung = bewerte([[normal(MO), normal(DI), normal(MI), normal(DO)]], tag(0, DO));
  assert.equal(bewertung.wochen[0].superwoche, true);
  assert.equal(bewertung.superwochen, 1);
});

test('in der Rückkehrwoche steigt der Streak sofort mit dem ersten Training', () => {
  const wochen = [GUT, [zeitraum('krankheit', MO, SO)], [kurz(DI)]];
  assert.equal(bewerte(wochen, tag(2, DI)).streak, 2);
});

test('die laufende Woche ist mit einem Krankheitstag eingefroren, bis genug trainiert ist', () => {
  assert.deepEqual(ergebnisse(bewerte([GUT, [zeitraum('krankheit', DI, DI)]], tag(1, FR))), ['geschafft', 'eingefroren']);
  assert.deepEqual(ergebnisse(bewerte([GUT, [zeitraum('krankheit', DI, DI), ...GUT]], tag(1, FR))), ['geschafft', 'geschafft']);
});

// Anfang

test('ohne Einträge gibt es nur die laufende Woche und keinen Streak', () => {
  const bewertung = bewerte([], tag(0, MI));
  assert.deepEqual(ergebnisse(bewertung), ['offen']);
  assert.deepEqual([bewertung.streak, bewertung.rekord, bewertung.superwochen], [0, 0, 0]);
});

test('Wochen vor dem ersten Eintrag zählen nicht als gerissen', () => {
  const bewertung = bewerte([[], [], GUT]);
  assert.deepEqual(bewertung.wochen.map(({ montag }) => montag), [tag(2), tag(3)]);
  assert.deepEqual(ergebnisse(bewertung), ['geschafft', 'offen']);
});

test('ein Urlaub vor dem ersten Training macht daraus keine gerissenen Wochen', () => {
  const bewertung = bewerte([[zeitraum('urlaub', MO, 13)], [], GUT]);
  assert.deepEqual(ergebnisse(bewertung), ['geschafft', 'offen']);
});

test('eine gerissene Woche merkt sich, wie hoch der Streak davor war', () => {
  const { wochen } = bewerte([GUT, GUT, [], []]);
  assert.deepEqual(wochen.map(({ vorher, streak }) => [vorher, streak]), [[0, 1], [1, 2], [2, 0], [0, 0], [0, 0]]);
});

// Wochen ohne Einträge, Jahreswechsel, Änderungen

test('eine Woche ganz ohne Einträge reißt den Streak', () => {
  const bewertung = bewerte([GUT, GUT, [], GUT]);
  assert.deepEqual(streaks(bewertung), [1, 2, 0, 1, 1]);
});

test('der Streak läuft über den Jahreswechsel', () => {
  const daten = {
    trainings: ['2026-12-22', '2026-12-23', '2026-12-28', '2027-01-02', '2027-01-04', '2027-01-10']
      .map((datum) => ({ id: datum, art: 'programm', datum })),
    bonus: [], zeitraeume: [],
  };
  const { wochen, streak } = bewerteWochen(daten, '2027-01-11');
  assert.deepEqual(wochen.map(({ montag }) => montag), ['2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11']);
  assert.equal(streak, 3);
});

test('ein gelöschtes Training zählt nicht mehr, der Streak rechnet sich neu', () => {
  const daten = baueWochen(START, [GUT, GUT, GUT]);
  assert.equal(bewerteWochen(daten, tag(3)).streak, 3);
  const [weg, ...rest] = daten.trainings.toReversed();
  assert.ok(weg);
  assert.equal(bewerteWochen({ ...daten, trainings: rest }, tag(3)).streak, 0);
});

test('ein nachgetragenes Training flickt den Streak', () => {
  assert.equal(bewerte([GUT, [normal(MO)], GUT]).streak, 1);
  assert.equal(bewerte([GUT, [normal(MO), normal(SO)], GUT]).streak, 3);
});

test('die Reihenfolge der Einträge ist egal', () => {
  const daten = baueWochen(START, KETTE.map(({ bausteine }) => bausteine));
  const umgekehrt = Object.fromEntries(Object.entries(daten).map(([bereich, eintraege]) => [bereich, eintraege.toReversed()]));
  assert.deepEqual(bewerteWochen(umgekehrt, tag(13)), bewerteWochen(daten, tag(13)));
});

test('ein Eintrag mit Datum in einer späteren Woche ändert den Streak noch nicht', () => {
  assert.equal(bewerte([GUT, GUT], tag(0, FR)).streak, 1);
});

// Was als Training zählt

test('freie Einheiten zählen als normales Training', () => {
  assert.equal(bewerte([[frei(MO), frei(DI)]]).streak, 1);
  assert.equal(bewerte([[frei(MO), frei(DI), frei(MI), normal(DO)]]).superwochen, 1);
});

test('ein Training aus Schritt 5 ohne Angabe der Art zählt als normales Training', () => {
  const daten = { trainings: [{ id: 'a', datum: tag(0) }, { id: 'b', datum: tag(0, DO) }], bonus: [], zeitraeume: [] };
  assert.equal(bewerteWochen(daten, tag(1)).streak, 1);
});

test('zwei Trainings am selben Tag zählen beide', () => {
  assert.equal(bewerte([[normal(MO), normal(MO)]]).streak, 1);
});

test('Kurztrainings im Alltag retten den Streak nie', () => {
  assert.deepEqual(ergebnisse(bewerte([GUT, [kurz(MO), kurz(DI), kurz(MI), kurz(DO)]])), ['geschafft', 'gerissen', 'offen']);
});

test('Kurztrainings im Alltag zählen höchstens einmal pro Tag als Bonus', () => {
  const drei = [normal(MO), normal(MI), normal(FR)];
  assert.equal(bewerte([[...drei, kurz(DI), kurz(DI)]]).superwochen, 0);
  assert.equal(bewerte([[...drei, kurz(DI), kurz(DO)]]).superwochen, 1);
});

test('nur Kurztrainings an Urlaubstagen zählen voll, nicht die ganze Woche', () => {
  const urlaubBisMittwoch = zeitraum('urlaub', MO, MI);
  assert.equal(bewerte([[urlaubBisMittwoch, kurz(DI), kurz(MI)]]).streak, 1);
  assert.equal(bewerte([[urlaubBisMittwoch, kurz(DI), kurz(DO)]]).streak, 0);
});

test('ein Kurztraining sagt für sich, ob es voll zählt', () => {
  const { trainings: [imUrlaub, danach], zeitraeume } = baueWochen(START, [[zeitraum('urlaub', MO, MI), kurz(DI), kurz(DO)]]);
  assert.equal(zaehltVoll(imUrlaub, zeitraeume), true);
  assert.equal(zaehltVoll(danach, zeitraeume), false);
  assert.equal(zaehltVoll({ art: 'programm', datum: tag(0, DO) }, zeitraeume), true);
});

test('mehr Bonus ersetzt höchstens ein Training', () => {
  const acht = [DI, DO, SA, SO].flatMap((wochentag) => [bonus('a', wochentag), bonus('b', wochentag)]);
  assert.equal(bewerte([[...GUT, ...acht]]).superwochen, 0);
});

test('das Tageslimit gilt für jede Art und jeden Tag einzeln', () => {
  const drei = [normal(MO), normal(MI), normal(FR)];
  assert.equal(bewerte([[...drei, bonus('a', SA), bonus('a', SO)]]).superwochen, 1);
  assert.equal(bewerte([[...drei, bonus('a', SA), bonus('b', SA)]]).superwochen, 1);
});

test('was über dem Tageslimit liegt, ist einzeln erkennbar: die zuletzt eingetragenen', () => {
  const { bonus: eintraege } = baueWochen(START, [[bonus('a', MO, 2), bonus('a', MO, 2), bonus('a', MO, 2), bonus('b', MO), bonus('a', DI, 2)]]);
  assert.deepEqual([...ueberTageslimit(eintraege.toReversed())], [eintraege[2].id]);
});

test('ein Eintrag ohne Tageslimit hat das Limit 1', () => {
  const ohne = ['x', 'y'].map((id) => ({ id, artId: 'a', datum: tag(0), erstellt: id }));
  assert.deepEqual([...ueberTageslimit(ohne)], ['y']);
});

// Krankheit

test('rückwirkend eingetragene Krankheit holt einen gerissenen Streak zurück', () => {
  assert.deepEqual(streaks(bewerte([GUT, GUT, [], GUT])), [1, 2, 0, 1, 1]);
  assert.deepEqual(streaks(bewerte([GUT, GUT, [zeitraum('krankheit', FR, FR)], GUT])), [1, 2, 2, 3, 3]);
});

test('Krankheit mit offenem Ende friert jede Woche bis heute ein', () => {
  const bewertung = bewerte([GUT, [zeitraum('krankheit', MI)], [], []], tag(3, DO));
  assert.deepEqual(ergebnisse(bewertung), ['geschafft', 'eingefroren', 'eingefroren', 'eingefroren']);
  assert.equal(bewertung.streak, 1);
});

test('solange die Krankheit weitergeht, gibt es keine Rückkehrwoche', () => {
  const bewertung = bewerte([GUT, [zeitraum('krankheit', MI)], [kurz(DI)]], tag(2, SO));
  assert.deepEqual(ergebnisse(bewertung), ['geschafft', 'eingefroren', 'eingefroren']);
  assert.equal(bewertung.wochen[2].rueckkehr, false);
});

test('zwei lückenlos aufeinanderfolgende Einträge sind eine Krankheit', () => {
  const bewertung = bewerte([GUT, [zeitraum('krankheit', MO, SO)], [zeitraum('krankheit', MO, MI), kurz(FR)], [kurz(MO)]]);
  assert.deepEqual(bewertung.wochen.map(({ rueckkehr }) => rueckkehr), [false, false, false, true, false]);
  assert.deepEqual(streaks(bewertung), [1, 1, 1, 2, 2]);
});

test('die Rückkehrwoche richtet sich nach dem letzten Krankheitstag, auch bei zwei Krankheiten in einer Woche', () => {
  const zweimal = [zeitraum('krankheit', MO, DI), zeitraum('krankheit', FR, 9)]; // die zweite bis Mittwoch der Folgewoche
  assert.deepEqual(bewerte([GUT, zweimal, [], []]).wochen.map(({ rueckkehr }) => rueckkehr), [false, false, false, true, false]);
});

test('wird man in der Rückkehrwoche wieder krank, reicht trotzdem ein Training', () => {
  const krank = [zeitraum('krankheit', MO, MI)];
  assert.deepEqual(streaks(bewerte([GUT, krank, [kurz(DI), zeitraum('krankheit', DO, DO)]])), [1, 1, 2, 2]);
  assert.deepEqual(ergebnisse(bewerte([GUT, krank, [zeitraum('krankheit', DO, DO)]])), ['geschafft', 'eingefroren', 'eingefroren', 'offen']);
});

test('in der Rückkehrwoche ist das Ziel 1 Training, sonst 2', () => {
  const { wochen } = bewerte([GUT, [zeitraum('krankheit', MO, SO)], [kurz(DI)]]);
  assert.deepEqual(wochen.map(({ ziel, fuerStreak }) => [fuerStreak, ziel]), [[2, 2], [0, 2], [1, 1], [0, 2]]);
});

test('ein Kurztraining in der Rückkehrwoche zählt für die Superwoche als Bonus', () => {
  const krank = [zeitraum('krankheit', MO, SO)];
  const drei = [normal(MO), normal(MI), normal(FR)];
  assert.equal(bewerte([krank, [...drei, kurz(DI)]]).superwochen, 0);
  assert.equal(bewerte([krank, [...drei, kurz(DI), bonus('a', SA)]]).superwochen, 1);
});

// Krankheit und Urlaub

test('Krankheit geht vor Urlaub: Der Streak friert ein, statt zu reißen', () => {
  const urlaub = zeitraum('urlaub', MO, SO);
  assert.deepEqual(ergebnisse(bewerte([GUT, [urlaub, kurz(MO)]])), ['geschafft', 'gerissen', 'offen']);
  assert.deepEqual(ergebnisse(bewerte([GUT, [urlaub, kurz(MO), zeitraum('krankheit', MI, FR)]])), ['geschafft', 'eingefroren', 'offen']);
});

test('ein Tag mit Krankheit und Urlaub ist ein Krankheitstag, kein Urlaubstag', () => {
  const beides = [zeitraum('urlaub', MO, SO), zeitraum('krankheit', MI, MI)];
  assert.deepEqual(ergebnisse(bewerte([GUT, [...beides, kurz(MI), kurz(FR)]])), ['geschafft', 'eingefroren', 'offen']);
  assert.deepEqual(ergebnisse(bewerte([GUT, [...beides, kurz(MO), kurz(FR)]])), ['geschafft', 'geschafft', 'offen']);
});

test('eine Rückkehrwoche im Urlaub braucht nur ein Kurztraining', () => {
  assert.deepEqual(streaks(bewerte([GUT, [zeitraum('krankheit', MO, SO)], [zeitraum('urlaub', MO, SO), kurz(DO)]])), [1, 1, 2, 2]);
});

// Zykluspause

test('schaffst du in der Zykluspause 2 Trainings, wächst der Streak trotzdem', () => {
  assert.equal(bewerte([GUT, [zeitraum('zykluspause', MO, SO), ...GUT]]).streak, 2);
});

test('die Zykluspause schützt höchstens 14 Tage', () => {
  const lange = [zeitraum('zykluspause', MO)];
  assert.deepEqual(ergebnisse(bewerte([GUT, lange, [], []])), ['geschafft', 'eingefroren', 'eingefroren', 'gerissen', 'offen']);
});

test('nach der Zykluspause gibt es keine Rückkehrwoche', () => {
  assert.deepEqual(ergebnisse(bewerte([GUT, [zeitraum('zykluspause', MO, SO)], [normal(MO)]])), ['geschafft', 'eingefroren', 'gerissen', 'offen']);
});
