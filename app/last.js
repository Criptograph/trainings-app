// Last, Höhe und Hubarbeit (Auftrag, Anhang 3, Teil 1 und 2). Hier wird nur gerechnet, nichts gespeichert.
//
// Drei Größen, die nie vermischt werden:
// Last       = Wiederholungen × (Lastanteil × Körpergewicht + Zusatzgewicht), in kg
// Höhe       = Wiederholungen × Hub, in Metern. Der Hub ist der Weg des Körperschwerpunkts.
// Hubarbeit  = (Körpergewicht + Zusatzgewicht) × 9,81 × Höhe. Der Lastanteil kommt hier nicht noch einmal dazu.
//
// Die Werte je Übung stehen in der Plan-Datei, Feld „last“ an der Übung:
// { anteil, hubCm, laenge } mit laenge 'arm' oder 'bein', wenn der Hub von der Körpergröße abhängt.
// art 'liegestuetz': beides hängt an der Höhe von Füßen und Händen. art 'kiste': Der Hub ist die Höhe der Kiste.
// art 'klimmzug': zählt in den Fun Facts als Klimmzug. Ohne „last“ zählt eine Übung nur bei den Wiederholungen.
import { kuerzel, nurGewichtAnders, WAHLARTEN } from './bausteine.js';
import { gewichtAm } from './koerpergewicht.js';
import { mittelVon, STAMMFELDER, stammwertVon } from './messwerte.js';

const ERDBESCHLEUNIGUNG = 9.81;
const UEBLICHE_LAENGE = { arm: 60, bein: 92 }; // cm, bei 180 cm Körpergröße
const HUEFTWEG = 0.85; // So viel vom Weg der Hüfte macht der Körperschwerpunkt mit.

// Liegestütz: [Füße minus Hände in cm, Lastanteil, Hub in cm]. Dazwischen gerade Linien, außerhalb gilt der letzte Wert.
const LIEGESTUETZ = [[-60, 0.41, 16], [-30, 0.55, 21], [0, 0.64, 25], [30, 0.7, 27], [60, 0.74, 28]];

export const hubarbeitKj = (kg, meter) => (kg * ERDBESCHLEUNIGUNG * meter) / 1000;

function liegestuetzBei(unterschied) {
  const [erster, letzter] = [LIEGESTUETZ[0], LIEGESTUETZ.at(-1)];
  const x = Math.min(letzter[0], Math.max(erster[0], unterschied));
  const rechts = Math.max(1, LIEGESTUETZ.findIndex(([stelle]) => stelle >= x));
  const [[x0, ...links], [x1, ...bis]] = [LIEGESTUETZ[rechts - 1], LIEGESTUETZ[rechts]];
  const [anteil, hubCm] = links.map((wert, stelle) => wert + ((bis[stelle] - wert) * (x - x0)) / (x1 - x0));
  return { anteil, hubCm };
}

const [FUESSE_ERHOEHT, HAENDE_ERHOEHT] = WAHLARTEN.winkel.beispiele.map(kuerzel);
const hatWinkel = ({ winkel }, gesucht) => Boolean(winkel) && kuerzel(winkel).includes(gesucht);
const [HOHE_GRIFFE, FLACHE_GRIFFE] = WAHLARTEN.griffe.beispiele;

// katalog: siehe katalog.js. gewichte: Körpergewichte. ich: Stammdaten. hubmessungen: eigene Messungen
export function baueLastrechner({ katalog, gewichte, ich, hubmessungen = [] }) {
  const hoeheAus = (name) => stammwertVon(ich, STAMMFELDER.find((feld) => feld.name === name)).wert;
  const beine = [ich?.beinlaengeLinksCm, ich?.beinlaengeRechtsCm].filter((wert) => wert !== undefined);
  const laengen = { arm: ich?.armlaengeCm, bein: beine.length > 0 ? mittelVon(beine) : undefined };
  const anpassung = (laenge) => (laengen[laenge] === undefined ? 1 : laengen[laenge] / UEBLICHE_LAENGE[laenge]);
  const messungen = hubmessungen.toSorted((a, b) => (`${a.datum} ${a.erstellt}` < `${b.datum} ${b.erstellt}` ? 1 : -1));

  // Füße minus Hände in cm
  function unterschiedVon({ winkel, griffe }) {
    const hat = (gesucht) => hatWinkel({ winkel }, gesucht);
    const griffhoehe = { [HOHE_GRIFFE]: 'hoheGriffeCm', [FLACHE_GRIFFE]: 'flacheGriffeCm' }[griffe];
    return (hat(FUESSE_ERHOEHT) ? hoeheAus('fussauflageCm') : 0)
      - (hat(HAENDE_ERHOEHT) ? hoeheAus('handauflageCm') : 0) - (griffhoehe ? hoeheAus(griffhoehe) : 0);
  }

  function ueblicheWerte({ art, anteil, hubCm, laenge }, variante) {
    if (art === 'liegestuetz') {
      const werte = liegestuetzBei(unterschiedVon(variante));
      return { ...werte, hubCm: werte.hubCm * anpassung('arm') };
    }
    if (art === 'kiste') return { anteil, hubCm: hoeheAus('kisteCm') };
    return { anteil, hubCm: hubCm === undefined ? undefined : hubCm * anpassung(laenge) };
  }

  // Eine Messung für genau diese Variante geht vor einer für die ganze Übung. Zusatzgewicht ändert den Weg nicht.
  function messungFuer(variante) {
    const seine = messungen.filter(({ uebungId }) => uebungId === variante.uebungId);
    const passt = ({ varianteId }) => varianteId === variante.id
      || Boolean(katalog.varianteVon(varianteId) && nurGewichtAnders(katalog.varianteVon(varianteId), variante));
    return seine.find((messung) => messung.varianteId && passt(messung)) ?? seine.find(({ varianteId }) => !varianteId);
  }

  function rechneMessungUm({ cm, punkt }, art, anteil) {
    if (punkt === 'huefte') return cm * HUEFTWEG;
    return art === 'klimmzug' ? cm : cm * anteil;
  }

  const gemerkt = new Map();
  // Antwort: { anteil, hubCm, zusatzKg, gemessen } oder undefined. hubCm: undefined, wenn die Übung keine Höhe zählt
  function werteVon(varianteId) {
    if (!gemerkt.has(varianteId)) {
      const variante = katalog.varianteVon(varianteId);
      const last = katalog.uebungVon(varianteId)?.last;
      const werte = variante && last && ueblicheWerte(last, variante);
      const messung = werte && messungFuer(variante);
      gemerkt.set(varianteId, werte && {
        ...werte, ...(messung && { hubCm: rechneMessungUm(messung, last.art, werte.anteil) }),
        zusatzKg: variante.gewichtKg ?? 0, gemessen: Boolean(messung),
      });
    }
    return gemerkt.get(varianteId);
  }

  const gewichtNach = new Map();
  function kgAm(tag) {
    if (!gewichtNach.has(tag)) gewichtNach.set(tag, gewichtAm(gewichte, tag)?.kg);
    return gewichtNach.get(tag);
  }

  return {
    werteVon,
    kgAm,
    // Um so viel größer ist der Lastanteil, weil beim Liegestütz die Füße erhöht sind. Sonst undefined
    mehrDurchFuesse(varianteId) {
      const variante = katalog.varianteVon(varianteId);
      const last = katalog.uebungVon(varianteId)?.last;
      if (last?.art !== 'liegestuetz' || !hatWinkel(variante, FUESSE_ERHOEHT)) return undefined;
      return ueblicheWerte(last, variante).anteil - ueblicheWerte(last, { ...variante, winkel: null }).anteil;
    },
    // Last in kg oder undefined, wenn die Übung keine hat oder das Gewicht an dem Tag fehlt
    lastVon(varianteId, wiederholungen, tag) {
      const werte = werteVon(varianteId);
      const kg = kgAm(tag);
      return werte && kg !== undefined ? wiederholungen * (werte.anteil * kg + werte.zusatzKg) : undefined;
    },
    // Höhe in Metern oder undefined, wenn die Übung keine zählt. Sie braucht kein Körpergewicht.
    hoeheVon(varianteId, wiederholungen) {
      const hubCm = werteVon(varianteId)?.hubCm;
      return hubCm === undefined ? undefined : (wiederholungen * hubCm) / 100;
    },
  };
}
