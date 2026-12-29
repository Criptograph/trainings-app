// Das wachsende Bild (Konzept, Kapitel 8.3) und der Schneefall in der ganzen App.
// Das Tal ist für jede Stufe von 0 bis 44 fertig gerechnet. Davor liegen einzeln:
// Rehe (Zusatz-Einheiten), Schneewehe (Streak) und goldene Sterne (Superwochen im laufenden Streak).
// Gemessen wird in Einheiten des Bildes, es ist 390 breit und 240 hoch. Die Anordnung steht in bild.css.
const datei = (name) => new URL(`./bilder/${name}`, import.meta.url).href;
const rund = (zahl) => Math.round(zahl * 1000) / 1000;

const LETZTE_STUFE = 44;

// Plätze am Himmel: x, y und Größe. Kein Berg steht davor, und auf keinem iPhone schneidet der Rand sie ab.
const STERNE = [
  [262, 23, 1], [99, 33, 0.9], [34, 23, 1], [330, 17, 0.85], [214, 15, 0.8], [62, 13, 0.8], [360, 28, 0.8],
  [126, 12, 0.75], [292, 27, 0.7], [238, 38, 0.7], [80, 40, 0.65], [350, 8, 0.65], [84, 9, 0.6], [40, 8, 0.6],
  [186, 17, 0.6], [306, 8, 0.6], [52, 28, 0.6], [278, 9, 0.6], [160, 9, 0.55], [115, 25, 0.55], [246, 8, 0.55],
  [343, 27, 0.55], [139, 23, 0.5], [78, 24, 0.5], [312, 27, 0.5], [230, 24, 0.5],
];

// Rehe am Waldrand und vorne im Schnee: x, y, Größe, Blickrichtung (1 links, -1 rechts), Haltung
const REHE = [
  [124, 151, 0.5, 1, 'hirsch'], [133, 152.5, 0.44, 1, 'aest'], [76, 152, 0.46, -1, 'steht'], [141, 150.5, 0.42, -1, 'aest'],
  [85, 153.5, 0.44, 1, 'aest'], [68, 150.5, 0.4, -1, 'aest'], [262, 194, 0.72, 1, 'steht'], [274, 191.5, 0.66, 1, 'aest'],
  [250, 192, 0.66, -1, 'aest'], [240, 196, 0.7, -1, 'steht'], [283, 196, 0.6, 1, 'aest'], [229, 193, 0.62, -1, 'hirsch'],
];
const KOPF = {
  steht: '<path d="M-2.5 -4.3L-3.9 -6.9L-5.3 -6.5M-3.8 -7L-3.3 -7.7" stroke-width=".95"/>',
  aest: '<path d="M-2.5 -4L-4.3 -1.7L-5.2 -.7M-4.2 -1.9L-3.5 -2.2" stroke-width=".9"/>',
  hirsch: '<path d="M-2.5 -4.3L-3.9 -7.1L-5.4 -6.7" stroke-width="1.1"/><path d="M-4 -7.4Q-5.2 -8.6 -4.7 -10.2M-4.6 -8.6L-5.9 -9.3M-3.8 -7.4Q-2.6 -8.4 -2.8 -10.1M-3 -8.7L-1.8 -9.3" stroke-width=".38"/>',
};
const reh = ([x, y, groesse, richtung, haltung]) => `
  <g transform="translate(${x} ${y})"><path d="M0 0L${rund(9 * groesse)} ${rund(0.8 * groesse)}" stroke="#2B4468" stroke-width="${rund(1.3 * groesse)}" opacity=".55"/>
    <g transform="scale(${rund(groesse * richtung)} ${groesse})">
      <path d="M-2.5 -3.4L-2.7 0M-1.8 -3.3L-1.6 0M2.3 -3.4L2.2 0M2.9 -3.6L3.3 0" stroke-width=".5"/>${KOPF[haltung]}
      <path d="M-2.9 -4.7Q0 -5.3 2.7 -4.9Q3.7 -4.5 3.2 -3.2Q0 -2.5 -2.7 -3Z" fill="#2A2C33" stroke="none"/></g></g>`;

const strahl = (laenge, breite) => `M-${laenge} 0Q0 -${breite} ${laenge} 0Q0 ${breite} -${laenge} 0Z`;
// Bei wenig Höhe rückt der Himmel nach oben aus dem Bild. --zug zieht den Stern wieder herunter (siehe bild.css).
const stern = ([x, y, groesse]) => `
  <svg class="winter-stern" style="--x:${x};--y:${y};--g:${groesse};--zug:${rund(0.00726 * y - 0.0348)}" viewBox="-11 -11 22 22">
    <circle r="11" fill="url(#winter-schein)"/><path d="${strahl(8.5, 1.1)}"/><path d="${strahl(8.5, 1.1)}" transform="rotate(90)"/><circle r="1.9"/></svg>`;

const teil = (name, x, y, breite, hoehe) =>
  `<img class="winter-teil" style="--x:${x};--y:${y};--b:${breite};--h:${hoehe}" src="${datei(name)}" alt="">`;

function hauptbild({ stufe = 0, zusatz = 0, streak = 0, superwochen = 0 } = {}) {
  const nummer = String(Math.min(LETZTE_STUFE, stufe)).padStart(2, '0');
  // Jede Woche kommt Schnee dazu, aber immer weniger. So deckt er das Dorf nie zu.
  const schneehoehe = rund(1 - Math.exp(-streak / 9));
  return `
    <div class="winterbild"><div class="winter-rahmen">
      <div class="winter-szene">
        ${teil(`stufe-${nummer}.avif`, 0, 0, 390, 240)}
        <svg class="winter-teil" style="--x:0;--y:0;--b:390;--h:240" viewBox="0 0 390 240" fill="none" stroke="#2A2C33" stroke-linecap="round" stroke-linejoin="round">
          <g transform="translate(54 167.5) scale(1.28)" stroke-linecap="butt"><path d="M-3.6 .1V15M3.6 .1V17.4" stroke="#1B191C" stroke-width=".75"/>
            <path d="M-4.3 0H4.3" stroke="#1B191C" stroke-width=".55"/><path d="M-4.3 -.42H4.3" stroke="#C4D4E4" stroke-width=".34"/></g>
          ${REHE.slice(0, zusatz).map(reh).join('')}
        </svg>
        <div class="winter-teil winter-klimmzug" style="--x:48.88;--y:163.4;--b:10.24;--h:19.97"><img src="${datei('klimmzug.svg')}" alt=""></div>
        ${teil('leopard.avif', 254, 131, 149, 115.7)}
      </div>
      ${superwochen > 0 ? `<svg width="0" height="0"><radialGradient id="winter-schein"><stop offset="0" stop-color="var(--superwoche)" stop-opacity=".55"/>
        <stop offset=".35" stop-color="var(--superwoche)" stop-opacity=".14"/><stop offset="1" stop-color="var(--superwoche)" stop-opacity="0"/></radialGradient></svg>` : ''}
      ${STERNE.slice(0, superwochen).map(stern).join('')}
      ${streak > 0 ? `<img class="winter-wehe" style="--schnee:${schneehoehe}" src="${datei('wehe.avif')}" alt="">` : ''}
      <div class="schnee schnee-fern"></div><div class="schnee schnee-mittel"></div>
    </div></div>`;
}

// Verschneiter Gipfel: Die Spur läuft hinauf, dann steht oben die Fahne.
const levelUp = () => `
  <svg viewBox="0 0 240 180" stroke-linecap="round" stroke-linejoin="round">
    <path d="M0 178L46 104L78 140L112 96L150 178Z" fill="#234362"/><path d="M118 178L176 92L236 178Z" fill="#234362"/>
    <path d="M28 178L124 44L214 178Z" fill="#35587C"/><path d="M124 44L214 178H138L146 142L128 112L134 82Z" fill="#2A4A6B"/>
    <path d="M124 44L92 88.5L105 84L112 95L124 84L133 97L141 86L154 89Z" fill="#EEF5FB"/><path d="M124 44L134 82L133 97L141 86L154 89Z" fill="#C4D9EA"/>
    <path class="levelup-spur" d="M62 176C84 168 116 166 128 156S98 138 100 126S134 116 134 104S116 84 118 72S122 56 124 47" pathLength="100"
      fill="none" stroke="#8FD0F5" stroke-width="3"/>
    <g class="levelup-fahne"><path d="M124 46V8" stroke="#EEF5FB" stroke-width="3"/><path d="M125.5 9Q136 5 146 10T164 9V25Q154 30 145 25T125.5 25Z" fill="var(--akzent)"/></g>
  </svg>`;

export const bilder = {
  hauptbild,
  levelUp,
  // Liegt hinter allen Bildschirmen, damit Schrift und Knöpfe frei bleiben.
  kulisse: () => '<div class="schnee schnee-fern"></div><div class="schnee schnee-mittel"></div><div class="schnee schnee-nah"></div>',
};
