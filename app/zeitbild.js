// Formen und Farben, aus denen Monat und Jahr gezeichnet sind (Konzept, Kapitel 7.3 und 9.1). Alles wird Text für SVG.
// Farben kommen nur aus dem Design. Gold heißt auch hier Superwoche.

export const GOLD = 'var(--superwoche)';
export const KREIS = Math.PI * 2;

export const rund = (zahl) => Number(zahl.toFixed(1));

// Farbe auf dem Weg von Blau (0) über Violett nach Rosé (1), im Ölgemälde von dunklem zu hellem Blau
export const verlauf = (anteil) => (anteil < 0.5
  ? `color-mix(in oklab, var(--verlauf-3), var(--verlauf-2) ${Math.round(anteil * 200)}%)`
  : `color-mix(in oklab, var(--verlauf-2), var(--verlauf-1) ${Math.round(anteil * 200 - 100)}%)`);

export const schrift = (x, y, text, { groesse = 15, farbe = 'var(--text-leise)', staerke = 400, mehr = '' } = {}) =>
  `<text x="${rund(x)}" y="${rund(y)}" text-anchor="middle" fill="${farbe}" font-size="${groesse}" font-weight="${staerke}" ${mehr}>${text}</text>`;

export const kreis = (x, y, r, angaben) => `<circle cx="${rund(x)}" cy="${rund(y)}" r="${rund(r)}" ${angaben}/>`;

// Gepunkteter Ring: An diesem Tag war der Streak geschützt.
export const schutzring = (x, y, r, mehr = '') =>
  kreis(x, y, r, `fill="var(--hintergrund)" stroke="var(--text-leise)" stroke-width="2" stroke-dasharray="0.1 ${rund(r * 0.78)}" stroke-linecap="round" ${mehr}`);

// Offener Ring: nur Bonus. Sein Rand ist immer gleich dick.
export const bonusring = (x, y, r, mehr = '') => kreis(x, y, r, `fill="var(--hintergrund)" stroke="var(--akzent)" stroke-width="2.2" ${mehr}`);

// Ring um den gewählten Tag
export const auswahlring = (x, y, r) => kreis(x, y, r, 'fill="none" stroke="var(--text)" stroke-width="2.6"');

// Stück eines Kreises. von, bis: Winkel, 0 ist rechts, es geht im Uhrzeigersinn.
export function kreisstueck([x, y], radius, von, bis, farbe, breite, mehr = '') {
  const ort = (winkel) => `${(x + radius * Math.cos(winkel)).toFixed(2)} ${(y + radius * Math.sin(winkel)).toFixed(2)}`;
  return `<path d="M${ort(von)}A${radius} ${radius} 0 ${bis - von > Math.PI ? 1 : 0} 1 ${ort(bis)}" fill="none" stroke="${farbe}" stroke-width="${breite}" ${mehr}/>`;
}

// Umriss eines vierzackigen Sterns, wie im Licht beim Antippen
export function stern(x, y, r) {
  const k = r * 0.2;
  const ort = (dx, dy) => `${rund(x + dx)} ${rund(y + dy)}`;
  return `M${ort(0, -r)}Q${ort(k, -k)} ${ort(r, 0)}Q${ort(k, k)} ${ort(0, r)}Q${ort(-k, k)} ${ort(-r, 0)}Q${ort(-k, -k)} ${ort(0, -r)}z`;
}

// Umriss eines Blatts, das am Nullpunkt ansetzt und nach rechts zeigt. breite: halbe Breite
export const blatt = (laenge, breite) => {
  const [a, b] = [rund(laenge * 0.22), rund(laenge * 0.68)];
  const [c, d] = [rund(breite), rund(breite * 0.95)];
  return `M0 0C${a} ${-c} ${b} ${-d} ${rund(laenge)} 0C${b} ${d} ${a} ${c} 0 0z`;
};

// Umriss einer Tanne, unten am Punkt x, y. schlank: unter 1 wird sie schmaler
export function tanne(x, y, hoehe, schlank = 1) {
  let weg = '';
  for (let i = 0; i < 5; i += 1) {
    const oben = y - hoehe + hoehe * 0.17 * i;
    const unten = oben + hoehe * 0.3;
    const breite = hoehe * schlank * (0.065 + 0.046 * i);
    const ort = (dx, hier) => `${rund(x + dx)} ${rund(hier)}`;
    weg += `M${ort(0, oben)}Q${ort(-breite * 0.45, unten - hoehe * 0.09)} ${ort(-breite, unten)}Q${ort(0, unten - hoehe * 0.045)} ${ort(breite, unten)}`
      + `Q${ort(breite * 0.45, unten - hoehe * 0.09)} ${ort(0, oben)}z`;
  }
  const stamm = hoehe * 0.018;
  return `${weg}M${rund(x - stamm)} ${rund(y - hoehe * 0.14)}V${rund(y)}h${rund(stamm * 2)}V${rund(y - hoehe * 0.14)}z`;
}
