// Prüft Monat und Jahr als Bild (Konzept, Kapitel 7.3 und 9.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { baueJahresbild, hatRueckblick } from '../../app/jahr.js';
import { JAHRESBILDER } from '../../app/jahresbild.js';
import { baueMonat, ergaenzeTag, monateVon } from '../../app/monat.js';
import { MONATSBILDER } from '../../app/monatsbild.js';
import { bewerteWochen } from '../../app/streak.js';

const HEUTE = '2026-12-29';
const training = (id, datum, sekunden = 1200) => ({
  id, art: 'programm', methode: 'zirkel', datum, beginn: `${datum}T16:30:00.000Z`, zeitzone: 'Europe/Berlin',
  plan: [{ uebungen: [{ varianteId: 'a' }] }], tatsaechlich: [{ trainiertSekunden: sekunden, uebungen: [{ varianteId: 'a' }] }], saetze: [],
});
const anTagen = (...tage) => tage.map((datum, stelle) => training(`t${stelle}`, datum)).reverse();
const stand = (trainings, bonus = [], zeitraeume = [], heute = HEUTE) =>
  ({ trainings, bonus, zeitraeume, heute, ...bewerteWochen({ trainings, bonus, zeitraeume }, heute) });
const tagIn = ({ tage }, tag) => tage.find((einer) => einer.tag === tag);

const VOLL = stand(
  anTagen('2026-11-30', '2026-12-14', '2026-12-15', '2026-12-17', '2026-12-19', '2026-12-28'),
  [{ id: 'b', artId: 'x', datum: '2026-12-20' }], [{ art: 'krankheit', beginn: '2026-12-22', ende: '2026-12-23' }],
);
const LEER = stand([]);
const VIEL = stand(Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)).filter((tag) => tag <= HEUTE)
  .flatMap((tag, i) => [training(`a${i}`, tag, 5400), training(`b${i}`, tag, 5400)]).reverse());

const FESTE_FARBE = /#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|rgba?\(|hsla?\(/i;
function pruefeBild(bild, wo) {
  assert.doesNotMatch(bild, /undefined|NaN|Infinity|\[object/, wo);
  assert.doesNotMatch(bild, FESTE_FARBE, wo);
}

test('wählbar sind alle Monate seit dem ersten Eintrag, der neueste zuerst', () => {
  assert.deepEqual(monateVon(stand(anTagen('2026-10-31', '2026-12-28'))), ['2026-12', '2026-11', '2026-10']);
  assert.deepEqual(monateVon(stand(anTagen('2025-12-31'), [], [], '2026-02-01')), ['2026-02', '2026-01', '2025-12']);
  assert.deepEqual(monateVon(LEER), ['2026-12']);
});

test('der Monat zählt Trainings, Zeit, Bonus und Schutztage', () => {
  const monat = baueMonat(VOLL, '2026-12');
  assert.deepEqual([monat.tage.length, monat.trainings, monat.minuten, monat.bonus, monat.schutz], [31, 5, 100, 1, { krankheit: 2 }]);
  assert.deepEqual(['2026-12-14', '2026-12-20', '2026-12-22', '2026-12-24'].map((tag) => tagIn(monat, tag).art), ['training', 'bonus', 'schutz', 'leer']);
  assert.equal(monat.wochen.length, 5); // 30. November bis 31. Dezember
  assert.equal(baueMonat(VOLL, '2026-11').trainings, 1);
});

test('Gold gibt es im Monat nur für ein Training in einer Superwoche', () => {
  const monat = baueMonat(VOLL, '2026-12');
  assert.deepEqual(monat.tage.filter(({ gold }) => gold).map(({ tag }) => tag), ['2026-12-14', '2026-12-15', '2026-12-17', '2026-12-19']);
  assert.deepEqual(monat.wochen.filter(({ superwoche }) => superwoche).map(({ montag }) => montag), ['2026-12-14']);
});

test('der Februar im Schaltjahr und ein Monat mit sechs Wochen gehen auf', () => {
  assert.equal(baueMonat(stand([], [], [], '2028-03-01'), '2028-02').tage.length, 29);
  assert.equal(baueMonat(stand([], [], [], '2026-09-01'), '2026-08').wochen.length, 6);
});

test('es sind die sechs Monatsbilder, die Sascha ausgesucht hat, in dieser Reihenfolge', () => {
  assert.deepEqual(MONATSBILDER.map(({ name }) => name), ['Bogen', 'Zweig', 'Umlauf', 'Sterne', 'Wald', 'Nordlicht']);
});

for (const { id, name, zeichne } of MONATSBILDER) {
  test(`Monat als ${name}: lässt sich in jeder Lage zeichnen, nur mit Farben aus dem Design`, () => {
    for (const [wo, daten, monat] of [['voll', VOLL, '2026-12'], ['ein Training', VOLL, '2026-11'], ['leer', LEER, '2026-12'], ['sehr viel', VIEL, '2026-08'], ['Februar', VIEL, '2026-02']]) {
      for (const gewaehlt of [undefined, `${monat}-01`, `${monat}-14`, `${monat}-28`]) pruefeBild(zeichne(baueMonat(daten, monat), gewaehlt).svg, `${wo}, ${gewaehlt}`);
    }
  });

  test(`Monat als ${name}: jeder Trainingstag lässt sich antippen und liegt im Bild`, () => {
    const monat = baueMonat(VOLL, '2026-12');
    const { svg, orte } = zeichne(monat);
    const [breite, hoehe] = svg.match(/viewBox="0 0 (\d+) (\d+)"/).slice(1).map(Number);
    const tage = id === 'sterne' ? monat.tage.filter(({ minuten }) => minuten > 0) : monat.tage;
    for (const { tag } of tage) assert.ok(orte.some((ort) => ort.tag === tag), tag);
    for (const { x, y, tag } of orte) assert.ok(x >= 0 && x <= breite && y >= 0 && y <= hoehe, `${tag} liegt bei ${x}, ${y}`);
  });

  test(`Monat als ${name}: Gold nur mit Superwoche`, () => {
    assert.match(zeichne(baueMonat(VOLL, '2026-12')).svg, /superwoche/);
    const ohne = zeichne(baueMonat(VOLL, '2026-11')).svg.replace(/<linearGradient id="nordlicht-gold"[\s\S]*?<\/linearGradient>/, '');
    assert.doesNotMatch(ohne, /superwoche|nordlicht-gold/);
  });
}

test('Sterne: jede Trainingsminute ist ein Stern', () => {
  const { orte } = MONATSBILDER.find(({ id }) => id === 'sterne').zeichne(baueMonat(VOLL, '2026-12'));
  assert.equal(orte.length, 100);
});

test('das Jahr zählt dieselben Trainings wie seine Monate und Wochentage', () => {
  const jahr = baueJahresbild(VOLL, 2026);
  assert.deepEqual([jahr.trainings, jahr.minuten, jahr.superwochen, jahr.staerkster], [6, 120, 1, 11]);
  assert.equal(jahr.monate.reduce((summe, { trainings }) => summe + trainings, 0), 6);
  assert.deepEqual(jahr.wochentage, [3, 1, 0, 1, 0, 1, 0]);
  assert.equal(jahr.liebster, 0);
});

test('jede Woche gehört zu genau einem Jahr', () => {
  const montage = (jahr) => baueJahresbild(VOLL, jahr).wochen.map(({ montag }) => montag);
  assert.equal(montage(2026).length, 53);
  assert.equal(montage(2025).length, 52);
  assert.equal(new Set([...montage(2025), ...montage(2026), ...montage(2027)]).size, montage(2025).length + montage(2026).length + montage(2027).length);
});

test('hinter dem Jahreskalender stehen die Ansichten in Saschas Reihenfolge', () => {
  assert.deepEqual(JAHRESBILDER.map(({ name }) => name), ['Zwölf Bögen', 'Ein Bogen', 'Baum', 'Rückblick']);
});

test('den Rückblick gibt es im laufenden Jahr erst im Dezember, danach immer', () => {
  assert.deepEqual(['2026-11-30', '2026-12-01', '2027-01-01'].map((heute) => hatRueckblick(2026, heute)), [false, true, true]);
  assert.equal(hatRueckblick(2027, '2027-01-01'), false);
});

for (const { name, zeichne } of JAHRESBILDER) {
  test(`Jahr als ${name}: lässt sich in jeder Lage zeichnen, nur mit Farben aus dem Design`, () => {
    for (const [wo, daten] of [['voll', VOLL], ['leer', LEER], ['sehr viel', VIEL]]) {
      const jahr = baueJahresbild(daten, 2026);
      for (const gewaehlt of [undefined, 0, 1, 2, 3, 4]) pruefeBild(zeichne(jahr, gewaehlt).html, `${wo}, ${gewaehlt}`);
    }
  });

  test(`Jahr als ${name}: ein Tipp irgendwohin findet etwas Gültiges oder nichts`, () => {
    const jahr = baueJahresbild(VOLL, 2026);
    const { finde } = zeichne(jahr);
    const gefunden = new Set();
    for (let x = 0; x <= 362; x += 6) for (let y = 0; y <= 460; y += 6) gefunden.add(finde(x, y));
    gefunden.delete(undefined);
    const hoechstens = { 'Ein Bogen': jahr.wochen.length, Rückblick: 5 }[name] ?? 12;
    assert.ok(gefunden.size > 0);
    for (const stelle of gefunden) assert.ok(Number.isInteger(stelle) && stelle >= 0 && stelle < hoechstens, `${stelle}`);
    if (name !== 'Rückblick') assert.equal(gefunden.size, hoechstens); // Alles lässt sich auch treffen.
  });
}

test('ein Tag mit Training und Krankheit zählt als Training', () => {
  const tag = { tag: '2026-12-22', trainings: [training('a', '2026-12-22', 600)], bonus: [], zeitraum: 'krankheit', superwoche: false, kuenftig: false };
  assert.deepEqual([ergaenzeTag(tag).art, ergaenzeTag(tag).minuten, ergaenzeTag(tag).wochentag], ['training', 10, 1]);
});
