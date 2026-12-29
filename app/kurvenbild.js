// Zeichnet eine Kurve (Konzept, Kapitel 7.3). Die Maße kommen aus kurve.js, die Farben aus dem Design.
// Tippen oder Ziehen liest einzelne Werte ab. Dieselben Werte stehen darunter als Tabelle, auch für die Bedienungshilfen.
import { alsKurzdatum, sicher } from './format.js';
import { berechneKurve, beschreibeKurve, naechsterPunkt } from './kurve.js';

const HOEHE = 160;

function zeichneSvg({ rahmen, punkte, sichtbare, striche, enden, band, mitte }, breite) {
  const { links, rechts, oben, unten } = rahmen;
  const anker = (stelle) => (enden.length === 1 ? 'middle' : ['start', 'end'][stelle]);
  return `
    <svg width="${breite}" height="${HOEHE}" viewBox="0 0 ${breite} ${HOEHE}" aria-hidden="true">
      ${band ? `<rect class="kurve-band" x="${links}" width="${rechts - links}" y="${band.oben}" height="${band.unten - band.oben}"/>` : ''}
      ${striche.map(({ text, y }) => `
        <line class="kurve-strich" x1="${links}" x2="${rechts}" y1="${y}" y2="${y}"/>
        <text x="${links - 8}" y="${y}" text-anchor="end" dominant-baseline="central">${text}</text>`).join('')}
      ${enden.map(({ x, datum }, stelle) =>
        `<text x="${x}" y="${HOEHE - 6}" text-anchor="${anker(stelle)}">${sicher(alsKurzdatum(datum))}</text>`).join('')}
      ${mitte === undefined ? '' : `<line class="kurve-mitte" x1="${links}" x2="${rechts}" y1="${mitte}" y2="${mitte}"/>`}
      <line class="kurve-ablesen" y1="${oben}" y2="${unten}" hidden/>
      <path class="kurve-linie" d="${punkte.map(({ x, y }, stelle) => `${stelle === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')}"/>
      ${sichtbare.map(({ x, y, leise }) => `<circle class="kurve-punkt ${leise ? 'kurve-punkt-leise' : ''}" cx="${x}" cy="${y}" r="4"/>`).join('')}
      <circle class="kurve-punkt kurve-gewaehlt" r="6"/>
    </svg>`;
}

// werte: [{ zeit, datum, wert }], der älteste zuerst, mindestens einer. beschreibe(wert): der Wert mit seiner Einheit
// schritt: siehe berechneKurve(). Antwort: Funktion zum Aufräumen
// ueberschrift: false, wenn der Name schon darüber steht. band, mitte, zeitraum: siehe berechneKurve(). leise: true an einem Wert zeichnet ihn hohl
export function baueKurve(ort, { name, werte, beschreibe, schritt, ueberschrift = true, band, mitte, zeitraum }) {
  ort.innerHTML = `
    <figure class="kurve">
      ${ueberschrift ? `<figcaption>${sicher(name)}</figcaption>` : ''}
      <p class="kurve-wert" aria-hidden="true"><strong></strong> <span class="leise"></span></p>
      <div class="kurve-bild" role="img" aria-label="${sicher(beschreibeKurve(name, werte, beschreibe))}"></div>
      <details class="woche">
        <summary>Als Tabelle</summary>
        <table class="tabelle">
          <thead><tr><th scope="col">Tag</th><th scope="col">${sicher(name)}</th></tr></thead>
          <tbody>${werte.toReversed().map(({ datum, wert }) =>
            `<tr><td>${sicher(alsKurzdatum(datum))}</td><td>${sicher(beschreibe(wert))}</td></tr>`).join('')}</tbody>
        </table>
      </details>
    </figure>`;
  const bild = ort.querySelector('.kurve-bild');
  const anzeige = ort.querySelector('.kurve-wert');
  let punkte = [];

  function waehle(stelle) {
    const { x, y, wert, datum } = punkte[stelle];
    const letzter = stelle === punkte.length - 1;
    anzeige.querySelector('strong').textContent = beschreibe(wert);
    anzeige.querySelector('.leise').textContent = `${letzter ? 'zuletzt, ' : ''}${alsKurzdatum(datum)}`;
    const faden = bild.querySelector('.kurve-ablesen');
    faden.toggleAttribute('hidden', letzter);
    faden.setAttribute('x1', x);
    faden.setAttribute('x2', x);
    const punkt = bild.querySelector('.kurve-gewaehlt');
    punkt.setAttribute('cx', x);
    punkt.setAttribute('cy', y);
  }
  const zumLetzten = () => { if (punkte.length > 0) waehle(punkte.length - 1); };

  // In zugeklappten Bereichen ist noch keine Breite bekannt. Gezeichnet wird, sobald es eine gibt oder sie sich ändert.
  let breite = 0;
  const beobachter = new ResizeObserver(() => {
    if (bild.clientWidth === 0 || bild.clientWidth === breite) return;
    breite = bild.clientWidth;
    const kurve = berechneKurve(werte, { breite, hoehe: HOEHE, schritt, band, mitte, zeitraum });
    ({ punkte } = kurve);
    bild.innerHTML = zeichneSvg(kurve, breite);
    zumLetzten();
  });
  beobachter.observe(bild);

  const lies = ({ clientX }) => {
    if (punkte.length > 0) waehle(naechsterPunkt(punkte, clientX - bild.getBoundingClientRect().left));
  };
  bild.addEventListener('pointerdown', lies);
  bild.addEventListener('pointermove', lies);
  bild.addEventListener('pointerleave', ({ pointerType }) => { if (pointerType === 'mouse') zumLetzten(); });

  return () => beobachter.disconnect();
}
