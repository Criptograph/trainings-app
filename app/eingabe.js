// Zahlen antippen während und nach einer Übung (Konzept, Kapitel 4.3 und 9.4). Nur Anzeige, gerechnet wird in zahlen.js.
import { haltezeitVon, summeVon } from './auswertung.js';
import { alsUhr } from './format.js';
import { methoden } from './methoden.js';
import { zeichneSkala } from './skala.js';
import {
  fragtNachReserve, istLeer, kannZurueck, nenneWert, offenerPlatz, reiheVon, RESERVE_SATZ, reserveVon, schlageVor, seiteVon, wartenderPlatz,
} from './zahlen.js';

// Hat der Nutzer einen Platz ausgewählt, auf dem schon eine Zahl steht?
export const aendertZahl = (training, gruppe, wahl) => Boolean(wahl) &&
  reiheVon(training, gruppe, wahl.stelle).some((platz) => platz.nummer === wahl.nummer && !istLeer(platz));

// Welche Übung ist mit ihrer Zahl als Nächstes dran? Nur dort ist die wahrscheinlichste Zahl gefüllt, siehe layout.css.
// Antwort: { stelle, art }, undefined, wenn keine Zahl mehr fehlt.
// art: 'gewaehlt' (der Nutzer hat einen Platz angetippt), 'fehlt' oder 'offen' (Stufen und Zirkelrunden haben kein festes Ende)
export function werIstDran(training, gruppe, wahl) {
  if (wahl) return { stelle: wahl.stelle, art: 'gewaehlt' };
  const { methode, gruppen, saetze } = training;
  const stellen = gruppen[gruppe].uebungen.map((_, stelle) => stelle);
  const wartet = stellen.find((stelle) => wartenderPlatz(training, gruppe, stelle) !== undefined);
  if (wartet !== undefined) return { stelle: wartet, art: 'fehlt' };
  if (methode === 'zirkel') return { stelle: 0, art: 'offen' };
  // Einen Nachbrenner macht man im Wechsel oder nacheinander. Deshalb gilt die Übung, für die zuletzt eine Zahl kam.
  if (!methoden[methode].umfang) return { stelle: saetze.findLast((satz) => satz.gruppe === gruppe)?.stelle ?? 0, art: 'offen' };
  const [erste] = stellen.flatMap((stelle) => {
    const reihe = reiheVon(training, gruppe, stelle);
    return reihe.some(istLeer) ? [{ stelle, nummer: offenerPlatz(training, gruppe, stelle) ?? 1 }] : [];
  }).sort((a, b) => a.nummer - b.nummer);
  return erste && { stelle: erste.stelle, art: 'fehlt' };
}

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

const dranAngabe = ({ training, gruppe, wahl }, stelle) => {
  const dran = werIstDran(training, gruppe, wahl);
  return dran?.stelle === stelle ? `data-dran="${dran.art}"` : '';
};

const RECHTS = '<button type="button" id="ohne-rechts" data-aktion="ohneRechts">Rechts überspringen</button>';

function zeichneReihe(angaben, stelle) {
  const { training, gruppe, katalog, zuletzt, wahl, mitLeiste } = angaben;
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
  // Unter dem Timer steht „Rechts überspringen“ hier, solange die Zahl für rechts fehlt.
  const ohneRechts = mitLeiste && !wahl && wartenderPlatz(training, gruppe, stelle) !== undefined;
  const titel = istPaar
    ? `<strong>${katalog.alsHtml(uebungen[stelle])}</strong>${seite ? `, ${seite}` : ''}`
    : nennePlatz(training, gruppe, stelle, wahl, einseitig);
  return `
    <div class="reihe ${istPaar || ohneRechts ? 'reihe-paar' : ''}" ${dranAngabe(angaben, stelle)}>
      <p class="reihe-titel">${titel}${halteuebung ? ' <span class="leise">in Sekunden</span>' : ''}</p>
      ${ohneRechts ? `<div class="reihe-summe">${RECHTS}</div>` : `<p class="reihe-summe">${halteuebung
    ? `Gehalten <strong>${alsUhr(haltezeitVon(methode, seine, katalog.istEinseitig))}</strong>`
    : `Summe <strong>${summeVon(methode, seine, katalog.istEinseitig)}</strong>`}</p>`}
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
    <div class="reihe" ${dranAngabe(angaben, 0)}>
      <p class="reihe-titel">${wahl ? `Runde ${wahl.nummer} ausgewählt` : `Runde ${anzahl + 1}`}</p>
      <p class="reihe-summe">Fertig <strong>${anzahl}</strong></p>
      ${zeichnePlaetze(angaben, 0)}
      <button class="knopf runde-fertig" type="button" id="runde" data-aktion="runde">Runde fertig</button>
    </div>`;
}

// zuletzt: Funktion, die zu Variante und Stelle die Zahlen vom letzten Mal liefert
// wahl: { stelle, nummer } des Platzes, den der Nutzer ändern will
// nachbrenner: true, wenn sich gerade einer einbauen lässt
// mitLeiste: true, wenn „Zurück“ und „Löschen“ schon in der Leiste unter dem Timer stehen
export function zeichneEingabe(angaben) {
  const { training, gruppe, wahl, nachbrenner, mitLeiste } = angaben;
  const { uebungen } = training.gruppen[gruppe];
  const reihen = training.methode === 'zirkel' ? zeichneRunden(angaben) : uebungen.map((_, stelle) => zeichneReihe(angaben, stelle)).join('');
  const nachbrennerKnopf = '<button type="button" id="nachbrenner" data-aktion="nachbrenner">Nachbrenner</button>';
  if (mitLeiste) return `${reihen}${nachbrenner ? `<div class="eingabe-mehr">${nachbrennerKnopf}</div>` : ''}`;

  const aendert = aendertZahl(training, gruppe, wahl);
  const rechtsFehlt = !wahl && uebungen.some((_, stelle) => wartenderPlatz(training, gruppe, stelle) !== undefined);
  return `
    ${reihen}
    <div class="eingabe-mehr">
      <button type="button" id="zurueck" data-aktion="rueckgaengig" ${kannZurueck(training) ? '' : 'disabled'}>Rückgängig</button>
      ${aendert ? '<button type="button" id="loeschen" data-aktion="loeschen">Löschen</button>' : ''}
      ${rechtsFehlt ? RECHTS : ''}
      ${nachbrenner && !aendert && !rechtsFehlt ? nachbrennerKnopf : ''}
    </div>`;
}
