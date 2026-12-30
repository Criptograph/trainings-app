// Prüft die Regeln für Import, Rückgängig und Erinnerung (Konzept, Kapitel 9.8 und 10.3).
// Start: node --test werkzeuge/tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  baueDatei, BEREICHE, berechneImport, berechneRueckgaengig, beschreibeImport, FORMAT, fehlendeBereiche, istExportFaellig, liesDatei, naechsteZeit,
} from '../../app/abgleich.js';

const T1 = '2026-12-01T10:00:00.000Z';
const T2 = '2026-12-02T10:00:00.000Z';
const T3 = '2026-12-03T10:00:00.000Z';
const eintrag = (id, geaendert = T1, mehr = {}) => ({ id, erstellt: T1, geaendert, ...mehr });
const datei = (bereiche, mehr = {}) => JSON.stringify({
  app: 'trainings-app', art: 'export', format: 1, erstellt: T1, bereiche, ...mehr,
});

// Datei lesen

test('eine gebaute Datei lässt sich unverändert wieder lesen', () => {
  const bereiche = { trainings: [eintrag('a', T2, { notiz: 'gut „gelaufen“' })], saetze: [] };
  assert.deepEqual(liesDatei(JSON.stringify(baueDatei(bereiche, T3))).bereiche, bereiche);
});

test('jede Export-Datei trägt eine Versionsnummer', () => {
  assert.equal(FORMAT, 2);
  assert.equal(baueDatei({}, T3).format, FORMAT);
});

test('eine fremde Datei wird abgelehnt', () => {
  assert.throws(() => liesDatei('{"hallo": 1}'), /gehört nicht zur Trainings-App/);
});

test('eine kaputte Datei wird abgelehnt', () => {
  assert.throws(() => liesDatei('{"app": "trainings-'), /beschädigt/);
});

test('eine Datei aus einer neueren App wird abgelehnt', () => {
  assert.throws(() => liesDatei(datei({}, { format: FORMAT + 1 })), /neueren Version/);
});

test('ein alter Export und die Plan-Datei im Format 1 bleiben lesbar', () => {
  const bereiche = { trainings: [eintrag('a')], saetze: [eintrag('s', T1, { wiederholungen: 8 })] };
  assert.deepEqual(liesDatei(datei(bereiche)).bereiche, bereiche);
  assert.deepEqual(liesDatei(datei({ uebungen: [eintrag('u')] }, { art: 'plan' })).bereiche, { uebungen: [eintrag('u')] });
});

test('eine Datei ohne brauchbare Versionsnummer wird abgelehnt', () => {
  for (const format of [undefined, 0, 1.5, '1', null]) assert.throws(() => liesDatei(datei({}, { format })), /beschädigt/);
});

test('ein Import im alten Format lässt die neuen Bereiche in Ruhe', () => {
  const vorhanden = { trainings: [], ruhepuls: [eintrag('p')] };
  const { bereiche } = liesDatei(datei({ trainings: [eintrag('a')] }));
  assert.deepEqual(berechneImport(vorhanden, bereiche).map(({ bereich }) => bereich), ['trainings']);
});

// Datenbank

const SEIT_2 = [
  'stammdaten', 'hubmessungen', 'tageswerte', 'ruhepuls', 'koerpermasse', 'wetter',
  'testaufbau', 'testtermine', 'testversuche', 'vorhersagen', 'funde',
];

test('eine neue Datenbank bekommt alle Bereiche, eine alte nur die neuen', () => {
  assert.deepEqual(fehlendeBereiche(0), BEREICHE);
  assert.deepEqual(fehlendeBereiche(1), SEIT_2);
  assert.deepEqual(fehlendeBereiche(FORMAT), []);
  assert.equal(BEREICHE.length, 25);
});

test('ein unbekannter Bereich wird abgelehnt', () => {
  assert.throws(() => liesDatei(datei({ quatsch: [] })), /beschädigt/);
});

test('ein Eintrag ohne Kennung wird abgelehnt', () => {
  assert.throws(() => liesDatei(datei({ trainings: [{ erstellt: T1, geaendert: T1 }] })), /beschädigt/);
});

test('ein Eintrag ohne gültiges Änderungsdatum wird abgelehnt', () => {
  assert.throws(() => liesDatei(datei({ trainings: [eintrag('a', 'gestern')] })), /beschädigt/);
});

test('ein Eintrag mit unmöglichem Datum wird abgelehnt', () => {
  assert.throws(() => liesDatei(datei({ trainings: [eintrag('a', '2026-13-45T10:00:00.000Z')] })), /beschädigt/);
});

// Import

test('ein fehlender Eintrag kommt dazu', () => {
  const neu = eintrag('a');
  assert.deepEqual(berechneImport({ trainings: [] }, { trainings: [neu] }),
    [{ bereich: 'trainings', vorher: null, nachher: neu }]);
});

test('ein gleicher Eintrag ändert nichts', () => {
  assert.deepEqual(berechneImport({ trainings: [eintrag('a')] }, { trainings: [eintrag('a')] }), []);
});

test('die neuere Änderung aus der Datei gewinnt', () => {
  const alt = eintrag('a', T1);
  const neu = eintrag('a', T2);
  assert.deepEqual(berechneImport({ trainings: [alt] }, { trainings: [neu] }),
    [{ bereich: 'trainings', vorher: alt, nachher: neu }]);
});

test('eine ältere Fassung aus der Datei überschreibt nichts', () => {
  assert.deepEqual(berechneImport({ trainings: [eintrag('a', T2)] }, { trainings: [eintrag('a', T1)] }), []);
});

test('eine Löschung aus der Datei wird übernommen', () => {
  const geloescht = eintrag('a', T2, { geloescht: true });
  const [aenderung] = berechneImport({ trainings: [eintrag('a', T1)] }, { trainings: [geloescht] });
  assert.equal(aenderung.nachher.geloescht, true);
});

test('ein hier gelöschter Eintrag taucht durch eine alte Datei nicht wieder auf', () => {
  const vorhanden = { trainings: [eintrag('a', T2, { geloescht: true })] };
  assert.deepEqual(berechneImport(vorhanden, { trainings: [eintrag('a', T1)] }), []);
});

test('steht ein Eintrag doppelt in der Datei, gilt die neuere Fassung', () => {
  const neu = eintrag('a', T2);
  assert.deepEqual(berechneImport({}, { trainings: [neu, eintrag('a', T1)] }),
    [{ bereich: 'trainings', vorher: null, nachher: neu }]);
});

// Rückgängig

test('Rückgängig stellt den alten Stand wieder her', () => {
  const alt = eintrag('a', T1);
  const sicherung = [
    { bereich: 'trainings', id: 'a', vorher: alt, geaendert: T2 },
    { bereich: 'trainings', id: 'b', vorher: null, geaendert: T1 },
  ];
  const vorhanden = { trainings: [eintrag('a', T2), eintrag('b', T1)] };
  assert.deepEqual(berechneRueckgaengig(vorhanden, sicherung), [
    { bereich: 'trainings', id: 'a', eintrag: alt },
    { bereich: 'trainings', id: 'b', eintrag: null },
  ]);
});

test('Rückgängig lässt Einträge in Ruhe, die nach dem Import geändert wurden', () => {
  const sicherung = [{ bereich: 'trainings', id: 'a', vorher: null, geaendert: T1 }];
  assert.deepEqual(berechneRueckgaengig({ trainings: [eintrag('a', T3)] }, sicherung), []);
});

// Meldung nach dem Import

const importiere = (vorhanden, neu) => beschreibeImport(berechneImport(vorhanden, neu));

test('meldet neue Trainings', () => {
  assert.equal(importiere({}, { trainings: [eintrag('a'), eintrag('b'), eintrag('c')], saetze: [eintrag('s')] }),
    '3 neue Trainings übernommen.');
});

test('meldet ein einzelnes Training in der Einzahl', () => {
  assert.equal(importiere({}, { trainings: [eintrag('a')] }), '1 neues Training übernommen.');
});

// Der Bereich „tests“ enthält drei Arten, siehe testregeln.js.
test('unterscheidet Testaufgaben, Tests und Fernziele', () => {
  const aufgaben = ['a', 'b', 'c', 'd'].map((id) => eintrag(id, T1, { art: 'aufgabe' }));
  const starttest = eintrag('test-1', T1, { art: 'test' });
  const fernziel = eintrag('fernziel-a', T1, { art: 'fernziel' });
  assert.equal(importiere({}, { tests: aufgaben }), '4 Testaufgaben übernommen.');
  assert.equal(importiere({ tests: aufgaben }, { tests: [...aufgaben, starttest, fernziel] }), '1 neuer Test, 1 Fernziel übernommen.');
  assert.equal(importiere({}, { tests: [...aufgaben, starttest] }), '1 neuer Test, 4 Testaufgaben übernommen.');
});

test('meldet den Buchplan mit der Zahl der Einheiten', () => {
  assert.equal(importiere({}, { uebungen: [eintrag('u')], buchplan: [eintrag('a'), eintrag('b')] }),
    'Buchplan mit 2 Einheiten übernommen.');
});

test('meldet Neues, Geändertes und Gelöschtes zusammen', () => {
  const vorhanden = { trainings: [eintrag('a'), eintrag('b')] };
  const neu = { trainings: [eintrag('a', T2), eintrag('b', T2, { geloescht: true }), eintrag('c')] };
  assert.equal(importiere(vorhanden, neu), '1 neues Training, 1 geänderter und 1 gelöschter Eintrag übernommen.');
});

test('ein geändertes oder gelöschtes Training zählt einmal, seine Sätze zählen nicht extra', () => {
  const vorhanden = { trainings: [eintrag('a'), eintrag('b')], saetze: [eintrag('a1'), eintrag('a2'), eintrag('b1')] };
  const geaendert = { trainings: [eintrag('a', T2)], saetze: [eintrag('a1', T2), eintrag('a2', T2, { geloescht: true })] };
  assert.equal(importiere(vorhanden, geaendert), '1 geänderter Eintrag übernommen.');
  const geloescht = { trainings: [eintrag('b', T2, { geloescht: true })], saetze: [eintrag('b1', T2, { geloescht: true })] };
  assert.equal(importiere(vorhanden, geloescht), '1 gelöschter Eintrag übernommen.');
});

test('Level-ups werden genannt, zählen beim Ändern und Löschen aber zu ihrem Training', () => {
  assert.equal(importiere({}, { trainings: [eintrag('a')], levelups: [eintrag('l')], varianten: [eintrag('v')] }), '1 neues Training, 1 Level-up übernommen.');
  const vorhanden = { trainings: [eintrag('a')], levelups: [eintrag('l')] };
  const geloescht = { trainings: [eintrag('a', T2, { geloescht: true })], levelups: [eintrag('l', T2, { geloescht: true })] };
  assert.equal(importiere(vorhanden, geloescht), '1 gelöschter Eintrag übernommen.');
});

test('neue Messwerte haben freundliche Namen', () => {
  assert.equal(importiere({}, { stammdaten: [eintrag('ich')] }), 'Stammdaten übernommen.');
  assert.equal(importiere({}, { ruhepuls: [eintrag('a')], koerpermasse: [eintrag('b'), eintrag('c')] }), '1 Ruhepuls-Eintrag, 2 Körpermaße übernommen.');
  assert.equal(importiere({}, { tageswerte: [eintrag('a'), eintrag('b')], hubmessungen: [eintrag('c')] }), '2 Tageswerte, 1 Hub-Messung übernommen.');
});

test('Testversuche gehören zu ihrem Testtermin und zählen nicht einzeln', () => {
  const versuche = ['v1', 'v2', 'v3'].map((id) => eintrag(id));
  assert.equal(importiere({}, { testtermine: [eintrag('a'), eintrag('b')], testversuche: versuche }), '2 Testtermine übernommen.');
  const vorhanden = { testtermine: [eintrag('a')], testversuche: versuche };
  const geaendert = { testtermine: [eintrag('a', T2)], testversuche: versuche.map(({ id }) => eintrag(id, T2)) };
  assert.equal(importiere(vorhanden, geaendert), '1 geänderter Eintrag übernommen.');
});

test('meldet, wenn nichts Neues dabei war', () => {
  assert.equal(importiere({ trainings: [eintrag('a')] }, { trainings: [eintrag('a')] }),
    'Nichts Neues. Alles aus dieser Datei ist schon da.');
});

test('ein Eintrag, der hier nie da war und schon gelöscht ist, zählt nicht als neu', () => {
  assert.equal(importiere({}, { trainings: [eintrag('a', T1, { geloescht: true })] }),
    'Nichts Neues. Alles aus dieser Datei ist schon da.');
});

test('meldet eine gelöschte Bonusart auch, wenn sie hier noch nie gespeichert war', () => {
  // Voreingestellte Bonusarten stehen nur im Code, bis der Nutzer sie ändert oder löscht.
  const geloescht = { bonusarten: [{ id: 'bonusart-yoga', geaendert: T1, geloescht: true }] };
  assert.equal(importiere({}, geloescht), '1 gelöschter Eintrag übernommen.');
  assert.equal(importiere(geloescht, geloescht), 'Nichts Neues. Alles aus dieser Datei ist schon da.');
});

// Änderungsdatum

test('das Änderungsdatum ist normalerweise die aktuelle Zeit', () => {
  assert.equal(naechsteZeit(T1, new Date(T2)), T2);
  assert.equal(naechsteZeit(undefined, new Date(T2)), T2);
});

test('das Änderungsdatum steigt auch, wenn die Uhr des anderen Geräts vorging', () => {
  assert.equal(naechsteZeit(T3, new Date(T2)), '2026-12-03T10:00:00.001Z');
});

// Erinnerung

const TAG = 24 * 60 * 60 * 1000;
const vor = (tage) => new Date(Date.parse(T3) - tage * TAG).toISOString();
const faellig = (werte) => istExportFaellig({ jetzt: new Date(T3), ...werte });

test('erinnert ab 7 Tagen nach dem letzten Export, wenn es neue Daten gibt', () => {
  assert.equal(faellig({ letzterExport: vor(7), ersteAenderung: vor(30), letzteAenderung: vor(1) }), true);
});

test('erinnert nicht vor Ablauf von 7 Tagen', () => {
  assert.equal(faellig({ letzterExport: vor(6.9), ersteAenderung: vor(30), letzteAenderung: vor(1) }), false);
});

test('erinnert nicht ohne neue Daten', () => {
  assert.equal(faellig({ letzterExport: vor(20), ersteAenderung: vor(30), letzteAenderung: vor(21) }), false);
});

test('erinnert nicht, solange es gar keine eigenen Daten gibt', () => {
  assert.equal(faellig({}), false);
});

test('zählt ab der ersten eigenen Eingabe, wenn noch nie exportiert wurde', () => {
  assert.equal(faellig({ ersteAenderung: vor(8), letzteAenderung: vor(1) }), true);
  assert.equal(faellig({ ersteAenderung: vor(3), letzteAenderung: vor(1) }), false);
});

test('Nachgeholtes Wetter zählt beim Ändern zu seinem Training', () => {
  const vorhanden = { trainings: [eintrag('a')], wetter: [eintrag('wetter-a')] };
  assert.equal(importiere(vorhanden, { trainings: [eintrag('a', T2)], wetter: [eintrag('wetter-a', T2)] }), '1 geänderter Eintrag übernommen.');
});

test('Ein gezeigter Fun Fact gehört zu seinem Training und zählt beim Import nicht extra', () => {
  const vorhanden = { trainings: [eintrag('a', T1)], funde: [eintrag('gezeigt-a', T1)] };
  assert.equal(importiere(vorhanden, { trainings: [eintrag('a', T2)], funde: [eintrag('gezeigt-a', T2)] }), '1 geänderter Eintrag übernommen.');
  assert.equal(importiere(vorhanden, { trainings: [eintrag('b', T2)], funde: [eintrag('gezeigt-b', T2)] }), '1 neues Training übernommen.');
});

test('Alte Exporte ohne Fun Facts und eine Plan-Datei mit „last“ bleiben lesbar', () => {
  const { bereiche } = liesDatei(JSON.stringify(baueDatei({ uebungen: [{ ...eintrag('u', T1), last: { anteil: 0.6, hubCm: 25, laenge: 'arm' } }] }, T1)));
  assert.deepEqual(bereiche.uebungen[0].last, { anteil: 0.6, hubCm: 25, laenge: 'arm' });
});
