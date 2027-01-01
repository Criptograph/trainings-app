// Ein Jahr in vier Bildern, sie ergänzen den Jahreskalender (Konzept, Kapitel 7.3). jahr: siehe baueJahresbild() in jahr.js
// gewaehlt: Stelle des Monats, der Woche oder der Karte, oder undefined
// Jedes Bild gibt { html, finde } zurück. finde(x, y): die Stelle, die an diesem Ort im Bild liegt, oder undefined
import { alsMonat, sicher } from './format.js';
import { blatt, GOLD, KREIS, kreis, kreisstueck, rund, schrift, stern, verlauf } from './zeitbild.js';

const BREITE = 362;
const GRAD = KREIS / 360;
const ANFANG = 125 * GRAD;
const GANZ = 290 * GRAD;
const WOCHENTAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

const rahmen = (name, hoehe, inhalt) => `<svg viewBox="0 0 ${BREITE} ${hoehe}" role="img" aria-label="Dein Jahr als ${name}">${inhalt}</svg>`;
const kurzname = ({ monat }) => alsMonat(`${monat}-01`, 'short').slice(0, 3);
const tritt = (stelle, gewaehlt) => (gewaehlt !== undefined && stelle !== gewaehlt ? 'opacity="0.35"' : '');
const trainingstage = ({ tage }) => tage.filter(({ art }) => art === 'training');

// Zwölf Bögen: jeder Monat ein kleiner Bogen, jedes Training ein Punkt
function zwoelfBoegen({ monate }, gewaehlt) {
  const mitteVon = (stelle) => [62 + (stelle % 3) * 119, 52 + Math.floor(stelle / 3) * 122];
  const teile = monate.map((monat, stelle) => {
    const mitte = mitteVon(stelle);
    const schritt = GANZ / monat.tage.length;
    const punkte = monat.tage.map((tag, i) => {
      const winkel = ANFANG + schritt * (i + 0.5);
      const ort = [mitte[0] + 40 * Math.cos(winkel), mitte[1] + 40 * Math.sin(winkel)];
      if (tag.art === 'training') return kreis(...ort, 4.1, `fill="${tag.gold ? GOLD : verlauf(stelle / 11)}"`);
      return tag.art === 'schutz' ? kreis(...ort, 1.3, 'fill="var(--text-leise)"') : '';
    }).join('');
    return `<g ${tritt(stelle, gewaehlt)}>${kreisstueck(mitte, 40, ANFANG, ANFANG + GANZ, 'var(--flaeche)', 11, 'stroke-linecap="round"')}
      <g class="erscheint" style="--stelle: ${stelle * 2}">${punkte}</g>
      ${schrift(mitte[0], mitte[1] + 8, monat.trainings || '–', { groesse: 24, farbe: monat.trainings ? 'var(--text)' : 'var(--text-leise)', staerke: 700 })}
      ${schrift(mitte[0], mitte[1] + 58, kurzname(monat), stelle === gewaehlt ? { farbe: 'var(--text)', staerke: 700 } : {})}</g>`;
  }).join('');
  return {
    html: rahmen('zwölf Bögen', 486, teile),
    finde(x, y) {
      const [spalte, zeile] = [Math.floor((x - 2) / 119), Math.floor((y + 6) / 122)];
      return spalte >= 0 && spalte < 3 && zeile >= 0 && zeile < 4 ? zeile * 3 + spalte : undefined;
    },
  };
}

// Ein Bogen: jede Woche ein Strich, je mehr Trainings, desto länger
function einBogen({ wochen, trainings }, gewaehlt) {
  const mitte = [181, 176];
  const schritt = GANZ / wochen.length;
  const ort = (winkel, radius) => [mitte[0] + radius * Math.cos(winkel), mitte[1] + radius * Math.sin(winkel)];
  const striche = wochen.map((woche, stelle) => {
    const winkel = ANFANG + schritt * (stelle + 0.5);
    const laenge = woche.trainings > 0 ? 7 + Math.min(6, woche.trainings) * 12 : woche.geschuetzt ? 5 : 1;
    const farbe = woche.superwoche ? GOLD : woche.trainings > 0 ? verlauf(stelle / (wochen.length - 1)) : 'var(--linie)';
    return `<path class="erscheint" style="--stelle: ${Math.round(stelle / 3)}" d="M${ort(winkel, 98).map(rund).join(' ')}L${ort(winkel, 98 + laenge).map(rund).join(' ')}" stroke="${farbe}" stroke-width="7.4" stroke-linecap="round" ${tritt(stelle, gewaehlt)}/>`;
  }).join('');
  const monate = 'JFMAMJJASOND'.split('').map((name, stelle) => {
    const [x, y] = ort(ANFANG + GANZ * (stelle + 0.5) / 12, 78);
    return schrift(x, y + 5, name);
  }).join('');
  const zahl = gewaehlt === undefined ? trainings : wochen[gewaehlt].trainings;
  return {
    html: rahmen('ein Bogen', 316, `${striche}${monate}
      ${schrift(181, 188, zahl, { groesse: 46, farbe: 'var(--text)', staerke: 700, mehr: 'letter-spacing="-1"' })}${schrift(181, 210, zahl === 1 ? 'Training' : 'Trainings')}`),
    finde(x, y) {
      const winkel = (Math.atan2(y - mitte[1], x - mitte[0]) - ANFANG + 2 * KREIS) % KREIS;
      return winkel < GANZ && Math.hypot(x - mitte[0], y - mitte[1]) > 60 ? Math.min(wochen.length - 1, Math.floor(winkel / schritt)) : undefined;
    },
  };
}

// Baum: zwölf Äste, unten der Januar, jedes Training ein Blatt
function baum({ monate }, gewaehlt) {
  const stamm = 181;
  const aeste = monate.map((monat, stelle) => {
    const seite = stelle % 2 ? 1 : -1;
    const laenge = 74 + 72 * Math.sin((stelle + 1.6) / 13.2 * Math.PI);
    const steigung = -0.3 - 0.034 * stelle;
    const anfang = [stamm, 392 - stelle * 28];
    const ende = [stamm + seite * laenge * Math.cos(steigung), anfang[1] + laenge * Math.sin(steigung)];
    const biegung = [stamm + seite * laenge * 0.5, anfang[1] + laenge * 0.5 * Math.sin(steigung) + 12];
    const punkt = (q) => [0, 1].map((i) => (1 - q) ** 2 * anfang[i] + 2 * q * (1 - q) * biegung[i] + q * q * ende[i]);
    const trainings = trainingstage(monat);
    const blaetter = trainings.map(({ gold }, i) => {
      const q = 0.16 + 0.84 * (i + 0.6) / trainings.length;
      const [[u, v], [a, b]] = [punkt(q), punkt(q - 0.02)];
      const winkel = Math.atan2(v - b, u - a) + (i % 2 ? 1 : -1) * 0.95;
      return `<g transform="translate(${rund(u)} ${rund(v)}) rotate(${Math.round(winkel / GRAD)})"><path class="erscheint erscheint-seitlich" style="--stelle: ${Math.round(stelle * 4 + i / 2)}"
        d="${blatt(19, 5.6)}" fill="${gold ? GOLD : verlauf(stelle / 11)}"/></g>`;
    }).join('');
    return {
      mitte: [stamm + seite * laenge * 0.62, anfang[1] + laenge * 0.62 * Math.sin(steigung)],
      html: `<g ${tritt(stelle, gewaehlt)}><path d="M${anfang.map(rund).join(' ')}Q${biegung.map(rund).join(' ')} ${ende.map(rund).join(' ')}" fill="none" stroke="var(--linie)" stroke-width="${rund(4.4 - stelle * 0.2)}" stroke-linecap="round"/>
        ${blaetter}${schrift(ende[0] + seite * 27, ende[1] + (stelle > 9 ? -6 : 2), kurzname(monat), stelle === gewaehlt ? { farbe: 'var(--text)', staerke: 700 } : {})}</g>`,
    };
  });
  return {
    html: rahmen('Baum', 456, `<path d="M170 452C176 380 174 230 180 62H182C188 230 186 380 194 452z" fill="var(--linie)"/>${aeste.map(({ html }) => html).join('')}`),
    finde(x, y) {
      const abstaende = aeste.map(({ mitte }) => Math.hypot(mitte[0] - x, (mitte[1] - y) * 1.6));
      return abstaende.indexOf(Math.min(...abstaende));
    },
  };
}

// Rückblick: fünf Karten. Ein Tipp rechts zeigt die nächste, links die davor.
const KARTEN = 5;
function karten({ jahr, monate, trainings, minuten, streak, staerkster, wochentage, liebster, superwochen }) {
  const stunden = Math.round(minuten / 60);
  const hell = 'fill="currentColor"';
  const inReihen = (anzahl, breite, zeichne) => Array.from({ length: anzahl }, (_, i) => zeichne(i % breite, Math.floor(i / breite), i)).join('');
  const kleiner = trainings > 440 ? 0.7 : 1; // Auch bei sehr viel Training passen alle Sterne auf die Karte.
  const hoechster = Math.max(1, monate[staerkster].trainings);
  return [{
    farben: [2, 1], zahl: trainings,
    text: `${trainings === 1 ? 'Training hast' : 'Trainings hast'} du ${jahr} geschafft. Das ${stunden === 1 ? 'ist rund eine Stunde' : `sind rund ${stunden} Stunden`}.`,
    bild: `<path d="${inReihen(trainings, Math.round(22 / kleiner), (x, y) => stern(24 + x * 15 * kleiner, 62 + y * 15 * kleiner, 5.4 * kleiner))}" ${hell} opacity="0.5"/>`,
  }, {
    farben: [3, 2], zahl: streak,
    text: `${streak === 1 ? 'Woche' : 'Wochen'}. Das war dein längster Streak ${jahr}.`,
    bild: inReihen(Math.min(streak, 54), 9, (x, y, i) => kreis(38 + x * 35, 74 + y * 35, 12, `${hell} opacity="${rund(0.25 + 0.6 * i / Math.max(1, streak))}"`)),
  }, {
    farben: [1, 2], wort: alsMonat(`${monate[staerkster].monat}-01`).split(' ')[0],
    text: `war dein stärkster Monat, mit ${monate[staerkster].trainings} ${monate[staerkster].trainings === 1 ? 'Training' : 'Trainings'}.`,
    bild: monate.map((monat, i) => {
      const hoehe = monat.trainings / hoechster * 136;
      return `<rect x="${26 + i * 26.5}" y="${rund(196 - hoehe)}" width="17" height="${rund(hoehe)}" rx="6" ${hell} opacity="${i === staerkster ? 0.95 : 0.34}"/>`;
    }).join(''),
  }, {
    farben: [3, 1], wort: WOCHENTAGE[liebster],
    text: `ist dein Tag. ${wochentage[liebster]} von ${trainings} Trainings waren an diesem Wochentag.`,
    bild: wochentage.map((anzahl, i) => kreis(40 + i * 46, 130, 4 + 17 * anzahl / Math.max(1, wochentage[liebster]), `${hell} opacity="${i === liebster ? 0.95 : 0.38}"`)
      + schrift(40 + i * 46, 176, WOCHENTAGE[i].slice(0, 2), { farbe: 'currentColor' })).join(''),
  }, {
    farben: ['gold', 2], zahl: superwochen,
    text: superwochen === 0 ? 'Superwochen. Die erste schaffst du mit 4 Trainings in einer Woche.' : `${superwochen === 1 ? 'Superwoche' : 'Superwochen'} hast du ${jahr} geschafft.`,
    bild: inReihen(Math.min(superwochen, 53), 9, (x, y) => `<path d="${stern(42 + x * 35, 66 + y * 32, 14)}" fill="var(--superwoche-auf-licht)"/>`),
  }];
}

function rueckblick(jahr, gewaehlt = 0) {
  if (jahr.trainings === 0) return { html: '<p class="leer">In diesem Jahr ist noch kein Training eingetragen.</p>', finde: () => undefined };
  const { farben: [oben, unten], zahl, wort, text, bild } = karten(jahr)[gewaehlt];
  const farbe = (name) => (name === 'gold' ? 'var(--superwoche-auf-licht)' : `var(--verlauf-${name})`);
  return {
    html: `
      <div class="jahreskarte" style="--oben: ${farbe(oben)}; --unten: ${farbe(unten)}">
        <div class="jahreskarte-stand" aria-hidden="true">${Array.from({ length: KARTEN }, (_, i) => `<i ${i <= gewaehlt ? 'data-da' : ''}></i>`).join('')}</div>
        <svg viewBox="0 0 ${BREITE} 330" preserveAspectRatio="xMidYMin meet" aria-hidden="true">${bild}</svg>
        <p class="${wort ? 'jahreskarte-wort' : 'jahreskarte-zahl'}">${sicher(wort ?? zahl)}</p>
        <p>${sicher(text)}</p>
      </div>`,
    finde: (x) => (gewaehlt + (x > BREITE / 3 ? 1 : KARTEN - 1)) % KARTEN,
  };
}

export const JAHRESBILDER = [
  { id: 'zwoelf', name: 'Zwölf Bögen', zeichne: zwoelfBoegen },
  { id: 'bogen', name: 'Ein Bogen', zeichne: einBogen },
  { id: 'baum', name: 'Baum', zeichne: baum },
  { id: 'rueckblick', name: 'Rückblick', zeichne: rueckblick },
];
