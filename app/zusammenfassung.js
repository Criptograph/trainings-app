// Ergebnis einer Übung und des ganzen Trainings (Konzept, Kapitel 7.2 und 9.5). Nur Anzeige.
import { haltezeitVon, summeVon, trainierteSekunden, vergleiche, zaehltDoppelt } from './auswertung.js';
import { beschreibeVergleich as beschreibeBestwert, beurteile } from './bestwerte.js';
import { alsUhr, sicher } from './format.js';
import { alsEintraege, hatTrainiert, istAusgelassen } from './training.js';
import { beschreibeReihe, istLeer, reiheVon } from './zahlen.js';

function zeichneUebung(training, gruppe, stelle, katalog, bestwert) {
  const { methode } = training;
  const { varianteId } = training.gruppen[gruppe].uebungen[stelle];
  // Hier ist die Übung vorbei. Fehlt rechts noch, kommt es nicht mehr, und die Zahl gilt pro Seite wie beim Überspringen.
  const reihe = reiheVon(training, gruppe, stelle).map(({ wartet, ...platz }) => platz);
  const text = beschreibeReihe(methode, reihe, zaehltDoppelt(methode, katalog.istEinseitig(varianteId)));
  const saetze = reihe.filter((platz) => !istLeer(platz)).map((platz) => ({ ...platz, varianteId }));
  const haltezeit = haltezeitVon(methode, saetze, katalog.istEinseitig);
  const menge = haltezeit > 0 ? `${haltezeit}\u00a0s` : `${summeVon(methode, saetze, katalog.istEinseitig)} ×`;
  return `<span>${text ? `${menge} ` : ''}${sicher(katalog.nameVon(varianteId))}<small class="leise">${text || 'keine Zahlen'}</small>${bestwert}</span>`;
}

// Funktion, die zu einer Übung die Zeile mit dem Bestwert liefert (Konzept, Kapitel 5.2)
function bestwertzeilen(training, historie, katalog) {
  const { eintrag, saetze } = alsEintraege(training);
  const urteile = beurteile({ ...eintrag, saetze }, historie, katalog.istEinseitig);
  return (gruppe, stelle) => {
    const urteil = urteile.find((eines) => eines.gruppe === gruppe && eines.stelle === stelle);
    if (!urteil) return '';
    const { neu, text } = beschreibeBestwert(urteil.leistung, urteil.bisher);
    return `<small class="${neu ? 'bestwert-neu' : 'leise'}">${text}</small>`;
  };
}

// Liste mit Zahlen und Dauer. Fertige Übungen lassen sich ändern, ausgelassene zurückholen.
// historie: nur, wenn auch die Bestwerte zu sehen sein sollen. zurueckholen: Beschriftung bei ausgelassenen Übungen
export function zeichneErgebnisse(training, gruppen, katalog, { historie, zurueckholen = 'Doch machen' } = {}) {
  const bestwert = historie ? bestwertzeilen(training, historie, katalog) : () => '';
  // Im Zirkel gelten die Runden für alle Übungen zusammen. Sind die Zeilen gleich, genügt eine.
  const zeichneUebungen = (gruppe, uebungen) => {
    const zeilen = uebungen.map((_, stelle) => bestwert(gruppe, stelle));
    const gemeinsam = training.methode === 'zirkel' && new Set(zeilen).size === 1;
    return uebungen.map((_, stelle) => zeichneUebung(training, gruppe, stelle, katalog, gemeinsam ? '' : zeilen[stelle])).join('')
      + (gemeinsam ? zeilen[0] : '');
  };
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
        <span class="karte-uebungen">${zeichneUebungen(gruppe, uebungen)}</span>
        <span class="karte-dauer">${alsUhr(training.dauern[gruppe])}<small>Ändern</small></span>
      </button></li>`;
  };
  return `<ul class="ergebnisse">${gruppen.map(eintrag).join('')}</ul>`;
}

const beschreibeVergleich = (unterschied) => {
  if (unterschied === 0) return 'Genauso viele wie beim letzten Mal';
  return `${unterschied > 0 ? '+' : '−'}${Math.abs(unterschied)} gegenüber letztem Mal`;
};

// „120 Wiederholungen“, „1:30 gehalten“ oder beides
export function beschreibeMenge(methode, saetze, istEinseitig) {
  const summe = summeVon(methode, saetze, istEinseitig);
  const haltezeit = haltezeitVon(methode, saetze, istEinseitig);
  return [
    (summe > 0 || haltezeit === 0) && `${summe.toLocaleString('de-DE')} ${summe === 1 ? 'Wiederholung' : 'Wiederholungen'}`,
    haltezeit > 0 && `${alsUhr(haltezeit)} gehalten`,
  ].filter(Boolean).join(', ');
}

// ohneVergleich: Text, wenn Zahlen da sind, aber noch kein Training zum Vergleichen
// zeichneWoche: Funktion, die für den Eintrag die Zeilen zu Woche und Streak liefert. Nur nach einem Training
export function zeichneGesamt(training, katalog, historie, ohneVergleich, zeichneWoche = () => '') {
  const { eintrag, saetze } = alsEintraege(training);
  const { summe, unterschied, gleicheVarianten } = vergleiche(historie, { ...eintrag, saetze }, katalog.istEinseitig);
  const haltezeit = haltezeitVon(eintrag.methode, saetze, katalog.istEinseitig);
  const nurGehalten = summe === 0 && haltezeit > 0;
  const hinweis = () => {
    if (training.teiler) return 'Der Schnelltest zählt nicht und wird nicht gespeichert.';
    if (saetze.length === 0) return 'Du hast keine Zahlen eingetragen. Tippe auf eine Übung, um sie nachzutragen.';
    return nurGehalten ? '' : ohneVergleich;
  };
  return `
    <section class="gesamt">
      <p class="gesamt-zahl">${nurGehalten ? alsUhr(haltezeit) : summe.toLocaleString('de-DE')}</p>
      <h2>${nurGehalten ? 'gehalten' : summe === 1 ? 'Wiederholung' : 'Wiederholungen'}</h2>
      ${haltezeit > 0 && !nurGehalten ? `<p>Dazu ${alsUhr(haltezeit)} gehalten</p>` : ''}
      ${unterschied === undefined || training.teiler ? `<p>${hinweis()}</p>` : `<p class="gesamt-vergleich">${beschreibeVergleich(unterschied)}</p>
        ${gleicheVarianten ? '' : '<p class="leise">Beim letzten Mal waren es andere Übungen oder Bausteine. Genauer vergleichen die Bestwerte unten.</p>'}`}
      <p class="leise">Dauer ${alsUhr(trainierteSekunden(eintrag.tatsaechlich))}</p>
      ${training.teiler ? '' : zeichneWoche(eintrag)}
    </section>`;
}

// fragen: HTML für die Frage nach dem Training, steht zwischen Gesamtzahl und Übungen
export const zeichneZusammenfassung = (training, katalog, historie, zeichneWoche, fragen = '') => `
  ${hatTrainiert(training)
    ? zeichneGesamt(training, katalog, historie, 'Beim nächsten Mal siehst du hier den Vergleich.', zeichneWoche)
    : '<p>Du hast alle Übungen ausgelassen. Es gibt nichts zu speichern.</p>'}
  ${hatTrainiert(training) ? fragen : ''}
  ${zeichneErgebnisse(training, [...training.gruppen.keys()], katalog, { historie: training.teiler ? undefined : historie })}`;
