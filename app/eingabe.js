// Zahlen antippen während und nach einer Übung (Konzept, Kapitel 4.3 und 9.4). Nur Anzeige, gerechnet wird in zahlen.js.
import { haltezeitVon, summeVon } from './auswertung.js';
import { alsUhr } from './format.js';
import { methoden } from './methoden.js';
import { zeichneSkala } from './skala.js';
import {
  fragtNachReserve, istLeer, kannZurueck, nenneWert, offenerPlatz, reiheVon, RESERVE_SATZ, reserveVon, schlageVor, seiteVon, wartenderPlatz,
} from './zahlen.js';

// Hat der Nutzer einen Platz ausgewählt, auf dem schon eine Zahl steht?
const aendertZahl = (training, gruppe, wahl) => Boolean(wahl) &&
  reiheVon(training, gruppe, wahl.stelle).some((platz) => platz.nummer === wahl.nummer && !istLeer(platz));

// Platz, für den die nächste Zahl gilt, undefined für alle Runden. Fehlt noch die Zahl für rechts, bleibt es bei ihrem Platz.
const naechsterPlatz = (training, gruppe, stelle) =>
  (offenerPlatz(training, gruppe, stelle) === undefined ? undefined : wartenderPlatz(training, gruppe, stelle) ?? offenerPlatz(training, gruppe, stelle));

const seiteFuer = (training, gruppe, stelle, wahl, einseitig) =>
  seiteVon(training, { gruppe, stelle, nummer: wahl?.stelle === stelle ? wahl.nummer : undefined, einseitig });

// Wozu die nächste Zahl gehört: „Satz 2“, „Satz 2 ändern“, „Satz 4, zusätzlich“ oder „Alle 8 Runden“, bei Seiten mit „, links“
export function nennePlatz(training, gruppe, stelle, wahl, einseitig) {
  const { platz, umfang } = methoden[training.methode];
  const seite = seiteFuer(training, gruppe, stelle, wahl, einseitig);
  const mitSeite = (text) => (seite ? `${text}, ${seite}` : text);
  if (wahl?.stelle === stelle) return mitSeite(`${platz} ${wahl.nummer}${aendertZahl(training, gruppe, wahl) ? ' ändern' : ''}`);
  const { length: anzahl } = reiheVon(training, gruppe, stelle);
  const nummer = naechsterPlatz(training, gruppe, stelle);
  if (!nummer) return mitSeite(`Alle ${anzahl} Runden`);
  return mitSeite(`${platz} ${nummer}${umfang && nummer > anzahl ? ', zusätzlich' : ''}`);
}

function zeichnePlaetze({ training, gruppe, wahl }, stelle) {
  const naechster = naechsterPlatz(training, gruppe, stelle);
  const { platz } = methoden[training.methode];
  const knoepfe = reiheVon(training, gruppe, stelle).map((eintrag) => {
    const { nummer } = eintrag;
    const zahl = istLeer(eintrag) ? '–' : nenneWert(eintrag);
    const inhalt = training.methode === 'zirkel' ? nummer : zahl;
    const gewaehlt = wahl?.stelle === stelle && wahl.nummer === nummer;
    return `
      <button type="button" id="platz-${stelle}-${nummer}" data-aktion="platz" data-stelle="${stelle}" data-nummer="${nummer}"
        aria-label="${platz} ${nummer}: ${istLeer(eintrag) ? 'leer' : zahl}" aria-pressed="${gewaehlt}"
        ${!wahl && nummer === naechster ? 'class="naechster"' : ''}>${inhalt}</button>`;
  });
  return `<div class="plaetze">${knoepfe.join('')}</div>`;
}

function zeichneReihe(angaben, stelle) {
  const { training, gruppe, katalog, zuletzt, wahl } = angaben;
  const { methode, gruppen, saetze } = training;
  const { uebungen } = gruppen[gruppe];
  const { varianteId } = uebungen[stelle];
  const { einseitig, halteuebung, reserve } = katalog.artenVon(varianteId);
  const seine = saetze.filter((satz) => satz.gruppe === gruppe && satz.stelle === stelle).map((satz) => ({ ...satz, varianteId }));
  const { zahlen, wahrscheinlich } = schlageVor(training, {
    gruppe, stelle, nummer: wahl?.stelle === stelle ? wahl.nummer : undefined, zuletzt: zuletzt(varianteId, stelle), einseitig, halteuebung,
  });
  const seite = seiteFuer(training, gruppe, stelle, wahl, einseitig);
  // Bei zwei Übungen steht der Name hier, damit klar ist, welche Zahlen zu welcher gehören. Dann ist neben den Plätzen
  // mehr Raum für die Summe, sonst neben dem Titel.
  const istPaar = uebungen.length > 1;
  const titel = istPaar
    ? `<strong>${katalog.alsHtml(uebungen[stelle])}</strong>${seite ? `, ${seite}` : ''}`
    : nennePlatz(training, gruppe, stelle, wahl, einseitig);
  return `
    <div class="reihe ${istPaar ? 'reihe-paar' : ''}">
      <p class="reihe-titel">${titel}${halteuebung ? ' <span class="leise">in Sekunden</span>' : ''}</p>
      <p class="reihe-summe">${halteuebung
    ? `Gehalten <strong>${alsUhr(haltezeitVon(methode, seine, katalog.istEinseitig))}</strong>`
    : `Summe <strong>${summeVon(methode, seine, katalog.istEinseitig)}</strong>`}</p>
      ${zeichnePlaetze(angaben, stelle)}
      <div class="zahlen">
        ${zahlen.map((zahl, ort) => `
          <button type="button" id="zahl-${stelle}-${ort}" data-aktion="zahl" data-stelle="${stelle}" data-wert="${zahl}"
            ${zahl === wahrscheinlich ? 'class="wahrscheinlich"' : ''}>${zahl}</button>`).join('')}
        <button type="button" id="eigene-${stelle}" class="eigene" data-aktion="eigene" data-stelle="${stelle}">Eigene Zahl</button>
      </div>
      ${fragtNachReserve(training, { gruppe, stelle, reserve }) ? zeichneSkala({
        name: `reserve-${stelle}`, frage: `Satz ${RESERVE_SATZ}: Wie viele wären noch gegangen?`, von: 0, bis: 5,
        gewaehlt: reserveVon(training, gruppe, stelle), aktion: 'reserve', angaben: `data-stelle="${stelle}"`,
      }) : ''}
    </div>`;
}

function zeichneRunden(angaben) {
  const { training, gruppe, wahl } = angaben;
  const anzahl = reiheVon(training, gruppe, 0).length;
  return `
    <div class="reihe">
      <p class="reihe-titel">${wahl ? `Runde ${wahl.nummer} ausgewählt` : `Runde ${anzahl + 1}`}</p>
      <p class="reihe-summe">Fertig <strong>${anzahl}</strong></p>
      ${zeichnePlaetze(angaben, 0)}
      <button class="knopf runde-fertig" type="button" id="runde" data-aktion="runde">Runde fertig</button>
    </div>`;
}

// zuletzt: Funktion, die zu Variante und Stelle die Zahlen vom letzten Mal liefert
// wahl: { stelle, nummer } des Platzes, den der Nutzer ändern will
// nachbrenner: true, wenn sich gerade einer einbauen lässt
export function zeichneEingabe(angaben) {
  const { training, gruppe, wahl, nachbrenner } = angaben;
  const { uebungen } = training.gruppen[gruppe];
  const aendert = aendertZahl(training, gruppe, wahl);
  const rechtsFehlt = !wahl && uebungen.some((_, stelle) => wartenderPlatz(training, gruppe, stelle) !== undefined);
  return `
    ${training.methode === 'zirkel' ? zeichneRunden(angaben) : uebungen.map((_, stelle) => zeichneReihe(angaben, stelle)).join('')}
    <div class="eingabe-mehr">
      <button type="button" id="zurueck" data-aktion="rueckgaengig" ${kannZurueck(training) ? '' : 'disabled'}>Rückgängig</button>
      ${aendert ? '<button type="button" id="loeschen" data-aktion="loeschen">Löschen</button>' : ''}
      ${rechtsFehlt ? '<button type="button" id="ohne-rechts" data-aktion="ohneRechts">Rechts überspringen</button>' : ''}
      ${nachbrenner && !aendert && !rechtsFehlt ? '<button type="button" id="nachbrenner" data-aktion="nachbrenner">Nachbrenner</button>' : ''}
    </div>`;
}
