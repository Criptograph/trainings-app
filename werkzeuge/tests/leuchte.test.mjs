// Prüft, dass „Zeit um“ auch ohne Licht auffällt: Der Grafikspeicher kann fehlen oder verloren gehen (Konzept, Kapitel 8.2).
// Den Browser ersetzen hier ein paar kleine Nachbauten. Gezeichnet wird nichts.
import test from 'node:test';
import assert from 'node:assert/strict';

const wurzel = { dataset: {} };
let klasse;
let hatGrafik = true;
let bilder = [];
const gl = new Proxy({ drawingBufferWidth: 1, drawingBufferHeight: 1 }, {
  get: (ziel, name) => ziel[name] ?? (name === 'getProgramParameter' ? () => true : name === 'getExtension' ? () => undefined : () => ({})),
});
Object.assign(globalThis, {
  HTMLElement: class {
    angaben = {};
    clientWidth = 390;
    clientHeight = 844;
    isConnected = true;
    getAttribute(name) { return this.angaben[name] ?? null; }
    replaceChildren() {}
  },
  customElements: { define: (_, neue) => { klasse = neue; } },
  document: {
    documentElement: wurzel,
    createElement: () => Object.assign(new EventTarget(), { getContext: () => (hatGrafik ? gl : null) }),
  },
  matchMedia: () => Object.assign(new EventTarget(), { matches: false }),
  ResizeObserver: class { observe() {} disconnect() {} },
  requestAnimationFrame: (male) => bilder.push(male),
  cancelAnimationFrame: () => { bilder = []; },
  devicePixelRatio: 1,
});
await import('../../designs/standard/zeitlicht.js');

const naechstesBild = () => bilder.splice(0).forEach((male) => male(0));
function zeigeZeitUm() {
  const licht = new klasse();
  licht.angaben = { art: 'rand', ab: String(Date.now()) };
  licht.connectedCallback();
  naechstesBild();
  return licht;
}
const istRot = () => 'lichtFehlt' in wurzel.dataset;

test('mit Licht bleibt der Bildschirm dunkel, ohne Grafik wird er rot', () => {
  const licht = zeigeZeitUm();
  assert.equal(istRot(), false);
  licht.disconnectedCallback();
  hatGrafik = false;
  zeigeZeitUm().disconnectedCallback();
  assert.equal(istRot(), true);
  hatGrafik = true;
  zeigeZeitUm().disconnectedCallback();
  assert.equal(istRot(), false, 'Geht das Licht wieder, braucht es kein Rot mehr.');
});

test('nimmt das Gerät dem Licht den Speicher weg, wird der Bildschirm rot, bis es zurück ist', () => {
  const licht = zeigeZeitUm();
  licht.flaeche.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
  assert.equal(istRot(), true);
  naechstesBild();
  assert.equal(istRot(), true, 'auch nach dem nächsten Bild');
  licht.flaeche.dispatchEvent(new Event('webglcontextrestored'));
  naechstesBild();
  assert.equal(istRot(), false);
  licht.disconnectedCallback();
});

test('wird das Licht beim Verlassen abgebaut, zählt das nicht als Ausfall', () => {
  const licht = zeigeZeitUm();
  licht.disconnectedCallback();
  licht.flaeche.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
  assert.equal(istRot(), false);
});
