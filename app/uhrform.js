// Die Uhr als Bild, für jede Methode ein anderes (Konzept, Kapitel 9.4). Hier wird nur gerechnet und HTML gebaut, Farben kommen aus dem Design.
//
// flaeche: { breite, hoehe } des Bildschirms. rand: { oben, unten } was das iPhone dort für sich braucht
// ring: { x, y, radius } für Bogen und Doppelring. anteil: vergangene Zeit von 0 bis 1
// stuecke: [{ von, bis, pause }] Sätze oder Runden als Anteile. innen: { anteil, arbeit, grenze } der laufende Wechsel beim Doppelring
const VIERTEL = Math.PI / 2;
const BOGEN_AB = (125 * Math.PI) / 180; // zu drei Vierteln geschlossen, unten offen
const BOGEN_WEITE = (290 * Math.PI) / 180;
const rund = (zahl) => Math.round(zahl * 10) / 10;

export function kreisbogen({ x, y }, radius, von, bis, farbe, breite, mehr = '') {
  const ort = (winkel) => `${rund(x + radius * Math.cos(winkel))} ${rund(y + radius * Math.sin(winkel))}`;
  return `<path d="M${ort(von)}A${rund(radius)} ${rund(radius)} 0 ${bis - von > Math.PI ? 1 : 0} 1 ${ort(bis)}" fill="none" stroke="${farbe}" stroke-width="${breite}" ${mehr}/>`;
}

const SPUR = 'var(--spur)';
const LICHT = 'url(#uhr-verlauf)';

// Ruft zeichne(von, bis, pause, farbe) für jedes Stück auf: erst die leere Spur, darüber, was schon vergangen ist.
function jeStueck({ stuecke, anteil }, luecke, zeichne) {
  return stuecke.map(({ von, bis, pause }, nummer) => {
    const ab = von + (nummer > 0 ? luecke : 0);
    const ende = bis - (nummer < stuecke.length - 1 ? luecke : 0);
    return zeichne(ab, ende, pause, SPUR) + (anteil > ab ? zeichne(ab, Math.min(anteil, ende), pause, LICHT) : '');
  }).join('');
}

const formen = {
  // Der Bildschirm füllt sich von unten. Striche am Rand zeigen, wo ein Satz beginnt.
  fuellstand({ flaeche: { breite, hoehe }, anteil, stuecke }) {
    const voll = anteil * hoehe;
    const marken = stuecke.slice(1).map(({ von }) => rund(hoehe - von * hoehe)).map((y) => `<path d="M0 ${y}H26M${breite - 26} ${y}H${breite}" stroke="var(--text-leise)" stroke-width="2"/>`);
    return `<rect y="${rund(hoehe - voll)}" width="${breite}" height="${rund(voll)}" fill="${LICHT}" opacity=".26"/>
      ${voll > 0 ? `<rect y="${rund(hoehe - voll - 1.5)}" width="${breite}" height="3" fill="${LICHT}"/>` : ''}${marken.join('')}`;
  },

  // Die Zeit läuft oben in der Mitte los und einmal im Uhrzeigersinn am Rand entlang.
  rahmen({ flaeche: { breite, hoehe }, rand: { oben, unten }, anteil, stuecke }) {
    const [links, rechts, r] = [8, breite - 8, 31];
    const [hoch, tief] = [oben + 7, hoehe - Math.max(8, unten - 4)];
    const weg = `M${breite / 2} ${hoch}H${rechts - r}A${r} ${r} 0 0 1 ${rechts} ${hoch + r}V${tief - r}A${r} ${r} 0 0 1 ${rechts - r} ${tief}H${links + r}A${r} ${r} 0 0 1 ${links} ${tief - r}V${hoch + r}A${r} ${r} 0 0 1 ${links + r} ${hoch}Z`;
    return jeStueck({ stuecke, anteil }, 0.0045, (von, bis, pause, farbe) =>
      `<path d="${weg}" pathLength="1000" fill="none" stroke="${farbe}" stroke-width="${pause ? 4 : 9}" stroke-dasharray="${rund((bis - von) * 1000)} 1000" stroke-dashoffset="${rund(-von * 1000)}"/>`);
  },

  bogen: ({ ring, anteil, stuecke }) => jeStueck({ stuecke, anteil }, 0.006, (von, bis, pause, farbe) =>
    kreisbogen(ring, ring.radius, BOGEN_AB + von * BOGEN_WEITE, BOGEN_AB + bis * BOGEN_WEITE, farbe, pause ? 6 : 15)),

  // Außen alle Runden, innen der Wechsel aus Training und Pause. Beim Training ist die Mitte gefüllt, das ist auch von Weitem zu sehen.
  doppelring({ ring, anteil, stuecke, innen }) {
    const winkel = (wert) => 4 * VIERTEL * Math.min(wert, 0.9999) - VIERTEL;
    const aussen = jeStueck({ stuecke, anteil }, 0.005, (von, bis, pause, farbe) => kreisbogen(ring, ring.radius, winkel(von), winkel(bis), farbe, pause ? 5 : 12));
    const radius = ring.radius - 20;
    const { anteil: jetzt, arbeit, grenze } = innen;
    return `${aussen}
      ${arbeit ? `<circle cx="${rund(ring.x)}" cy="${rund(ring.y)}" r="${rund(radius - 9)}" fill="var(--arbeit)"/>` : ''}
      ${kreisbogen(ring, radius, winkel(0), winkel(grenze - 0.006), SPUR, 8)}${kreisbogen(ring, radius, winkel(grenze + 0.006), winkel(0.994), SPUR, 3)}
      ${jetzt > 0 ? kreisbogen(ring, radius, winkel(0), winkel(Math.max(jetzt, 0.002)), 'var(--text)', 8, 'stroke-linecap="round"') : ''}`;
  },

  // Hier füllt sich die Zahl selbst, siehe layout.css.
  ziffern: () => '',
};

export const mitRing = (uhr) => uhr === 'bogen' || uhr === 'doppelring';

export function zeichneUhr(uhr, angaben) {
  const { breite, hoehe } = angaben.flaeche;
  const inhalt = formen[uhr](angaben);
  return inhalt && `<svg viewBox="0 0 ${breite} ${hoehe}">
    <defs><linearGradient id="uhr-verlauf" gradientUnits="userSpaceOnUse" x1="0" y1="${hoehe}" x2="${breite}" y2="0"><stop offset="0" stop-color="var(--verlauf-3)"/><stop offset=".5" stop-color="var(--verlauf-2)"/><stop offset="1" stop-color="var(--verlauf-1)"/></linearGradient></defs>
    ${inhalt}</svg>`;
}

// plan: siehe zeitplan() in timer.js. Antwort: die Abschnitte als Anteile der ganzen Zeit, ohne Abschnitte ein einziges Stück
export function stueckeVon({ dauer, abschnitte = [] }) {
  const teile = abschnitte.filter(({ beginn }) => beginn < dauer)
    .map(({ beginn, ende, art }) => ({ von: beginn / dauer, bis: Math.min(1, ende / dauer), pause: art === 'pause' }));
  return teile.length > 0 ? teile : [{ von: 0, bis: 1, pause: false }];
}

// Der laufende Wechsel aus Training und Pause. sekunden: vergangene Zeit, auch mit Bruchteilen
export function innenVon({ abschnitte }, sekunden) {
  const runden = [...Map.groupBy(abschnitte, ({ nummer }) => nummer).values()];
  const jetzige = runden.findLast(([erste]) => erste.beginn <= Math.max(0, sekunden)) ?? runden[0];
  const [beginn, ende, grenze] = [jetzige[0].beginn, jetzige.at(-1).ende, jetzige[0].ende];
  const arbeit = sekunden >= beginn && sekunden < grenze && sekunden > 0;
  return { anteil: Math.min(1, Math.max(0, (sekunden - beginn) / (ende - beginn))), arbeit, grenze: (grenze - beginn) / (ende - beginn) };
}
