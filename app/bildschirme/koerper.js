// Körper und Messwerte (Auftrag, Schritte A2 und A6): Körpergewicht, Stammdaten, Tageswerte, Ruhepuls, Körpermaße und Hub-Messungen.
// Alles ist freiwillig. Maße stehen ohne Ziel und ohne Bewertung da.
import { schliesseAuswahl } from '../auswahl.js';
import { bild } from '../design.js';
import { schliesseDialog } from '../dialoge.js';
import { bearbeiteGewicht, schliesseEintragMeldung } from '../eintraege.js';
import { alsDatum, alsTag, sicher } from '../format.js';
import { ladeKatalog } from '../katalog.js';
import { beschreibeGewicht } from '../koerpergewicht.js';
import { baueKurve } from '../kurvenbild.js';
import { ladeHistorie } from '../laufend.js';
import {
  beschreibeKoerpermass, beschreibeStammwert, beschreibeTageswert, MESSPUNKTE, STAMMFELDER, stammwertVon,
} from '../messwerte.js';
import {
  bearbeiteHubmessung, bearbeiteKoerpermass, bearbeiteRuhepuls, bearbeiteStammwert, bearbeiteTageswert,
} from '../messwerteintraege.js';
import { beiNeuemTag } from '../neuertag.js';
import { alle } from '../speicher.js';
import { frageUebung } from '../uebungswahl.js';

const NEUESTE = 3; // So viele Einträge stehen gleich da, der Rest ist zugeklappt.
const BEREICHE = ['koerpergewicht', 'stammdaten', 'tageswerte', 'ruhepuls', 'koerpermasse', 'hubmessungen'];

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/statistik" aria-label="Zurück zur Statistik">${bild('symbolZurueck')}</a>
      <h1>Körper und Messwerte</h1>
    </header>
    <div id="koerper"></div>`;
  const bereich = ort.querySelector('#koerper');
  let daten;
  let katalog;
  let historie;
  let heute;
  let raeumeKurveAuf = () => {};

  const lade = () => Promise.all([ladeKatalog(), ladeHistorie(), ...BEREICHE.map(alle)]).then(([neuerKatalog, neueHistorie, ...inhalte]) => {
    if (!bereich.isConnected) return;
    const offene = new Set([...bereich.querySelectorAll('details[open]')].map(({ id }) => id));
    [katalog, historie, heute] = [neuerKatalog, neueHistorie, alsTag(Date.now())];
    daten = Object.fromEntries(BEREICHE.map((name, stelle) => [name, inhalte[stelle].sort(neuesteZuerst)]));
    raeumeKurveAuf();
    bereich.innerHTML = zeichne(daten, katalog);
    raeumeKurveAuf = zeichneGewichtskurve(bereich, daten.koerpergewicht.toReversed());
    bereich.querySelectorAll('details').forEach((details) => { details.open = offene.has(details.id); });
  }).catch((fehler) => {
    bereich.textContent = `Deine Messwerte lassen sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  lade();
  const raeumeTagAuf = beiNeuemTag(lade);

  const finde = (name, id) => daten[name].find((eintrag) => eintrag.id === id);
  const aktionen = {
    koerpergewicht: (id) => bearbeiteGewicht(finde('koerpergewicht', id), daten.koerpergewicht.toReversed(), heute, lade),
    stammdaten: (name) => bearbeiteStammwert(STAMMFELDER.find((feld) => feld.name === name), daten.stammdaten[0], lade),
    tageswerte: (id) => bearbeiteTageswert(finde('tageswerte', id) ?? { datum: heute }, daten.tageswerte, heute, lade),
    ruhepuls: (id) => bearbeiteRuhepuls(finde('ruhepuls', id), daten.ruhepuls, heute, lade),
    koerpermasse: (id) => bearbeiteKoerpermass(finde('koerpermasse', id), heute, lade),
    hubmessungen: async (id) => {
      const eintrag = finde('hubmessungen', id);
      const uebung = eintrag ?? await waehleUebung();
      if (uebung) await bearbeiteHubmessung(eintrag, { ...uebung, name: nenneUebung(uebung, katalog) }, heute, lade);
    },
  };

  // Ohne Bausteine gilt die Messung für die ganze Übung, sonst nur für diese Variante.
  async function waehleUebung() {
    const varianteId = await frageUebung({ katalog, historie, gruppen: [], titel: 'Welche Übung?', zuerst: [] });
    if (!varianteId) return undefined;
    const { uebungId } = katalog.varianteVon(varianteId);
    return { uebungId, varianteId: katalog.nenneBausteine(varianteId) ? varianteId : undefined };
  }

  bereich.addEventListener('click', ({ target }) => {
    const { bereich: name, id } = target.closest('[data-bereich]')?.dataset ?? {};
    if (name && daten) aktionen[name](id);
  });

  return () => {
    raeumeTagAuf();
    raeumeKurveAuf();
    schliesseAuswahl();
    schliesseDialog();
    schliesseEintragMeldung();
  };
}

const neuesteZuerst = (a, b) => {
  const [zeitA, zeitB] = [a, b].map(({ datum = '', uhrzeit = '', erstellt }) => `${datum} ${uhrzeit} ${erstellt}`);
  return zeitA < zeitB ? 1 : -1;
};

const nenneUebung = ({ uebungId, varianteId }, katalog) =>
  (varianteId ? katalog.nameVon(varianteId) : katalog.alleUebungen.find(({ id }) => id === uebungId)?.name ?? 'Unbekannte Übung');

const zeile = (bereich, id, name, zusatz, rechts = 'Ändern') => `
  <li><button type="button" data-bereich="${bereich}" data-id="${sicher(id)}">
    <span class="karte-uebungen"><span>${sicher(name)}</span>${zusatz ? `<small class="leise">${sicher(zusatz)}</small>` : ''}</span>
    <span class="karte-dauer"><small>${rechts}</small></span>
  </button></li>`;

const neu = (bereich, name) => `<button class="knopf knopf-ruhig" type="button" data-bereich="${bereich}" data-id="">${name}</button>`;

// zeichneZeile: Funktion, die zu einem Eintrag [Name, Zusatz] liefert
function liste(bereich, eintraege, leer, zeichneZeile) {
  if (eintraege.length === 0) return `<p class="leer">${leer}</p>`;
  const alsListe = (einige) => `<ul class="ergebnisse">${einige.map((eintrag) => zeile(bereich, eintrag.id, ...zeichneZeile(eintrag))).join('')}</ul>`;
  const aeltere = eintraege.slice(NEUESTE);
  return `
    ${alsListe(eintraege.slice(0, NEUESTE))}
    ${aeltere.length === 0 ? '' : `<details class="woche" id="aeltere-${bereich}"><summary>${aeltere.length} ältere</summary>${alsListe(aeltere)}</details>`}`;
}

function zeichneStammdaten(ich, gruppe) {
  return `<ul class="ergebnisse">${STAMMFELDER.filter((feld) => feld.gruppe === gruppe).map((feld) => {
    const { wert, herkunft } = stammwertVon(ich, feld);
    const text = wert === undefined ? 'noch nicht eingetragen' : [beschreibeStammwert(feld, wert), herkunft].filter(Boolean).join(', ');
    return zeile('stammdaten', feld.name, feld.titel, text, wert === undefined || herkunft ? 'Eintragen' : 'Ändern');
  }).join('')}</ul>`;
}

// gewichte: das neueste zuerst. Die Kurve steht oben, ändern lässt sich alles darunter.
const zeichneGewicht = (gewichte) => `
  <h2 class="abschnitt">Körpergewicht</h2>
  ${gewichte.length === 0 ? '<p class="leer">Noch kein Eintrag. Es gilt immer der letzte, bis ein neuer kommt.</p>' : `
    <div id="gewichtskurve"></div>
    <details class="woche" id="gewichte"><summary>Einträge ändern <span class="leise">${gewichte.length.toLocaleString('de-DE')}</span></summary>
      <ul class="ergebnisse">${gewichte.map(({ id, datum, kg }) => zeile('koerpergewicht', id, beschreibeGewicht(kg), alsDatum(datum))).join('')}</ul>
    </details>`}
  ${neu('koerpergewicht', 'Gewicht eintragen')}`;

// gewichte: das älteste zuerst
const zeichneGewichtskurve = (bereich, gewichte) => (gewichte.length === 0 ? () => {} : baueKurve(bereich.querySelector('#gewichtskurve'), {
  name: 'Körpergewicht', ueberschrift: false, beschreibe: beschreibeGewicht, schritt: 1,
  werte: gewichte.map(({ datum, kg }) => ({ zeit: new Date(`${datum}T12:00:00`).getTime(), datum, wert: kg })),
}));

const zeichne = ({ koerpergewicht, stammdaten: [ich], tageswerte, ruhepuls, koerpermasse, hubmessungen }, katalog) => `
  <p>Alles hier ist freiwillig. Je mehr du einträgst, desto genauer werden später deine Statistiken.</p>
  ${zeichneGewicht(koerpergewicht)}

  <h2 class="abschnitt">Schlaf und Stress</h2>
  ${liste('tageswerte', tageswerte, 'Noch kein Eintrag. Die Schlafdauer kannst du auch vor einem Training eintragen, unter „Mehr“.',
    (eintrag) => [beschreibeTageswert(eintrag), alsDatum(eintrag.datum)])}
  ${neu('tageswerte', 'Tageswert eintragen')}

  <h2 class="abschnitt">Ruhepuls</h2>
  ${liste('ruhepuls', ruhepuls, 'Noch kein Eintrag. Einmal in der Woche genügt.',
    ({ schlaege, datum }) => [`${schlaege.toLocaleString('de-DE')} Schläge pro Minute`, `Wochenmittel, ${alsDatum(datum)}`])}
  ${neu('ruhepuls', 'Ruhepuls eintragen')}

  <h2 class="abschnitt">Körpermaße</h2>
  ${liste('koerpermasse', koerpermasse, 'Noch kein Eintrag.',
    (eintrag) => [`${[eintrag.stelle, eintrag.seite].filter(Boolean).join(' ')}: ${beschreibeKoerpermass(eintrag)}`,
      [alsDatum(eintrag.datum), eintrag.bedingung].filter(Boolean).join(', ')])}
  ${neu('koerpermasse', 'Körpermaß eintragen')}

  <h2 class="abschnitt">Über dich</h2>
  ${zeichneStammdaten(ich, 'koerper')}

  <h2 class="abschnitt">Höhen deiner Hilfsmittel</h2>
  <p>„Geschätzt“ heißt: Die App nimmt diesen Wert, bis du selbst misst.</p>
  ${zeichneStammdaten(ich, 'hoehen')}

  <h2 class="abschnitt">Hub-Messungen</h2>
  <p>Der Hub ist der Weg, um den sich dein Körper bei einer Wiederholung hebt. Damit rechnet die App später zum Beispiel aus, wie viele Meter du geklettert bist.</p>
  ${liste('hubmessungen', hubmessungen, 'Noch keine Messung. Bis dahin gelten übliche Werte.',
    (eintrag) => [`${nenneUebung(eintrag, katalog)}: ${eintrag.cm.toLocaleString('de-DE')} cm`, `Weg der ${MESSPUNKTE[eintrag.punkt]}, ${alsDatum(eintrag.datum)}`])}
  ${neu('hubmessungen', 'Hub eintragen')}`;
