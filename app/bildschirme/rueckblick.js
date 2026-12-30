// Monats- und Jahresrückblick (Auftrag, Anhang 2, S44). Hinter der Adresse steht der Zeitraum, „2026-12“ oder „2026“.
// Gerechnet wird in zeitrueckblick.js, bei jedem Öffnen frisch aus den Rohdaten.
import { ladeLevelups } from '../archiv.js';
import { teileInBereiche } from '../bereiche.js';
import { bild } from '../design.js';
import { alsMonat, sicher } from '../format.js';
import { ladeFunde } from '../funddaten.js';
import { jahresanker } from '../fundzeit.js';
import { beiNeuemTag } from '../neuertag.js';
import { trainingsreihen, zirkelreihen } from '../reihen.js';
import { zeichneAuswahl } from '../skala.js';
import { noch, textzeile, zeichneKopf } from '../statistikteile.js';
import { zirkelanteil } from '../trainingsstatistik.js';
import { rekorde } from '../uebungsstatistik.js';
import { ladeWochen } from '../wochen.js';
import { artVon, baueZeitrueckblick, kennungenVon, letzterMonat, RUECKBLICK_AB } from '../zeitrueckblick.js';

const ZEILEN = [
  ['trainings', 'Trainings'], ['wiederholungen', 'Wiederholungen'], ['sekunden', 'Minuten Übungszeit', (sekunden) => Math.round(sekunden / 60)],
  ['rekorde', 'Rekorde'], ['levelups', 'Level-ups'], ['superwochen', 'Superwochen'], ['funfacts', 'Neue Fun Facts'],
];

const zahl = (wert) => wert.toLocaleString('de-DE');
const nenne = (kennung) => (artVon(kennung) === 'jahr' ? kennung : alsMonat(`${kennung}-01`));

// Im Tabellenkopf ist auf schmalen Bildschirmen wenig Platz: „Dez 2026“
const nenneKurz = (kennung) => (artVon(kennung) === 'jahr' ? kennung : `${alsMonat(`${kennung}-01`, 'short')} ${kennung.slice(0, 4)}`);

export function zeige(ort, angabe) {
  ort.innerHTML = `${zeichneKopf('Rückblick')}<div id="rueckblick"></div>`;
  const bereich = ort.querySelector('#rueckblick');
  let kennung = angabe;
  let stand;

  const lade = () => Promise.all([ladeWochen(), ladeFunde(), ladeLevelups()]).then(([{ wochen, heute }, { historie, katalog, treffer }, levelups]) => {
    if (!bereich.isConnected) return;
    const { istEinseitig } = katalog;
    stand = { historie, istEinseitig, levelups, wochen, heute, treffer, rekorde: rekorde([...trainingsreihen(historie, katalog), ...zirkelreihen(historie)]) };
    if (historie.length < RUECKBLICK_AB) bereich.innerHTML = noch(RUECKBLICK_AB - historie.length, 'Training', 'Trainings', 'bis zu deinem ersten Rückblick');
    else zeichneNeu();
  }).catch((fehler) => {
    bereich.textContent = `Der Rückblick lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });

  function zeichneNeu() {
    const { historie, heute } = stand;
    if (!kennungenVon(artVon(kennung), historie, heute).includes(kennung)) kennung = letzterMonat(historie, heute);
    bereich.innerHTML = zeichne(kennung, stand);
    teileInBereiche(bereich);
  }
  lade();
  const raeumeTagAuf = beiNeuemTag(lade);

  // Das Blättern soll nicht jedes Mal einen Schritt zurück kosten. Deshalb ändert es nur die Adresse.
  function geheZu(neue, zurueckAuf) {
    kennung = neue;
    history.replaceState(null, '', `#/rueckblick/${kennung}`);
    zeichneNeu();
    (bereich.querySelector(zurueckAuf) ?? bereich.querySelector('.jahr-kopf button'))?.focus({ preventScroll: true });
  }
  bereich.addEventListener('click', ({ target }) => {
    const { ziel, richtung, name, wert } = target.closest('button')?.dataset ?? {};
    if (ziel) geheZu(ziel, `[data-richtung="${richtung}"]`);
    else if (name === 'art' && wert !== artVon(kennung)) geheZu(wechsleArt(wert), `#art-${wert}`);
  });

  // Vom Monat in sein Jahr. Vom Jahr in seinen letzten Monat, den es schon gibt.
  const wechsleArt = (art) => (art === 'jahr' ? kennung.slice(0, 4)
    : kennungenVon('monat', stand.historie, stand.heute).findLast((monat) => monat.startsWith(kennung)));

  return raeumeTagAuf;
}

function zeichne(kennung, stand) {
  const { historie, istEinseitig, heute, treffer } = stand;
  const saetze = treffer.filter(({ anker }) => anker === jahresanker(kennung)).map(({ satz }) => satz); // F57 und F58, erst wenn das Jahr zu Ende geht
  const art = artVon(kennung);
  const alle = kennungenVon(art, historie, heute);
  const stelle = alle.indexOf(kennung);
  const { laeuft, werte, davor } = baueZeitrueckblick(kennung, stand);
  const imZirkel = zirkelanteil(historie.filter(({ datum }) => datum.startsWith(kennung)), istEinseitig);
  const pfeil = (ziel, richtung) => (ziel
    ? `<button class="kopf-knopf" type="button" data-ziel="${ziel}" data-richtung="${richtung}" aria-label="${sicher(nenne(ziel))} zeigen">${bild('symbolZurueck')}</button>`
    : '<span class="kopf-knopf"></span>');
  return `
    ${zeichneAuswahl({ name: 'art', frage: 'Zeitraum', optionen: [['monat', 'Monat'], ['jahr', 'Jahr']], gewaehlt: art })}
    <div class="jahr-kopf abschnitt">${pfeil(alle[stelle - 1], 'davor')}<h2 aria-live="polite">${sicher(nenne(kennung))}</h2>${pfeil(alle[stelle + 1], 'danach')}</div>
    ${laeuft ? `<p class="leise">Dieser Zeitraum läuft noch.</p>` : ''}
    ${saetze.length > 0 ? `<ul class="ergebnisse">${saetze.map((satz) => textzeile(satz)).join('')}</ul>` : ''}
    <table class="tabelle">
      <thead><tr><th scope="col"></th><th scope="col">${sicher(nenneKurz(kennung))}${laeuft ? ' bisher' : ''}</th>${davor ? `<th scope="col">${sicher(nenneKurz(davor.kennung))}</th>` : ''}</tr></thead>
      <tbody>${ZEILEN.map(([feld, name, wandle = (wert) => wert]) => `
        <tr><td>${name}</td><td><strong>${zahl(wandle(werte[feld]))}</strong></td>${davor ? `<td>${zahl(wandle(davor.werte[feld]))}</td>` : ''}</tr>`).join('')}</tbody>
    </table>
    ${imZirkel > 0 ? `<p class="leise">Wiederholungen: davon ${zahl(imZirkel)} im Zirkel laut Plan.</p>` : ''}
    <p class="leise">Eine Superwoche gehört zu dem ${art === 'jahr' ? 'Jahr' : 'Monat'}, in dem die meisten ihrer Tage liegen.</p>`;
}
