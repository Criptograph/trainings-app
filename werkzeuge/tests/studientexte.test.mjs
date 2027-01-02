// Prüft die Sätze zur Studie: was dran ist, wie weit der Startwert ist und was ein Termin in der Startphase bedeutet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { beschreibeFaelliges, beschreibeKernwertlage, beschreibeStartphase, beschreibeStarttermin } from '../../app/studientexte.js';

test('jede Karte auf dem Startbildschirm hat Titel, Satz und Ziel', () => {
  const heute = '2027-02-09';
  const karte = (faellig) => beschreibeFaelliges(faellig, heute);
  assert.deepEqual(karte({ art: 'grosserTest', von: '2027-02-13', bis: '2027-02-16', spaeter: true }),
    { titel: 'Großer Test', text: 'Am besten vom 13. bis 16. Februar', ziel: '#/testvorbereitung/grosserTest' });
  assert.equal(karte({ art: 'grosserTest', von: '2027-02-05', bis: '2027-02-08', spaeter: false }).text, 'Jetzt ist er dran, vor dem nächsten Zyklus');
  assert.equal(karte({ art: 'nachtest', von: '2027-02-08', bis: '2027-02-13', spaeter: false }).text, 'Freiwillig, bis 13. Februar');
  assert.deepEqual(karte({ art: 'startphase', nummer: 1 }), { titel: 'Startphase, Termin 1', text: 'Vor deinem ersten Training', ziel: '#/testvorbereitung/startphase' });
  assert.equal(karte({ art: 'startphase', nummer: 3 }).text, 'Kann jetzt losgehen');
  assert.equal(karte({ art: 'startphase', nummer: 3, ab: new Date('2027-02-10T12:00:00').getTime() }).text, 'Am besten ab 10. Februar um 12:00');
  assert.deepEqual(karte({ art: 'vorhersage', zyklus: 2 }), { titel: 'Vorhersage für Zyklus 2', text: 'Was erwartest du beim nächsten Großen Test?', ziel: '#/vorhersageeintrag/2' });
  for (const art of ['kurztest', 'zwischentest']) assert.ok(karte({ art }).titel && karte({ art }).text && karte({ art }).ziel);
});

test('jeder Kernwert sagt, was noch fehlt', () => {
  const lage = (beurteilung) => beschreibeKernwertlage(beurteilung);
  assert.equal(lage(undefined), 'Noch kein Wert');
  assert.equal(lage({ stufe: 1, startwerte: 0, punkte: [{ nummer: 1 }] }), 'Noch 3 Termine bis zum Startwert');
  assert.equal(lage({ stufe: 1, startwerte: 2, punkte: [{ nummer: 1 }, {}, {}] }), 'Noch 1 Termin bis zum Startwert');
  assert.equal(lage({ stufe: 1, startwerte: 5, punkte: [] }), 'Dein Startwert steht');
  assert.equal(lage({ stufe: 1, startwerte: 5, punkte: [], aussage: 'Im üblichen Bereich.' }), 'Im üblichen Bereich.');
  assert.equal(lage({ stufe: 1, startwerte: 0, punkte: [{}] }), 'Ohne Startphase gibt es keinen Startwert');
});

test('zum Starttermin steht da, was er bedeutet', () => {
  assert.match(beschreibeStarttermin(1), /Übung/);
  assert.match(beschreibeStarttermin(3), /zählt/);
  assert.match(beschreibeStarttermin(6), /Großer Test/);
  assert.match(beschreibeStarttermin(7), /zählt/);
});

test('solange die Startphase dran ist, führt der große Knopf dorthin', () => {
  const heute = '2027-02-09';
  const stand = (faellig, laufender) => beschreibeStartphase({ faellig, startphase: { geschafft: (faellig?.nummer ?? 1) - 1, von: 6, naechster: { art: 'startphase' } }, heute }, laufender);
  assert.deepEqual(stand({ art: 'startphase', nummer: 1 }), {
    titel: 'Startphase', zeilen: ['Termin 1 von 6, etwa 35\u00a0Minuten', 'Vor deinem ersten Training'], knopf: 'Startphase beginnen', ziel: '#/testvorbereitung/startphase',
  });
  assert.deepEqual([stand({ art: 'startphase', nummer: 3 }).knopf, stand({ art: 'startphase', nummer: 3 }).zeilen[1]], ['Termin 3 vorbereiten', 'Kann jetzt losgehen']);
  const laufend = stand({ art: 'startphase', nummer: 3 }, { art: 'startphase' });
  assert.deepEqual([laufend.knopf, laufend.ziel], ['Weiter testen', '#/testlauf']);
  for (const faellig of [undefined, { art: 'vorhersage', zyklus: 1 }, { art: 'kurztest' }]) assert.equal(stand(faellig), undefined);
});
