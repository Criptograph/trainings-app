// Dein Monat in sechs Bildern (Konzept, Kapitel 9.1). monat: siehe baueMonat() in monat.js. gewaehlt: Tag wie „2026-12-28“ oder undefined
// Jedes Bild gibt { svg, orte, nurSeitlich } zurück. orte: [{ x, y, tag }], dort liegt ein Tag im Bild.
// nurSeitlich: Beim Antippen zählt nur, wie weit rechts der Finger ist.
import {
  auswahlring, blatt, bonusring, GOLD, KREIS, kreis, kreisstueck, rund, schrift, schutzring, stern, tanne, verlauf,
} from './zeitbild.js';

const BREITE = 362;
const GRAD = Math.PI / 180;
const WOCHENTAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

// Wie lang ein Training im Vergleich war: 0 bis 10 Minuten, 1 ab 50 Minuten
const laengeVon = ({ minuten }) => Math.min(1, Math.max(0, (minuten - 10) / 40));
const tagesZahl = ({ tag }) => Number(tag.slice(8));
const rahmen = (name, hoehe, inhalt) => `<svg viewBox="0 0 ${BREITE} ${Math.round(hoehe)}" role="img" aria-label="Dein Monat als ${name}">${inhalt}</svg>`;
// Alle anderen Tage treten zurück, sobald einer gewählt ist.
const blass = ({ tag }, gewaehlt) => (gewaehlt && tag !== gewaehlt ? 'opacity="0.36"' : '');
// Die Teile erscheinen nacheinander, siehe animationen.css im Design.
const nacheinander = (stelle, art = '') => `class="erscheint ${art}" style="--stelle: ${Math.round(stelle)}"`;

// Bogen: zu drei Vierteln geschlossen, jedes Training eine Perle
function bogen({ tage, wochen, trainings, streak }, gewaehlt) {
  const mitte = [181, 174];
  const [radius, anfang, ganz] = [142, 135 * GRAD, 270 * GRAD];
  const schritt = ganz / tage.length;
  const ort = (stelle, r) => [mitte[0] + r * Math.cos(anfang + schritt * (stelle + 0.5)), mitte[1] + r * Math.sin(anfang + schritt * (stelle + 0.5))];

  // Die Enden zuerst, sie sind rund. Alles andere liegt darüber.
  const stufen = Array.from({ length: 60 }, (_, i) => i);
  const band = [0, 59, ...stufen.slice(1, -1)].map((i) => kreisstueck(mitte, radius, anfang + ganz * i / 60 - (i ? 0.004 : 0), anfang + ganz * (i + 1) / 60,
    verlauf((i + 0.5) / 60), 35, i % 59 === 0 ? 'stroke-linecap="round"' : '')).join('');
  const gold = wochen.filter(({ superwoche }) => superwoche).map(({ montag }) => {
    const stellen = tage.flatMap((tag, stelle) => (tag.montag === montag ? [stelle] : []));
    return kreisstueck(mitte, radius + 26, anfang + schritt * stellen[0] + 0.03, anfang + schritt * (stellen.at(-1) + 1) - 0.03, GOLD, 4, 'stroke-linecap="round"');
  }).join('');
  const perlen = tage.map((tag, stelle) => {
    const [x, y] = ort(stelle, radius);
    if (tag.art === 'training') return kreis(x, y, 4.8 + 6.4 * laengeVon(tag), `fill="var(--text)" ${nacheinander(stelle)} ${blass(tag, gewaehlt)}`);
    if (tag.art === 'bonus') return kreis(x, y, 5, `fill="none" stroke="var(--text)" stroke-width="2.2" ${nacheinander(stelle)} ${blass(tag, gewaehlt)}`);
    if (tag.art === 'schutz') return kreis(x, y, 4.5, `fill="none" stroke="var(--text)" stroke-width="2" stroke-dasharray="0.1 3.5" stroke-linecap="round" opacity="0.7"`);
    return kreis(x, y, 1.7, `fill="var(--text)" opacity="${tag.kuenftig ? 0.2 : 0.4}"`);
  }).join('');
  const zahlen = tage.map((tag, stelle) => {
    const [x, y] = ort(stelle, radius - 32);
    return tag.wochentag === 0 ? schrift(x, y + 5, tagesZahl(tag)) : '';
  }).join('');
  const gewaehlter = tage.findIndex(({ tag }) => tag === gewaehlt);
  const innen = gewaehlter === -1
    ? schrift(181, 138, trainings === 1 ? 'Training' : 'Trainings', { groesse: 17 })
      + schrift(181, 207, trainings, { groesse: 78, farbe: 'var(--text)', staerke: 700, mehr: 'letter-spacing="-3"' })
      + schrift(181, 238, `Streak ${streak}`, { groesse: 17 })
    : schrift(181, 148, new Date(`${gewaehlt}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'long' }), { groesse: 17 })
      + schrift(181, 206, `${tagesZahl(tage[gewaehlter])}.`, { groesse: 58, farbe: 'var(--text)', staerke: 700 })
      + auswahlring(...ort(gewaehlter, radius), 16);
  return {
    svg: rahmen('Bogen', 300, `<g opacity="0.44">${band}</g>${gold}${perlen}${zahlen}${innen}`),
    orte: tage.map(({ tag }, stelle) => ({ x: ort(stelle, radius)[0], y: ort(stelle, radius)[1], tag })),
  };
}

// Zweig: jedes Training ein Blatt, abwechselnd links und rechts
function zweig({ tage }, gewaehlt) {
  const punkt = (anteil) => [26 + anteil * 306, 266 - anteil * 206 - Math.sin(anteil * KREIS) * 26];
  const weg = Array.from({ length: 26 }, (_, i) => punkt(i / 25).map(rund).join(' ')).join('L');
  const orte = [];
  let seite = 1;
  const teile = tage.map((tag, stelle) => {
    const anteil = (stelle + 0.5) / tage.length;
    const [x, y] = punkt(anteil);
    const [u, v] = punkt(anteil + 0.01);
    const richtung = Math.atan2(v - y, u - x);
    let [mx, my, teil] = [x, y, ''];
    if (tag.art === 'training') {
      seite = -seite;
      const winkel = richtung + seite * 1.02;
      const laenge = 22 + 32 * laengeVon(tag);
      [mx, my] = [x + laenge * 0.6 * Math.cos(winkel), y + laenge * 0.6 * Math.sin(winkel)];
      teil = `<g transform="translate(${rund(x)} ${rund(y)}) rotate(${rund(winkel / GRAD)})" ${blass(tag, gewaehlt)}><g ${nacheinander(stelle + 4, 'erscheint-seitlich')}>
        <path d="${blatt(laenge, laenge * 0.3)}" fill="${tag.gold ? GOLD : verlauf(anteil)}"/><path d="M${rund(laenge * 0.08)} 0H${rund(laenge * 0.8)}" stroke="var(--hintergrund)" stroke-width="1.5" stroke-linecap="round" opacity="0.55"/></g></g>`;
    } else if (tag.art === 'bonus') {
      const winkel = richtung - seite * 1.02;
      [mx, my] = [x + 13 * Math.cos(winkel), y + 13 * Math.sin(winkel)];
      teil = `<g ${blass(tag, gewaehlt)}><path d="M${rund(x)} ${rund(y)}L${rund(mx)} ${rund(my)}" stroke="var(--text-leise)" stroke-width="2"/>${bonusring(mx, my, 5, nacheinander(stelle + 4))}</g>`;
    } else if (tag.art === 'schutz') teil = schutzring(x, y, 5);
    orte.push({ x: mx, y: my, tag: tag.tag });
    return teil + (tag.tag === gewaehlt && tag.art !== 'training' ? auswahlring(mx, my, 10) : '');
  }).join('');
  return {
    svg: rahmen('Zweig', 296, `<path d="M${weg}" fill="none" stroke="var(--text-leise)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      ${teile}${schrift(20, 290, '1.')}${schrift(342, 56, `${tage.length}.`)}`),
    orte,
  };
}

// Umlauf: jede Woche eine Bahn, die erste innen, jeder Wochentag eine Richtung
function umlauf({ tage, wochen }, gewaehlt) {
  const [x0, y0] = [181, 166];
  const abstand = 94 / (wochen.length - 1);
  const radius = (bahn) => 34 + bahn * abstand;
  const winkel = (wochentag) => -Math.PI / 2 + wochentag * KREIS / 7;
  const ort = (r, wochentag) => [x0 + r * Math.cos(winkel(wochentag)), y0 + r * Math.sin(winkel(wochentag))];
  const bahnVon = ({ montag }) => wochen.findIndex((woche) => woche.montag === montag);

  const strahlen = WOCHENTAGE.map((name, wochentag) => {
    const [[x, y], [u, v]] = [ort(20, wochentag), ort(132, wochentag)];
    return `<path d="M${rund(x)} ${rund(y)}L${rund(u)} ${rund(v)}" stroke="var(--linie)" stroke-width="1.5" opacity="0.6"/>
      ${schrift(x0 + 156 * Math.cos(winkel(wochentag)), y0 + 151 * Math.sin(winkel(wochentag)) + 5, name)}`;
  }).join('');
  const bahnen = wochen.map(({ montag, superwoche }, bahn) => `
    <g class="erscheint-gedreht" style="--mitte: ${x0}px ${y0}px; --stelle: ${bahn}">
      ${kreis(x0, y0, radius(bahn), `fill="none" stroke="${superwoche ? GOLD : 'var(--linie)'}" stroke-width="${superwoche ? 2.4 : 1.5}"`)}
      ${tage.filter((tag) => tag.montag === montag).map((tag) => {
        const [x, y] = ort(radius(bahn), tag.wochentag);
        const ring = tag.tag === gewaehlt ? auswahlring(x, y, 15) : '';
        if (tag.art === 'training') return ring + kreis(x, y, Math.min(abstand / 2 - 0.5, 5 + 6.5 * laengeVon(tag)), `fill="${tag.gold ? GOLD : verlauf(bahn / (wochen.length - 1))}"`);
        if (tag.art === 'bonus') return ring + bonusring(x, y, 5);
        return ring + (tag.art === 'schutz' ? schutzring(x, y, 5) : '');
      }).join('')}
    </g>`).join('');
  return {
    svg: rahmen('Umlaufbahnen', 332, `${strahlen}${bahnen}${kreis(x0, y0, 5, 'fill="var(--text)"')}`),
    orte: tage.map((tag) => {
      const [x, y] = ort(radius(bahnVon(tag)), tag.wochentag);
      return { x, y, tag: tag.tag };
    }),
  };
}

// Sterne: jede Trainingsminute einer, von unten nach oben. Bei sehr viel Training werden sie kleiner, damit alle Platz haben.
function sterne({ tage, minuten }, gewaehlt) {
  const HOEHE = 312;
  const mitTraining = tage.filter((tag) => tag.minuten > 0);
  if (mitTraining.length === 0) return { svg: rahmen('Sterne', 200, schrift(181, 104, 'Jede Trainingsminute wird hier ein Stern.', { groesse: 16 })), orte: [] };
  let inReihe = 26;
  while (Math.ceil(minuten / inReihe) * (346 / inReihe) > HOEHE) inReihe += 1;
  const abstand = 346 / inReihe;
  const hoehe = Math.ceil(minuten / inReihe) * abstand + 20;
  const orte = [];
  const gruppen = mitTraining.map((tag, stelle) => {
    let weg = '';
    for (let minute = 0; minute < tag.minuten; minute += 1) {
      const x = 181 - (inReihe - 1) * abstand / 2 + (orte.length % inReihe) * abstand;
      const y = hoehe - 14 - Math.floor(orte.length / inReihe) * abstand;
      weg += stern(x, y, abstand * (tag.tag === gewaehlt ? 0.56 : 0.47));
      orte.push({ x, y, tag: tag.tag });
    }
    const deckkraft = gewaehlt ? (tag.tag === gewaehlt ? 1 : 0.3) : stelle % 2 ? 0.7 : 1; // Jeder zweite Tag ist etwas blasser, so bleiben sie zu unterscheiden.
    return `<path ${nacheinander(stelle * 3)} d="${weg}" fill="${tag.gold ? GOLD : verlauf(stelle / mitTraining.length)}" opacity="${deckkraft}"/>`;
  }).join('');
  return { svg: rahmen('Sterne', hoehe, gruppen), orte };
}

// Seitlicher Ort eines Tages bei Wald und Nordlicht
const seitlich = (stelle, anzahl) => 16 + stelle * 330 / (anzahl - 1);
const montage = (tage, y) => tage.map((tag, stelle) => (tag.wochentag === 0 ? schrift(seitlich(stelle, tage.length), y, `${tagesZahl(tag)}.`) : '')).join('');

// Wald: jedes Training ein Baum, Schutztage liegen als Nebel dazwischen
function wald({ tage }, gewaehlt) {
  const x = (stelle) => seitlich(stelle, tage.length);
  const boden = (ort) => 258 + 7 * Math.sin(ort * 0.021 + 0.6);
  const baum = (tag, stelle) => {
    const [hier, y] = [x(stelle), boden(x(stelle)) + (stelle % 2 ? 5 : -3)];
    if (tag.art === 'training') {
      const farbe = tag.gold ? GOLD : `color-mix(in oklab, ${verlauf(stelle / tage.length)} ${stelle % 2 ? 100 : 66}%, var(--hintergrund))`;
      return `<g ${blass(tag, gewaehlt)}><path ${nacheinander(stelle, 'erscheint-von-unten')} d="${tanne(hier, y, 58 + 125 * laengeVon(tag), 0.74)}" fill="${farbe}"/></g>`;
    }
    if (tag.art === 'bonus') return `<path d="M${rund(hier - 9)} ${rund(y)}a9 9 0 0 1 18 0z" fill="var(--hintergrund)" stroke="var(--akzent)" stroke-width="2" ${blass(tag, gewaehlt)}/>`;
    return tag.art === 'schutz' ? `<path d="M${rund(hier - 7)} ${rund(y - 16 - (stelle % 3) * 9)}h14" stroke="var(--text-leise)" stroke-width="3.5" stroke-linecap="round" opacity="0.6"/>` : '';
  };
  const reihe = (rest) => tage.map((tag, stelle) => (stelle % 2 === rest ? baum(tag, stelle) : '')).join('');
  const huegel = Array.from({ length: 47 }, (_, i) => `${Math.min(BREITE, i * 8)} ${rund(boden(i * 8) + 1)}`).join('L');
  const gewaehlter = tage.findIndex(({ tag }) => tag === gewaehlt);
  return {
    svg: rahmen('Wald', 296, `${kreis(278, 66, 36, 'fill="var(--text)" opacity="0.1"')}${kreis(278, 66, 25, 'fill="var(--text)" opacity="0.16"')}
      ${reihe(0)}<path d="M0 300V${rund(boden(0) + 1)}L${huegel}V300z" fill="var(--flaeche)"/>${reihe(1)}
      ${gewaehlter === -1 ? '' : `<path d="M${rund(x(gewaehlter))} 268v8" stroke="var(--text)" stroke-width="4" stroke-linecap="round"/>`}${montage(tage, 290)}`),
    orte: tage.map(({ tag }, stelle) => ({ x: x(stelle), y: 200, tag })), nurSeitlich: true,
  };
}

const HIMMEL = [[24, 30], [62, 62], [104, 22], [150, 46], [198, 18], [236, 40], [300, 24], [338, 52], [84, 96], [22, 92]];
const FARBSTUFEN = 14;

// Nordlicht: Jedes Training lässt das Licht höher steigen, danach sinkt es wieder ab.
function nordlicht({ tage }, gewaehlt) {
  const x = (stelle) => seitlich(stelle, tage.length);
  const boden = (ort) => 214 + 11 * Math.sin(ort * 0.019 + 0.4) + 5 * Math.sin(ort * 0.047);
  const berge = tage.flatMap((tag, stelle) => (tag.art === 'training' ? [{ mitte: x(stelle), hoehe: 34 + 120 * laengeVon(tag), gold: tag.gold }] : []));
  const gewaehlter = tage.findIndex(({ tag }) => tag === gewaehlt);

  let licht = '';
  for (let ort = 8; ort <= 354; ort += 3.2) {
    const hier = berge.map(({ mitte, hoehe, gold }) => ({ hoehe: hoehe * Math.exp(-(((ort - mitte) / 8.5) ** 2)), gold }));
    const hoechster = hier.reduce((bester, berg) => (berg.hoehe > bester.hoehe ? berg : bester), { hoehe: 0 });
    const summe = hier.reduce((zwischen, { hoehe }) => zwischen + hoehe, 13);
    const hoehe = Math.min(178, summe) * (0.9 + 0.1 * Math.sin(ort * 1.7) * Math.sin(ort * 0.53));
    const farbe = hoechster.gold && hoechster.hoehe > 12 ? 'gold' : Math.min(FARBSTUFEN - 1, Math.floor(ort / BREITE * FARBSTUFEN));
    const nah = gewaehlter === -1 || Math.abs(ort - x(gewaehlter)) < 7;
    licht += `<rect x="${rund(ort)}" y="${rund(boden(ort) - hoehe)}" width="2.7" height="${rund(hoehe)}" rx="1.35" fill="url(#nordlicht-${farbe})" opacity="${nah ? 1 : 0.34}"/>`;
  }
  const farbe = (name, wert) => `<linearGradient id="nordlicht-${name}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" style="stop-color: ${wert}"/>
    <stop offset="0.35" style="stop-color: ${wert}; stop-opacity: 0.72"/><stop offset="1" style="stop-color: ${wert}; stop-opacity: 0"/></linearGradient>`;
  const punkte = tage.map((tag, stelle) => {
    const [hier, y] = [x(stelle), boden(x(stelle)) + 13];
    const dick = stelle === gewaehlter;
    if (tag.art === 'training') return kreis(hier, y, dick ? 5 : 3.2, `fill="${tag.gold ? GOLD : 'var(--text)'}"`);
    if (tag.art === 'bonus') return bonusring(hier, y, dick ? 5 : 3.6);
    if (tag.art === 'schutz') return schutzring(hier, y, dick ? 5 : 3.4);
    return kreis(hier, y, dick ? 2.6 : 1.3, `fill="var(--text-leise)" opacity="${dick ? 1 : tag.kuenftig ? 0.3 : 0.55}"`);
  }).join('');
  return {
    svg: rahmen('Nordlicht', 270, `<defs>${Array.from({ length: FARBSTUFEN }, (_, i) => farbe(i, verlauf(i / (FARBSTUFEN - 1)))).join('')}${farbe('gold', GOLD)}</defs>
      <path d="${HIMMEL.map(([u, v], i) => stern(u, v, i % 3 ? 2.6 : 3.8)).join('')}" fill="var(--text)" opacity="0.4"/>
      <g class="erscheint erscheint-von-unten">${licht}</g>${punkte}${montage(tage, 262)}`),
    orte: tage.map(({ tag }, stelle) => ({ x: x(stelle), y: boden(x(stelle)), tag })), nurSeitlich: true,
  };
}

export const MONATSBILDER = [
  { id: 'bogen', name: 'Bogen', zeichne: bogen },
  { id: 'zweig', name: 'Zweig', zeichne: zweig },
  { id: 'umlauf', name: 'Umlauf', zeichne: umlauf },
  { id: 'sterne', name: 'Sterne', zeichne: sterne },
  { id: 'wald', name: 'Wald', zeichne: wald },
  { id: 'nordlicht', name: 'Nordlicht', zeichne: nordlicht },
];
