// Zahleneingabe als Baustein für das laufende Training und für spätere Änderungen.
// Aussehen: eingabe.js. Regeln: zahlen.js.
import { letzteReihe } from './auswertung.js';
import { frageZahl } from './dialoge.js';
import { aendertZahl, nennePlatz, zeichneEingabe } from './eingabe.js';
import { waehle } from './skala.js';
import { loescheZahl, nimmZurueck, trageEin, trageReserveEin, trageRundeEin, ueberspringeRechts, wartenderPlatz } from './zahlen.js';

// stand(): { training, gruppe }, für die gerade Zahlen eingetragen werden
// uebernimm(neu): bekommt das Training nach jeder Eingabe
// zeichneNeu(): wird gerufen, wenn der Nutzer einen anderen Platz ausgewählt hat
// jetzt(): Uhrzeit der Eingabe in Millisekunden, undefined beim Nachtragen
export function baueZahlenfeld({ katalog, historie, stand, uebernimm, zeichneNeu, jetzt }) {
  let wahl; // { stelle, nummer }: Zahl, die der Nutzer gerade ändert

  // nachbrenner, mitLeiste: siehe zeichneEingabe() in eingabe.js
  function zeichne(ort, { nachbrenner = false, mitLeiste = false } = {}) {
    const { training, gruppe } = stand();
    const fokus = ort.contains(document.activeElement) ? document.activeElement.id : undefined;
    ort.innerHTML = zeichneEingabe({
      training, gruppe, katalog, wahl, nachbrenner, mitLeiste,
      zuletzt: (varianteId, stelle) => letzteReihe(historie, { methode: training.methode, varianteId, stelle }),
    });
    // Lange Reihen zeigen die neueste Zahl oder die, die gerade geändert wird.
    ort.querySelectorAll('.plaetze').forEach((plaetze) => {
      const ziel = plaetze.querySelector('[aria-pressed="true"], .naechster') ?? plaetze.lastElementChild;
      if (ziel) plaetze.scrollLeft = ziel.offsetLeft - plaetze.offsetLeft - plaetze.clientWidth / 2;
    });
    if (fokus) document.getElementById(fokus)?.focus({ preventScroll: true });
  }

  const artenVon = (stelle) => {
    const { training, gruppe } = stand();
    return katalog.artenVon(training.gruppen[gruppe].uebungen[stelle].varianteId);
  };

  function trage(stelle, zahl) {
    const { training, gruppe } = stand();
    const nummer = wahl?.stelle === stelle ? wahl.nummer : undefined;
    const { einseitig, halteuebung } = artenVon(stelle);
    uebernimm(trageEin(training, { gruppe, stelle, nummer, einseitig, [halteuebung ? 'sekunden' : 'wiederholungen']: zahl }, jetzt()));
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
      const { einseitig, halteuebung } = artenVon(stelle);
      const zahl = await frageZahl(nennePlatz(training, gruppe, Number(stelle), wahl, einseitig), halteuebung ? 'Sekunden' : 'Wiederholungen');
      if (zahl !== undefined) trage(Number(stelle), zahl);
    },
    ohneRechts: () => {
      const { training, gruppe } = stand();
      uebernimm(training.gruppen[gruppe].uebungen.reduce((neu, _, stelle) =>
        (wartenderPlatz(neu, gruppe, stelle) === undefined ? neu : ueberspringeRechts(neu, { gruppe, stelle })), training));
    },
    reserve: ({ stelle }, knopf) => {
      const { training, gruppe } = stand();
      const wert = waehle(knopf);
      uebernimm(trageReserveEin(training, { gruppe, stelle: Number(stelle), wert: wert === undefined ? undefined : Number(wert) }));
    },
    runde: () => {
      const { training, gruppe } = stand();
      uebernimm(trageRundeEin(training, gruppe, jetzt(), katalog.istHalteuebung));
    },
    loeschen: () => {
      const { training, gruppe } = stand();
      uebernimm(loescheZahl(training, { gruppe, ...wahl }));
    },
    rueckgaengig: () => uebernimm(nimmZurueck(stand().training)),
  };

  // Hat der Nutzer gerade eine Zahl zum Ändern ausgewählt?
  const aendert = () => aendertZahl(stand().training, stand().gruppe, wahl);

  return { zeichne, aktionen, aendert, vergissWahl: () => { wahl = undefined; } };
}
