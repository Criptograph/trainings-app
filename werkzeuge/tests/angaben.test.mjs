// Prüft die freiwilligen Angaben zu einem Training (Auftrag, Kapitel 3 und Schritt A2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { beschreibeAngaben, letztesDraussen, planStandAus, setzeAngabe, SKALEN, zeitzoneVon } from '../../app/angaben.js';
import { zeichneFrage } from '../../app/befinden.js';
import { beginneNachtrag, oeffne, setzeBeginn, unterschiede } from '../../app/korrektur.js';
import { alsEintraege, beendeUebung, ergaenzeAltes, neuesTraining, starteUebung } from '../../app/training.js';

process.env.TZ = 'Europe/Berlin';
const JETZT = Date.UTC(2026, 11, 28, 8);
const gruppen = [{ dauerSekunden: 540, uebungen: [{ varianteId: 'a' }] }];
const ALLE = { energieVorher: 4, muskelkaterVorher: 1, draussen: false, anstrengung: 0, schmerz: { stelle: 'Knie', staerke: 3 } };
const NAMEN = Object.keys(ALLE);

const neu = (mehr) => neuesTraining({ id: 'e', methode: 'intervallsatz', gruppen }, gruppen, { jetzt: JETZT, ...mehr });
const fertig = (training) => alsEintraege(beendeUebung(starteUebung(training, JETZT), JETZT + 600_000));
const mitAllen = (training) => NAMEN.reduce((bisher, name) => setzeAngabe(bisher, name, ALLE[name]), training);

test('alle Angaben stehen im gespeicherten Training, auch 0 und nein', () => {
  const { eintrag } = fertig(mitAllen(neu()));
  assert.deepEqual(Object.fromEntries(NAMEN.map((name) => [name, eintrag[name]])), ALLE);
});

test('was nicht erfasst ist, fehlt im Eintrag', () => {
  const { eintrag } = fertig(neu());
  for (const name of [...NAMEN, 'appVersion', 'planStand', 'angaben']) assert.equal(name in eintrag, false, name);
});

test('eine zurückgenommene Angabe fehlt wieder', () => {
  const { eintrag } = fertig(setzeAngabe(mitAllen(neu()), 'anstrengung', undefined));
  assert.equal('anstrengung' in eintrag, false);
  assert.equal(eintrag.energieVorher, 4);
});

test('Angaben aus der Vorschau kommen ins neue Training', () => {
  assert.equal(fertig(neu({ angaben: { energieVorher: 2 } })).eintrag.energieVorher, 2);
});

test('die Zeitzone steht automatisch dabei, im Sommer und im Winter', () => {
  assert.equal(fertig(neu()).eintrag.zeitzone, '+01:00');
  assert.equal(zeitzoneVon(Date.UTC(2026, 6, 1)), '+02:00');
});

test('ein laufendes Training aus der alten Version läuft ohne Angaben weiter', () => {
  const { angaben, ...altes } = neu();
  assert.equal('energieVorher' in fertig(ergaenzeAltes(altes)).eintrag, false);
});

// Verlauf

test('öffnen und unverändert speichern schreibt nichts, mit und ohne Angaben', () => {
  for (const training of [neu(), mitAllen(neu())]) {
    const bisher = fertig(training);
    assert.deepEqual(unterschiede(oeffne(bisher), bisher), []);
  }
});

test('Angaben lassen sich im Verlauf nachtragen, ändern und entfernen', () => {
  const ohne = fertig(neu());
  const [[, nachgetragen]] = unterschiede(setzeAngabe(oeffne(ohne), 'energieVorher', 5), ohne);
  assert.equal(nachgetragen.energieVorher, 5);
  const mit = fertig(mitAllen(neu()));
  const [[, geaendert]] = unterschiede(setzeAngabe(oeffne(mit), 'schmerz', undefined), mit);
  assert.equal('schmerz' in geaendert, false);
  assert.equal(geaendert.draussen, false);
});

test('Version und Planstand bleiben beim Ändern stehen', () => {
  const bisher = fertig(neu({ angaben: { appVersion: 'abc1234', planStand: '2026-12-29T15:44:27.000Z' } }));
  const [[, geaendert]] = unterschiede(setzeAngabe(oeffne(bisher), 'anstrengung', 7), bisher);
  assert.equal(geaendert.appVersion, 'abc1234');
  assert.equal(geaendert.planStand, '2026-12-29T15:44:27.000Z');
});

test('mit einem neuen Beginn stimmt auch die Zeitzone, alte Trainings bekommen keine dazu', () => {
  const sommer = Date.UTC(2026, 6, 1, 8);
  const bisher = fertig(neu());
  assert.equal(unterschiede(setzeBeginn(oeffne(bisher), sommer), bisher)[0][1].zeitzone, '+02:00');
  const { zeitzone, ...alter } = bisher.eintrag;
  const alt = { ...bisher, eintrag: alter };
  assert.equal('zeitzone' in unterschiede(setzeBeginn(oeffne(alt), sommer), alt)[0][1], false);
});

test('ein Nachtrag kennt seine Zeitzone', () => {
  assert.equal(beginneNachtrag({ art: 'frei', methode: 'intervallsatz', gruppen, beginn: JETZT }).angaben.zeitzone, '+01:00');
});

// Vorbelegung und Anzeige

test('drinnen oder draußen ist mit dem letzten bekannten Wert vorbelegt', () => {
  assert.equal(letztesDraussen([]), undefined);
  assert.equal(letztesDraussen([{ id: 'ohne' }, { draussen: false }, { draussen: true }]), false);
});

test('der Planstand ist die jüngste Änderung am Plan', () => {
  const eintrag = (geaendert) => ({ geaendert });
  assert.equal(planStandAus([eintrag('2026-12-01'), eintrag('2026-12-29')], [eintrag('2026-12-10')]), '2026-12-29');
  assert.equal(planStandAus([], []), undefined);
});

test('der Wortlaut der Frage nach dem Training steht fest, sonst sind die Werte nicht vergleichbar', () => {
  const { frage, von, bis } = SKALEN.anstrengung;
  assert.deepEqual([frage, von, bis], ['Wie hart war die ganze Einheit?', 0, 10]);
});

test('die Angaben stehen in einer Zeile, ohne Angaben ist sie leer', () => {
  assert.equal(beschreibeAngaben(ALLE), 'Energie 4, Muskelkater 1, Anstrengung 0, drinnen, Schmerz Knie 3');
  assert.equal(beschreibeAngaben({ draussen: true }), 'draußen');
  assert.equal(beschreibeAngaben({ zeitzone: '+01:00' }), '');
  assert.equal(beschreibeAngaben(undefined), '');
});

test('jede Frage meldet ihre Antwort unter dem Feldnamen, nicht unter dem Anzeigenamen', () => {
  for (const name of Object.keys(SKALEN)) assert.match(zeichneFrage(name), new RegExp(`data-name="${name}" data-wert="5"`), name);
  assert.match(zeichneFrage('anstrengung', { anstrengung: 0 }), /data-wert="0"\s+aria-pressed="true"/);
  assert.equal(zeichneFrage('anstrengung').includes('aria-pressed="true"'), false);
});
