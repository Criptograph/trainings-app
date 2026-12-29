// Merkt sich den laufenden Testtermin auf dem Gerät. Schließt sich die App, geht es an derselben Stelle weiter.
// Er steht nicht im Export. Erst schliesseTerminAb() macht daraus gespeicherte Einträge. Regeln: testablauf.js
import { zeigeMeldung } from './meldung.js';
import { alle, liesEinstellung, setzeEinstellung, speichereZusammen } from './speicher.js';
import { alsEintraege } from './testablauf.js';

const NAME = 'testtermin';
const GELESEN = 'sicherheitGelesen';

let geladen;
// Änderungen werden der Reihe nach gespeichert, auch bei schnellem Tippen.
let warteschlange = Promise.resolve();

// Antwort: der laufende Termin oder undefined
export function laufenderTermin() {
  geladen ??= liesEinstellung(NAME).catch((fehler) => {
    geladen = undefined;
    throw fehler;
  });
  return geladen;
}

// Ohne Angabe ist der Termin vorbei.
export function merkeTermin(termin) {
  geladen = Promise.resolve(termin);
  warteschlange = warteschlange.then(() => setzeEinstellung(NAME, termin)).catch((fehler) => zeigeMeldung({
    id: 'testlauf', text: `Dein Test konnte nicht gesichert werden (${fehler?.name}). Er läuft weiter, solange die App offen bleibt.`,
  }));
  return warteschlange;
}

// Speichert Termin und Versuche in einem Vorgang. So kann nichts verloren gehen und nichts doppelt entstehen.
export async function schliesseTerminAb(termin, { abgebrochen } = {}) {
  await warteschlange;
  await speichereZusammen(alsEintraege(termin, { ende: Date.now(), abgebrochen }), { [NAME]: undefined });
  geladen = Promise.resolve();
}

// Alles Gespeicherte: { termine, versuche, aufbauten }, der neueste Termin zuerst
export async function ladeTermine() {
  const [termine, versuche, aufbauten] = await Promise.all(['testtermine', 'testversuche', 'testaufbau'].map(alle));
  return { termine: termine.sort((a, b) => (a.beginn < b.beginn ? 1 : -1)), versuche, aufbauten };
}

// Die Sicherheitsseite kommt vor dem allerersten Test. Wer schon einen Termin hat, kennt sie.
export const hatSicherheitGelesen = async (termine) => termine.length > 0 || Boolean(await liesEinstellung(GELESEN));
export const merkeSicherheitGelesen = () => setzeEinstellung(GELESEN, new Date().toISOString());
