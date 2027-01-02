// Prüft das Ändern einer Einheit vor dem Training (Konzept, Kapitel 3.3 und 9.3).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aendereDauer, aendereVariante, aendereWiederholungen, beschreibeAbweichung, beschreibeUmfang, entferneNachbrenner, entferneUebung, ergaenzeUebung,
  fuegeGruppeHinzu, gesamtDauer, gingeVerloren, naechsteNachbrennerDauer, ordneAuswahl, tauscheUebung, verschiebeGruppe, verstelleDauer, weichtAb,
} from '../../app/einheit.js';

const stufen = () => [
  { dauerSekunden: 450, uebungen: [{ varianteId: 'a', buchtext: 'A', hinweis: 'im Wechsel' }] },
  { dauerSekunden: 450, uebungen: [{ varianteId: 'b', buchtext: 'B' }] },
];
const paare = () => [{ dauerSekunden: 480, uebungen: [{ varianteId: 'a' }, { varianteId: 'b' }] }];
const zirkel = () => [{ dauerSekunden: 1200, uebungen: [{ varianteId: 'a', wiederholungen: 6 }, { varianteId: 'b', wiederholungen: 12 }] }];
const ids = (gruppen) => gruppen.map(({ uebungen }) => uebungen.map(({ varianteId }) => varianteId));

// Tauschen

test('Tauschen ersetzt nur die gewählte Übung und behält die Dauer', () => {
  const neu = tauscheUebung(stufen(), 0, 0, 'x');
  assert.deepEqual(ids(neu), [['x'], ['b']]);
  assert.equal(neu[0].dauerSekunden, 450);
});

test('Tauschen nimmt Buchtext und Hinweis der alten Übung nicht mit', () => {
  assert.deepEqual(tauscheUebung(stufen(), 0, 0, 'x')[0].uebungen[0], { varianteId: 'x' });
});

test('Tauschen im Zirkel behält die Zahl der Wiederholungen', () => {
  assert.deepEqual(tauscheUebung(zirkel(), 0, 1, 'x')[0].uebungen[1], { varianteId: 'x', wiederholungen: 12 });
});

test('Änderungen lassen den Buchplan unberührt', () => {
  const plan = stufen();
  tauscheUebung(plan, 0, 0, 'x');
  entferneUebung(plan, 0, 0);
  aendereDauer(plan, 0, 'stufenintervall', 1);
  assert.deepEqual(plan, stufen());
});

// Entfernen

test('Entfernen der einzigen Übung nimmt auch ihren Timer weg', () => {
  assert.deepEqual(ids(entferneUebung(stufen(), 0, 0)), [['b']]);
});

test('Entfernen aus einem Übungspaar lässt die andere Übung stehen', () => {
  assert.deepEqual(ids(entferneUebung(paare(), 0, 0)), [['b']]);
});

// Hinzufügen

test('eine neue Übung bekommt die übliche Dauer der Methode', () => {
  const neu = fuegeGruppeHinzu(stufen(), 'stufenintervall', 'x');
  assert.deepEqual(neu[2], { dauerSekunden: 450, uebungen: [{ varianteId: 'x' }] });
});

test('im Zirkel kommt die neue Übung in dieselbe Runde', () => {
  const neu = fuegeGruppeHinzu(zirkel(), 'zirkel', 'x');
  assert.deepEqual(ids(neu), [['a', 'b', 'x']]);
  assert.equal(neu[0].uebungen[2].wiederholungen, 10);
});

test('ein leerer Zirkel lässt sich wieder füllen', () => {
  assert.deepEqual(fuegeGruppeHinzu([], 'zirkel', 'x'),
    [{ dauerSekunden: 1200, uebungen: [{ varianteId: 'x', wiederholungen: 10 }] }]);
});

test('ein halbes Übungspaar lässt sich ergänzen', () => {
  const halb = entferneUebung(paare(), 0, 1);
  assert.deepEqual(ids(ergaenzeUebung(halb, 0, 'x')), [['a', 'x']]);
});

// Nachbrenner

test('ein Nachbrenner ergänzt eine zweite Übung und die Dauer', () => {
  const neu = ergaenzeUebung(stufen(), 0, 'x', 600);
  assert.deepEqual(ids(neu), [['a', 'x'], ['b']]);
  assert.deepEqual(neu.map(({ dauerSekunden }) => dauerSekunden), [600, 450]);
});

test('ohne Nachbrenner gilt wieder die übliche Dauer, die Einheit entspricht dann dem Plan', () => {
  assert.equal(weichtAb(stufen(), entferneNachbrenner(ergaenzeUebung(stufen(), 0, 'x', 600), 0, 1)), false);
});

test('auch die erste Übung eines Nachbrenners lässt sich entfernen', () => {
  assert.deepEqual(entferneNachbrenner(ergaenzeUebung(stufen(), 0, 'x', 600), 0, 0)[0],
    { dauerSekunden: 450, uebungen: [{ varianteId: 'x' }] });
});

test('spontan muss die Dauer des Nachbrenners länger sein als die Zeit, die schon läuft', () => {
  assert.equal(naechsteNachbrennerDauer(600, 100), 600);
  assert.equal(naechsteNachbrennerDauer(600, 600), 630);
  assert.equal(naechsteNachbrennerDauer(600, 641), 660);
});

// Dauer

test('die Dauer ändert sich im Takt der Methode', () => {
  assert.equal(aendereDauer(stufen(), 0, 'stufenintervall', 1)[0].dauerSekunden, 480);
  assert.equal(aendereDauer(stufen(), 0, 'stufenintervall', -1)[0].dauerSekunden, 420);
  assert.equal(aendereDauer([{ dauerSekunden: 540, uebungen: [] }], 0, 'intervallsatz', 1)[0].dauerSekunden, 720);
  assert.equal(aendereDauer(paare(), 0, 'supersatz', -1)[0].dauerSekunden, 240);
  assert.equal(aendereDauer([{ dauerSekunden: 240, uebungen: [] }], 0, 'hochintensitaet', 1)[0].dauerSekunden, 270);
  assert.equal(aendereDauer(zirkel(), 0, 'zirkel', -1)[0].dauerSekunden, 1140);
});

test('die Dauer fällt nie unter einen Takt und steigt nie über eine Stunde', () => {
  assert.equal(aendereDauer([{ dauerSekunden: 180, uebungen: [] }], 0, 'intervallsatz', -1)[0].dauerSekunden, 180);
  assert.equal(aendereDauer([{ dauerSekunden: 3600, uebungen: [] }], 0, 'zirkel', 1)[0].dauerSekunden, 3600);
});

test('die Gesamtdauer ist die Summe aller Timer', () => {
  assert.equal(gesamtDauer(stufen()), 900);
  assert.equal(gesamtDauer([]), 0);
});

test('zur Dauer steht dabei, wie viele Sätze oder Runden hineinpassen', () => {
  assert.equal(beschreibeUmfang('intervallsatz', 540), '3 Sätze');
  assert.equal(beschreibeUmfang('intervallsatz', 180), '1 Satz');
  assert.equal(beschreibeUmfang('supersatz', 480), '2 Supersätze');
  assert.equal(beschreibeUmfang('hochintensitaet', 240), '8 Runden');
  assert.equal(beschreibeUmfang('stufenintervall', 450), '');
  assert.equal(beschreibeUmfang('zirkel', 1200), '');
});

test('die Dauer eines spontanen Nachbrenners fällt nicht unter die Zeit, die schon läuft', () => {
  assert.equal(verstelleDauer(600, 'stufenintervall', 1, 570), 630);
  assert.equal(verstelleDauer(600, 'stufenintervall', -1, 570), 570);
  assert.equal(verstelleDauer(570, 'stufenintervall', -1, 570), 570);
  assert.equal(verstelleDauer(3600, 'stufenintervall', 1, 570), 3600);
});

// Wiederholungen im Zirkel

test('Wiederholungen im Zirkel lassen sich ändern, aber nie unter 1', () => {
  assert.equal(aendereWiederholungen(zirkel(), 0, 0, 1)[0].uebungen[0].wiederholungen, 7);
  assert.equal(aendereWiederholungen([{ uebungen: [{ varianteId: 'a', wiederholungen: 1 }] }], 0, 0, -1)[0].uebungen[0].wiederholungen, 1);
});

// Abweichung vom Plan

test('erkennt, ob die Einheit vom Plan abweicht', () => {
  assert.equal(weichtAb(stufen(), stufen()), false);
  assert.equal(weichtAb(stufen(), aendereDauer(stufen(), 0, 'stufenintervall', 1)), true);
});

test('hin und zurück geändert gilt nicht als Abweichung', () => {
  const zurueck = aendereDauer(aendereDauer(stufen(), 0, 'stufenintervall', 1), 0, 'stufenintervall', -1);
  assert.equal(weichtAb(stufen(), zurueck), false);
});

test('zurück auf die Übung aus dem Buch getauscht gilt nicht als Abweichung', () => {
  assert.equal(weichtAb(stufen(), tauscheUebung(tauscheUebung(stufen(), 0, 0, 'x'), 0, 0, 'a')), false);
});

// Was ist anders? Für die Frage „Nur heute oder ab jetzt immer?“

const name = (varianteId) => varianteId.toUpperCase();
const anders = (plan, gruppen) => beschreibeAbweichung(plan, gruppen, name);

test('ein Tausch nennt die neue und die fehlende Übung', () => {
  assert.deepEqual(anders(stufen(), tauscheUebung(stufen(), 0, 0, 'x')), ['Neu: X', 'Nicht mehr dabei: A']);
});

test('eine andere Dauer steht mit beiden Werten da', () => {
  assert.deepEqual(anders(stufen(), aendereDauer(stufen(), 1, 'stufenintervall', 1)), ['B: 8:00 statt 7:30']);
});

test('ein Nachbrenner nennt die zweite Übung und die neue Dauer', () => {
  assert.deepEqual(anders(stufen(), ergaenzeUebung(stufen(), 0, 'x', 600)), ['Neu: X', 'A + X: 10:00 statt 7:30']);
});

test('andere Wiederholungen im Zirkel stehen mit beiden Werten da', () => {
  assert.deepEqual(anders(zirkel(), aendereWiederholungen(zirkel(), 0, 0, 1)), ['A: 7 × statt 6 ×']);
});

test('eine andere Reihenfolge wird erkannt', () => {
  assert.deepEqual(anders(stufen(), verschiebeGruppe(stufen(), 0, 1)), ['Andere Reihenfolge']);
  assert.deepEqual(anders(paare(), [{ dauerSekunden: 480, uebungen: [{ varianteId: 'b' }, { varianteId: 'a' }] }]), ['Andere Reihenfolge']);
});

test('ohne Abweichung gibt es nichts zu beschreiben', () => {
  assert.deepEqual(anders(stufen(), stufen()), []);
});

// Kurztraining

test('im Kurztraining bekommt eine neue Übung die kürzere Dauer', () => {
  assert.equal(fuegeGruppeHinzu([], 'stufenintervall', 'x', true)[0].dauerSekunden, 270);
  assert.equal(fuegeGruppeHinzu([], 'zirkel', 'x', true)[0].dauerSekunden, 540);
  assert.equal(fuegeGruppeHinzu([], 'hochintensitaet', 'x', true)[0].dauerSekunden, 240);
});

test('ohne Nachbrenner gilt im Kurztraining wieder die kürzere Dauer', () => {
  const kurz = fuegeGruppeHinzu([], 'stufenintervall', 'a', true);
  assert.equal(entferneNachbrenner(ergaenzeUebung(kurz, 0, 'x', 600), 0, 1, true)[0].dauerSekunden, 270);
});

// Auswahl

const uebungen = [
  { id: 'ls', name: 'Liegestütz', bereich: 'Drücken' },
  { id: 'mp', name: 'Military Press', bereich: 'Drücken' },
  { id: 'tz', name: 'Türziehen', bereich: 'Ziehen' },
  { id: 'kb', name: 'Kniebeuge', bereich: 'Beine' },
  { id: 'su', name: 'Superman', bereich: 'Core' },
];
const varianten = [
  { id: 'su1', uebungId: 'su' }, { id: 'mp1', uebungId: 'mp' }, { id: 'ls2', uebungId: 'ls', winkel: 'Füße erhöht' },
  { id: 'ls1', uebungId: 'ls' }, { id: 'kb1', uebungId: 'kb' }, { id: 'tz1', uebungId: 'tz' },
];

test('die Auswahl beginnt mit dem Bereich der Übung', () => {
  assert.deepEqual(ordneAuswahl(uebungen, varianten, ['Beine']).map(({ bereich }) => bereich),
    ['Beine', 'Drücken', 'Ziehen', 'Core']);
});

test('bei einer gemischten Einheit stehen beide Bereiche vorne', () => {
  assert.deepEqual(ordneAuswahl(uebungen, varianten, ['Beine', 'Core']).map(({ bereich }) => bereich),
    ['Beine', 'Core', 'Drücken', 'Ziehen']);
});

test('in jedem Bereich steht die Auswahl nach Namen, die Grundform zuerst', () => {
  assert.deepEqual(ordneAuswahl(uebungen, varianten, ['Drücken'])[0].eintraege, [
    { varianteId: 'ls1', name: 'Liegestütz' },
    { varianteId: 'ls2', name: 'Liegestütz, Füße erhöht' },
    { varianteId: 'mp1', name: 'Military Press' },
  ]);
});

test('eigene Varianten stehen erst in der Auswahl, wenn sie benutzt werden, eigene Übungen sofort', () => {
  const eigene = [
    { id: 'ls-5', uebungId: 'ls', gewichtKg: 5, eigen: true }, { id: 'ls-10', uebungId: 'ls', gewichtKg: 10, eigen: true },
    { id: 'ls-20', uebungId: 'ls', gewichtKg: 20, eigen: true },
    { id: 'ei1', uebungId: 'ei', eigen: true, winkel: null }, { id: 'ei-5', uebungId: 'ei', gewichtKg: 5, eigen: true },
  ];
  const mitEigener = [...uebungen, { id: 'ei', name: 'Handstand', bereich: 'Drücken', eigen: true }];
  assert.deepEqual(ordneAuswahl(mitEigener, [...varianten, ...eigene], ['Drücken'], new Set(['ls-10', 'ls-5']))[0].eintraege.map(({ varianteId }) => varianteId),
    ['ei1', 'ls1', 'ls-5', 'ls-10', 'ls2', 'mp1']);
});

test('eine eigene Übung mit Griffen steht erst in der Auswahl, wenn sie so benutzt wird', () => {
  const eigene = [{ id: 'ei1', uebungId: 'ei', eigen: true }, { id: 'ei-hoch', uebungId: 'ei', eigen: true, griffe: 'hohe Griffe' }];
  const nurEigene = [{ id: 'ei', name: 'Handstand', bereich: 'Drücken', eigen: true }];
  const auswahl = (benutzte) => ordneAuswahl(nurEigene, eigene, ['Drücken'], benutzte)[0].eintraege.map(({ name }) => name);
  assert.deepEqual(auswahl(new Set()), ['Handstand']);
  assert.deepEqual(auswahl(new Set(['ei-hoch'])), ['Handstand', 'Handstand, hohe Griffe']);
});

test('die Auswahl nennt Griffe nur, wenn sie vom Standard der Übung abweichen', () => {
  const uebung = [{ id: 'ls', name: 'Liegestütz', bereich: 'Drücken', standardGriffe: 'hohe Griffe' }];
  const alle = [{ id: 'a', uebungId: 'ls' }, { id: 'b', uebungId: 'ls', griffe: 'hohe Griffe' }];
  assert.deepEqual(ordneAuswahl(uebung, alle, ['Drücken'])[0].eintraege,
    [{ varianteId: 'b', name: 'Liegestütz' }, { varianteId: 'a', name: 'Liegestütz, ohne Griffe' }]);
});

// Bausteine setzen

test('andere Bausteine lassen Hinweis und Wiederholungen stehen, der Buchtext passt nicht mehr', () => {
  assert.deepEqual(aendereVariante(stufen(), 0, 0, 'a-5kg')[0].uebungen[0], { varianteId: 'a-5kg', hinweis: 'im Wechsel' });
  assert.deepEqual(aendereVariante(zirkel(), 0, 1, 'b-5kg')[0].uebungen[1], { varianteId: 'b-5kg', wiederholungen: 12 });
});

test('zurück auf die Bausteine aus dem Plan ist keine Abweichung mehr', () => {
  const geaendert = aendereVariante(stufen(), 0, 0, 'a-5kg');
  assert.equal(weichtAb(stufen(), geaendert), true);
  assert.equal(weichtAb(stufen(), aendereVariante(geaendert, 0, 0, 'a')), false);
});

test('eine angefangene freie Einheit geht nur verloren, wenn wirklich etwas anderes kommt', () => {
  const eine = { methode: 'intervallsatz', gruppen: [{ dauerSekunden: 540, uebungen: [{ varianteId: 'a' }] }] };
  const andere = { methode: 'intervallsatz', gruppen: [{ dauerSekunden: 540, uebungen: [{ varianteId: 'b' }] }] };
  assert.equal(gingeVerloren(undefined, andere), false);
  assert.equal(gingeVerloren({ methode: 'zirkel', gruppen: [] }, andere), false, 'ohne Übungen');
  assert.equal(gingeVerloren(eine, structuredClone(eine)), false, 'dieselbe Einheit');
  assert.equal(gingeVerloren(eine, andere), true);
  assert.equal(gingeVerloren({ ...eine, methode: 'supersatz' }, eine), true, 'andere Methode');
});
