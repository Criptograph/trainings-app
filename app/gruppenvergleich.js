// Gruppenvergleich (Auftrag, Anhang 2, Teil 1): der gemeinsame Baustein für alle Statistiken, die nach Zusammenhängen schauen.
// Verglichen wird immer die Tagesform, nie rohe Wiederholungen. Sonst sähen zwei Werte, die beide mit der Zeit steigen, wie ein
// Zusammenhang aus. Aus demselben Grund steht hier nie eine Zahl dafür, wie stark er ist.
import { mittelVon } from './messwerte.js';

export const JE_GRUPPE = 10;
export const INSGESAMT = 30;
const ETWAS = 0.3;
const DEUTLICH = 0.8;

const gerundet = (wert) => Math.round(wert * 1e6) / 1e6; // Rechenreste wie 0,30000000004
const nenneStaerke = (abstand) => (Math.abs(gerundet(abstand)) >= DEUTLICH ? 'deutlich' : 'etwas');
const istGleich = (abstand) => Math.abs(gerundet(abstand)) < ETWAS;

// So viele Werte fehlen mindestens noch, bis sich zwei oder mehr Gruppen vergleichen lassen.
function zaehleFehlende(zahlen) {
  const groesste = zahlen.toSorted((a, b) => b - a);
  return Math.min(...groesste.slice(1).map((_, stelle) => {
    const einige = groesste.slice(0, stelle + 2);
    const jeGruppe = einige.reduce((summe, zahl) => summe + Math.max(0, JE_GRUPPE - zahl), 0);
    return Math.max(jeGruppe, INSGESAMT - einige.reduce((summe, zahl) => summe + zahl, 0));
  }));
}

// gruppen: [{ wann, werte: [{ datum, wert }] }], mindestens zwei. wann: Satzanfang wie „nach 2 Ruhetagen“ oder „sonst“
// Antwort: { fehlen, gruppen: [{ wann, zahl, tage, genug, mittel }] }. genug: Diese Gruppe hat genügend Werte.
export function vergleicheGruppen(gruppen) {
  return {
    fehlen: Math.max(0, zaehleFehlende(gruppen.map(({ werte }) => werte.length))),
    gruppen: gruppen.map(({ wann, werte }) => ({
      wann, zahl: werte.length, tage: new Set(werte.map(({ datum }) => datum)).size,
      genug: werte.length >= JE_GRUPPE, mittel: werte.length > 0 ? mittelVon(werte.map(({ wert }) => wert)) : undefined,
    })),
  };
}

// „deutlich über deinem Üblichen“, danach nur noch „deutlich darüber“
export function nenneLage(mittel, kurz) {
  if (istGleich(mittel)) return kurz ? 'genau darauf' : 'genau auf deinem Üblichen';
  const richtung = mittel > 0 ? 'über' : 'unter';
  return `${nenneStaerke(mittel)} ${kurz ? `dar${richtung}` : `${richtung} deinem Üblichen`}`;
}

const zaehleAuf = (teile) => (teile.length === 1 ? teile[0] : `${teile.slice(0, -1).join(', ')} und ${teile.at(-1)}`);

// Der feste Satz unter einem Vergleich. vergleich: Ergebnis von vergleicheGruppen() mit fehlen: 0
export function beschreibeGruppen({ gruppen }) {
  const genannte = gruppen.filter(({ genug }) => genug);
  const nenne = ({ wann, tage }) => `${wann} (${tage} ${tage === 1 ? 'Tag' : 'Tage'})`;
  const geordnet = genannte.toSorted((a, b) => b.mittel - a.mittel);
  const [hoechste, niedrigste] = [geordnet[0], geordnet.at(-1)];
  const unterschied = hoechste.mittel - niedrigste.mittel;

  let satz;
  if (istGleich(unterschied)) satz = `${zaehleAuf(genannte.map(nenne))} ist kein Unterschied zu sehen`;
  else if (nenneLage(hoechste.mittel) === nenneLage(niedrigste.mittel)) {
    satz = `${nenne(hoechste)} lagst du im Mittel ${nenneStaerke(unterschied)} höher als ${nenne(niedrigste)}`;
  } else {
    const [erste, ...uebrige] = genannte;
    satz = [`${nenne(erste)} lagst du im Mittel ${nenneLage(erste.mittel)}`, ...uebrige.map((gruppe) => `${nenne(gruppe)} ${nenneLage(gruppe.mittel, true)}`)].join(', ');
  }
  return `${satz[0].toUpperCase()}${satz.slice(1)}. Das ist eine Beobachtung, keine Ursache.`;
}
