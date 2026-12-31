// Prüft, was das Ölgemälde ausrechnet, und dass es in der App noch alles findet, worauf es achtet. Ohne Browser.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { blicke, feuerhoehe, findeNeues, klimmzug, legeAus, LETZTE, MASS, ortVon, rafft, wachse } from '../../designs/oelgemaelde/ablauf.js';
import { MANN, SCHRITTE, WINDLICHTER } from '../../designs/oelgemaelde/orte.js';

const ordner = new URL('../../', import.meta.url);
const lies = (datei) => readFile(new URL(datei, ordner), 'utf8');
const stand = (stufe, mehr = {}) => ({ stufe, zusatz: 0, streak: 0, superwochen: 0, ...mehr });

test('44 Einheiten haben je ein eigenes Stück, und jedes liegt im Gemälde', () => {
  assert.equal(LETZTE, 44);
  assert.equal(new Set(SCHRITTE.map(({ name }) => name)).size, 44);
  for (const { x, y } of [...SCHRITTE, ...WINDLICHTER, MANN]) assert.ok(x > 0 && x < 1449 && y > 0 && y < 2576);
  assert.ok(WINDLICHTER.length >= 12, 'Die Bildvorschau zeigt bis zu 12 Zusatz-Einheiten.');
});

test('Das Feuer wächst mit jeder Woche im Streak und ohne Streak glüht es nur', () => {
  assert.equal(feuerhoehe(0), 0);
  for (let wochen = 1; wochen <= 20; wochen++) assert.ok(feuerhoehe(wochen) > feuerhoehe(wochen - 1), `Woche ${wochen}`);
});

test('Neu ist, was seit dem letzten Blick dazukam', () => {
  assert.equal(findeNeues(undefined, stand(5)), undefined, 'Beim ersten Öffnen ist nichts neu.');
  assert.equal(findeNeues(stand(5), stand(5, { streak: 1 })), undefined);
  assert.equal(findeNeues(stand(5), stand(4)), undefined, 'Gelöschte Trainings werden nicht gefeiert.');
  assert.equal(findeNeues(stand(0), stand(30)), undefined, 'Nach einem Import steht das Bild gleich da.');
  assert.equal(findeNeues(stand(12), stand(13)).name, 'Schornstein');
  assert.equal(findeNeues(stand(12), stand(12, { zusatz: 1 })).name, 'Ein Windlicht im Schnee');
  for (const ende of [8, 16, 24, 44]) assert.equal(findeNeues(stand(ende - 1), stand(ende)).blockende, true);
  assert.equal(findeNeues(stand(12), stand(13)).blockende, false);
  assert.equal(findeNeues(stand(12), stand(13, { superwochen: 1 })).superwoche, true);
});

test('Das Wachsen beginnt beim alten Stand und endet genau beim neuen', () => {
  for (const [alt, neu] of [[12, 13], [23, 24], [43, 44]]) {
    const neues = findeNeues(stand(alt, { streak: 3 }), stand(neu, { streak: 4 }));
    const anfang = wachse(neues, 0);
    assert.deepEqual([anfang.stufe, anfang.streak, anfang.glanz, anfang.naehe, anfang.schrift], [alt, 3, 0, 0, 0]);
    let letztes = anfang;
    for (let seit = 0; seit < 12; seit += 0.05) {
      const jetzt = wachse(neues, seit);
      if (!jetzt) break;
      assert.ok(jetzt.stufe >= letztes.stufe, 'Das Bild wird nie kleiner.');
      letztes = jetzt;
    }
    assert.deepEqual([letztes.stufe, letztes.streak], [neu, 4]);
    for (const name of ['glanz', 'naehe', 'schrift', 'flackern']) assert.ok(letztes[name] < 0.01, `${name} ist am Ende aus.`);
    assert.equal(wachse(neues, 12), undefined);
  }
});

test('Auf iPhones füllt das Gemälde die Breite, und Feuer oder Gipfel bleiben über den Knöpfen sichtbar', () => {
  const geraete = [[320, 568, 20, 262], [375, 667, 20, 395], [390, 844, 60, 538], [390, 844, 60, 580], [430, 932, 70, 626]];
  for (const [breite, hoehe, von, bis] of geraete) {
    for (const stufe of [0, 13, 24, 30, 44]) {
      const lage = legeAus({ breite, hoehe, stufe, frei: { von, bis } });
      assert.equal(lage.breite, 390);
      const unten = (rafft(630, lage.raffung) + lage.oben) * lage.einheit;
      const gipfel = (100 + lage.oben) * lage.einheit;
      if (stufe <= 24) assert.ok(unten <= bis + 1, `${breite} x ${hoehe}, ${stufe}: Das Feuer steht bei ${unten}.`);
      else assert.ok(unten <= bis + 1 || gipfel >= von - 1, `${breite} x ${hoehe}, ${stufe}: Weder Feuer noch Gipfel sind ganz zu sehen.`);
    }
  }
  const normal = legeAus({ breite: 390, hoehe: 844, stufe: 44, frei: { von: 60, bis: 538 } });
  assert.ok(100 + normal.oben >= 60, 'Auf dem iPhone mit 390 Punkten ist beides zugleich zu sehen.');
});

test('Auf dem MacBook ist das ganze Gemälde zu sehen, auch in einem niedrigen Fenster', () => {
  for (const [breite, hoehe] of [[519, 549], [600, 730], [650, 840]]) {
    const lage = legeAus({ breite, hoehe, stufe: 30 });
    assert.ok(lage.oben === 0 && lage.hoehe >= 655 && lage.breite >= 390, `${breite} x ${hoehe}`);
  }
});

test('Zusammengerückt wird nur bei den Bergen, und oben bleibt oben', () => {
  for (let y = 0; y < 690; y++) assert.ok(rafft(y + 1, 70) > rafft(y, 70));
  assert.equal(rafft(100, 70), 100);
  assert.equal(rafft(400, 70), 330);
});

test('Ein flaches Feld zeigt das Stück, um das es geht, und nie einen leeren Rand', () => {
  for (let stufe = 0; stufe <= LETZTE; stufe++) {
    const { oben, hoehe } = legeAus({ breite: 390, hoehe: 230, stufe });
    const y = ortVon(stufe).y * MASS + oben;
    assert.ok(y > 0 && y < hoehe, `Stufe ${stufe} liegt bei ${y}.`);
    assert.ok(oben <= 0 && oben + 655 >= hoehe - 1);
  }
});

test('Beim Heranfahren bleibt der Fleck im Bild', () => {
  const lage = legeAus({ breite: 390, hoehe: 844, stufe: 13, frei: { von: 60, bis: 538 } });
  for (const ort of [...SCHRITTE, ...WINDLICHTER]) {
    const [x, y] = blicke(ort, 1.5, lage);
    const wo = [(ort.x * MASS - x) * 1.5 + x, (rafft(ort.y * MASS, lage.raffung) + lage.oben - y) * 1.5 + y];
    assert.ok(wo[0] >= 0 && wo[0] <= 390 && wo[1] > 60 && wo[1] < 620, `${ort.name}: ${wo}`);
  }
});

test('Der Klimmzug beginnt und endet oben an der Stange', () => {
  assert.equal(klimmzug(0), 0);
  assert.equal(klimmzug(3), 0);
  assert.ok(klimmzug(1.05) > 0.99);
});

test('Worauf die Bühne achtet, gibt es in der App noch', async () => {
  const namen = (await readdir(new URL('app/', ordner), { recursive: true })).filter((name) => name.endsWith('.js'));
  const app = (await Promise.all([...namen.map((name) => lies(`app/${name}`)), lies('index.html')])).join('\n');
  const gesucht = [
    'id="kulisse"', 'id="navigation"', 'dataset.bildschirm', 'data-aktion="los"', 'data-aktion="zahl"', 'id="runde"', 'class="zahlen',
    'start-kopf', 'start-unten', 'id="titel"', 'los-leiste', 'data-antwort', "'feier'", "'--anteil'",
  ];
  for (const stelle of gesucht) assert.ok(app.includes(stelle), `${stelle} fehlt in der App. Dann reagiert das Ölgemälde dort nicht mehr.`);
});
