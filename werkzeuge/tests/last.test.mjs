// Prüft Last, Höhe und Hubarbeit (Auftrag, Anhang 3, Teil 1, 2 und 4).
import test from 'node:test';
import assert from 'node:assert/strict';
import { baueLastrechner, hubarbeitKj } from '../../app/last.js';

const UEBUNGEN = {
  liegestuetz: { last: { art: 'liegestuetz' } },
  klimmzug: { last: { art: 'klimmzug', anteil: 0.95, hubCm: 45, laenge: 'arm' } },
  rudern: { last: { anteil: 0.6, hubCm: 25, laenge: 'arm' } },
  kniebeuge: { last: { anteil: 0.89, hubCm: 40, laenge: 'bein' } },
  sprung: { last: { art: 'kiste', anteil: 0.89 } },
  tuer: { last: { anteil: 0.3 } },
  twist: {},
};
const OHNE = { gewichtKg: null, winkel: null, griffe: null, untergrund: null, haltezeit: null };
const VARIANTEN = {
  ...Object.fromEntries(Object.keys(UEBUNGEN).map((id) => [id, { uebungId: id }])),
  hoch: { uebungId: 'liegestuetz', griffe: 'hohe Griffe' },
  flach: { uebungId: 'liegestuetz', griffe: 'flache Griffe' },
  fuesse: { uebungId: 'liegestuetz', griffe: 'hohe Griffe', winkel: 'Füße erhöht' },
  fuesseSchwer: { uebungId: 'liegestuetz', griffe: 'hohe Griffe', winkel: 'Füße erhöht', gewichtKg: 10 },
  haende: { uebungId: 'liegestuetz', winkel: 'Hände erhöht' },
  schwer: { uebungId: 'klimmzug', gewichtKg: 10 },
};
const katalog = {
  varianteVon: (id) => VARIANTEN[id] && { id, ...OHNE, ...VARIANTEN[id] },
  uebungVon: (id) => VARIANTEN[id] && { id: VARIANTEN[id].uebungId, ...UEBUNGEN[VARIANTEN[id].uebungId] },
};
const rechner = (mehr) => baueLastrechner({ katalog, gewichte: [{ datum: '2026-01-10', kg: 80 }], ...mehr });
const nahe = (ist, soll, text) => assert.ok(Math.abs(ist - soll) < 1e-6, `${text ?? ''} ${ist} statt ${soll}`);

test('Liegestütze: Lastanteil und Hub hängen am Höhenunterschied zwischen Füßen und Händen', () => {
  const { werteVon } = rechner();
  const pruefe = (id, anteil, hubCm) => { nahe(werteVon(id).anteil, anteil, id); nahe(werteVon(id).hubCm, hubCm, id); };
  pruefe('liegestuetz', 0.64, 25);
  pruefe('hoch', 0.604, 23.4);
  pruefe('flach', 0.628, 25 - (4 * 4) / 30);
  pruefe('fuesse', 0.704, 27.1);
  pruefe('haende', 0.41 + 0.14 / 2, 18.5);
});

test('Außerhalb der Tabelle gilt der letzte Wert', () => {
  const { werteVon } = rechner({ ich: { handauflageCm: 100, fussauflageCm: 120 } });
  assert.deepEqual([werteVon('haende').anteil, werteVon('haende').hubCm], [0.41, 16]);
  assert.deepEqual([werteVon('fuesse').anteil, werteVon('fuesse').hubCm], [0.74, 28]);
});

test('Eigene Höhen ersetzen die Startwerte', () => {
  nahe(rechner({ ich: { hoheGriffeCm: 30 } }).werteVon('hoch').anteil, 0.55);
  nahe(rechner({ ich: { kisteCm: 60 } }).werteVon('sprung').hubCm, 60);
  nahe(rechner().werteVon('sprung').hubCm, 45);
});

test('Last je Wiederholung: Lastanteil mal Körpergewicht plus Zusatzgewicht', () => {
  const { lastVon } = rechner();
  nahe(lastVon('liegestuetz', 1, '2026-02-01'), 51.2);
  nahe(lastVon('schwer', 10, '2026-02-01'), 10 * (0.95 * 80 + 10));
  nahe(lastVon('tuer', 10, '2026-02-01'), 240);
  assert.equal(lastVon('twist', 10, '2026-02-01'), undefined);
});

test('Es gilt das Körpergewicht des Trainingstags, ohne Gewicht gibt es keine Last', () => {
  const { lastVon } = rechner({ gewichte: [{ datum: '2026-01-10', kg: 80 }, { datum: '2026-03-01', kg: 100 }] });
  assert.equal(lastVon('liegestuetz', 1, '2026-01-09'), undefined);
  nahe(lastVon('liegestuetz', 1, '2026-02-28'), 51.2);
  nahe(lastVon('liegestuetz', 1, '2026-03-01'), 64);
});

test('Höhe ist Wiederholungen mal Hub, mit Arm- und Beinlänge angepasst', () => {
  nahe(rechner().hoeheVon('klimmzug', 100), 45);
  assert.equal(rechner().hoeheVon('tuer', 10), undefined);
  assert.equal(rechner().hoeheVon('twist', 10), undefined);
  const lang = rechner({ ich: { armlaengeCm: 66, beinlaengeLinksCm: 91, beinlaengeRechtsCm: 93 } });
  nahe(lang.hoeheVon('klimmzug', 100), 49.5);
  nahe(lang.werteVon('liegestuetz').hubCm, 27.5);
  nahe(lang.hoeheVon('kniebeuge', 100), 40);
  nahe(rechner({ ich: { beinlaengeLinksCm: 46 } }).hoeheVon('kniebeuge', 100), 20);
  nahe(lang.hoeheVon('sprung', 100), 45, 'Kiste ohne Anpassung');
});

test('Eine eigene Hub-Messung hat Vorrang und wird umgerechnet, ohne Anpassung', () => {
  const messung = (uebungId, cm, punkt, mehr) => ({ uebungId, cm, punkt, datum: '2026-02-01', erstellt: 'a', ...mehr });
  const mit = (...hubmessungen) => rechner({ hubmessungen, ich: { armlaengeCm: 90 } });
  nahe(mit(messung('klimmzug', 50, 'schulter')).werteVon('klimmzug').hubCm, 50);
  nahe(mit(messung('rudern', 40, 'schulter')).werteVon('rudern').hubCm, 24);
  nahe(mit(messung('liegestuetz', 40, 'schulter')).werteVon('hoch').hubCm, 40 * 0.604);
  nahe(mit(messung('kniebeuge', 50, 'huefte')).werteVon('kniebeuge').hubCm, 42.5);
  assert.equal(mit(messung('klimmzug', 50, 'schulter')).werteVon('klimmzug').gemessen, true);
  assert.equal(rechner().werteVon('klimmzug').gemessen, false);
});

test('Die neueste Messung gilt, eine für die Variante vor einer für die ganze Übung, Zusatzgewicht ändert den Weg nicht', () => {
  const eine = (mehr) => ({ uebungId: 'liegestuetz', punkt: 'huefte', erstellt: 'a', ...mehr });
  const { werteVon } = rechner({ hubmessungen: [
    eine({ cm: 20, datum: '2026-02-01' }), eine({ cm: 40, datum: '2026-03-01' }), eine({ cm: 60, datum: '2026-01-01', varianteId: 'fuesse' }),
  ] });
  nahe(werteVon('hoch').hubCm, 34);
  nahe(werteVon('fuesse').hubCm, 51);
  nahe(werteVon('fuesseSchwer').hubCm, 51);
});

test('Hubarbeit rechnet mit dem ganzen Körpergewicht: 1.000 Klimmzüge sind 353 kJ', () => {
  const { hoeheVon } = rechner();
  nahe(hubarbeitKj(80, hoeheVon('klimmzug', 1000)), 353.16);
  assert.equal((hubarbeitKj(80, 450) / 54).toFixed(1), '6.5');
});
