// Prüft Seiten, Sekunden und Reserve beim Eintragen (Auftrag, Kapitel 3 und Schritt A2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { haltezeitVon, letzteReihe, summeVon, vergleiche } from '../../app/auswertung.js';
import { beschreibeBestwert, leistungenIn } from '../../app/bestwerte.js';
import { oeffne, tausche, unterschiede } from '../../app/korrektur.js';
import { zeichneErgebnisse } from '../../app/zusammenfassung.js';
import { alsEintraege, beendeUebung, neuesTraining, starteUebung } from '../../app/training.js';
import {
  beschreibeReihe, fragtNachReserve, loescheZahl, nenneWert, nimmZurueck, reiheVon, schlageVor, seiteVon, trageEin, trageReserveEin, trageRundeEin,
  ueberspringeRechts,
} from '../../app/zahlen.js';

const JETZT = Date.UTC(2026, 11, 28, 8);
const DAUER = { stufenintervall: 450, intervallsatz: 540, supersatz: 480, hochintensitaet: 240, zirkel: 1200 };
function neu(methode, uebungen = 1) {
  const gruppe = {
    dauerSekunden: DAUER[methode],
    uebungen: Array.from({ length: uebungen }, (_, stelle) => ({ varianteId: `v${stelle}`, ...(methode === 'zirkel' && { wiederholungen: 6 + stelle }) })),
  };
  return neuesTraining({ id: 'e', methode, gruppen: [gruppe] }, [gruppe], { jetzt: JETZT });
}
const ORT = { gruppe: 0, stelle: 0 };
const einseitig = (training, ...zahlen) => zahlen.reduce((bisher, wiederholungen) =>
  trageEin(bisher, { ...ORT, wiederholungen, einseitig: true }, JETZT), training);
const halte = (training, ...zahlen) => zahlen.reduce((bisher, sekunden) => trageEin(bisher, { ...ORT, sekunden }, JETZT), training);
const kern = (training, stelle = 0) => reiheVon(training, 0, stelle).filter((platz) => platz.wiederholungen !== undefined || platz.sekunden !== undefined)
  .map(({ nummer, wiederholungen, sekunden, seiten }) => ({ nummer, ...(wiederholungen !== undefined && { wiederholungen }), ...(sekunden !== undefined && { sekunden }), ...(seiten && { seiten }) }));
const gespeichert = (training) => alsEintraege(beendeUebung(starteUebung(training, JETZT), JETZT + 600_000));
const JA = () => true;
const NEIN = () => false;

// Seiten

test('Seiten: Links 10, rechts 8 ergibt 8 Wiederholungen und die Gesamtzahl 18', () => {
  const training = einseitig(neu('intervallsatz'), 10, 8);
  assert.deepEqual(kern(training), [{ nummer: 1, wiederholungen: 8, seiten: { links: 10, rechts: 8 } }]);
  const { eintrag, saetze } = gespeichert(training);
  assert.equal(summeVon(eintrag.methode, saetze, JA), 18);
});

test('Seiten: Eine alte 10 ohne Seiten zählt weiter 20', () => {
  assert.equal(summeVon('intervallsatz', [{ varianteId: 'v', wiederholungen: 10 }], JA), 20);
  assert.equal(summeVon('intervallsatz', [{ varianteId: 'v', wiederholungen: 10 }], NEIN), 10);
});

test('Seiten: Erst links, dann rechts, danach der nächste Satz', () => {
  let training = neu('intervallsatz');
  const seite = () => seiteVon(training, { ...ORT, einseitig: true });
  assert.equal(seite(), 'links');
  training = einseitig(training, 10);
  assert.equal(seite(), 'rechts');
  training = einseitig(training, 10);
  assert.equal(seite(), 'links');
  training = einseitig(training, 9, 7);
  assert.deepEqual(kern(training).map(({ nummer, wiederholungen }) => [nummer, wiederholungen]), [[1, 10], [2, 7]]);
});

test('Seiten: Beidseitige Übungen und der Zirkel fragen nie nach einer Seite', () => {
  assert.equal(seiteVon(neu('intervallsatz'), { ...ORT, einseitig: false }), undefined);
  assert.equal(seiteVon(neu('zirkel'), { ...ORT, einseitig: true }), undefined);
});

test('Seiten: Für rechts steht dieselbe Zahl wie links hervorgehoben da', () => {
  const vorschlag = (training) => schlageVor(training, { ...ORT, einseitig: true });
  assert.deepEqual(vorschlag(einseitig(neu('intervallsatz'), 12)), { zahlen: [11, 12, 13], wahrscheinlich: 12 });
  assert.deepEqual(vorschlag(einseitig(neu('stufenintervall'), 5, 5, 6)), { zahlen: [5, 6, 7], wahrscheinlich: 6 });
  assert.deepEqual(vorschlag(einseitig(neu('stufenintervall'), 1)), { zahlen: [0, 1, 2], wahrscheinlich: 1 });
  assert.deepEqual(vorschlag(einseitig(neu('intervallsatz'), 0)), { zahlen: [0, 1, 2], wahrscheinlich: 0 });
});

test('Seiten: Die Stufen gehen nach der linken Zahl weiter', () => {
  const training = einseitig(neu('stufenintervall'), 5, 5, 6, 4);
  assert.deepEqual(schlageVor(training, { ...ORT, einseitig: true }), { zahlen: [5, 6, 7], wahrscheinlich: 7 });
});

test('Seiten: Rechts lässt sich überspringen, dann gilt die eine Zahl ohne Seiten', () => {
  const training = ueberspringeRechts(einseitig(neu('intervallsatz'), 10), ORT);
  assert.deepEqual(kern(training), [{ nummer: 1, wiederholungen: 10 }]);
  assert.equal(seiteVon(training, { ...ORT, einseitig: true }), 'links');
  assert.deepEqual(kern(einseitig(training, 9)).at(-1), { nummer: 2, wiederholungen: 9 });
  assert.equal(summeVon('intervallsatz', gespeichert(training).saetze, JA), 20);
});

test('Seiten: Fehlt rechts beim Speichern, steht das nicht als gemessen da', () => {
  const [satz] = gespeichert(einseitig(neu('intervallsatz'), 10)).saetze;
  assert.equal(satz.wiederholungen, 10);
  assert.equal('seiten' in satz, false);
  assert.equal('wartet' in satz, false);
});

test('Seiten: Rückgängig nimmt immer nur eine Seite zurück', () => {
  let training = nimmZurueck(einseitig(neu('intervallsatz'), 10, 8));
  assert.equal(seiteVon(training, { ...ORT, einseitig: true }), 'rechts');
  assert.deepEqual(kern(training), [{ nummer: 1, wiederholungen: 10 }]);
  training = nimmZurueck(training);
  assert.deepEqual(kern(training), []);
});

test('Seiten: Ein ausgewählter Satz fängt wieder links an und behält rechts, bis eine neue Zahl kommt', () => {
  let training = einseitig(neu('intervallsatz'), 10, 8, 9, 9);
  const wahl = { ...ORT, nummer: 1, einseitig: true };
  assert.equal(seiteVon(training, wahl), 'links');
  assert.equal(schlageVor(training, wahl).wahrscheinlich, 10);
  training = trageEin(training, { ...wahl, wiederholungen: 7 }, JETZT);
  assert.deepEqual(kern(training)[0], { nummer: 1, wiederholungen: 7, seiten: { links: 7, rechts: 8 } });
  assert.equal(schlageVor(training, { ...ORT, einseitig: true }).wahrscheinlich, 8);
  assert.deepEqual(kern(einseitig(training, 6))[0], { nummer: 1, wiederholungen: 6, seiten: { links: 7, rechts: 6 } });
});

test('Seiten: Es wartet immer nur ein Satz auf rechts', () => {
  let training = einseitig(neu('intervallsatz'), 10, 10, 9); // Satz 2 wartet
  training = trageEin(training, { ...ORT, nummer: 1, wiederholungen: 12, einseitig: true }, JETZT);
  training = einseitig(training, 11);
  assert.deepEqual(kern(training), [
    { nummer: 1, wiederholungen: 11, seiten: { links: 12, rechts: 11 } },
    { nummer: 2, wiederholungen: 9 },
  ]);
  assert.equal(seiteVon(training, { ...ORT, einseitig: true }), 'links');
});

test('Seiten: Im Übungspaar wartet jede Übung für sich', () => {
  let training = trageEin(neu('supersatz', 2), { gruppe: 0, stelle: 0, wiederholungen: 4, einseitig: true }, JETZT);
  training = trageEin(training, { gruppe: 0, stelle: 1, wiederholungen: 10, einseitig: true }, JETZT);
  training = trageEin(training, { gruppe: 0, stelle: 0, wiederholungen: 3, einseitig: true }, JETZT);
  assert.deepEqual(kern(training, 0)[0].seiten, { links: 4, rechts: 3 });
  assert.equal(seiteVon(training, { gruppe: 0, stelle: 1, einseitig: true }), 'rechts');
});

test('Seiten: Beim Hochintensitätssatz füllen links und rechts je alle Runden', () => {
  const training = einseitig(neu('hochintensitaet'), 9, 8);
  assert.equal(kern(training).length, 8);
  assert.ok(kern(training).every(({ wiederholungen, seiten }) => wiederholungen === 8 && seiten.links === 9 && seiten.rechts === 8));
});

test('Seiten: Löschen entfernt beide Seiten', () => {
  assert.deepEqual(kern(loescheZahl(einseitig(neu('intervallsatz'), 10, 8), { ...ORT, nummer: 1 })), []);
});

test('Seiten: Verschiedene Zahlen stehen mit Schrägstrich da', () => {
  const reihe = reiheVon(einseitig(neu('intervallsatz'), 10, 8, 9, 9), 0, 0);
  assert.equal(beschreibeReihe('intervallsatz', reihe, true), '10/8 · 9 · – links/rechts');
});

test('Seiten: Der Bestwert geht von der schwächeren Seite aus', () => {
  const ungleich = gespeichert(einseitig(neu('intervallsatz'), 12, 6));
  const gleich = gespeichert(einseitig(neu('intervallsatz'), 8, 8));
  const summe = ({ eintrag, saetze }) => leistungenIn({ ...eintrag, saetze }, JA)[0].leistung.summe;
  assert.equal(summe(ungleich), 12);
  assert.equal(summe(gleich), 16);
});

test('Seiten: Beim nächsten Mal gilt für links die linke Zahl', () => {
  const { eintrag, saetze } = gespeichert(einseitig(neu('intervallsatz'), 10, 8));
  const zuletzt = letzteReihe([{ ...eintrag, saetze }], { methode: 'intervallsatz', varianteId: 'v0', stelle: 0 });
  assert.deepEqual(zuletzt, [{ nummer: 1, wiederholungen: 8, seiten: { links: 10, rechts: 8 } }]);
  assert.equal(schlageVor(neu('intervallsatz'), { ...ORT, einseitig: true, zuletzt }).wahrscheinlich, 10);
});

// Halteübungen

test('Halten: Gespeichert werden Sekunden ohne Wiederholungen', () => {
  const [satz] = gespeichert(halte(neu('intervallsatz'), 30)).saetze;
  assert.equal(satz.sekunden, 30);
  assert.equal('wiederholungen' in satz, false);
});

test('Halten: Zählt nie bei den Wiederholungen mit, die Haltezeit steht für sich', () => {
  const saetze = [{ varianteId: 'a', sekunden: 40 }, { varianteId: 'a', sekunden: 30 }, { varianteId: 'b', wiederholungen: 8 }];
  assert.equal(summeVon('intervallsatz', saetze, NEIN), 8);
  assert.equal(haltezeitVon('intervallsatz', saetze, NEIN), 70);
  assert.equal(haltezeitVon('intervallsatz', [{ varianteId: 'a', sekunden: 20, seiten: { links: 25, rechts: 20 } }], JA), 45);
  assert.equal(haltezeitVon('intervallsatz', [{ varianteId: 'a', sekunden: 20 }], JA), 40);
});

test('Halten: Vorschläge gehen in Schritten von 5 Sekunden', () => {
  const vorschlag = (training, mehr) => schlageVor(training, { ...ORT, halteuebung: true, ...mehr });
  assert.deepEqual(vorschlag(neu('intervallsatz')), { zahlen: [20, 30, 40], wahrscheinlich: 30 });
  assert.deepEqual(vorschlag(halte(neu('intervallsatz'), 32)), { zahlen: [27, 32, 37], wahrscheinlich: 32 });
  assert.deepEqual(vorschlag(neu('stufenintervall')), { zahlen: [5, 10, 15], wahrscheinlich: 5 });
  assert.deepEqual(vorschlag(halte(neu('stufenintervall'), 5, 10)), { zahlen: [5, 10, 15], wahrscheinlich: 15 });
  assert.deepEqual(vorschlag(neu('intervallsatz'), { zuletzt: [{ nummer: 1, sekunden: 45 }] }), { zahlen: [40, 45, 50], wahrscheinlich: 45 });
});

test('Halten: Alte Zahlen der anderen Zählart geben keinen Vorschlag', () => {
  assert.equal(schlageVor(neu('intervallsatz'), { ...ORT, halteuebung: true, zuletzt: [{ nummer: 1, wiederholungen: 12 }] }).wahrscheinlich, 30);
  assert.equal(schlageVor(neu('intervallsatz'), { ...ORT, zuletzt: [{ nummer: 1, sekunden: 45 }] }).wahrscheinlich, 10);
});

test('Halten: Auch hier geht es mit zwei Seiten, es gilt die kürzere Zeit', () => {
  let training = trageEin(neu('intervallsatz'), { ...ORT, sekunden: 30, einseitig: true }, JETZT);
  assert.equal(schlageVor(training, { ...ORT, einseitig: true, halteuebung: true }).wahrscheinlich, 30);
  training = trageEin(training, { ...ORT, sekunden: 25, einseitig: true }, JETZT);
  assert.deepEqual(kern(training), [{ nummer: 1, sekunden: 25, seiten: { links: 30, rechts: 25 } }]);
});

test('Halten: Im Zirkel gilt die Zahl aus der Einheit als Sekunden', () => {
  const training = trageRundeEin(neu('zirkel', 2), 0, JETZT, (varianteId) => varianteId === 'v1');
  assert.deepEqual(kern(training, 0), [{ nummer: 1, wiederholungen: 6 }]);
  assert.deepEqual(kern(training, 1), [{ nummer: 1, sekunden: 7 }]);
});

test('Halten: Die Reihe nennt die Sekunden', () => {
  assert.equal(beschreibeReihe('intervallsatz', reiheVon(halte(neu('intervallsatz'), 30, 40), 0, 0)), '30\u00a0s · 40\u00a0s · –');
});

test('Halten: Der Bestwert ist die längste Haltezeit', () => {
  const { eintrag, saetze } = gespeichert(halte(neu('stufenintervall'), 20, 45, 30));
  const [{ leistung }] = leistungenIn({ ...eintrag, saetze }, NEIN);
  assert.deepEqual(leistung, { sekunden: 45 });
  assert.equal(beschreibeBestwert(leistung), '45\u00a0s gehalten');
});

test('Halten: Ohne Wiederholungen gibt es keinen Vergleich in Wiederholungen', () => {
  const heute = gespeichert(halte(neu('intervallsatz'), 30));
  const damals = { ...heute.eintrag, id: 'alt', beginn: '2026-12-01T08:00:00.000Z', saetze: heute.saetze };
  assert.equal(vergleiche([damals], { ...heute.eintrag, saetze: heute.saetze }, NEIN).unterschied, undefined);
});

// Reserve

const FRAGT = { ...ORT, reserve: true };

test('Reserve: Gefragt wird nur nach Satz 3 im Intervallsatz bei passenden Übungen', () => {
  const zwei = [12, 10].reduce((bisher, wiederholungen) => trageEin(bisher, { ...ORT, wiederholungen }, JETZT), neu('intervallsatz'));
  assert.equal(fragtNachReserve(zwei, FRAGT), false);
  const drei = trageEin(zwei, { ...ORT, wiederholungen: 9 }, JETZT);
  assert.equal(fragtNachReserve(drei, FRAGT), true);
  assert.equal(fragtNachReserve(drei, { ...ORT, reserve: false }), false);
  const stufen = [1, 2, 3].reduce((bisher, wiederholungen) => trageEin(bisher, { ...ORT, wiederholungen }, JETZT), neu('stufenintervall'));
  assert.equal(fragtNachReserve(stufen, FRAGT), false);
});

test('Reserve: Steht am dritten Satz, ist null eine echte Angabe und lässt sich wieder wegnehmen', () => {
  const drei = [12, 10, 9].reduce((bisher, wiederholungen) => trageEin(bisher, { ...ORT, wiederholungen }, JETZT), neu('intervallsatz'));
  const training = trageReserveEin(drei, { ...ORT, wert: 0 });
  assert.deepEqual(gespeichert(training).saetze.map(({ reserve }) => reserve), [undefined, undefined, 0]);
  const ohne = trageReserveEin(training, { ...ORT, wert: undefined });
  assert.equal('reserve' in gespeichert(ohne).saetze[2], false);
  assert.equal(nimmZurueck(ohne).saetze.find(({ nummer }) => nummer === 3).reserve, 0);
});

test('Reserve: Eine geänderte Zahl behält sie, ein gelöschter Satz nimmt sie mit', () => {
  const drei = [12, 10, 9].reduce((bisher, wiederholungen) => trageEin(bisher, { ...ORT, wiederholungen }, JETZT), neu('intervallsatz'));
  const mit = trageReserveEin(drei, { ...ORT, wert: 2 });
  assert.equal(gespeichert(trageEin(mit, { ...ORT, nummer: 3, wiederholungen: 8 }, JETZT)).saetze[2].reserve, 2);
  assert.equal(gespeichert(loescheZahl(mit, { ...ORT, nummer: 3 })).saetze.length, 2);
});

// Ändern

test('Ändern: Seiten, Sekunden und Reserve überstehen Öffnen und Speichern unverändert', () => {
  for (const training of [einseitig(neu('intervallsatz'), 10, 8), halte(neu('intervallsatz'), 30), trageReserveEin(
    [12, 10, 9].reduce((bisher, wiederholungen) => trageEin(bisher, { ...ORT, wiederholungen }, JETZT), neu('intervallsatz')), { ...ORT, wert: 1 })]) {
    const bisher = gespeichert(training);
    assert.deepEqual(unterschiede(oeffne(bisher), bisher), []);
  }
});

test('Ändern: Eine getauschte Übung übernimmt die Zahl in ihrer eigenen Zählart', () => {
  const offen = (training) => oeffne(gespeichert(training));
  const satz = (training) => alsEintraege(training).saetze[0];
  const beidseitig = satz(tausche(offen(einseitig(neu('intervallsatz'), 10, 8)), 0, 0, 'x', {}));
  assert.equal(beidseitig.wiederholungen, 8);
  assert.equal('seiten' in beidseitig, false);
  const gehalten = satz(tausche(offen(einseitig(neu('intervallsatz'), 10, 8)), 0, 0, 'x', { halteuebung: true }));
  assert.deepEqual([gehalten.sekunden, gehalten.wiederholungen], [8, undefined]);
  const gezaehlt = satz(tausche(offen(halte(neu('intervallsatz'), 30)), 0, 0, 'x', {}));
  assert.deepEqual([gezaehlt.wiederholungen, gezaehlt.sekunden], [30, undefined]);
});

test('solange die Zahl für rechts noch kommt, zählt nur links', () => {
  const wartend = [{ varianteId: 'v', wiederholungen: 10, wartet: true }];
  assert.equal(summeVon('intervallsatz', wartend, JA), 10);
  assert.equal(haltezeitVon('intervallsatz', [{ varianteId: 'v', sekunden: 30, wartet: true }], JA), 30);
});

test('ein Platz zeigt, dass rechts noch fehlt, aber nie drei Zahlen', () => {
  assert.equal(nenneWert({ wiederholungen: 10, wartet: true }), '10/–');
  assert.equal(nenneWert({ sekunden: 30, wartet: true }), '30/–\u00a0s');
  // Beim Ändern gilt die alte Zahl für rechts weiter, bis die neue da ist.
  assert.equal(nenneWert({ wiederholungen: 2, seiten: { links: 3, rechts: 2 }, wartet: true }), '3/2');
});

test('die Reihe sagt dazu, wofür zwei Zahlen stehen', () => {
  const reihe = [{ nummer: 1, wiederholungen: 8, seiten: { links: 10, rechts: 8 } }, { nummer: 2, wiederholungen: 8 }];
  assert.equal(beschreibeReihe('intervallsatz', reihe, true), '10/8 · 8 links/rechts');
  assert.equal(beschreibeReihe('intervallsatz', reihe.slice(1).map((platz) => ({ ...platz, nummer: 1 })), true), '8 pro Seite');
});

test('nach dem Ende einer Übung zählt eine Zahl ohne rechts in Zeile und Gesamtzahl gleich', () => {
  const gruppen = [{ dauerSekunden: 540, uebungen: [{ varianteId: 'v' }] }];
  const katalog = { istEinseitig: JA, nameVon: () => 'Ausfallschritt' };
  const offen = starteUebung(neuesTraining({ id: 'e', methode: 'intervallsatz', gruppen }, gruppen, { jetzt: 0 }), 0);
  const fertig = beendeUebung(trageEin(offen, { gruppe: 0, stelle: 0, wiederholungen: 6, einseitig: true }, 1000), 60_000);
  const html = zeichneErgebnisse(fertig, [0], katalog);
  assert.match(html, /12 × Ausfallschritt<small class="leise">6 · – · – pro Seite</);
});
