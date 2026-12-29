// Prüft die Vorhersagen: eintragen, sichern, auswerten und die Trefferquote (Auftrag, Anhang 1, Teil 8, und S41).
import test from 'node:test';
import assert from 'node:assert/strict';
import { liesDatei } from '../../app/abgleich.js';
import { beschreibeVorhersage, liesVorhersage, mitNachtrag, neueVorhersagen, pruefeVorhersagen, trefferquote, werteAus } from '../../app/vorhersage.js';

const JETZT = Date.UTC(2026, 9, 18, 9);
const REIHEN = { liegestuetze: { test: 'liegestuetze', stufe: 1, punkte: [] }, stufentest: { test: 'stufentest', stufe: 1, messart: 'uhr', punkte: [] } };
const angabe = (erwartet, von, bis, begruendung = '') => liesVorhersage({ erwartet, von, bis, begruendung });

test('leere Felder heißen: keine Vorhersage für diesen Kernwert', () => {
  assert.equal(angabe('', '', ''), null);
  assert.deepEqual(angabe('27', '25', '29', ' Block 3 lief gut '), { erwartet: 27, von: 25, bis: 29, begruendung: 'Block 3 lief gut' });
});

test('die App sagt, was an einer Vorhersage nicht stimmt', () => {
  const fehler = (...werte) => pruefeVorhersagen({ liegestuetze: angabe(...werte) });
  assert.equal(fehler('27', '25', '29'), '');
  assert.match(fehler('27', '', '29'), /^Liegestütze: Trag alle drei Zahlen ein/);
  assert.match(fehler('', '', '', 'nur Text'), /^Liegestütze: Trag alle drei Zahlen ein/);
  assert.match(fehler('27', '29', '25'), /^Liegestütze: Die Spanne/);
  assert.match(fehler('24', '25', '29'), /^Liegestütze: Der erwartete Wert/);
  assert.match(fehler('viel', '25', '29'), /^Liegestütze: Trage eine Zahl ein/);
  assert.match(fehler('27,5', '25', '29'), /^Liegestütze: Trage eine ganze Zahl ein/);
  assert.equal(pruefeVorhersagen({ knieZurWand: angabe('10,5', '10', '11,5') }), '');
  assert.match(pruefeVorhersagen({ knieZurWand: angabe('99', '10', '100') }), /^Knie zur Wand: Prüfe die Zahl/);
  assert.match(pruefeVorhersagen({ liegestuetze: null }), /mindestens eine Vorhersage/);
});

test('gesichert wird je Kernwert ein Eintrag mit fester Kennung, Zeitpunkt und Messart', () => {
  const eintraege = neueVorhersagen(2, { liegestuetze: angabe('27', '25', '29'), stufentest: angabe('100', '95', '105', 'Mehr Ausdauer'), klimmzuege: null }, REIHEN, JETZT);
  assert.deepEqual(eintraege, [
    ['vorhersagen', { id: 'vorhersage-2-liegestuetze', zyklus: 2, kernwert: 'liegestuetze', stufe: 1, erwartet: 27, von: 25, bis: 29, gesichert: '2026-10-18T09:00:00.000Z' }],
    ['vorhersagen', { id: 'vorhersage-2-stufentest', zyklus: 2, kernwert: 'stufentest', stufe: 1, messart: 'uhr', erwartet: 100, von: 95, bis: 105, begruendung: 'Mehr Ausdauer', gesichert: '2026-10-18T09:00:00.000Z' }],
  ]);
});

test('ein Nachtrag ändert keine Zahl', () => {
  const [[, eintrag]] = neueVorhersagen(1, { liegestuetze: angabe('27', '25', '29') }, REIHEN, JETZT);
  const neu = mitNachtrag(mitNachtrag(eintrag, 'War krank', JETZT + 1000), 'Wieder fit', JETZT + 2000);
  assert.deepEqual(neu, { ...eintrag, nachtraege: [{ zeit: '2026-10-18T09:00:01.000Z', text: 'War krank' }, { zeit: '2026-10-18T09:00:02.000Z', text: 'Wieder fit' }] });
});

test('die Vorhersage liest sich wie im Auftrag', () => {
  assert.equal(beschreibeVorhersage({ kernwert: 'liegestuetze', erwartet: 27, von: 25, bis: 29 }), '27, zu 80\u00a0% zwischen 25 und 29');
  assert.equal(beschreibeVorhersage({ kernwert: 'knieZurWand', erwartet: 10.5, von: 10, bis: 11.5 }), '10,5\u00a0cm, zu 80\u00a0% zwischen 10\u00a0cm und 11,5\u00a0cm');
});

const zyklus = (nummer, erster, ende) => ({ zyklus: nummer, bloecke: [{ plaetze: [{ training: erster && { datum: erster, beginn: `${erster}T10:00:00.000Z` } }] }], ...(ende && { abschluss: { nummer, ende } }) });
const PROGRAMM = { zyklus: 3, zyklen: [zyklus(1, '2026-10-20', '2027-02-08'), zyklus(2, '2027-02-22', '2027-07-01'), zyklus(3)] };
const grosser = (datum, mehr) => ({ id: datum, art: 'grosserTest', rolle: 'regulaer', datum, beginn: `${datum}T09:00:00.000Z`, protokollversion: 1, ...mehr });
const TERMINE = [grosser('2026-10-16', { rolle: 'start' }), grosser('2027-01-02'), grosser('2027-02-13'), grosser('2027-02-17', { art: 'nachtest' }), grosser('2027-07-06')];
const versuch = (terminId, wert, mehr) => ({ terminId, test: 'liegestuetze', stufe: 1, nummer: 1, messgroesse: 'wiederholungen', einheit: 'wiederholungen', wert, gueltig: true, ...mehr });
const VERSUCHE = [versuch('2026-10-16', 22), versuch('2027-01-02', 99), versuch('2027-02-13', 29), versuch('2027-02-17', 50), versuch('2027-07-06', 24)];
const vorhersage = (nummer, von, bis, mehr) => ({ id: `v${nummer}`, zyklus: nummer, kernwert: 'liegestuetze', stufe: 1, erwartet: von, von, bis, gesichert: '2026-10-18T09:00:00.000Z', ...mehr });
const ausgewertet = (...vorhersagen) => werteAus(vorhersagen, { programm: PROGRAMM, termine: TERMINE, versuche: VERSUCHE }).map(({ ergebnis, wert, verspaetet }) => [ergebnis, wert, verspaetet]);

test('ausgewertet wird am Großen Test nach dem Zyklus, die Grenzen gehören zur Spanne', () => {
  assert.deepEqual(ausgewertet(vorhersage(1, 25, 29), vorhersage(2, 25, 29), vorhersage(3, 25, 29)),
    [['getroffen', 29, false], ['daneben', 24, false], [undefined, undefined, false]]);
});

test('ohne passende Messung gibt es kein Ergebnis', () => {
  assert.deepEqual(ausgewertet(vorhersage(1, 25, 29, { stufe: 2 }))[0], [undefined, undefined, false]);
  const [einer] = werteAus([vorhersage(1, 25, 29, { stufe: 2 })], { programm: PROGRAMM, termine: TERMINE, versuche: VERSUCHE });
  assert.equal(einer.ohneVergleich, true);
});

test('erst nach der ersten Einheit gesichert ist zu spät und zählt nicht in der Trefferquote', () => {
  const spaet = { gesichert: '2026-11-01T09:00:00.000Z' };
  assert.deepEqual(ausgewertet(vorhersage(1, 25, 29, spaet)), [['getroffen', 29, true]]);
  const alle = werteAus([vorhersage(1, 25, 29, spaet), vorhersage(2, 25, 29)], { programm: PROGRAMM, termine: TERMINE, versuche: VERSUCHE });
  assert.deepEqual(trefferquote(alle), { treffer: 0, von: 1, fehlen: 2 });
});

test('die Trefferquote gibt es ab drei ausgewerteten Vorhersagen', () => {
  const einer = (ergebnis) => ({ ergebnis, verspaetet: false });
  assert.deepEqual(trefferquote([einer('getroffen'), einer('daneben'), einer(undefined)]), { treffer: 1, von: 2, fehlen: 1 });
  assert.deepEqual(trefferquote([einer('getroffen'), einer('getroffen'), einer('daneben')]), { treffer: 2, von: 3, fehlen: 0, prozent: 67 });
});

test('Vorhersagen überstehen Export und Import', () => {
  const [[, eintrag]] = neueVorhersagen(1, { liegestuetze: angabe('27', '25', '29') }, REIHEN, JETZT);
  const zeit = '2026-10-18T09:00:00.000Z';
  const datei = { app: 'trainings-app', art: 'export', format: 2, erstellt: zeit, bereiche: { vorhersagen: [{ ...eintrag, erstellt: zeit, geaendert: zeit }] } };
  assert.deepEqual(liesDatei(JSON.stringify(datei)).bereiche.vorhersagen[0].bis, 29);
});
