// Prüft die Startphase: sechs Termine, der erste ist Übung, der sechste ein voller Großer Test (Auftrag, Anhang 1, Teil 5).
import test from 'node:test';
import assert from 'node:assert/strict';
import { startphasenlage } from '../../app/startphase.js';
import { nummerImStart, startterminVon } from '../../app/starttermine.js';

const TAG = 24 * 60 * 60 * 1000;
const zeit = (tag) => new Date(Date.UTC(2027, 0, 4, 9) + tag * TAG).toISOString();
const termin = (nummer, mehr) => ({
  id: `s${nummer}`, art: 'startphase', rolle: nummer === 1 ? 'uebung' : 'start', beginn: zeit(nummer * 3), ende: zeit(nummer * 3), datum: zeit(nummer * 3).slice(0, 10), ...mehr,
});
const reihe = (zahl) => Array.from({ length: zahl }, (_, stelle) => termin(stelle + 1));
const versuche = (werte, test = 'liegestuetze', mehr = {}) => werte.map((wert, stelle) => ({
  terminId: `s${stelle + 1}`, test, stufe: 1, nummer: 1, messgroesse: 'wiederholungen', einheit: 'wiederholungen', wert, gueltig: true, ...mehr,
}));
const lage = (termine, seine = []) => startphasenlage(termine, seine);

test('vor dem ersten Termin ist die Startphase offen, Termin 1 ist Übung', () => {
  const { lage: wo, geschafft, von, gewertete, naechster } = lage([]);
  assert.deepEqual([wo, geschafft, von, gewertete], ['offen', 0, 6, 0]);
  assert.deepEqual(naechster, { nummer: 1, art: 'startphase', rolle: 'uebung' });
});

test('Termine 2 bis 5 sind klein und zählen, Termin 6 ist ein Großer Test', () => {
  assert.deepEqual(lage(reihe(1)).naechster, { nummer: 2, art: 'startphase', rolle: 'start' });
  assert.deepEqual(lage(reihe(4)).naechster, { nummer: 5, art: 'startphase', rolle: 'start' });
  assert.deepEqual(lage(reihe(5)).naechster, { nummer: 6, art: 'grosserTest', rolle: 'start' });
  assert.equal(lage(reihe(5)).gewertete, 4);
});

test('nach sechs Terminen ist sie fertig', () => {
  const fertig = lage(reihe(6), versuche([20, 22, 24, 23, 21, 23]));
  assert.deepEqual([fertig.lage, fertig.gewertete, fertig.naechster], ['fertig', 5, undefined]);
});

test('abgebrochene und gewöhnliche Termine zählen nicht zur Startphase', () => {
  const termine = [termin(1), termin(2, { abgebrochen: true }), termin(3), termin(4, { art: 'grosserTest', rolle: 'regulaer' })];
  assert.equal(lage(termine).geschafft, 2);
  assert.equal(nummerImStart(termine[1], termine), undefined);
  assert.equal(nummerImStart(termine[2], termine), 2);
  assert.equal(nummerImStart(termine[3], termine), undefined);
});

test('die Nummer kommt aus der Reihenfolge: Fehlt der erste, ist der nächste die Übung', () => {
  const termine = reihe(3).slice(1).reverse();
  assert.equal(nummerImStart(termine.at(-1), termine), 1);
  assert.deepEqual(startterminVon(termine.at(-1), termine), { nummer: 1, gewertet: false });
  assert.deepEqual(startterminVon(termine[0], termine), { nummer: 2, gewertet: true });
});

test('steigt ein Kernwert in allen fünf gewerteten Terminen, schlägt die App zwei weitere vor', () => {
  const lernt = lage(reihe(6), versuche([30, 20, 21, 22, 23, 24]));
  assert.deepEqual([lernt.lage, lernt.von, lernt.lernt], ['weitere', 8, ['liegestuetze']]);
  assert.deepEqual(lernt.naechster, { nummer: 7, art: 'startphase', rolle: 'start' });
  assert.equal(lage(reihe(6), versuche([10, 20, 21, 21, 23, 24])).lage, 'fertig', 'Einmal gleich ist kein Anstieg.');
  assert.equal(lage(reihe(6), versuche([10, 20, 21, 22, 23])).lage, 'fertig', 'Ein fehlender Wert reicht nicht.');
  const sieben = lage(reihe(7), versuche([10, 20, 21, 22, 23, 24, 25]));
  assert.deepEqual([sieben.lage, sieben.naechster.nummer], ['weitere', 8]);
  assert.equal(lage(reihe(8), versuche([10, 20, 21, 22, 23, 24, 25, 26])).lage, 'fertig', 'Mehr als acht werden es nie.');
});

test('beim Stufentest heißt lernen, dass der Puls jedes Mal sinkt', () => {
  const puls = (werte) => versuche(werte, 'stufentest', { messgroesse: 'pulsNach60', einheit: 'schlaegeProMinute', messart: 'uhr' });
  assert.deepEqual(lage(reihe(6), puls([130, 120, 118, 116, 114, 112])).lernt, ['stufentest']);
  assert.equal(lage(reihe(6), puls([100, 110, 112, 114, 116, 118])).lage, 'fertig');
});

test('nach drei gewerteten Terminen lässt sie sich beenden, vorher nicht', () => {
  assert.equal(lage(reihe(3)).beendbar, false);
  assert.equal(lage(reihe(4)).beendbar, true);
  const beendet = [...reihe(3), termin(4, { startphaseBeendet: true })];
  assert.deepEqual([lage(beendet).lage, lage(beendet).naechster], ['beendet', undefined]);
});

test('ein späterer Starttermin öffnet eine beendete Startphase wieder', () => {
  const termine = [...reihe(3), termin(4, { startphaseBeendet: true }), termin(5)];
  assert.equal(lage(termine).lage, 'laeuft');
});
