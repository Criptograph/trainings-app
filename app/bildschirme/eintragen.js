// Alles hinter dem Plus-Knopf: Bonus, Krankheit und Urlaub eintragen (Konzept, Kapitel 6.4 bis 6.6 und 9.1) und der Weg zu einem
// anderen Training. Läuft gerade eines, fehlt dieser Weg.
// Ein Tipp auf eine Bonusaktivität speichert sie sofort für das gewählte Datum.
import { teileInBereiche } from '../bereiche.js';
import { bild } from '../design.js';
import { schliesseDialog } from '../dialoge.js';
import { bearbeiteZeitraum, legeArtAn, schliesseEintragMeldung, trageBonusEin } from '../eintraege.js';
import { alsDatum, alsTag, sicher } from '../format.js';
import { beschreibeZeitraum } from '../kalender.js';
import { laufendesTraining } from '../laufend.js';
import { beiNeuemTag } from '../neuertag.js';
import { ladeProgramm } from '../programm.js';
import { ladeWochen } from '../wochen.js';
import { pruefeTag, zeitraumArten } from '../zeitraum.js';

export function zeige(ort) {
  let datum = alsTag(Date.now());
  let stand;
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/start" aria-label="Zurück zum Start">${bild('symbolZurueck')}</a>
      <h1>Eintragen</h1>
    </header>
    <div class="eintragen">
      <ul class="ergebnisse" id="anderes-training" hidden><li><a href="#/anderes">
        <span class="karte-uebungen"><span>Anderes Training</span><small class="leise">Andere Einheit, freie Einheit oder Kurztraining</small></span>
        <span class="karte-dauer"><small>Auswählen</small></span>
      </a></li></ul>
      <h2 class="abschnitt">Bonusaktivität</h2>
      <p>Zwei davon ersetzen für die Superwoche ein Training. Den Streak retten sie nicht.</p>
      <label class="feld">Datum <input type="date" name="datum"></label>
      <p id="tag" role="status"></p>
      <div id="arten"></div>
      <button class="knopf knopf-ruhig" type="button" data-aktion="neu">Eigene Bonusaktivität anlegen</button>
      <h2 class="abschnitt">Krankheit und Urlaub</h2>
      <div id="zeitraeume"></div>
    </div>`;
  teileInBereiche(ort.querySelector('.eintragen'));
  const finde = (auswahl) => ort.querySelector(auswahl);
  const feld = finde('[name="datum"]');
  const anderes = finde('#anderes-training');
  Promise.all([laufendesTraining(), ladeProgramm()])
    .then(([laufendes, { lage }]) => { anderes.hidden = Boolean(laufendes) || lage === 'ohne-plan'; }).catch(() => {});
  // Vorab merken: Der Bildschirm kann schon gewechselt haben, wenn die Antwort kommt.
  const orte = { tag: finde('#tag'), arten: finde('#arten'), zeitraeume: finde('#zeitraeume') };

  const lade = () => ladeWochen().then((neuer) => {
    stand = neuer;
    zeichne(orte, stand, datum);
  }).catch((fehler) => {
    orte.arten.textContent = `Die Auswahl lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  const beginne = () => {
    datum = alsTag(Date.now());
    feld.value = datum;
    feld.max = datum;
    lade();
  };
  beginne();
  const raeumeTagAuf = beiNeuemTag(beginne);

  // Jede Eingabe wird abgewartet, damit schnelles Tippen richtig zählt.
  let beschaeftigt = false;
  const aktionen = {
    bonus: ({ id }) => {
      if (!pruefeTag(datum, stand.heute)) return trageBonusEin(stand.arten.aktive.find((art) => art.id === id), datum, stand, lade);
      return feld.focus();
    },
    neu: () => legeArtAn(stand, lade),
    eintragen: ({ art }) => bearbeiteZeitraum({ art }, stand, lade),
    aendern: ({ id }) => bearbeiteZeitraum(stand.zeitraeume.find((zeitraum) => zeitraum.id === id), stand, lade),
  };
  const beimTippen = async ({ target }) => {
    const knopf = target.closest('[data-aktion]');
    if (!knopf || !stand || beschaeftigt) return;
    beschaeftigt = true;
    try {
      await aktionen[knopf.dataset.aktion](knopf.dataset);
    } finally {
      beschaeftigt = false;
    }
  };
  const beimAendern = ({ target }) => {
    if (target !== feld || !stand) return;
    datum = feld.value;
    zeichne(orte, stand, datum);
  };
  ort.addEventListener('click', beimTippen);
  ort.addEventListener('change', beimAendern);

  return () => {
    ort.removeEventListener('click', beimTippen);
    ort.removeEventListener('change', beimAendern);
    raeumeTagAuf();
    schliesseDialog();
    schliesseEintragMeldung();
  };
}

const zeile = (angaben, name, zusatz, rechts) => `
  <li><button type="button" ${angaben}>
    <span class="karte-uebungen"><span>${sicher(name)}</span>${zusatz ? `<small class="leise">${sicher(zusatz)}</small>` : ''}</span>
    <span class="karte-dauer">${rechts}</span>
  </button></li>`;

function zeichne(orte, { arten, bonus, zeitraeume, heute }, datum) {
  const hindernis = pruefeTag(datum, heute);
  orte.tag.textContent = hindernis || (datum === heute ? '' : `Du trägst für ${alsDatum(datum)} ein.`);

  const jeArt = Map.groupBy(bonus, ({ artId }) => artId);
  orte.arten.innerHTML = `<ul class="ergebnisse">${arten.aktive.map(({ id, name, tageslimit }) => {
    const seine = jeArt.get(id) ?? [];
    const anDemTag = seine.filter((eintrag) => eintrag.datum === datum).length;
    const zusatz = [tageslimit > 1 && `zählt bis zu ${tageslimit}× am Tag`, seine.length > 0 && `insgesamt ${seine.length}×`]
      .filter(Boolean).join(', ');
    return zeile(`data-aktion="bonus" data-id="${sicher(id)}"`, name, zusatz, `${anDemTag > 0 ? `${anDemTag}×` : ''}<small>Eintragen</small>`);
  }).join('')}</ul>`;

  // Was gerade läuft oder noch kommt, steht hier. Älteres steht im Verlauf.
  const aktuelle = zeitraeume.filter(({ art, ende }) => zeitraumArten[art]?.tag && (!ende || ende >= heute))
    .sort((a, b) => (a.beginn < b.beginn ? -1 : 1));
  orte.zeitraeume.innerHTML = `<ul class="ergebnisse">
    ${aktuelle.map((zeitraum) => zeile(`data-aktion="aendern" data-id="${sicher(zeitraum.id)}"`,
      zeitraumArten[zeitraum.art].name, beschreibeZeitraum(zeitraum, heute), '<small>Ändern</small>')).join('')}
    ${zeile('data-aktion="eintragen" data-art="krankheit"', 'Krankheit eintragen', 'Dein Streak friert ein. Geht auch rückwirkend.', '')}
    ${zeile('data-aktion="eintragen" data-art="urlaub"', 'Urlaub eintragen', 'Kurztrainings zählen dann als volles Training.', '')}
  </ul>`;
}
