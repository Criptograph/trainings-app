// Rechnet aus, was im Gemälde wann geschieht. Hier wird nichts gezeichnet, deshalb lässt sich alles ohne Browser prüfen.
// Alle Zeiten in Sekunden, alle Längen in Einheiten: Das Gemälde ist 390 Einheiten breit, so breit wie der Bildschirm eines iPhones.
import { BREITE, SCHRITTE } from './orte.js';

export const LETZTE = SCHRITTE.length;
export const MASS = 390 / BREITE; // Punkte im Gemälde in Einheiten
const ENDEN = [8, 16, 24, 44]; // Mit diesen Einheiten endet ein Block.

export const klemme = (wert, von, bis) => Math.min(bis, Math.max(von, wert));
export const weich = (wert) => { const w = klemme(wert, 0, 1); return w * w * (3 - 2 * w); };

// Höhe des Feuers: ohne Streak nur Glut, mit jeder Woche ein Stück höher
export const feuerhoehe = (wochen) => (wochen < 1 ? 0 : Math.min(1.75, 0.46 + 0.062 * (wochen - 1)));

// Was zeigt der Startbildschirm als neu? alt: der Stand, der zuletzt zu sehen war. Antwort: undefined, wenn nichts gewachsen ist
// Ein großer Sprung kommt von einem Import. Dann steht das Bild gleich fertig da.
export function findeNeues(alt, neu) {
  if (!alt) return undefined;
  const [stufen, lichter] = [neu.stufe - alt.stufe, neu.zusatz - alt.zusatz];
  if (stufen < 0 || lichter < 0 || stufen > 3 || lichter > 3 || stufen + lichter === 0) return undefined;
  return {
    alt,
    neu,
    name: stufen > 0 ? SCHRITTE[klemme(neu.stufe, 1, LETZTE) - 1].name : 'Ein Windlicht im Schnee',
    blockende: stufen > 0 && ENDEN.includes(neu.stufe),
    superwoche: neu.superwochen > alt.superwochen,
  };
}

const dauerVon = ({ neu, blockende, gross }) => (neu.stufe >= LETZTE && blockende ? 6.5 : blockende ? 5.1 : gross ? 4.7 : 3.5);

// Das neue Stück nach dem Training: Das Bild fährt heran, das Stück leuchtet auf, das Feuer flackert, das Bild fährt zurück.
// seit: Sekunden seit dem Anfang. Antwort: undefined, wenn alles vorbei ist
export function wachse(neues, seit) {
  const { alt, neu } = neues;
  const dauer = dauerVon(neues);
  if (seit >= dauer + 2.6) return undefined;
  const zwischen = (von, bis, anteil) => von + (bis - von) * weich(anteil);
  return {
    stufe: zwischen(alt.stufe, neu.stufe, seit - 1.5),
    zusatz: zwischen(alt.zusatz, neu.zusatz, seit - 1.5),
    streak: zwischen(alt.streak, neu.streak, (seit - dauer - 0.7) / 1.1),
    glanz: weich((seit - 1.2) / 0.4) * (1 - weich((seit - dauer + 0.6) / 0.9)),
    naehe: weich(seit / 1.1) * (1 - weich((seit - dauer - 0.2) / 1.3)),
    flackern: weich((seit - dauer) / 0.5) * (1 - weich((seit - dauer - 1.8) / 0.7)),
    welle: seit - 1.05,
    schrift: weich((seit - 1.5) / 0.4) * (1 - weich((seit - dauer - 0.6) / 0.6)),
    zug: neues.blockende || neues.gross ? seit - 1.7 : -1,
  };
}

// Ein Klimmzug dauert gut 2 Sekunden. 0: Der Mann steht wie gemalt oben, 1: Er hängt.
export const klimmzug = (seit) => (seit <= 0 || seit >= 2.1 ? 0 : weich((1 - Math.cos((seit / 2.1) * 2 * Math.PI)) / 2));

// Wo die Berge etwas zusammenrücken, damit Gipfel und Feuer auch dann zu sehen sind, wenn unten viel steht.
// Lager und Hütte darunter behalten ihre Form. y: Höhe im Gemälde. Antwort: Höhe im zusammengerückten Gemälde
const [ENG_VON, ENG_BIS, ENG_HOECHSTENS] = [120, 372, 70];
export const rafft = (y, raffung) => y - raffung * weich((y - ENG_VON) / (ENG_BIS - ENG_VON));

// Wie groß und wo liegt das Gemälde in seinem Feld? breite, hoehe: Pixel des Feldes. stufe: geschaffte Einheiten
// blick: Ort, den ein flaches Feld zeigt, sonst das neueste Stück
// frei: der Teil des Feldes ohne Knöpfe und Titel, in Pixeln von oben, { von, bis }
// Schmale Felder wie auf dem iPhone füllt das Gemälde in der ganzen Breite, vom Feuer bis zum Gipfel.
// Breite Felder wie auf dem Mac zeigen es in ganzer Höhe, die Seiten laufen aus.
// Flache Felder wie in der Bildvorschau zeigen nur einen Teil.
export const ortVon = (stufe) => SCHRITTE[klemme(Math.ceil(stufe), 1, LETZTE) - 1];
const [GIPFEL, BODEN, UNTEN] = [100, 630, 655]; // Zwischen Gipfel und Boden liegt alles, was zu sehen sein soll. Ab UNTEN läuft das Gemälde aus.
export function legeAus({ breite, hoehe, stufe = 0, blick = ortVon(stufe), frei }) {
  const flach = hoehe < breite * 1.15 && hoehe < 420;
  const einheit = flach || breite < hoehe * 0.6 ? breite / 390 : hoehe / 680;
  const [b, h] = [breite / einheit, hoehe / einheit];
  const lage = (oben, raffung = 0) => ({ einheit, breite: b, hoehe: h, oben, raffung, flach });
  if (flach) return lage(klemme(h * 0.5 - blick.y * MASS, h - UNTEN, 0));
  if (b > 391) return lage(0);
  if (!frei) return lage(h < 844 ? (h - 844) / 2 : h - 844);

  const oben = Math.max(0, h - 844);
  const zuTief = Math.max(0, oben + BODEN - frei.bis / einheit);
  const raffung = Math.min(ENG_HOECHSTENS, zuTief);
  const hinauf = oben - (zuTief - raffung);
  // Reicht der Platz trotzdem nicht, geht das Lager vor, solange dort gebaut wird. Danach geht der Gipfel vor.
  const amGipfel = Math.max(hinauf, Math.min(oben, frei.von / einheit - GIPFEL));
  return lage(stufe > 24 ? amGipfel : hinauf, raffung);
}

// Fester Punkt beim Heranfahren: So liegt der Ort in der Mitte, und nirgends wird der Rand frei.
export function blicke({ x, y }, nah, { hoehe, oben, raffung }) {
  const fest = (wo, mitte) => (mitte - wo * nah) / (1 - nah);
  return [klemme(fest(x * MASS, 195), 0, 390), klemme(fest(rafft(y * MASS, raffung) + oben, hoehe * 0.456), -0.28 * hoehe, hoehe)];
}
