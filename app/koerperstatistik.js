// Statistiken zu Gewicht und Körpermaßen (Auftrag, Anhang 2, S25 bis S27). Hier wird nur gerechnet, nichts gespeichert.
// Alles steht ohne Ziel und ohne Bewertung da.
import { tageZwischen, verschiebeTag } from './kalender.js';
import { MESSSTELLEN, mittelVon } from './messwerte.js';

const TAGE_IM_MITTEL = 7;
const WERTE_IM_MITTEL = 4;
const MONATE_IM_JAHR = 12;
const MASSE_AB = 3;

// S25: Mittel der letzten sieben Tage, nur an Tagen mit einem Eintrag und nur, wenn darin genügend Werte liegen
// eintraege: [{ datum, kg }], der älteste zuerst. Antwort: [{ datum, wert, neu }]. neu: Hier beginnt die Linie nach einer Lücke.
export function gewichtsmittel(eintraege) {
  let letzter; // Stelle des letzten Eintrags mit Mittel
  return eintraege.flatMap(({ datum }, stelle) => {
    const ab = verschiebeTag(datum, 1 - TAGE_IM_MITTEL);
    const einige = eintraege.slice(0, stelle + 1).filter((eintrag) => eintrag.datum >= ab);
    if (einige.length < WERTE_IM_MITTEL) return [];
    const neu = letzter !== stelle - 1 || tageZwischen(eintraege[letzter].datum, datum) > TAGE_IM_MITTEL;
    letzter = stelle;
    return [{ datum, wert: mittelVon(einige.map(({ kg }) => kg)), neu }];
  });
}

const alsMonate = (tag) => Number(tag.slice(0, 4)) * MONATE_IM_JAHR + Number(tag.slice(5, 7));

// S26: Antwort: { paare: [{ ab, wert, vorjahr }], fehlen }, der neueste Monat zuerst. ab: der erste Tag des Monats
// fehlen: Monate, bis sich ein Monat mit dem im Jahr davor vergleichen lässt
export function monatsvergleich(eintraege, heute) {
  const monate = Map.groupBy(eintraege, ({ datum }) => `${datum.slice(0, 7)}-01`);
  const mittel = new Map([...monate].map(([ab, seine]) => [ab, mittelVon(seine.map(({ kg }) => kg))]));
  const erster = [...mittel.keys()].sort()[0];
  const paare = [...mittel].map(([ab, wert]) => ({ ab, wert, vorjahr: mittel.get(`${Number(ab.slice(0, 4)) - 1}${ab.slice(4)}`) }))
    .filter(({ vorjahr }) => vorjahr !== undefined).sort((a, b) => (a.ab < b.ab ? 1 : -1));
  return { paare, fehlen: erster ? Math.max(0, MONATE_IM_JAHR - (alsMonate(heute) - alsMonate(erster))) : MONATE_IM_JAHR + 1 };
}

// S27: je Messstelle und Seite eine Reihe. Es gilt das Mittel der beiden Messungen.
// Antwort: [{ stelle, seite, einheit, fehlen, punkte: [{ datum, wert }] }], in der Reihenfolge der Auswahl
export function massreihen(eintraege) {
  const zeitVon = ({ datum, uhrzeit = '' }) => `${datum} ${uhrzeit}`;
  const platzVon = ({ stelle, seite = '' }) => {
    const platz = MESSSTELLEN.findIndex(({ name }) => name === stelle);
    return `${String(platz === -1 ? MESSSTELLEN.length : platz).padStart(2, '0')} ${stelle} ${seite}`;
  };
  return [...Map.groupBy(eintraege, platzVon)].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, seine]) => {
    const [{ stelle, seite, einheit }] = seine;
    return {
      stelle, seite, einheit, fehlen: Math.max(0, MASSE_AB - seine.length),
      punkte: seine.toSorted((a, b) => (zeitVon(a) < zeitVon(b) ? -1 : 1)).map(({ datum, werte }) => ({ datum, wert: mittelVon(werte) })),
    };
  });
}
