// Zeitregeln des Timers (Konzept, Kapitel 4.1 und 4.2).
//
// Der Timer zählt keine Sekunden. Er merkt sich nur die Uhrzeit des Starts und rechnet jedes Mal neu.
// Deshalb stimmt er auch, wenn das iPhone gesperrt oder die App geschlossen war.
import { methoden } from './methoden.js';

export const VORLAUF_SEKUNDEN = 5;
const TAKT_FRIST_MS = 1000; // Ältere Takte werden nicht nachgeholt.

// start: Uhrzeit, zu der 0:00 war. Im Vorlauf liegt sie in der Zukunft.
// angehalten: Uhrzeit, zu der angehalten wurde.
export const neuerTimer = (jetzt) => ({ start: jetzt + VORLAUF_SEKUNDEN * 1000 });

export const halteAn = (timer, jetzt) => ({ ...timer, angehalten: jetzt });

// Der Start rückt um die Länge der Pause nach hinten.
export const setzeFort = ({ start, angehalten }, jetzt) => ({ start: start + jetzt - angehalten });

// Millisekunden seit 0:00, im Vorlauf negativ
export const vergangen = ({ start, angehalten }, jetzt) => (angehalten ?? jetzt) - start;

// Alle Zeiten eines Timers in Sekunden.
// abschnitte: Sätze, Supersätze oder Runden, beim Hochintensitätssatz getrennt nach Training und Pause
// takte: Zeitpunkte für den Takt-Ton. Am Ende kommt der End-Ton, deshalb steht es nicht dabei.
// teiler: verkürzt im Schnelltest alle Zeiten
export function zeitplan(methode, dauerSekunden, teiler = 1) {
  const { takt, umfang, training } = methoden[methode];
  const abschnitte = [];
  for (let beginn = 0; umfang && beginn < dauerSekunden; beginn += takt) {
    const nummer = beginn / takt + 1;
    if (training) {
      abschnitte.push({ nummer, art: 'training', beginn, ende: beginn + training });
      abschnitte.push({ nummer, art: 'pause', beginn: beginn + training, ende: beginn + takt });
    } else {
      abschnitte.push({ nummer, beginn, ende: beginn + takt });
    }
  }
  const gekuerzt = abschnitte.map((abschnitt) =>
    ({ ...abschnitt, beginn: abschnitt.beginn / teiler, ende: abschnitt.ende / teiler }));
  return {
    dauer: dauerSekunden / teiler,
    abschnitte: gekuerzt,
    takte: gekuerzt.slice(1).map(({ beginn }) => beginn),
  };
}

// Alles, was die Anzeige braucht.
export function standVon({ dauer, abschnitte }, timer, jetzt) {
  const ms = vergangen(timer, jetzt);
  if (ms < 0) return { zustand: 'vorlauf', sekunden: Math.ceil(-ms / 1000) };

  const sekunden = Math.floor(ms / 1000);
  if (sekunden >= dauer) return { zustand: 'um', sekunden };

  const abschnitt = abschnitte.findLast(({ beginn }) => beginn <= sekunden);
  return { zustand: 'laeuft', sekunden, abschnitt, rest: abschnitt && abschnitt.ende - sekunden };
}

// Welcher Ton ist seit der letzten Prüfung fällig? vorher und jetzt sind Ergebnisse von vergangen().
// Das Ende wird nach dem Sperren nachgeholt, ein verpasster Takt nicht. Er würde nur verwirren.
export function signal({ dauer, takte }, vorher, jetzt) {
  const erreicht = (sekunde) => vorher < sekunde * 1000 && jetzt >= sekunde * 1000;
  if (erreicht(dauer)) return 'ende';
  if (takte.some((sekunde) => erreicht(sekunde) && jetzt - sekunde * 1000 <= TAKT_FRIST_MS)) return 'takt';
  return undefined;
}

// Hat der Nutzer das Beenden vergessen? Dann fragt die App nach der richtigen Dauer.
export const istVergessen = ({ dauer }, sekunden) => sekunden >= 2 * dauer;
