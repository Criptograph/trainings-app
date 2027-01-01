// Legt die Uhr der Methode und das Licht hinter Training und Test (Konzept, Kapitel 4.1, 8.2 und 9.4).
// Die Formen stehen in uhrform.js, das Licht kommt aus dem Design. Gerechnet wird mit der Uhrzeit wie beim Timer.
import { bild } from './design.js';
import { VORLAUF_SEKUNDEN } from './timer.js';
import { mitRing, zeichneUhr } from './uhrform.js';

const LOS_SEKUNDEN = 1.2; // So lange springt das Licht nach dem Start noch nach außen.

// ort: der Bildschirm mit der Anzeige. uhr, licht: siehe methoden.js
// Antwort: { zeige, miss, raeumeAuf }
export function baueUhr(ort, { uhr, licht }) {
  const platz = document.getElementById('uhrbild');
  let leuchte;
  let masse;
  let gezeichnet;
  let letzte; // zuletzt gezeigter Stand
  let beobachtet;
  const finde = (auswahl) => ort.querySelector(auswahl);

  function baue() {
    platz.innerHTML = `${bild('zeitlicht')}<div></div>`;
    leuchte = platz.firstElementChild;
    gezeichnet = undefined;
  }

  // Wo Uhr, Überschrift und Zahlen stehen. Nach jedem Zeichnen und wenn sich die Größe ändert
  function miss() {
    const anzeige = finde('.anzeige-mitte');
    const zahl = finde('.anzeige-uhr');
    masse = undefined;
    if (beobachtet !== anzeige) {
      if (beobachtet) groesse.unobserve(beobachtet);
      if (anzeige) groesse.observe(anzeige);
      beobachtet = anzeige;
    }
    if (!anzeige || !zahl) return;
    const { clientWidth: breite, clientHeight: hoehe } = platz;
    const { paddingTop: oben, paddingBottom: unten } = getComputedStyle(platz);
    const kopf = finde('.kopf').getBoundingClientRect();
    const abbruch = finde('#ende'); // Bei den Tests steht dort, wann Schluss ist. Das muss immer lesbar sein.
    const feld = (abbruch ?? finde('.eingabe'))?.getBoundingClientRect();
    const ring = anzeige.getBoundingClientRect();
    const uhrzeit = zahl.getBoundingClientRect();
    const radius = Math.min(158, ring.width / 2 - 10, ring.height / 2 - 9);
    anzeige.style.setProperty('--radius', `${Math.round(radius)}px`);
    masse = {
      flaeche: { breite, hoehe }, rand: { oben: parseFloat(oben), unten: parseFloat(unten) },
      immerLesbar: Boolean(abbruch),
      feld: feld?.height > 0 ? `${Math.round(feld.top)} ${Math.round(feld.bottom)}` : undefined,
      ring: { x: ring.left + ring.width / 2, y: ring.top + ring.height / 2, radius },
    };
    gezeichnet = undefined;
    setze('mitte', Math.round(uhrzeit.top + uhrzeit.height / 2));
    setze('kopf', Math.round(kopf.top + kopf.height / 2));
  }

  function setze(name, wert) {
    if (wert === undefined) leuchte.removeAttribute(name);
    else if (leuchte.getAttribute(name) !== String(wert)) leuchte.setAttribute(name, wert);
  }

  // zustand: 'bereit', 'vorlauf', 'um' oder etwas anderes, solange die Zeit läuft. start: Uhrzeit, zu der 0:00 war. dauer: Sekunden
  // anteil, stuecke, innen: siehe uhrform.js
  function zeige(stand) {
    letzte = stand;
    const { zustand, start, dauer, steht, anteil, stuecke, innen } = stand;
    const jetzt = Date.now();
    const springt = !steht && jetzt >= start && jetzt - start < LOS_SEKUNDEN * 1000;
    const countdown = zustand === 'vorlauf' || springt;
    setze('ab', countdown ? start - VORLAUF_SEKUNDEN * 1000 : zustand === 'um' ? start + dauer * 1000 : undefined);
    setze('feld', countdown && !masse?.immerLesbar ? undefined : masse?.feld); // Im Countdown sind die Zahlen noch nicht zu sehen.
    setze('art', countdown ? 'vorlauf' : zustand === 'um' ? licht : undefined);

    const html = zustand === 'vorlauf' || zustand === 'um' || !masse ? '' : zeichneUhr(uhr, { ...masse, anteil, stuecke, innen });
    if (html === gezeichnet) return;
    gezeichnet = html;
    platz.lastElementChild.innerHTML = html;
  }

  const frische = () => {
    miss();
    if (letzte) zeige(letzte);
  };
  const groesse = new ResizeObserver(frische);
  groesse.observe(platz);
  window.addEventListener('scroll', frische, { passive: true });
  const neuesDesign = () => { baue(); frische(); };
  baue();
  window.addEventListener('design-gewechselt', neuesDesign);

  return {
    zeige,
    miss,
    raeumeAuf() {
      groesse.disconnect();
      window.removeEventListener('scroll', frische);
      window.removeEventListener('design-gewechselt', neuesDesign);
      platz.replaceChildren();
    },
  };
}

// Die Teile der Anzeige, die in der Mitte der Uhr stehen. Beim Bogen und beim Doppelring liegen sie im Kreis.
// dazwischen: HTML unter der Uhrzeit
export const zeichneMitte = (uhr, dazwischen = '') => `
  <div class="anzeige-mitte" ${mitRing(uhr) ? 'data-ring' : ''}>
    <p class="anzeige-uhr ${uhr === 'ziffern' ? 'anzeige-ziffern' : ''}" role="timer"></p>
    ${dazwischen}
    <p class="anzeige-lage"></p>
    <p class="anzeige-rest"></p>
  </div>`;
