// Prüft den geführten Ablauf eines Testtermins (Auftrag, Schritt A3).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aendereVersuch, aktuelleStation, alsEintraege, brichMessungAb, felderDer, geaenderterEintrag, gemesseneSekunden, hatAusgelassen, hatSchmerz, hatWerte, holeNach, lageVon, markiere, merkeMessart, naechsterPlatz,
  neuerTermin, nimmWiederAuf, pausenlage, phaseImStufentest, pruefeFelder, pulsIstDa, setzeFeld, starteMessung, stoppeMessung, trageVersuchEin, ueberspringe,
  unterbrich, versucheDer, weiter, zurueck,
} from '../../app/testablauf.js';
import { SCHMERZ } from '../../app/testkatalog.js';

const JETZT = Date.UTC(2026, 11, 29, 9);
const S = 1000;
const neu = (stationen, mehr) => neuerTermin({
  id: 't', art: 'kurztest', rolle: 'regulaer', stationen, protokollversion: 1, angaben: {}, jetzt: JETZT, ...mehr,
});
const bei = (name, mehr = {}) => neu([{ name, stufe: 1, ...mehr }, { name: 'aufwaermen' }]);
const messe = (termin, wert, mehr, jetzt = JETZT) => trageVersuchEin(stoppeMessung(starteMessung(termin, jetzt), jetzt + 60 * S), { wert, ...mehr }, jetzt + 60 * S);
const gespeichert = (termin) => alsEintraege(termin, { ende: JETZT + 600 * S }).filter(([bereich]) => bereich === 'testversuche').map(([, eintrag]) => eintrag);

test('ein neuer Termin steht an der ersten Station und kennt Tag, Zeit und Protokollversion', () => {
  const termin = neu([{ name: 'aufwaermen' }], { protokollversion: 3 });
  assert.equal(termin.datum, '2026-12-29');
  assert.equal(termin.beginn, JETZT);
  assert.match(termin.zeitzone, /^[+-]\d\d:\d\d$/);
  assert.deepEqual([termin.protokollversion, termin.station, lageVon(termin)], [3, 0, 'bereit']);
});

test('weiter führt bis zum Abschluss, zurück höchstens bis zur ersten Station', () => {
  let termin = neu([{ name: 'aufwaermen' }, { name: 'klimmzuege', stufe: 1 }]);
  termin = weiter(starteMessung(termin, JETZT), JETZT);
  assert.equal(aktuelleStation(termin).name, 'klimmzuege');
  assert.equal(termin.timer, undefined, 'Die Zeit der letzten Station läuft nicht weiter.');
  assert.equal(lageVon(termin), 'felder');
  termin = weiter(termin, JETZT);
  assert.equal(lageVon(termin), 'abschluss');
  assert.equal(aktuelleStation(zurueck(termin)).name, 'klimmzuege');
  assert.equal(zurueck(zurueck(zurueck(termin))).station, 0);
});

test('Felder: Knie zur Wand hat drei Versuche je Seite', () => {
  const zeilen = felderDer(bei('knieZurWand', { startseite: 'rechts' }));
  assert.deepEqual(zeilen.map(({ nummer }) => nummer), [1, 2, 3]);
  assert.deepEqual(zeilen[0].zellen.map(({ seite }) => seite), ['links', 'rechts'], 'Die Spalten bleiben immer gleich.');
  assert.equal(new Set(zeilen.flatMap(({ zellen }) => zellen.map(({ schluessel }) => schluessel))).size, 6);
});

test('Felder: Y-Balance hat je Richtung drei Versuche je Seite', () => {
  const zeilen = felderDer(bei('yBalance', { startseite: 'links' }));
  assert.deepEqual(zeilen.map(({ messgroesse, nummer }) => `${messgroesse}${nummer}`), [
    'vorne1', 'vorne2', 'vorne3', 'hintenInnen1', 'hintenInnen2', 'hintenInnen3', 'hintenAussen1', 'hintenAussen2', 'hintenAussen3',
  ]);
});

const fuelle = (termin, eingaben) => eingaben.reduce((bisher, [zeile, zelle, angaben]) => {
  const { schluessel } = felderDer(bisher)[zeile].zellen.filter(Boolean)[zelle];
  return setzeFeld(bisher, schluessel, typeof angaben === 'string' ? { text: angaben } : angaben);
}, termin);

test('Felder werden zu Versuchen, leere fehlen', () => {
  const termin = fuelle(bei('knieZurWand', { startseite: 'rechts' }), [[0, 0, '9,5'], [0, 1, '10'], [2, 1, ' 10,25 ']]);
  assert.deepEqual(gespeichert(termin).map(({ seite, nummer, wert }) => [seite, nummer, wert]), [['links', 1, 9.5], ['rechts', 1, 10], ['rechts', 3, 10.25]]);
  assert.deepEqual(gespeichert(termin)[0], {
    id: 't-001', terminId: 't', test: 'knieZurWand', stufe: 1, seite: 'links', startseite: 'rechts', nummer: 1,
    messgroesse: 'abstand', einheit: 'cm', wert: 9.5, gueltig: true,
  });
});

test('ein ungültiger Versuch bleibt mit Grund stehen und bekommt einen weiteren Platz', () => {
  let termin = fuelle(bei('sprung'), [[0, 0, '180'], [1, 0, '195']]);
  termin = markiere(termin, felderDer(termin)[1].zellen[0].schluessel, 'Bei der Landung nachgesetzt');
  assert.deepEqual(felderDer(termin).map(({ nummer }) => nummer), [1, 2, 3, 4]);
  assert.deepEqual(gespeichert(termin).map(({ wert, gueltig, grund }) => [wert, gueltig, grund]), [[180, true, undefined], [195, false, 'Bei der Landung nachgesetzt']]);
  assert.deepEqual(felderDer(markiere(termin, felderDer(termin)[1].zellen[0].schluessel, undefined)).length, 3, 'Zurückgenommen ist er wieder gültig.');
});

test('mit Seiten bekommt nur die Seite des ungültigen Versuchs einen weiteren Platz', () => {
  let termin = fuelle(bei('schuerzengriff', { startseite: 'links' }), [[0, 1, { text: '2', vorzeichen: 'plus' }]]);
  termin = markiere(termin, felderDer(termin)[0].zellen[1].schluessel, 'Fehlstart');
  assert.deepEqual(felderDer(termin)[2].zellen.map((zelle) => zelle?.seite), [undefined, 'rechts']);
});

test('Lücken sind negativ, Überlappungen positiv, und ohne Angabe fragt die App nach', () => {
  const mit = (angaben) => fuelle(bei('schuerzengriff', { startseite: 'links' }), [[0, 0, angaben]]);
  assert.equal(gespeichert(mit({ text: '3,5', vorzeichen: 'minus' }))[0].wert, -3.5);
  assert.equal(gespeichert(mit({ text: '2', vorzeichen: 'plus' }))[0].wert, 2);
  assert.equal(Object.is(gespeichert(mit({ text: '0', vorzeichen: 'minus' }))[0].wert, 0), true, 'nie minus null');
  assert.match(pruefeFelder(mit('2')), /Lücke oder Überlappung/);
  assert.equal(pruefeFelder(mit('0')), '');
  assert.equal(pruefeFelder(mit({ text: '2', vorzeichen: 'plus' })), '');
});

test('falsche Zahlen fallen auf, leere Felder nicht', () => {
  assert.equal(pruefeFelder(bei('knieZurWand')), '');
  assert.match(pruefeFelder(fuelle(bei('knieZurWand'), [[0, 0, 'abc']])), /Zahl/);
  assert.match(pruefeFelder(fuelle(bei('knieZurWand'), [[0, 0, '95']])), /0 bis 30/);
  assert.match(pruefeFelder(fuelle(bei('klimmzuege'), [[0, 0, '7,5']])), /ganze Zahl/);
  assert.equal(pruefeFelder(fuelle(bei('klimmzuege'), [[0, 0, '7']])), '');
});

test('Seitstütz: erst die Startseite, dann die andere, dann ist die Station fertig', () => {
  let termin = bei('seitstuetz', { startseite: 'rechts' });
  assert.deepEqual(naechsterPlatz(termin), { seite: 'rechts', nummer: 1 });
  termin = messe(termin, 61);
  assert.deepEqual(naechsterPlatz(termin), { seite: 'links', nummer: 1 });
  assert.equal(lageVon(termin), 'bereit');
  termin = messe(termin, 58);
  assert.equal(naechsterPlatz(termin), undefined);
  assert.equal(lageVon(termin), 'fertig');
  assert.deepEqual(gespeichert(termin).map(({ seite, startseite, wert, einheit }) => [seite, startseite, wert, einheit]),
    [['rechts', 'rechts', 61, 'sekunden'], ['links', 'rechts', 58, 'sekunden']]);
});

test('Einbeinstand: Die Seiten wechseln sich ab', () => {
  let termin = bei('einbeinstand', { startseite: 'links' });
  const folge = [];
  while (naechsterPlatz(termin)) {
    folge.push(`${naechsterPlatz(termin).seite} ${naechsterPlatz(termin).nummer}`);
    termin = messe(termin, 20);
  }
  assert.deepEqual(folge, ['links 1', 'rechts 1', 'links 2', 'rechts 2']);
});

test('nach einem ungültigen Versuch ist dieselbe Seite noch einmal dran, überspringen beendet sie', () => {
  let termin = messe(bei('wadenheben', { startseite: 'links' }), 3, { grund: 'Fehlstart' });
  assert.deepEqual(naechsterPlatz(termin), { seite: 'links', nummer: 2 });
  termin = ueberspringe(termin);
  assert.deepEqual(naechsterPlatz(termin), { seite: 'rechts', nummer: 1 });
  termin = ueberspringe(termin);
  assert.equal(lageVon(termin), 'fertig');
  assert.deepEqual(gespeichert(termin).map(({ seite, gueltig, grund, wert }) => [seite, gueltig, grund, wert]), [['links', false, 'Fehlstart', 3]], 'Übersprungenes wird nicht gespeichert.');
});

test('Ausgelassenes lässt sich an derselben Station nachholen, Gemessenes bleibt', () => {
  let termin = ueberspringe(messe(bei('wadenheben', { startseite: 'links' }), 23));
  assert.deepEqual([lageVon(termin), hatAusgelassen(termin)], ['fertig', true]);
  termin = holeNach(termin);
  assert.deepEqual([lageVon(termin), hatAusgelassen(termin)], ['bereit', false]);
  assert.deepEqual(naechsterPlatz(termin), { seite: 'rechts', nummer: 1 });
  assert.deepEqual(gespeichert(messe(termin, 25)).map(({ seite, nummer, wert }) => [seite, nummer, wert]), [['links', 1, 23], ['rechts', 1, 25]]);
});

test('Nachgeholtes bekommt die freie Nummer, keine doppelte', () => {
  let termin = ueberspringe(bei('einbeinstand', { startseite: 'links' }));
  while (naechsterPlatz(termin)) termin = messe(termin, 20);
  termin = holeNach(termin);
  assert.deepEqual(naechsterPlatz(termin), { seite: 'links', nummer: 1 });
  termin = messe(termin, 21);
  assert.equal(lageVon(termin), 'fertig');
  const plaetze = gespeichert(termin).map(({ seite, nummer }) => `${seite} ${nummer}`);
  assert.equal(new Set(plaetze).size, plaetze.length);
});

test('nachholen betrifft nur die aktuelle Station, und nach Schmerz gibt es nichts nachzuholen', () => {
  let termin = neu([{ name: 'klimmzuege', stufe: 1 }, { name: 'wadenheben', stufe: 1, startseite: 'links' }]);
  termin = weiter(ueberspringe(termin), JETZT);
  assert.equal(hatAusgelassen(termin), false);
  assert.equal(holeNach(termin).versuche.length, 1);
  const mitSchmerz = messe(ueberspringe(termin), 5, { grund: SCHMERZ });
  assert.equal(hatAusgelassen(mitSchmerz), false);
});

test('die Stoppuhr zählt ab dem Ende des Vorlaufs und nie über die Obergrenze', () => {
  const start = starteMessung(bei('einbeinstand', { startseite: 'links' }), JETZT);
  assert.equal(lageVon(start), 'laeuft');
  assert.equal(start.timer.start, JETZT + 5 * S);
  assert.equal(gemesseneSekunden(stoppeMessung(start, JETZT + 5 * S + 12_900)), 12);
  assert.equal(gemesseneSekunden(stoppeMessung(start, JETZT + 900 * S)), 45);
  assert.equal(lageVon(stoppeMessung(start, JETZT + 20 * S)), 'eingabe');
  assert.equal(lageVon(stoppeMessung(start, JETZT + 2 * S)), 'bereit', 'Im Vorlauf gibt es nichts zu stoppen.');
});

test('wer die Obergrenze erreicht, bekommt sie vermerkt', () => {
  const termin = messe(messe(bei('einbeinstand', { startseite: 'links' }), 45), 44);
  assert.deepEqual(gespeichert(termin).map(({ obergrenze }) => obergrenze), [true, undefined]);
});

test('ein eingetragener Versuch lässt sich ändern und für ungültig erklären', () => {
  const termin = messe(bei('liegestuetze'), 23);
  const geaendert = aendereVersuch(termin, 0, { wert: 24 });
  assert.deepEqual(versucheDer(geaendert).map(({ wert, grund }) => [wert, grund]), [[24, undefined]]);
  const ungueltig = aendereVersuch(termin, 0, { wert: 23, grund: 'Fehlstart' });
  assert.deepEqual(naechsterPlatz(ungueltig), { nummer: 2 });
  assert.equal(lageVon(aendereVersuch(ungueltig, 0, { wert: 23, grund: undefined })), 'fertig');
});

test('zwischen den anstrengenden Tests zeigt die App die Pause', () => {
  let termin = neu([{ name: 'klimmzuege', stufe: 1 }, { name: 'knieZurWand', stufe: 1, startseite: 'links' }, { name: 'liegestuetze', stufe: 1 }]);
  assert.equal(pausenlage(termin, JETZT), undefined);
  termin = weiter(fuelle(termin, [[0, 0, '8']]), JETZT);
  assert.equal(pausenlage(termin, JETZT + 30 * S), undefined, 'Knie zur Wand braucht keine Pause.');
  termin = weiter(termin, JETZT + 90 * S);
  assert.deepEqual(pausenlage(termin, JETZT + 100 * S), { sekunden: 100, von: 120, bis: 180 });
});

test('zwischen den Seiten gilt die Pause des Tests: Seitstütz 2 Minuten, Brücke 1 Minute', () => {
  const nachEiner = (name) => pausenlage(messe(bei(name, { startseite: 'links' }), 30), JETZT + 80 * S);
  assert.deepEqual(nachEiner('seitstuetz'), { sekunden: 20, von: 120, bis: 120 });
  assert.deepEqual(nachEiner('bruecke'), { sekunden: 20, von: 60, bis: 60 });
  assert.equal(nachEiner('wadenheben'), undefined);
});

test('Stufentest: drei Minuten steigen, dann zweimal 15 Sekunden zählen, das zweite Mal nach 60 Sekunden', () => {
  const phase = (sekunden) => phaseImStufentest(sekunden).name;
  assert.deepEqual([-1, 0, 179.9, 180, 185, 199.9, 200, 235, 240, 254.9, 255].map(phase),
    ['vorlauf', 'steigen', 'steigen', 'hinsetzen', 'zaehlen', 'zaehlen', 'warten', 'gleich', 'zaehlen', 'zaehlen', 'fertig']);
  assert.deepEqual([phaseImStufentest(190), phaseImStufentest(241)].map(({ messgroesse, rest }) => [messgroesse, rest]), [['pulsSofort', 10], ['pulsNach60', 14]]);
});

test('Puls von Hand wird als Zahl aus 15 Sekunden gespeichert, von der Uhr je Minute', () => {
  const mit = (messart, texte) => {
    let termin = merkeMessart(bei('stufentest'), messart);
    termin = starteMessung(termin, JETZT);
    return texte.reduce((bisher, text, stelle) => setzeFeld(bisher, felderDer(bisher)[stelle].zellen[0].schluessel, { text }), termin);
  };
  assert.deepEqual(gespeichert(mit('gezaehlt', ['34', '26'])).map(({ messgroesse, einheit, wert, messart }) => [messgroesse, einheit, wert, messart]),
    [['pulsSofort', 'schlaegeIn15s', 34, 'gezaehlt'], ['pulsNach60', 'schlaegeIn15s', 26, 'gezaehlt']]);
  assert.deepEqual(gespeichert(mit('uhr', ['136', ''])).map(({ einheit, wert, messart }) => [einheit, wert, messart]), [['schlaegeProMinute', 136, 'uhr']]);
  assert.match(pruefeFelder(mit('gezaehlt', ['136', ''])), /15 Sekunden/, 'Wer den Minutenwert eintippt, merkt es.');
  assert.equal(pruefeFelder(mit('uhr', ['136', '104'])), '');
});

test('ein abgebrochener Stufentest bleibt mit seiner Dauer sichtbar und lässt sich wiederholen', () => {
  const start = starteMessung(merkeMessart(bei('stufentest'), 'uhr'), JETZT);
  assert.deepEqual(gespeichert(brichMessungAb(start, JETZT + 4 * S)), [], 'im Vorlauf ist nichts passiert');
  const abgebrochen = brichMessungAb(start, JETZT + 10 * S + 105_400);
  assert.equal(lageVon(abgebrochen), 'bereit');
  assert.deepEqual(gespeichert(abgebrochen).map(({ messgroesse, einheit, wert, gueltig, grund }) => [messgroesse, einheit, wert, gueltig, grund]),
    [['dauer', 'sekunden', 105, false, 'Vor dem Ende abgebrochen']]);
});

test('nach dem Stufentest führt der Weg zurück wieder zu den Pulswerten', () => {
  let termin = starteMessung(merkeMessart(bei('stufentest'), 'uhr'), JETZT);
  termin = setzeFeld(termin, felderDer(termin)[0].zellen[0].schluessel, { text: '136' });
  assert.equal(lageVon(termin), 'laeuft');
  assert.equal(lageVon(zurueck(weiter(termin, JETZT))), 'fertig');
});

test('solange die Pulsuhr noch gebraucht wird, geht es nicht weiter', () => {
  const feld = (termin, stelle) => felderDer(termin)[stelle].zellen[0].schluessel;
  const start = starteMessung(merkeMessart(bei('stufentest'), 'uhr'), JETZT);
  const mitErster = setzeFeld(start, feld(start, 0), { text: '136' });
  for (const sekunden of [-3, 100, 185, 210, 239, 245]) assert.equal(pulsIstDa(mitErster, sekunden), false, String(sekunden));
  assert.equal(pulsIstDa(setzeFeld(mitErster, feld(start, 1), { text: ' ' }), 245), false, 'Ein Leerzeichen ist keine Zahl.');
  assert.equal(pulsIstDa(setzeFeld(mitErster, feld(start, 1), { text: '104' }), 245), true, 'Wer beide Zahlen hat, muss nicht warten.');
  assert.equal(pulsIstDa(start, 255), true, 'Nach dem Ende geht es auch ohne Zahlen weiter.');
});

test('unterbrechen hält die Zeit an, ohne einen Wert zu verlieren', () => {
  const termin = starteMessung(messe(bei('seitstuetz', { startseite: 'links' }), 61), JETZT + 90 * S);
  const pause = unterbrich(termin);
  assert.deepEqual([pause.unterbrochen, pause.timer, versucheDer(pause).length], [true, undefined, 1]);
  assert.equal(nimmWiederAuf(pause).unterbrochen, undefined);
});

test('der fertige Termin hat nur, was erfasst wurde', () => {
  const termin = { ...fuelle(bei('klimmzuege'), [[0, 0, '8']]), angaben: { koffein: false, raumtemperaturC: undefined }, notiz: '  ' };
  const [[bereich, eintrag]] = alsEintraege(termin, { ende: JETZT + 600 * S });
  assert.equal(bereich, 'testtermine');
  assert.deepEqual(eintrag, {
    id: 't', art: 'kurztest', rolle: 'regulaer', datum: '2026-12-29', beginn: '2026-12-29T09:00:00.000Z', ende: '2026-12-29T09:10:00.000Z',
    zeitzone: termin.zeitzone, protokollversion: 1, koffein: false,
  });
  const [[, abgebrochen]] = alsEintraege({ ...termin, notiz: ' neue Schuhe ' }, { ende: JETZT, abgebrochen: true });
  assert.deepEqual([abgebrochen.abgebrochen, abgebrochen.notiz], [true, 'neue Schuhe']);
});

test('hatWerte sagt, ob es etwas zu speichern gibt', () => {
  assert.equal(hatWerte(bei('klimmzuege')), false);
  assert.equal(hatWerte(fuelle(bei('klimmzuege'), [[0, 0, '8']])), true);
  assert.equal(hatWerte(ueberspringe(bei('hang'))), false);
});

test('der Termin übersteht das Speichern auf dem Gerät', () => {
  const termin = fuelle(messe(bei('wadenheben', { startseite: 'links' }), 23), []);
  assert.deepEqual(naechsterPlatz(structuredClone(termin)), naechsterPlatz(termin));
});

test('ein gespeicherter Versuch lässt sich ändern, ungültig machen und wieder zählen', () => {
  const eintrag = { id: 't-001', terminId: 't', test: 'einbeinstand', wert: 45, obergrenze: true, gueltig: true, nummer: 1 };
  const { obergrenze: _, ...ohne } = eintrag;
  assert.deepEqual(geaenderterEintrag(eintrag, { wert: 30 }), { ...ohne, wert: 30 });
  const ungueltig = geaenderterEintrag(eintrag, { wert: 45, grund: 'Fehlstart' });
  assert.deepEqual(ungueltig, { ...eintrag, gueltig: false, grund: 'Fehlstart' });
  assert.deepEqual(geaenderterEintrag(ungueltig, { wert: 45, grund: undefined }), eintrag);
});

test('Schmerz beendet den Test: Es gibt keinen weiteren Versuch, auch nicht für die andere Seite', () => {
  const beginne = (name) => neuerTermin({ id: 't', art: 'zusatztag', stationen: [{ name, stufe: 1, startseite: 'links' }], angaben: {}, jetzt: 0 });
  const waden = trageVersuchEin(beginne('wadenheben'), { wert: 12, grund: 'Schmerz' }, 0);
  assert.equal(naechsterPlatz(waden), undefined);
  assert.equal(lageVon(waden), 'fertig');
  assert.equal(hatSchmerz(waden), true);

  const balance = beginne('yBalance');
  const { schluessel } = felderDer(balance)[0].zellen[0];
  assert.equal(hatSchmerz(balance), false);
  const mit = (grund) => markiere(setzeFeld(balance, schluessel, { text: '60' }), schluessel, grund);
  assert.equal(felderDer(mit('Fehlstart')).length, felderDer(balance).length + 1);
  assert.equal(felderDer(mit('Schmerz')).length, felderDer(balance).length);
  assert.equal(hatSchmerz(mit('Schmerz')), true);
});

test('nach Kennung sortiert bleiben die Versuche in der Reihenfolge des Termins', () => {
  const { stationen } = { stationen: [{ name: 'yBalance', stufe: 1, startseite: 'links' }] };
  let termin = neuerTermin({ id: 't', art: 'zusatztag', stationen, angaben: {}, jetzt: 0 });
  for (const { zellen } of felderDer(termin)) for (const { schluessel } of zellen) termin = setzeFeld(termin, schluessel, { text: '60' });
  const ids = alsEintraege(termin, { ende: 0 }).slice(1).map(([, { id }]) => id);
  assert.equal(ids.length, 18);
  assert.deepEqual(ids.toSorted(), ids);
});
