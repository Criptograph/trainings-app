// Holt das Wetter zu den Trainings und speichert es (Auftrag, Schritt A5). Die Regeln stehen in wetter.js.
// Ins Netz gehen nur gerundete Koordinaten und Datum, bei der Ortssuche einmal der eingetippte Name.
// Ohne Internet passiert nichts. Beim nächsten Öffnen versucht es die App wieder, ohne Meldung.
import { alsTag } from './format.js';
import { alle, speichereZusammen } from './speicher.js';
import { fehlende, liesOrte, liesWetter, nochGefragt, planeAbrufe, suchAdresse } from './wetter.js';

export const WETTER_GEAENDERT = 'wetter-geaendert';

const FRIST_MS = 15000;

async function frageNetz(adresse) {
  const antwort = await fetch(adresse, {
    credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(FRIST_MS),
  });
  if (!antwort.ok) throw new Error(`Antwort ${antwort.status}`);
  return antwort.json();
}

async function ladeFehlende() {
  const [trainings, wetter, [ich]] = await Promise.all(['trainings', 'wetter', 'stammdaten'].map(alle));
  return fehlende({ trainings, wetter, ort: ich?.heimatort, jetzt: Date.now() });
}

async function holeAlles() {
  let geaendert = false;
  for (const { adresse, auftraege } of planeAbrufe(await ladeFehlende(), alsTag(Date.now()))) {
    try {
      const geholt = liesWetter(await frageNetz(adresse), auftraege, Date.now());
      const eintraege = nochGefragt(geholt, await ladeFehlende());
      if (eintraege.length === 0) continue;
      await speichereZusammen(eintraege.map((eintrag) => ['wetter', eintrag]));
      geaendert = true;
    } catch { /* Beim nächsten Mal. Ein anderer Abruf kann trotzdem klappen. */ }
  }
  if (geaendert) window.dispatchEvent(new Event(WETTER_GEAENDERT));
}

let laeuft = false;
let nochmal = false;

// Es läuft immer nur ein Durchgang. Kommt währenddessen etwas dazu, folgt danach noch einer.
export async function holeWetter() {
  if (laeuft) {
    nochmal = true;
    return;
  }
  if (!navigator.onLine) return;
  laeuft = true;
  try {
    do {
      nochmal = false;
      await holeAlles();
    } while (nochmal);
  } catch { /* Ohne Speicher gibt es nichts zu holen. */ } finally {
    laeuft = false;
  }
}

export function starteWetter() {
  holeWetter();
  window.addEventListener('online', holeWetter);
  window.addEventListener('daten-geaendert', holeWetter); // zum Beispiel nach einem Import
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') holeWetter();
  });
}

// Antwort: siehe liesOrte(). Fehler gehen an die Suche, denn dort wartet jemand auf eine Antwort.
export const sucheOrte = async (name) => liesOrte(await frageNetz(suchAdresse(name)));
