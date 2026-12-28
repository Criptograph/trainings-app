// Prüft die Bonusarten: Voreinstellungen, eigene Arten, Tageslimit und das Zusammenführen zweier Geräte (Konzept, Kapitel 6.4 und 9.8).
import test from 'node:test';
import assert from 'node:assert/strict';
import { baueDatei, berechneImport, liesDatei } from '../../app/abgleich.js';
import { aendereArt, entferneArt, neuerBonus, pruefeName, stelleArtenZusammen, VOREINGESTELLT } from '../../app/bonus.js';

const T1 = '2026-12-01T10:00:00.000Z';
const T2 = '2026-12-02T10:00:00.000Z';
const HEUTE = '2026-12-30';
const mitZeit = (eintrag, zeit = T1) => ({ ...eintrag, erstellt: zeit, geaendert: zeit });
const namen = (gespeicherte) => stelleArtenZusammen(gespeicherte).aktive.map(({ name }) => name);
const artAus = (aenderungen) => aenderungen.find(([bereich]) => bereich === 'bonusarten')[1];
// Was nach dem Import auf dem Gerät liegt
const importiere = (hier, datei) => {
  const eintraege = new Map(hier.map((eintrag) => [eintrag.id, eintrag]));
  const { bereiche } = liesDatei(JSON.stringify(baueDatei({ bonusarten: datei }, T2)));
  for (const { nachher } of berechneImport({ bonusarten: hier }, bereiche)) eintraege.set(nachher.id, nachher);
  return [...eintraege.values()];
};

test('voreingestellt sind die fünf Arten aus dem Konzept, nur Schwimmen (Sport) hat das Tageslimit 2', () => {
  assert.deepEqual(VOREINGESTELLT.map(({ name, tageslimit }) => [name, tageslimit]),
    [['Eisbaden', 1], ['Yoga', 1], ['20.000 Schritte', 1], ['Joggen', 1], ['Schwimmen (Sport)', 2]]);
});

test('ohne gespeicherte Arten stehen genau die Voreinstellungen da', () => {
  assert.deepEqual(stelleArtenZusammen([]).aktive, VOREINGESTELLT);
});

test('eigene Arten stehen nach dem Alphabet dahinter', () => {
  const eigene = [mitZeit({ id: 'k', name: 'Klettern', tageslimit: 1 }), mitZeit({ id: 'b', name: 'Badminton', tageslimit: 1 })];
  assert.deepEqual(namen(eigene).slice(5), ['Badminton', 'Klettern']);
});

test('eine geänderte Voreinstellung ersetzt das Original an derselben Stelle', () => {
  const geaendert = artAus(aendereArt({ id: 'bonusart-yoga', name: 'Yoga', tageslimit: 3 }, [], [], HEUTE));
  const { aktive } = stelleArtenZusammen([mitZeit(geaendert)]);
  assert.equal(aktive.length, 5);
  assert.deepEqual([aktive[1].name, aktive[1].tageslimit], ['Yoga', 3]);
});

test('eine gelöschte Art fehlt in der Auswahl, ihr Name bleibt für alte Einträge bekannt', () => {
  const [[bereich, geloescht]] = entferneArt(VOREINGESTELLT[1]);
  assert.equal(bereich, 'bonusarten');
  const arten = stelleArtenZusammen([mitZeit(geloescht)]);
  assert.equal(arten.aktive.some(({ name }) => name === 'Yoga'), false);
  assert.equal(arten.nameVon('bonusart-yoga'), 'Yoga');
  assert.equal(arten.nameVon('gibt-es-nicht'), 'Bonusaktivität');
});

// Zwei Geräte

test('nach dem Import vom anderen Gerät steht keine Voreinstellung doppelt da', () => {
  const hier = [mitZeit(artAus(aendereArt({ id: 'bonusart-yoga', name: 'Yoga', tageslimit: 2 }, [], [], HEUTE)), T1)];
  const dort = [mitZeit(artAus(aendereArt({ id: 'bonusart-yoga', name: 'Yoga', tageslimit: 3 }, [], [], HEUTE)), T2)];
  assert.equal(stelleArtenZusammen(importiere(hier, dort)).aktive.length, 5);
  assert.equal(stelleArtenZusammen(importiere(hier, dort)).aktive[1].tageslimit, 3); // die neuere Änderung gilt
  assert.deepEqual(stelleArtenZusammen(importiere([], [])).aktive, VOREINGESTELLT);
});

test('dieselbe eigene Art, auf zwei Geräten angelegt, wird beim Import zu einer', () => {
  const lege = (name) => artAus(aendereArt({ name, tageslimit: 1 }, [], [], HEUTE));
  const zusammen = importiere([mitZeit(lege('Klettern'), T1)], [mitZeit(lege(' klettern '), T2)]);
  assert.equal(stelleArtenZusammen(zusammen).aktive.length, 6);
});

test('eine gelöschte Voreinstellung kommt durch einen alten Export nicht zurück', () => {
  const [[, geloescht]] = entferneArt(VOREINGESTELLT[1]);
  assert.equal(stelleArtenZusammen(importiere([mitZeit(geloescht, T2)], [])).aktive.length, 4);
});

// Anlegen und ändern

test('ein Name darf nicht leer sein und nicht zweimal vorkommen', () => {
  const { aktive } = stelleArtenZusammen([]);
  assert.match(pruefeName('  ', aktive), /Namen/);
  assert.match(pruefeName('yoga ', aktive), /gibt es schon/);
  assert.equal(pruefeName('Yoga', aktive, 'bonusart-yoga'), ''); // sie selbst
  assert.equal(pruefeName('Klettern', aktive), '');
});

test('Leerzeichen am Rand gehören nicht zum Namen', () => {
  assert.equal(artAus(aendereArt({ name: '  Klettern ', tageslimit: 1 }, [], [], HEUTE)).name, 'Klettern');
});

test('wird eine gelöschte Art neu angelegt, lebt die alte wieder auf und behält ihre Einträge', () => {
  const [[, geloescht]] = entferneArt(VOREINGESTELLT[1]);
  const neu = artAus(aendereArt({ name: 'Yoga', tageslimit: 1 }, [mitZeit(geloescht)], [], HEUTE));
  assert.equal(neu.id, 'bonusart-yoga');
  assert.equal(neu.geloescht, undefined);
});

test('eine neue Art überschreibt nie eine umbenannte', () => {
  const klettern = mitZeit(artAus(aendereArt({ name: 'Klettern', tageslimit: 1 }, [], [], HEUTE)));
  const bouldern = mitZeit(artAus(aendereArt({ id: klettern.id, name: 'Bouldern', tageslimit: 1 }, [klettern], [], HEUTE)));
  assert.equal(bouldern.id, klettern.id);
  const neu = artAus(aendereArt({ name: 'Klettern', tageslimit: 1 }, [bouldern], [], HEUTE));
  assert.notEqual(neu.id, klettern.id);
});

test('eine eigene Art mit ähnlichem Namen überschreibt keine Voreinstellung', () => {
  const neu = artAus(aendereArt({ name: 'Schwimmen', tageslimit: 1 }, [], [], HEUTE));
  assert.equal(VOREINGESTELLT.some(({ id }) => id === neu.id), false);
});

// Tageslimit

test('ein Eintrag merkt sich das Tageslimit seiner Art', () => {
  assert.deepEqual(neuerBonus(VOREINGESTELLT[4], HEUTE), { artId: 'bonusart-schwimmen', datum: HEUTE, tageslimit: 2 });
});

test('ein neues Tageslimit gilt ab heute, frühere Tage bleiben', () => {
  const bonus = [
    mitZeit({ id: 'alt', artId: 'bonusart-yoga', datum: '2026-12-29', tageslimit: 1 }),
    mitZeit({ id: 'neu', artId: 'bonusart-yoga', datum: HEUTE, tageslimit: 1 }),
    mitZeit({ id: 'anderer', artId: 'bonusart-joggen', datum: HEUTE, tageslimit: 1 }),
  ];
  const aenderungen = aendereArt({ id: 'bonusart-yoga', name: 'Yoga', tageslimit: 2 }, [], bonus, HEUTE);
  assert.deepEqual(aenderungen.filter(([bereich]) => bereich === 'bonusaktivitaeten').map(([, { id, tageslimit }]) => [id, tageslimit]), [['neu', 2]]);
});

test('wird nur der Name geändert, bleiben die Einträge unberührt', () => {
  const bonus = [mitZeit({ id: 'neu', artId: 'bonusart-yoga', datum: HEUTE, tageslimit: 1 })];
  assert.equal(aendereArt({ id: 'bonusart-yoga', name: 'Yin Yoga', tageslimit: 1 }, [], bonus, HEUTE).length, 1);
});
