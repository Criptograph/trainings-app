// Die Startphase: sechs Termine vor dem ersten Training. Aus ihnen entstehen Startwert und Messrauschen (Auftrag, Anhang 1, Teil 5).
// Hier wird nur gerechnet, nichts gespeichert.
import { hauptreihe, kernreihen } from './kernwerte.js';
import { MINDESTENS } from './messrauschen.js';
import { starttermineIn } from './starttermine.js';
import { KERNWERTE, TESTS } from './testkatalog.js';

const TERMINE = 6;
const WEITERE = 2; // Sie kommen dazu, solange der Nutzer die Übungen noch lernt.
const GROSSER = 6; // Dieser Termin ist ein voller Großer Test. So haben auch die übrigen Tests einen ersten Wert.

// Wird ein Kernwert in allen fünf gewerteten Terminen jedes Mal besser, ist es vermutlich noch Übung und kein Startwert.
function lerntNoch(name, termine, versuche) {
  const reihe = hauptreihe(kernreihen(name, termine, versuche));
  const werte = (reihe?.punkte ?? []).filter(({ nummer }) => nummer > 1 && nummer <= TERMINE).map(({ wert }) => wert);
  const besser = (neu, alt) => (TESTS[name].wenigerIstBesser ? neu < alt : neu > alt);
  return werte.length === TERMINE - 1 && werte.every((wert, stelle) => stelle === 0 || besser(wert, werte[stelle - 1]));
}

// Antwort: { lage, geschafft, von, gewertete, lernt, beendbar, naechster, letzter }
// lage: 'offen' (noch kein Termin), 'laeuft', 'weitere' (zwei mehr sind sinnvoll), 'fertig' oder 'beendet' (vorzeitig, vom Nutzer)
// naechster: { nummer, art, rolle } des nächsten Termins, am Ende undefined. lernt: Kernwerte, die noch jedes Mal besser wurden
export function startphasenlage(termine, versuche) {
  const seine = starttermineIn(termine);
  const geschafft = seine.length;
  const gewertete = Math.max(0, geschafft - 1);
  const lernt = geschafft >= TERMINE ? KERNWERTE.filter((name) => lerntNoch(name, termine, versuche)) : [];
  const von = lernt.length > 0 ? TERMINE + WEITERE : TERMINE;
  const beendet = Boolean(seine.at(-1)?.startphaseBeendet);
  const offen = geschafft < von && !beendet;
  const laufende = geschafft === 0 ? 'offen' : geschafft >= TERMINE ? 'weitere' : 'laeuft';
  const nummer = geschafft + 1;
  return {
    lage: offen ? laufende : beendet && geschafft < TERMINE ? 'beendet' : 'fertig',
    geschafft, von, gewertete, lernt,
    beendbar: offen && gewertete >= MINDESTENS,
    naechster: offen ? { nummer, art: nummer === GROSSER ? 'grosserTest' : 'startphase', rolle: nummer === 1 ? 'uebung' : 'start' } : undefined,
    letzter: seine.at(-1),
  };
}
