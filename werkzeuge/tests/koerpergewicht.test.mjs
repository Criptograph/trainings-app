// Prüft das Körpergewicht: Einträge und der Wert, der an einem Tag galt (Konzept, Kapitel 7.3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { beschreibeGewicht, gewichtAm, gewichtsAenderung, pruefeGewicht } from '../../app/koerpergewicht.js';

const eintrag = (datum, kg) => ({ id: `gewicht-${datum}`, datum, kg });
const EINTRAEGE = [eintrag('2026-12-10', 79.5), eintrag('2026-11-01', 82), eintrag('2026-12-20', 78)];
const HEUTE = '2026-12-28';

test('an einem Tag gilt der letzte Eintrag bis dahin', () => {
  assert.equal(gewichtAm(EINTRAEGE, '2026-12-10').kg, 79.5);
  assert.equal(gewichtAm(EINTRAEGE, '2026-12-19').kg, 79.5);
  assert.equal(gewichtAm(EINTRAEGE, '2027-03-01').kg, 78);
});

test('vor dem ersten Eintrag ist kein Gewicht bekannt', () => {
  assert.equal(gewichtAm(EINTRAEGE, '2026-10-31'), undefined);
  assert.equal(gewichtAm([], HEUTE), undefined);
});

test('ein neuer Eintrag bekommt seinen Tag als Kennung', () => {
  assert.deepEqual(gewichtsAenderung(undefined, { datum: HEUTE, kg: 77.5 }), [['koerpergewicht', eintrag(HEUTE, 77.5)]]);
});

test('geänderte Einträge behalten ihre Kennung, solange der Tag gleich bleibt', () => {
  const [bisher] = EINTRAEGE;
  assert.deepEqual(gewichtsAenderung(bisher, { datum: bisher.datum, kg: 80 }), [['koerpergewicht', eintrag('2026-12-10', 80)]]);
});

test('mit einem anderen Tag verschwindet der alte Eintrag', () => {
  const [bisher] = EINTRAEGE;
  assert.deepEqual(gewichtsAenderung(bisher, { datum: '2026-12-11', kg: 79.5 }), [
    ['koerpergewicht', { ...bisher, geloescht: true }],
    ['koerpergewicht', eintrag('2026-12-11', 79.5)],
  ]);
});

test('geprüft werden Datum und Zahl', () => {
  const pruefe = (datum, kg) => pruefeGewicht({ datum, kg }, HEUTE);
  assert.equal(pruefe(HEUTE, 78.5), '');
  assert.equal(pruefe('2026-11-01', 78.5), '');
  assert.equal(pruefe('2026-12-29', 78.5), 'Dieser Tag liegt in der Zukunft.');
  assert.equal(pruefe('', 78.5), 'Trage ein Datum ein.');
  assert.equal(pruefe('0026-12-01', 78.5), 'Prüfe das Jahr.');
  assert.equal(pruefe(HEUTE, null), 'Trage dein Gewicht in Kilo ein.');
  assert.equal(pruefe(HEUTE, undefined), 'Trage dein Gewicht in Kilo ein.');
  assert.equal(pruefe(HEUTE, 7.85), 'Prüfe das Gewicht. Möglich sind 20 bis 300 kg.');
});

test('Gewicht als Text', () => {
  assert.equal(beschreibeGewicht(78.5), '78,5\u00a0kg');
  assert.equal(beschreibeGewicht(80), '80\u00a0kg');
});
