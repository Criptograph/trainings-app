// Zeichnet eine Kurve (Konzept, Kapitel 7.3). Die Maße kommen aus kurve.js, die Farben aus dem Design.
// Tippen oder Ziehen liest einzelne Werte ab. Dieselben Werte stehen darunter als Tabelle, auch für die Bedienungshilfen.
import { alsKurzdatum, sicher } from './format.js';
import { berechneKurve, beschreibeKurve, naechsterPunkt } from './kurve.js';

const HOEHE = 160;

const KLEIN = 2.5; // So große Punkte bleiben auch dicht nebeneinander einzeln sichtbar.

const nennePunkt = ({ name, datum }) => name ?? alsKurzdatum(datum);

// einzeln: Alle Punkte bleiben stehen, auch wenn es viele sind. Die Linie zeigt dann etwas anderes.
function zeichneSvg({ rahmen, punkte, sichtbare, striche, enden, band, mitte, baender, linie }, { breite, einzeln }) {
  const { links, rechts, oben, unten } = rahmen;
  const gezeigte = einzeln ? punkte : sichtbare;
  const radius = gezeigte.length > sichtbare.length ? KLEIN : 4;
  // Hinter einer eigenen Linie stehen die Punkte zart, sonst verdecken sie die Linie.
  const zart = einzeln && linie.length > 0;
  const kreise = gezeigte.map(({ x, y, leise }) =>
    `<circle class="kurve-punkt ${leise ? 'kurve-punkt-leise' : ''} ${zart ? 'kurve-punkt-zart' : ''}" cx="${x}" cy="${y}" r="${radius}"/>`).join('');
  const anker = (stelle) => (enden.length === 1 ? 'middle' : ['start', 'end'][stelle]);
  return `
    <svg width="${breite}" height="${HOEHE}" viewBox="0 0 ${breite} ${HOEHE}" aria-hidden="true">
      ${band ? `<rect class="kurve-band" x="${links}" width="${rechts - links}" y="${band.oben}" height="${band.unten - band.oben}"/>` : ''}
      ${baender.map((eines) => `<rect class="kurve-band" x="${eines.links}" width="${eines.rechts - eines.links}" y="${eines.oben}" height="${eines.unten - eines.oben}"/>`).join('')}
      ${striche.map(({ text, y }) => `
        <line class="kurve-strich" x1="${links}" x2="${rechts}" y1="${y}" y2="${y}"/>
        <text x="${links - 8}" y="${y}" text-anchor="end" dominant-baseline="central">${text}</text>`).join('')}
      ${enden.map((ende, stelle) =>
        `<text x="${ende.x}" y="${HOEHE - 6}" text-anchor="${anker(stelle)}">${sicher(nennePunkt(ende))}</text>`).join('')}
      ${mitte === undefined ? '' : `<line class="kurve-mitte" x1="${links}" x2="${rechts}" y1="${mitte}" y2="${mitte}"/>`}
      <line class="kurve-ablesen" y1="${oben}" y2="${unten}" hidden/>
      ${zart ? kreise : ''}
      <path class="kurve-linie" d="${linie.map(({ x, y, neu }, stelle) => `${stelle === 0 || neu ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}${neu ? 'h0' : ''}`).join('')}"/>
      ${zart ? '' : kreise}
      <circle class="kurve-punkt kurve-gewaehlt" r="6"/>
    </svg>`;
}

// werte: [{ zeit, datum, wert }], der älteste zuerst, mindestens einer. beschreibe(wert): der Wert mit seiner Einheit
// schritt, feste: siehe berechneKurve(). Antwort: Funktion zum Aufräumen
// ueberschrift: false, wenn der Name schon darüber steht. band, mitte, baender, zeitraum: siehe berechneKurve(). leise: true an einem Wert zeichnet ihn hohl
// linie: { name, werte }, eigene Punkte für die Linie. Sie steht mit in der Tabelle. Ohne werte gibt es nur die Punkte.
// spalte: was statt der Tage dasteht
export function baueKurve(ort, { name, werte, beschreibe, schritt, feste, ueberschrift = true, band, mitte, baender, linie, zeitraum, spalte = 'Tag' }) {
  const linienspalte = linie?.werte.length > 0;
  const linienwert = new Map(linie?.werte.map(({ zeit, wert }) => [zeit, wert]));
  ort.innerHTML = `
    <figure class="kurve">
      ${ueberschrift ? `<figcaption>${sicher(name)}</figcaption>` : ''}
      <p class="kurve-wert" aria-hidden="true"><strong></strong> <span class="leise"></span></p>
      <div class="kurve-bild" role="img" aria-label="${sicher(beschreibeKurve(name, werte, beschreibe))}"></div>
      <details class="woche">
        <summary>Als Tabelle</summary>
        <table class="tabelle">
          <thead><tr><th scope="col">${sicher(spalte)}</th><th scope="col">${sicher(name)}</th>${linienspalte ? `<th scope="col">${sicher(linie.name)}</th>` : ''}</tr></thead>
          <tbody>${(werte[0].name === undefined ? werte.toReversed() : werte).map((punkt) => `
            <tr><td>${sicher(nennePunkt(punkt))}</td><td>${sicher(beschreibe(punkt.wert))}</td>${linienspalte ? `<td>${linienwert.has(punkt.zeit) ? sicher(beschreibe(linienwert.get(punkt.zeit))) : '–'}</td>` : ''}</tr>`).join('')}</tbody>
        </table>
      </details>
    </figure>`;
  const bild = ort.querySelector('.kurve-bild');
  const anzeige = ort.querySelector('.kurve-wert');
  let punkte = [];

  function waehle(stelle) {
    const { x, y, wert, name: eigener } = punkte[stelle];
    const letzter = stelle === punkte.length - 1;
    anzeige.querySelector('strong').textContent = beschreibe(wert);
    anzeige.querySelector('.leise').textContent = `${letzter && eigener === undefined ? 'zuletzt, ' : ''}${nennePunkt(punkte[stelle])}`;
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
    const kurve = berechneKurve(werte, { breite, hoehe: HOEHE, schritt, feste, band, mitte, baender, linie: linie?.werte, zeitraum });
    ({ punkte } = kurve);
    bild.innerHTML = zeichneSvg(kurve, { breite, einzeln: Boolean(linie) });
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
