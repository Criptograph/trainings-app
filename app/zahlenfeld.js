// Zahleneingabe als Baustein für das laufende Training und für spätere Änderungen.
// Aussehen: eingabe.js. Regeln: zahlen.js.
import { letzteReihe } from './auswertung.js';
import { frageZahl } from './dialoge.js';
import { nennePlatz, zeichneEingabe } from './eingabe.js';
import { loescheZahl, nimmZurueck, trageEin, trageRundeEin } from './zahlen.js';

// stand(): { training, gruppe }, für die gerade Zahlen eingetragen werden
// uebernimm(neu): bekommt das Training nach jeder Eingabe
// zeichneNeu(): wird gerufen, wenn der Nutzer einen anderen Platz ausgewählt hat
// jetzt(): Uhrzeit der Eingabe in Millisekunden, undefined beim Nachtragen
export function baueZahlenfeld({ katalog, historie, stand, uebernimm, zeichneNeu, jetzt }) {
  let wahl; // { stelle, nummer }: Zahl, die der Nutzer gerade ändert

  function zeichne(ort, nachbrenner = false) {
    const { training, gruppe } = stand();
    const fokus = ort.contains(document.activeElement) ? document.activeElement.id : undefined;
    ort.innerHTML = zeichneEingabe({
      training, gruppe, katalog, wahl, nachbrenner,
      zuletzt: (varianteId, stelle) => letzteReihe(historie, { methode: training.methode, varianteId, stelle }),
    });
    // Lange Reihen zeigen die neueste Zahl oder die, die gerade geändert wird.
    ort.querySelectorAll('.plaetze').forEach((plaetze) => {
      const ziel = plaetze.querySelector('[aria-pressed="true"], .naechster') ?? plaetze.lastElementChild;
      if (ziel) plaetze.scrollLeft = ziel.offsetLeft - plaetze.offsetLeft - plaetze.clientWidth / 2;
    });
    if (fokus) document.getElementById(fokus)?.focus({ preventScroll: true });
  }

  function trage(stelle, wiederholungen) {
    const { training, gruppe } = stand();
    const nummer = wahl?.stelle === stelle ? wahl.nummer : undefined;
    uebernimm(trageEin(training, { gruppe, stelle, nummer, wiederholungen }, jetzt()));
  }

  const aktionen = {
    platz: ({ stelle, nummer }) => {
      const neue = { stelle: Number(stelle), nummer: Number(nummer) };
      wahl = wahl?.stelle === neue.stelle && wahl.nummer === neue.nummer ? undefined : neue;
      zeichneNeu();
    },
    zahl: ({ stelle, wert }) => trage(Number(stelle), Number(wert)),
    eigene: async ({ stelle }) => {
      const { training, gruppe } = stand();
      const zahl = await frageZahl(nennePlatz(training, gruppe, Number(stelle), wahl));
      if (zahl !== undefined) trage(Number(stelle), zahl);
    },
    runde: () => {
      const { training, gruppe } = stand();
      uebernimm(trageRundeEin(training, gruppe, jetzt()));
    },
    loeschen: () => {
      const { training, gruppe } = stand();
      uebernimm(loescheZahl(training, { gruppe, ...wahl }));
    },
    rueckgaengig: () => uebernimm(nimmZurueck(stand().training)),
  };

  return { zeichne, aktionen, vergissWahl: () => { wahl = undefined; } };
}
