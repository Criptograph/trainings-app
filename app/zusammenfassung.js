// Ergebnis einer Übung und des ganzen Trainings (Konzept, Kapitel 7.2 und 9.5). Nur Anzeige.
import { summeVon, trainierteSekunden, vergleiche, zaehltDoppelt } from './auswertung.js';
import { alsUhr, sicher } from './format.js';
import { alsEintraege, hatTrainiert, istAusgelassen } from './training.js';
import { beschreibeReihe, reiheVon } from './zahlen.js';

function zeichneUebung(training, gruppe, stelle, katalog) {
  const { methode } = training;
  const { varianteId } = training.gruppen[gruppe].uebungen[stelle];
  const reihe = reiheVon(training, gruppe, stelle);
  const text = beschreibeReihe(methode, reihe, zaehltDoppelt(methode, katalog.istEinseitig(varianteId)));
  const summe = summeVon(methode, reihe.filter(({ wiederholungen }) => wiederholungen !== undefined)
    .map(({ wiederholungen }) => ({ varianteId, wiederholungen })), katalog.istEinseitig);
  return `<span>${text ? `${summe} × ` : ''}${sicher(katalog.nameVon(varianteId))}<small class="leise">${text || 'keine Zahlen'}</small></span>`;
}

// Liste mit Zahlen und Dauer. Fertige Übungen lassen sich ändern, ausgelassene zurückholen.
// zurueckholen: Beschriftung bei ausgelassenen Übungen
export function zeichneErgebnisse(training, gruppen, katalog, zurueckholen = 'Doch machen') {
  const eintrag = (gruppe) => {
    const { uebungen } = training.gruppen[gruppe];
    if (istAusgelassen(training, gruppe)) {
      return `
        <li><button type="button" data-aktion="zurueckholen" data-gruppe="${gruppe}">
          <span class="karte-uebungen">${uebungen.map(({ varianteId }) => `<span>${sicher(katalog.nameVon(varianteId))}</span>`).join('')}<small class="leise">ausgelassen</small></span>
          <span class="karte-dauer"><small>${zurueckholen}</small></span>
        </button></li>`;
    }
    return `
      <li><button type="button" data-aktion="bearbeiten" data-gruppe="${gruppe}">
        <span class="karte-uebungen">${uebungen.map((_, stelle) => zeichneUebung(training, gruppe, stelle, katalog)).join('')}</span>
        <span class="karte-dauer">${alsUhr(training.dauern[gruppe])}<small>Ändern</small></span>
      </button></li>`;
  };
  return `<ul class="ergebnisse">${gruppen.map(eintrag).join('')}</ul>`;
}

const beschreibeVergleich = (unterschied) => {
  if (unterschied === 0) return 'Genauso viele wie beim letzten Mal';
  return `${unterschied > 0 ? '+' : '−'}${Math.abs(unterschied)} gegenüber letztem Mal`;
};

// ohneVergleich: Text, wenn Zahlen da sind, aber noch kein Training zum Vergleichen
// zeichneWoche: Funktion, die für den Eintrag die Zeilen zu Woche und Streak liefert. Nur nach einem Training
export function zeichneGesamt(training, katalog, historie, ohneVergleich, zeichneWoche = () => '') {
  const { eintrag, saetze } = alsEintraege(training);
  const { summe, unterschied } = vergleiche(historie, { ...eintrag, saetze }, katalog.istEinseitig);
  const hinweis = () => {
    if (training.teiler) return 'Der Schnelltest zählt nicht und wird nicht gespeichert.';
    if (saetze.length === 0) return 'Du hast keine Zahlen eingetragen. Tippe auf eine Übung, um sie nachzutragen.';
    return ohneVergleich;
  };
  return `
    <section class="gesamt">
      <p class="gesamt-zahl">${summe.toLocaleString('de-DE')}</p>
      <h2>${summe === 1 ? 'Wiederholung' : 'Wiederholungen'}</h2>
      ${unterschied === undefined || training.teiler ? `<p>${hinweis()}</p>` : `<p class="gesamt-vergleich">${beschreibeVergleich(unterschied)}</p>`}
      <p class="leise">Dauer ${alsUhr(trainierteSekunden(eintrag.tatsaechlich))}</p>
      ${training.teiler ? '' : zeichneWoche(eintrag)}
    </section>`;
}

export const zeichneZusammenfassung = (training, katalog, historie, zeichneWoche) => `
  ${hatTrainiert(training)
    ? zeichneGesamt(training, katalog, historie, 'Beim nächsten Mal siehst du hier den Vergleich.', zeichneWoche)
    : '<p>Du hast alle Übungen ausgelassen. Es gibt nichts zu speichern.</p>'}
  ${zeichneErgebnisse(training, [...training.gruppen.keys()], katalog)}`;
