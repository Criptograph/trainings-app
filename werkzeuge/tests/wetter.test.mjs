import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  beschreibeSonne, beschreibeWetter, beschreibeWetterGenau, fehlende, liesOrte, liesWetter, nochGefragt, ohneWetterVon, passtZu, planeAbrufe, suchAdresse, beschreibeStand,
} from '../../app/wetter.js';

const ORT = { name: 'Musterstadt', breite: 50.1, laenge: 10.2 };
const training = (id, beginn, mehr) => ({ id, beginn, datum: beginn.slice(0, 10), ...mehr });
const ms = Date.parse;
const s = (zeit) => ms(zeit) / 1000;

// Eine Antwort im Winter, 27. bis 28. Dezember, Verschiebung eine Stunde. Der Wert jeder Stunde ist ihre Nummer.
function antwort(mehr = {}) {
  const stunden = Array.from({ length: 48 }, (_, nummer) => nummer);
  return {
    utc_offset_seconds: 3600,
    hourly: {
      time: stunden.map((nummer) => s('2026-12-26T23:00:00Z') + nummer * 3600),
      temperature_2m: stunden.map((nummer) => nummer - 10), apparent_temperature: stunden.map((nummer) => nummer - 12),
      relative_humidity_2m: stunden.map(() => 84), precipitation: stunden.map((nummer) => nummer / 10),
      wind_speed_10m: stunden.map(() => 12.4), pressure_msl: stunden.map(() => 1013.2), weather_code: stunden.map((nummer) => (nummer === 18 ? 61 : 3)), // Die Stunde 17 bis 18 Uhr steht bei 18 Uhr.
      ...mehr.hourly,
    },
    daily: {
      time: [s('2026-12-26T23:00:00Z'), s('2026-12-27T23:00:00Z')],
      sunrise: [s('2026-12-27T07:18:00Z'), s('2026-12-28T07:19:00Z')], sunset: [s('2026-12-27T15:23:00Z'), s('2026-12-28T15:24:00Z')],
      daylight_duration: [29100.4, 29160], sunshine_duration: [7200, 0],
      ...mehr.daily,
    },
  };
}
const auftrag = (id, beginn, mehr) => ({ trainingId: id, beginn, datum: beginn.slice(0, 10), breite: 50.1, laenge: 10.2, ...mehr });
const ABRUF = '2026-12-27T17:00:00.000Z';

test('Es gilt die Stunde des Beginns, bei Niederschlag und Wettercode die Stunde ab dann, dazu die Werte des Tages', () => {
  const [eintrag] = liesWetter(antwort(), [auftrag('a', '2026-12-27T16:40:00.000Z')], ms(ABRUF));
  assert.deepEqual(eintrag, {
    id: 'wetter-a', trainingId: 'a', breite: 50.1, laenge: 10.2, datum: '2026-12-27', stunde: '2026-12-27T16:00:00.000Z',
    temperatur: 7, gefuehlt: 5, feuchte: 84, niederschlag: 1.8, wind: 12.4, luftdruck: 1013.2, code: 61,
    sonnenaufgang: '2026-12-27T07:18:00.000Z', sonnenuntergang: '2026-12-27T15:23:00.000Z',
    tageslaengeSekunden: 29100, sonnenscheinSekunden: 7200, abgerufen: ABRUF, quelle: 'Open-Meteo',
  });
});

test('Der Tag kommt aus dem Datum des Trainings, auch im Sommer kurz nach Mitternacht', () => {
  // Sommer: Die Schnittstelle rechnet mit der Verschiebung von heute (1 h), am Ort sind es 2 h.
  const zeiten = Array.from({ length: 48 }, (_, nummer) => s('2026-06-30T23:00:00Z') + nummer * 3600 - 24 * 3600);
  const sommer = antwort({
    hourly: { time: zeiten },
    daily: { time: [s('2026-06-29T23:00:00Z'), s('2026-06-30T23:00:00Z')], sunshine_duration: [1, 2] },
  });
  const [eintrag] = liesWetter(sommer, [auftrag('a', '2026-06-30T22:30:00.000Z', { datum: '2026-07-01' })], ms(ABRUF));
  assert.equal(eintrag.sonnenscheinSekunden, 2);
});

test('Fehlt ein Wert, fehlt er im Eintrag. Er wird nie zu 0', () => {
  const leer = Array(48).fill(null);
  const [eintrag] = liesWetter(antwort({ hourly: { wind_speed_10m: leer }, daily: { sunshine_duration: [null, null] } }), [auftrag('a', '2026-12-27T16:40:00.000Z')], 0);
  assert.equal('wind' in eintrag, false);
  assert.equal('sonnenscheinSekunden' in eintrag, false);
});

test('Ohne Temperatur, außerhalb der Antwort oder bei einer kaputten Antwort entsteht kein Eintrag', () => {
  const eins = [auftrag('a', '2026-12-27T16:40:00.000Z')];
  assert.deepEqual(liesWetter(antwort({ hourly: { temperature_2m: Array(48).fill(null) } }), eins, 0), []);
  assert.deepEqual(liesWetter(antwort(), [auftrag('a', '2026-12-30T16:40:00.000Z')], 0), []);
  for (const kaputt of [undefined, null, {}, { error: true }, { hourly: {}, daily: {} }]) assert.deepEqual(liesWetter(kaputt, eins, 0), []);
});

const jetzt = ms('2026-12-29T12:00:00Z');
const wetterZu = (id, beginn, mehr) => ({ id: `wetter-${id}`, trainingId: id, breite: 50.1, laenge: 10.2, datum: beginn.slice(0, 10), stunde: `${beginn.slice(0, 13)}:00:00.000Z`, abgerufen: '2026-12-29T10:00:00.000Z', ...mehr });

test('Ohne Ort fehlt nichts, denn dann gibt es keinen Abruf', () => {
  assert.deepEqual(fehlende({ trainings: [training('a', '2026-12-27T16:40:00.000Z')], wetter: [], ort: undefined, jetzt }), []);
});

test('Geholt wird, was noch kein Wetter hat', () => {
  const trainings = [training('a', '2026-12-27T16:40:00.000Z'), training('b', '2026-12-20T16:40:00.000Z')];
  const offen = fehlende({ trainings, wetter: [wetterZu('a', trainings[0].beginn)], ort: ORT, jetzt });
  assert.deepEqual(offen, [auftrag('b', '2026-12-20T16:40:00.000Z')]);
});

test('Am Trainingstag ist der Sonnenschein noch eine Vorhersage. Einen Tag später holt die App ihn einmal neu', () => {
  const beginn = '2026-12-28T10:30:00.000Z';
  const fruehes = wetterZu('a', beginn, { abgerufen: '2026-12-28T11:30:00.000Z' });
  const offenUm = (zeit, eintrag) => fehlende({ trainings: [training('a', beginn)], wetter: [eintrag], ort: ORT, jetzt: ms(zeit) }).length;
  assert.equal(offenUm('2026-12-28T20:00:00Z', fruehes), 0);
  assert.equal(offenUm('2026-12-29T10:30:00Z', fruehes), 1);
  assert.equal(offenUm('2027-01-05T10:30:00Z', { ...fruehes, abgerufen: '2026-12-29T10:30:00.000Z' }), 0);
});

test('Ein anderer Beginn braucht anderes Wetter, am damaligen Ort', () => {
  const alt = wetterZu('a', '2026-12-27T16:40:00.000Z', { breite: 40, laenge: 5 });
  const offen = (beginn) => fehlende({ trainings: [training('a', beginn)], wetter: [alt], ort: ORT, jetzt });
  assert.equal(offen('2026-12-27T16:59:00.000Z').length, 0);
  assert.deepEqual(offen('2026-12-27T17:00:00.000Z'), [auftrag('a', '2026-12-27T17:00:00.000Z', { breite: 40, laenge: 5 })]);
});

const parameter = (adresse) => Object.fromEntries(new URL(adresse).searchParams);

test('Mehrere Tage kommen in einem Abruf, mit je einem Tag Rand', () => {
  const plan = planeAbrufe([auftrag('b', '2026-12-27T16:40:00.000Z'), auftrag('a', '2026-12-20T16:40:00.000Z')], '2026-12-29');
  assert.equal(plan.length, 1);
  assert.match(plan[0].adresse, /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?/);
  assert.deepEqual(plan[0].auftraege.map(({ trainingId }) => trainingId), ['a', 'b']);
  const { start_date: von, end_date: bis, latitude, longitude } = parameter(plan[0].adresse);
  assert.deepEqual([von, bis, latitude, longitude], ['2026-12-19', '2026-12-28', '50.1', '10.2']);
});

test('Älteres als 90 Tage kommt aus dem Archiv, sehr lange Zeiten in Stücken', () => {
  const plan = planeAbrufe(['2026-10-02', '2026-09-29', '2026-01-10', '2025-12-20'].map((tag, id) => auftrag(String(id), `${tag}T12:00:00.000Z`)), '2026-12-29');
  assert.deepEqual(plan.map(({ adresse, auftraege }) => [new URL(adresse).host, auftraege.length]), [
    ['archive-api.open-meteo.com', 2], ['archive-api.open-meteo.com', 1], ['api.open-meteo.com', 1],
  ]);
});

test('Verschiedene Orte brauchen eigene Abrufe', () => {
  assert.equal(planeAbrufe([auftrag('a', '2026-12-27T16:40:00.000Z'), auftrag('b', '2026-12-27T16:40:00.000Z', { breite: 40 })], '2026-12-29').length, 2);
});

test('Ins Netz gehen nur gerundete Koordinaten, Datum und die Namen der Wetterwerte', () => {
  const [{ adresse }] = planeAbrufe([auftrag('geheim', '2026-12-27T16:40:00.000Z', { breite: 50.123, laenge: 10.249 })], '2026-12-29');
  assert.deepEqual(Object.keys(parameter(adresse)).sort(), ['daily', 'end_date', 'hourly', 'latitude', 'longitude', 'start_date', 'timeformat', 'timezone']);
  assert.equal(parameter(adresse).latitude, '50.1');
  assert.equal(parameter(adresse).longitude, '10.2');
  assert.doesNotMatch(adresse, /geheim|16:40|Musterstadt/);
});

test('Ortssuche: nur der Name geht hinaus, Koordinaten kommen gerundet zurück', () => {
  assert.equal(parameter(suchAdresse(' Bad Köln & Co ')).name, 'Bad Köln & Co');
  assert.deepEqual(liesOrte({ results: [
    { name: 'Berlin', admin1: 'Land Berlin', country: 'Deutschland', latitude: 52.52437, longitude: 13.41053 },
    { name: 'Kaputt', latitude: 'x', longitude: 1 },
  ] }), [{ name: 'Berlin', zusatz: 'Land Berlin, Deutschland', breite: 52.5, laenge: 13.4 }]);
  assert.deepEqual(liesOrte({ generationtime_ms: 1 }), []);
});

test('Texte nennen nur, was da ist', () => {
  const [eintrag] = liesWetter(antwort(), [auftrag('a', '2026-12-27T16:40:00.000Z')], 0);
  assert.equal(beschreibeWetter(eintrag), '7\u00a0°C, leichter Regen');
  assert.equal(beschreibeWetter({ temperatur: -0.4 }), '0\u00a0°C');
  assert.equal(beschreibeWetterGenau(eintrag), 'Gefühlt 5\u00a0°C, Wind 12\u00a0km/h, Luftfeuchte 84\u00a0%, Niederschlag 1,8\u00a0mm, Luftdruck 1.013\u00a0hPa');
  assert.equal(beschreibeWetterGenau({ temperatur: 3 }), '');
  assert.match(beschreibeSonne(eintrag), /^Sonne von \d\d:\d\d bis \d\d:\d\d, 8:05\u00a0h Tageslicht, davon 2:00\u00a0h Sonnenschein$/);
  assert.equal(beschreibeSonne({ sonnenscheinSekunden: 0 }), '0:00\u00a0h Sonnenschein');
});

test('Neu holen: alle Einträge gelten als gelöscht, dann fehlt das Wetter wieder', () => {
  const alt = wetterZu('a', '2026-12-27T16:40:00.000Z');
  assert.deepEqual(ohneWetterVon([alt]), [['wetter', { ...alt, geloescht: true }]]);
});

test('Ein Eintrag passt nur zu seinem Tag und seiner Stunde', () => {
  const eintrag = wetterZu('a', '2026-12-27T16:40:00.000Z');
  assert.equal(passtZu(eintrag, { beginn: ms('2026-12-27T16:05:00Z'), datum: '2026-12-27' }), true);
  assert.equal(passtZu(eintrag, { beginn: ms('2026-12-27T17:05:00Z'), datum: '2026-12-27' }), false);
  assert.equal(passtZu(eintrag, { beginn: ms('2026-12-27T16:05:00Z'), datum: '2026-12-28' }), false);
});

test('Hat sich während des Abrufs etwas geändert, wird das alte Ergebnis nicht gespeichert', () => {
  const beginn = '2026-12-27T16:40:00.000Z';
  const geholt = liesWetter(antwort(), [auftrag('a', beginn), auftrag('b', beginn), auftrag('c', beginn), auftrag('d', beginn)], 0);
  const offen = [auftrag('a', beginn), auftrag('b', '2026-12-27T18:00:00.000Z'), auftrag('c', beginn, { breite: 40 })]; // d ist gelöscht
  assert.deepEqual(nochGefragt(geholt, offen).map(({ trainingId }) => trainingId), ['a']);
});

test('Die Wetterseite sagt immer, was noch fehlt', () => {
  const text = (trainings, mitWetter, ort) => beschreibeStand({ trainings, mitWetter, ort });
  assert.equal(text(0, 0, ORT), 'Noch 1 Training, dann steht hier das erste Wetter.');
  assert.equal(text(0, 0, undefined), 'Noch 1 Training, dann steht hier das erste Wetter. Such vorher deinen Ort.');
  assert.equal(text(1, 0, undefined), 'Such deinen Ort, dann holt die App das Wetter für 1 Training nach.');
  assert.equal(text(5, 2, ORT), 'Das Wetter für 3 Trainings kommt, sobald die App offen ist und Internet hat.');
  assert.equal(text(5, 5, ORT), '');
  assert.equal(text(5, 5, undefined), 'Ohne Ort holt die App kein neues Wetter.');
});
