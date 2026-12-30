// Seite „Fun Facts“ (Auftrag, Schritte A8 und A9): alles, was erreicht ist, und die Zahl der noch verborgenen.
// Gerechnet wird bei jedem Öffnen frisch aus den Trainings. So stehen auch alte und importierte Trainings gleich mit darin.
import { teileInBereiche } from '../bereiche.js';
import { alsDatum, sicher } from '../format.js';
import { baueSammlung } from '../fundauswahl.js';
import { blendeEin, ladeFunde } from '../funddaten.js';
import { FAKTEN } from '../funfacts.js';
import { mehrzahl, noch, textzeile, zeichneKopf, zeichneListe } from '../statistikteile.js';

const NEUESTE = 20;
const zahl = (wert, stellen = 0) => wert.toLocaleString('de-DE', { maximumFractionDigits: stellen });
const kachel = (name, wert) => `<div><dt>${name}</dt><dd>${wert}</dd></div>`;

export function zeige(ort) {
  ort.innerHTML = `${zeichneKopf('Fun Facts')}<div id="funfacts"></div>`;
  const bereich = ort.querySelector('#funfacts');
  const lade = () => ladeFunde().then((stand) => {
    if (!bereich.isConnected) return;
    bereich.innerHTML = zeichne(stand);
    teileInBereiche(bereich);
  }).catch((fehler) => {
    bereich.textContent = `Die Fun Facts lassen sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  lade();
  bereich.addEventListener('click', async ({ target }) => {
    const { fakt } = target.closest('button')?.dataset ?? {};
    if (!fakt) return;
    await blendeEin(fakt);
    await lade();
    (bereich.querySelector('[data-fakt]') ?? bereich.querySelector('summary'))?.focus({ preventScroll: true });
  });
}

function zeichne({ treffer, gesamt, historie, katalog, gewichte, ausgeblendete }) {
  if (historie.length === 0 && treffer.length === 0) return noch(1, 'Training', 'Trainings', 'bis zu deinen ersten Fun Facts');
  const { eintraege, verborgen } = baueSammlung(treffer);
  return `
    <dl class="kacheln">
      ${kachel('Entdeckt', FAKTEN.length - verborgen)}
      ${kachel('Noch verborgen', verborgen)}
      ${kachel('Höhenmeter', zahl(Math.round(gesamt.hoehe)))}
      ${kachel('Tonnen', zahl(gesamt.kg / 1000, 1))}
    </dl>
    ${zeichneHinweis(gesamt, katalog, gewichte)}
    <h2 class="abschnitt">Erreicht</h2>
    ${eintraege.length === 0 ? '<p class="leer">Noch keiner. Der nächste kommt bestimmt.</p>'
      : zeichneListe(eintraege, NEUESTE, ({ satz, datum }) => textzeile(satz, alsDatum(datum)))}
    ${zeichneAusgeblendete(ausgeblendete, eintraege)}
    <details class="woche"><summary>So wird gerechnet</summary>
      <p>Höhenmeter: Wiederholungen mal der Weg, um den sich dein Körper dabei hebt. Tonnen: Wiederholungen mal der Teil deines Gewichts, den du bewegst, plus Zusatzgewicht. Beides sind übliche Werte, bis du selbst misst.</p>
      <p>Bei einseitigen Übungen zählen beide Seiten. Halteübungen zählen nicht mit.${gesamt.zirkel > 0 ? ' Zirkel laut Plan.' : ''}</p>
      <p>Zu Fuß heißt 5 km in der Stunde, ein Schritt sind 70 cm, ein Atemzug dauert 4 Sekunden, und ein Handy lädt mit 54 kJ.</p>
      <p><a href="#/koerper">Deine Maße und Hub-Messungen</a></p>
    </details>`;
}

function zeichneHinweis({ ohneGewicht }, { alleUebungen }, gewichte) {
  if (!alleUebungen.some(({ last }) => last)) {
    return '<p class="leer">Für Höhe und Last fehlen noch die Werte zu deinen Übungen. Importiere deine Plan-Datei neu, dann zählt die App mit.</p>';
  }
  if (ohneGewicht === 0) return '';
  const text = gewichte.length === 0 ? 'Trag dein Gewicht ein, dann zählt die App mit.'
    : `Bei ${mehrzahl(ohneGewicht, 'Training', 'Trainings')} fehlt dein Gewicht von damals. Trag es mit dem passenden Datum ein, dann zählt die App mit.`;
  return `<p class="leer">${text}</p><a class="knopf knopf-ruhig" href="#/koerper">Gewicht eintragen</a>`;
}

function zeichneAusgeblendete(ausgeblendete, eintraege) {
  if (ausgeblendete.size === 0) return '';
  const beispiel = (gesucht) => eintraege.find(({ fakt }) => fakt === gesucht)?.satz ?? 'Zurzeit nicht erreicht';
  return `
    <h2 class="abschnitt">Kommt nicht mehr als Karte</h2>
    <ul class="ergebnisse">${[...ausgeblendete].map((fakt) => `
      <li><button type="button" data-fakt="${sicher(fakt)}">
        <span class="karte-uebungen"><span>${sicher(beispiel(fakt))}</span></span>
        <span class="karte-dauer"><small>Wieder zeigen</small></span>
      </button></li>`).join('')}</ul>`;
}
