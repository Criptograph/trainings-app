// Prüft, dass sich jede Station jedes Termins in jeder Lage zeichnen lässt (Auftrag, Schritt A3).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  lageVon, massVon, merkeMessart, naechsterPlatz, neuerTermin, setzeFeld, felderDer, starteMessung, stoppeMessung, trageVersuchEin, ueberspringe, weiter,
} from '../../app/testablauf.js';
import {
  beschreibeLauf, zeichneAbschluss, zeichneBereit, zeichneEingabe, zeichneErgebnisse, zeichneFeldstation, zeichneFertig, zeichneLauf, zeichnePulsFertig,
} from '../../app/testanzeige.js';
import { stationVon, TERMINARTEN } from '../../app/testkatalog.js';
import { planeStationen } from '../../app/testplanung.js';

const JETZT = Date.parse('2026-12-29T09:00:00Z');
const beginne = (art, stufen) => {
  const { rolle, stationen } = planeStationen(art, { version: 1, stufen }, [], []);
  return merkeMessart(neuerTermin({ id: 't', art, rolle, stationen, protokollversion: 1, angaben: {}, jetzt: JETZT }), 'gezaehlt');
};
const pruefeText = (html, wo) => {
  assert.equal(typeof html, 'string', wo);
  assert.doesNotMatch(html, /undefined|NaN|\[object/, wo);
};

for (const art of Object.keys(TERMINARTEN)) {
  test(`${TERMINARTEN[art].name}: Jede Station lässt sich von Anfang bis Ende zeichnen`, () => {
    let termin = beginne(art, { liegestuetze: 2, seitstuetz: 2, wadenheben: 2 });
    while (lageVon(termin) !== 'abschluss') {
      const { name } = termin.stationen[termin.station];
      const angaben = stationVon(name);
      if (angaben.art === 'messen') {
        for (const { zellen } of felderDer(termin)) {
          for (const { schluessel } of zellen) termin = setzeFeld(termin, schluessel, { text: '21', vorzeichen: angaben.vorzeichen && 'minus' });
        }
        pruefeText(zeichneFeldstation(termin), name);
      } else {
        pruefeText(zeichneBereit(termin), name);
        const laeuft = starteMessung(termin, JETZT);
        pruefeText(zeichneLauf(laeuft), name);
        for (const sekunden of [-5, 0, 60, 119, 121, 183, 190, 210, 237, 245, 256, 301]) {
          for (const wert of Object.values(beschreibeLauf(laeuft, sekunden))) assert.doesNotMatch(String(wert), /NaN|object/, `${name} ${sekunden}`);
        }
        if (angaben.art === 'stufentest') {
          for (const { zellen: [{ schluessel }] } of felderDer(termin)) termin = setzeFeld(termin, schluessel, { text: '30' });
          pruefeText(zeichnePulsFertig(termin), name);
        } else if (angaben.art !== 'zeit') {
          const gestoppt = stoppeMessung(laeuft, laeuft.timer.start + 20_000);
          pruefeText(zeichneEingabe(gestoppt, angaben.art === 'halten' ? { vorschlag: 20 } : { moeglich: 10 }), name);
          termin = trageVersuchEin(gestoppt, { wert: 20, grund: 'Fehlstart' }, JETZT);
          termin = trageVersuchEin(termin, { wert: 20 }, JETZT);
          pruefeText(zeichneBereit({ ...termin, versuche: termin.versuche.slice(0, 1) }), name);
          while (naechsterPlatz(termin)) termin = ueberspringe(termin);
          assert.ok(massVon(name).einheit);
          pruefeText(zeichneFertig(termin), name);
        }
      }
      termin = weiter(termin, JETZT);
    }
    pruefeText(zeichneAbschluss(termin, undefined), 'Abschluss');
  });
}

test('nur wer etwas ausgelassen hat, bekommt „Doch messen“ angeboten', () => {
  const beiWaden = weiter(beginne('kurztest', {}), JETZT);
  const messe = (termin) => trageVersuchEin(stoppeMessung(starteMessung(termin, JETZT), JETZT + 60_000), { wert: 20 }, JETZT);
  assert.match(zeichneFertig(ueberspringe(messe(beiWaden))), /data-aktion="nachholen"/);
  assert.doesNotMatch(zeichneFertig(messe(messe(beiWaden))), /nachholen/);
});

test('ohne Versuche gibt es keine Ergebnisse', () => assert.equal(zeichneErgebnisse([]), ''));

test('beim Stufentest ist „Weiter“ versteckt, solange die Uhr läuft, und danach zu sehen', () => {
  const termin = merkeMessart(neuerTermin({
    id: 't', art: 'kurztest', rolle: 'regulaer', stationen: [{ name: 'stufentest', stufe: 1 }], protokollversion: 1, angaben: {}, jetzt: JETZT,
  }), 'uhr');
  assert.match(zeichneLauf(starteMessung(termin, JETZT)), /<button class="knopf" type="submit" hidden>Weiter/);
  assert.match(zeichnePulsFertig(termin), /<button class="knopf" type="submit">Weiter/);
});
