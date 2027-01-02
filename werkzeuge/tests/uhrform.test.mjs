// Prüft die Uhr im Training: jede Methode hat ihr eigenes Bild und ihr eigenes Licht (Konzept, Kapitel 4.1 und 9.4).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { methoden } from '../../app/methoden.js';
import { anteilVon, TEST_UHR } from '../../app/testanzeige.js';
import { TESTS } from '../../app/testkatalog.js';
import { zeitplan } from '../../app/timer.js';
import { innenVon, mitRing, stueckeVon, zeichneUhr } from '../../app/uhrform.js';

const FESTE_FARBE = /#[0-9a-f]{3,8}\b|rgb|hsl/i;
const FLAECHEN = [{ breite: 320, hoehe: 568 }, { breite: 390, hoehe: 844 }, { breite: 1280, hoehe: 800 }];
const PLAN = { dauer: 60, abschnitte: [{ beginn: 0, ende: 20, art: 'training', nummer: 1 }, { beginn: 20, ende: 30, art: 'pause', nummer: 1 }, { beginn: 30, ende: 50, art: 'training', nummer: 2 }, { beginn: 50, ende: 60, art: 'pause', nummer: 2 }] };
const male = (uhr, anteil, flaeche = FLAECHEN[1]) => zeichneUhr(uhr, {
  flaeche, rand: { oben: 47, unten: 34 }, ring: { x: 195, y: 400, radius: 140 }, anteil, stuecke: stueckeVon(PLAN), innen: innenVon(PLAN, anteil * PLAN.dauer),
});

test('jede Methode hat die Uhr und das Licht, die für sie ausgesucht wurden', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(methoden).map(([id, { uhr, licht }]) => [id, [uhr, licht]])), {
    stufenintervall: ['fuellstand', 'atem'], intervallsatz: ['bogen', 'echo'], supersatz: ['rahmen', 'umlauf'],
    hochintensitaet: ['doppelring', 'herz'], zirkel: ['rahmen', 'strahlen'],
  });
  assert.deepEqual(TEST_UHR, { uhr: 'ziffern', licht: 'rand' });
});

test('das Licht kennt jede Art, nach der die App fragt', () => {
  const licht = readFileSync(new URL('../../designs/standard/zeitlicht.js', import.meta.url), 'utf8');
  const arten = licht.match(/const ARTEN = \{([^}]*)\}/)[1];
  for (const art of ['vorlauf', TEST_UHR.licht, ...Object.values(methoden).map(({ licht: name }) => name)]) assert.match(arten, new RegExp(`\\b${art}:`));
});

test('jede Uhr lässt sich auf jedem Bildschirm und zu jeder Zeit zeichnen, Farben kommen nur aus dem Design', () => {
  for (const { uhr } of Object.values(methoden)) {
    for (const flaeche of FLAECHEN) {
      for (const anteil of [0, 0.001, 0.333, 0.5, 0.999, 1]) {
        const bild = male(uhr, anteil, flaeche);
        assert.match(bild, /^<svg/);
        assert.doesNotMatch(bild, /undefined|NaN|Infinity/, `${uhr} bei ${anteil}`);
        assert.doesNotMatch(bild.replaceAll('url(#uhr-verlauf)', ''), FESTE_FARBE, uhr);
      }
    }
  }
});

test('am Anfang ist die Uhr leer, danach ändert sich das Bild mit der Zeit', () => {
  for (const { uhr } of Object.values(methoden)) {
    const leuchtet = (anteil) => male(uhr, anteil).split('url(#uhr-verlauf)').length - 1;
    assert.equal(new Set([0, 0.25, 0.5, 0.75, 1].map((anteil) => male(uhr, anteil))).size, 5, uhr);
    if (uhr !== 'fuellstand') assert.equal(leuchtet(0), 0, uhr);
    assert.ok(leuchtet(1) > 0, uhr);
  }
});

test('die Stücke decken die ganze Zeit ab, ohne Lücke und mit Pausen', () => {
  assert.deepEqual(stueckeVon({ dauer: 300 }), [{ von: 0, bis: 1, pause: false }]);
  for (const methode of Object.keys(methoden)) {
    const stuecke = stueckeVon(zeitplan(methode, methoden[methode].dauer));
    assert.equal(stuecke[0].von, 0, methode);
    assert.equal(stuecke.at(-1).bis, 1, methode);
    stuecke.slice(1).forEach(({ von }, stelle) => assert.ok(Math.abs(von - stuecke[stelle].bis) < 1e-9, methode));
  }
});

test('beim Hochintensitätssatz zeigt der innere Ring 20 Sekunden Training und 10 Sekunden Pause', () => {
  assert.deepEqual(innenVon(PLAN, 10), { anteil: 1 / 3, arbeit: true, grenze: 2 / 3 });
  assert.equal(innenVon(PLAN, 25).arbeit, false);
  assert.equal(innenVon(PLAN, 31).arbeit, true);
  assert.equal(innenVon(PLAN, 60).anteil, 1);
  assert.equal(innenVon(PLAN, -3).arbeit, false); // im Countdown
});

test('nur Bogen und Doppelring stehen um die Zahl herum', () => {
  assert.deepEqual(['fuellstand', 'bogen', 'rahmen', 'doppelring', 'ziffern'].filter(mitRing), ['bogen', 'doppelring']);
});

test('bei Tests füllt sich die Zahl mit der Zeit, ohne festes Ende ist sie immer voll', () => {
  const anteile = (name) => [-3, 0, 45, 90, 500].map((sekunden) => anteilVon({ stationen: [{ name }], station: 0 }, sekunden));
  assert.deepEqual(anteile('stufentest'), [0, 0, 0.25, 0.5, 1]); // 3 Minuten
  assert.deepEqual(anteile('einbeinstand'), [0, 0, 1, 1, 1]); // höchstens 45 Sekunden
  const ohneEnde = Object.keys(TESTS).find((name) => { const { takt, dauer, hoechstens } = TESTS[name]; return takt && !takt.dauer && !dauer && !hoechstens; });
  assert.deepEqual(anteile(ohneEnde), [1, 1, 1, 1, 1]);
});
