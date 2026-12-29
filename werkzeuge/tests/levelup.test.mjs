// Prüft, wann die App nach „Schwerer als letztes Mal?“ fragt (Konzept, Kapitel 5.3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { neueVariante, OHNE_BAUSTEINE } from '../../app/bausteine.js';
import { baueLevelups, buchVariantenVon, erreichteVariante, findeNeueVarianten, gleicheLevelupsAb } from '../../app/levelup.js';

const LIEGE = 'uebung-liegestuetz';
const V = {
  normal: neueVariante(LIEGE, OHNE_BAUSTEINE),
  erhoeht: neueVariante(LIEGE, { winkel: 'Füße erhöht' }),
  haende: neueVariante(LIEGE, { winkel: 'Hände erhöht' }),
  kg5: neueVariante(LIEGE, { gewichtKg: 5 }),
  kg10: neueVariante(LIEGE, { gewichtKg: 10 }),
  erhoeht5: neueVariante(LIEGE, { winkel: 'Füße erhöht', gewichtKg: 5 }),
  hoch: neueVariante(LIEGE, { griffe: 'hohe Griffe' }),
  hoch5: neueVariante(LIEGE, { griffe: 'hohe Griffe', gewichtKg: 5 }),
  hochHaende: neueVariante(LIEGE, { winkel: 'Hände erhöht', griffe: 'hohe Griffe' }),
  flach: neueVariante(LIEGE, { griffe: 'flache Griffe' }),
  dip: neueVariante('uebung-dip', OHNE_BAUSTEINE),
  dip5: neueVariante('uebung-dip', { gewichtKg: 5 }),
};
const varianten = new Map(Object.values(V).map((variante) => [variante.id, variante]));
const varianteVon = (id) => varianten.get(id);

// uebungen: Varianten, jede in einer eigenen Gruppe. Eine Liste darin ist ein Übungspaar.
const training = (id, tag, uebungen, mehr) => ({
  id, beginn: `2026-12-${tag}T08:00:00.000Z`, datum: `2026-12-${tag}`,
  tatsaechlich: uebungen.map((eine) => ({ trainiertSekunden: 450, uebungen: [eine].flat().map((variante) => ({ varianteId: variante.id })) })),
  ...mehr,
});
const finde = (heute, andere, mehr = {}) => findeNeueVarianten({
  training: heute, andere, varianteVon, buchVarianten: new Set(), schonDa: new Set(), ...mehr,
}).map(({ alteVarianteId, neueVarianteId, klar }) => [alteVarianteId, neueVarianteId, klar]);

const DAVOR = training('1', '01', [V.normal]);

test('eine neue Kombination führt zur Frage', () => {
  assert.deepEqual(finde(training('2', '02', [V.erhoeht]), [DAVOR]), [[V.normal.id, V.erhoeht.id, false]]);
});

test('nur mehr Gewicht gilt ohne Nachfrage als schwerer', () => {
  assert.deepEqual(finde(training('2', '02', [V.kg5]), [DAVOR]), [[V.normal.id, V.kg5.id, true]]);
  assert.deepEqual(finde(training('3', '03', [V.erhoeht5]), [training('2', '02', [V.erhoeht]), DAVOR]), [[V.erhoeht.id, V.erhoeht5.id, true]]);
});

test('mehr Gewicht und ein anderer Winkel führt zur Frage', () => {
  assert.deepEqual(finde(training('2', '02', [V.erhoeht5]), [DAVOR]), [[V.normal.id, V.erhoeht5.id, false]]);
});

test('andere Griffe führen zur Frage, mehr Gewicht mit denselben Griffen nicht', () => {
  assert.deepEqual(finde(training('2', '02', [V.flach]), [training('1', '01', [V.hoch])]), [[V.hoch.id, V.flach.id, false]]);
  assert.deepEqual(finde(training('2', '02', [V.hoch5]), [training('1', '01', [V.hoch])]), [[V.hoch.id, V.hoch5.id, true]]);
});

test('nur weniger Gewicht ist sicher nicht schwerer, darum keine Frage', () => {
  assert.deepEqual(finde(training('2', '02', [V.kg5]), [training('1', '01', [V.kg10])]), []);
});

test('gefragt wird nur beim ersten Mal, auch wenn das Training mit der Kombination später liegt', () => {
  assert.deepEqual(finde(training('3', '03', [V.erhoeht]), [DAVOR, training('2', '02', [V.erhoeht])]), []);
  assert.deepEqual(finde(training('2', '02', [V.erhoeht]), [training('3', '03', [V.erhoeht]), DAVOR]), []);
});

test('eine Kombination, die nur ausgelassen wurde, ist noch neu', () => {
  const ausgelassen = training('2', '02', [V.erhoeht]);
  ausgelassen.tatsaechlich[0].ausgelassen = true;
  assert.equal(finde(training('3', '03', [V.erhoeht]), [ausgelassen, DAVOR]).length, 1);
  assert.deepEqual(finde(ausgelassen, [DAVOR]), []);
});

test('eine Übung, die zum ersten Mal trainiert wird, hat kein letztes Mal', () => {
  assert.deepEqual(finde(training('2', '02', [V.dip5]), [DAVOR]), []);
  // Auch nicht, wenn sie erst danach kommt, zum Beispiel beim Nachtragen.
  assert.deepEqual(finde(training('0', '01', [V.kg5]), [training('2', '02', [V.normal])]), []);
});

test('wechselt der Buchplan die Variante, fragt die App nicht', () => {
  assert.deepEqual(finde(training('2', '02', [V.erhoeht]), [DAVOR], { buchVarianten: new Set([V.erhoeht.id]) }), []);
});

test('setzt der Nutzer auf die Variante aus dem Buch noch etwas drauf, wird gefragt', () => {
  assert.deepEqual(finde(training('2', '02', [V.erhoeht5]), [DAVOR], { buchVarianten: new Set([V.erhoeht.id]) }), [[V.normal.id, V.erhoeht5.id, false]]);
});

test('mehrere neue Varianten in einem Training kommen der Reihe nach, jede einmal', () => {
  const davor = training('1', '01', [V.normal, V.dip]);
  assert.deepEqual(finde(training('2', '02', [[V.erhoeht, V.dip5], V.erhoeht]), [davor]),
    [[V.normal.id, V.erhoeht.id, false], [V.dip.id, V.dip5.id, true]]);
});

test('verglichen wird mit dem letzten Mal davor, nicht mit einem späteren Training', () => {
  const andere = [training('3', '20', [V.haende]), training('2', '05', [V.erhoeht]), DAVOR];
  assert.deepEqual(finde(training('neu', '10', [V.erhoeht5]), andere), [[V.erhoeht.id, V.erhoeht5.id, true]]);
});

test('gab es letztes Mal zwei Varianten der Übung, zählt die passende', () => {
  assert.deepEqual(finde(training('2', '02', [V.kg5]), [training('1', '01', [V.normal, V.erhoeht])]), [[V.normal.id, V.kg5.id, true]]);
  assert.deepEqual(finde(training('2', '02', [V.haende]), [training('1', '01', [V.normal, V.erhoeht])]), [[V.erhoeht.id, V.haende.id, false]]);
});

test('beim Korrigieren wird nicht noch einmal nach dem gefragt, was schon gespeichert war', () => {
  const heute = training('2', '02', [V.erhoeht, V.kg5]);
  assert.deepEqual(finde(heute, [DAVOR], { schonDa: new Set([V.erhoeht.id]) }), [[V.normal.id, V.kg5.id, true]]);
});

test('Varianten, die auf diesem Gerät fehlen, stören nicht', () => {
  assert.deepEqual(finde(training('2', '02', [{ id: 'unbekannt' }, V.erhoeht]), [training('1', '01', [{ id: 'fremd' }, V.normal])]),
    [[V.normal.id, V.erhoeht.id, false]]);
});

// Speichern

const heute = training('t2', '02', [V.kg5]);
const [neues] = findeNeueVarianten({ training: heute, andere: [DAVOR], varianteVon, buchVarianten: new Set(), schonDa: new Set() });

test('ein Level-up merkt sich Datum, Übung, alte und neue Variante und sein Training', () => {
  assert.deepEqual(baueLevelups(heute, [neues]), [{
    id: `levelup-t2-${V.kg5.id}`, trainingId: 't2', datum: '2026-12-02', uebungId: LIEGE, alteVarianteId: V.normal.id, neueVarianteId: V.kg5.id,
  }]);
});

test('unverändert bleibt ein Level-up, wie es ist', () => {
  assert.deepEqual(gleicheLevelupsAb(heute, baueLevelups(heute, [neues])), []);
});

test('verschwindet die Variante aus dem Training, verschwindet auch ihr Level-up', () => {
  const [levelup] = baueLevelups(heute, [neues]);
  const ohne = { ...heute, tatsaechlich: training('x', '02', [V.normal]).tatsaechlich };
  assert.deepEqual(gleicheLevelupsAb(ohne, [levelup]), [['levelups', { ...levelup, geloescht: true }]]);
});

test('bekommt das Training ein anderes Datum, zieht das Level-up mit', () => {
  const [levelup] = baueLevelups(heute, [neues]);
  assert.deepEqual(gleicheLevelupsAb({ ...heute, datum: '2026-12-05' }, [levelup]), [['levelups', { ...levelup, datum: '2026-12-05' }]]);
});

// Erreichte Variante wieder anbieten

const levelup = (tag, alte, neue) => ({ datum: `2026-12-${tag}`, erstellt: `2026-12-${tag}T09:00:00.000Z`, uebungId: neue.uebungId, alteVarianteId: alte.id, neueVarianteId: neue.id });
const angebot = (levelups, variante) => erreichteVariante(levelups, variante.id, varianteVon);

test('ohne Level-up gibt es kein Angebot', () => {
  assert.equal(angebot([], V.normal), undefined);
  assert.equal(angebot([levelup('02', V.dip, V.dip5)], V.normal), undefined);
});

test('angeboten wird die zuletzt erreichte Variante', () => {
  const levelups = [levelup('02', V.normal, V.kg5), levelup('09', V.kg5, V.kg10)];
  assert.equal(angebot(levelups, V.normal), V.kg10.id);
  assert.equal(angebot(levelups.toReversed(), V.normal), V.kg10.id);
  assert.equal(angebot(levelups, V.kg5), V.kg10.id);
  assert.equal(angebot(levelups, V.kg10), undefined);
});

test('verlangt der Plan einen bestimmten Winkel, muss das Angebot ihn enthalten', () => {
  const levelups = [levelup('02', V.normal, V.kg5)];
  assert.equal(angebot(levelups, V.haende), undefined);
  assert.equal(angebot([...levelups, levelup('03', V.kg5, V.erhoeht5)], V.erhoeht), V.erhoeht5.id);
});

test('ein Wechsel auf einen anderen Winkel wird dort angeboten, wo er herkam', () => {
  assert.equal(angebot([levelup('02', V.haende, V.erhoeht)], V.haende), V.erhoeht.id);
  assert.equal(angebot([levelup('02', V.haende, V.erhoeht), levelup('03', V.erhoeht, V.erhoeht5)], V.haende), V.erhoeht5.id);
});

test('ein Angebot mit anderen Griffen als im Plan gibt es nicht, nur weil es sonst alles enthält', () => {
  assert.equal(angebot([levelup('02', V.normal, V.kg5)], V.hoch), undefined);
  assert.equal(angebot([levelup('02', V.hoch, V.hochHaende)], V.haende), undefined);
  assert.equal(angebot([levelup('02', V.hoch, V.hoch5)], V.normal), undefined);
  assert.equal(angebot([levelup('02', V.hoch, V.hoch5)], V.hoch), V.hoch5.id);
});

test('ein Wechsel der Griffe, der ein Level-up war, wird angeboten', () => {
  assert.equal(angebot([levelup('02', V.hoch, V.flach)], V.hoch), V.flach.id);
});

test('ein Kreis aus Level-ups führt nicht in eine Endlosschleife', () => {
  assert.equal(angebot([levelup('02', V.haende, V.erhoeht), levelup('03', V.erhoeht, V.haende)], V.haende), undefined);
});

test('als Buchwechsel gilt, was im Buch steht, nicht was im persönlichen Plan steht', () => {
  const alsGruppen = (...ids) => [{ dauerSekunden: 450, uebungen: ids.map((varianteId) => ({ varianteId })) }];
  const plan = [{ id: 'einheit-01', buchGruppen: alsGruppen('a', 'b'), gruppen: alsGruppen('a-5-kg', 'b') }];
  const programm = { art: 'programm', einheitId: 'einheit-01', plan: alsGruppen('a-5-kg', 'b') };
  assert.deepEqual([...buchVariantenVon(plan, programm)], ['a', 'b']);
});

test('ist das Buch nicht zu finden, gilt der Plan aus dem Training', () => {
  const programm = { art: 'programm', einheitId: 'einheit-01', plan: [{ uebungen: [{ varianteId: 'a' }] }] };
  assert.deepEqual([...buchVariantenVon([], programm)], ['a']);
});

test('freie Einheiten und Kurztrainings stehen in keinem Buch', () => {
  const plan = [{ uebungen: [{ varianteId: 'a' }] }];
  for (const art of ['frei', 'kurz']) assert.equal(buchVariantenVon([], { art, plan }).size, 0);
});
