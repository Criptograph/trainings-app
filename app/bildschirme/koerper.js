// Körper und Messwerte (Auftrag, Schritte A2, A6 und A7): Körpergewicht, Stammdaten, Tageswerte, Ruhepuls, Körpermaße und Hub-Messungen.
// Alles ist freiwillig. Maße stehen ohne Ziel und ohne Bewertung da.
import { schliesseAuswahl } from '../auswahl.js';
import { teileInBereiche } from '../bereiche.js';
import { bild } from '../design.js';
import { schliesseDialog } from '../dialoge.js';
import { bearbeiteGewicht, schliesseEintragMeldung } from '../eintraege.js';
import { alsDatum, alsMonat, alsTag, sicher } from '../format.js';
import { ladeKatalog } from '../katalog.js';
import { beschreibeGewicht } from '../koerpergewicht.js';
import { gewichtsmittel, massreihen, monatsvergleich } from '../koerperstatistik.js';
import { baueKurve } from '../kurvenbild.js';
import { ladeHistorie } from '../laufend.js';
import {
  beschreibeKoerpermass, beschreibeStammwert, beschreibeTageswert, freierTag, MESSPUNKTE, STAMMFELDER, stammwertVon,
} from '../messwerte.js';
import {
  bearbeiteHubmessung, bearbeiteKoerpermass, bearbeiteRuhepuls, bearbeiteStammwert, bearbeiteTageswert,
} from '../messwerteintraege.js';
import { beiNeuemTag } from '../neuertag.js';
import { alle, liesEinstellung, setzeEinstellung } from '../speicher.js';
import { ENTDECKUNG, noch, textzeile, zeichneListe } from '../statistikteile.js';
import { frageUebung } from '../uebungswahl.js';

const NEUESTE = 3; // So viele Einträge stehen gleich da, der Rest ist zugeklappt.
const MASSVERLAUF = 'massverlauf'; // Gilt nur auf diesem Gerät. Ohne Einschalten gibt es keinen Verlauf der Maße (S27).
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
  let abbauen = [];

  const lade = () => Promise.all([ladeKatalog(), ladeHistorie(), liesEinstellung(MASSVERLAUF), ...BEREICHE.map(alle)]).then(([neuerKatalog, neueHistorie, mitVerlauf, ...inhalte]) => {
    if (!bereich.isConnected) return;
    const offene = new Set([...bereich.querySelectorAll('details[open]')].map(({ id }) => id));
    [katalog, historie, heute] = [neuerKatalog, neueHistorie, alsTag(Date.now())];
    daten = Object.fromEntries(BEREICHE.map((name, stelle) => [name, inhalte[stelle].sort(neuesteZuerst)]));
    abbauen.forEach((baueAb) => baueAb());
    bereich.innerHTML = zeichne(daten, katalog, { heute, mitVerlauf: mitVerlauf === true });
    teileInBereiche(bereich);
    abbauen = [...zeichneGewichtskurve(bereich, daten.koerpergewicht.toReversed()), ...(mitVerlauf === true ? zeichneMasskurven(bereich, daten.koerpermasse) : [])];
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
    tageswerte: (id) => (id ? bearbeiteTageswert(finde('tageswerte', id), daten.tageswerte, heute, lade) : neuerTageswert()),
    ruhepuls: (id) => bearbeiteRuhepuls(finde('ruhepuls', id), daten.ruhepuls, heute, lade),
    koerpermasse: (id) => bearbeiteKoerpermass(finde('koerpermasse', id), heute, lade),
    hubmessungen: async (id) => {
      const eintrag = finde('hubmessungen', id);
      const uebung = eintrag ?? await waehleUebung();
      if (uebung) await bearbeiteHubmessung(eintrag, { ...uebung, name: nenneUebung(uebung, katalog) }, heute, lade);
    },
  };

  // Steht für heute schon etwas da, geht es um einen anderen Tag. Sonst würde der Eintrag von heute verschoben statt ein neuer angelegt.
  function neuerTageswert() {
    const datum = freierTag(daten.tageswerte, heute);
    const hinweis = datum === heute ? undefined : 'Für heute steht schon etwas da. Ändern kannst du es in der Liste.';
    return bearbeiteTageswert({ datum }, daten.tageswerte, heute, lade, hinweis);
  }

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
  bereich.addEventListener('change', async ({ target }) => {
    if (target.id !== 'massverlauf') return;
    await setzeEinstellung(MASSVERLAUF, target.checked);
    await lade();
    bereich.querySelector('#massverlauf')?.focus({ preventScroll: true });
  });

  return () => {
    raeumeTagAuf();
    abbauen.forEach((baueAb) => baueAb());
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
const zeichneGewicht = (gewichte, heute) => `
  <h2 class="abschnitt">Körpergewicht</h2>
  ${gewichte.length === 0 ? '<p class="leer">Noch kein Eintrag. Es gilt immer der letzte, bis ein neuer kommt.</p>' : `
    <div id="gewichtskurve"></div>
    <p class="leise">Die Punkte sind deine Einträge. Eine Linie kommt dazu, wo in 7 Tagen mindestens 4 davon liegen: ihr Mittel.</p>
    <details class="woche" id="gewichte"><summary>Einträge ändern <span class="leise">${gewichte.length.toLocaleString('de-DE')}</span></summary>
      <ul class="ergebnisse">${gewichte.map(({ id, datum, kg }) => zeile('koerpergewicht', id, beschreibeGewicht(kg), alsDatum(datum))).join('')}</ul>
    </details>`}
  ${neu('koerpergewicht', 'Gewicht eintragen')}
  ${gewichte.length === 0 ? '' : `<h3 class="unterteilung">Wie vor einem Jahr</h3>${zeichneJahresvergleich(gewichte, heute)}`}`;

// S26. Monatsmittel, der neueste Monat zuerst
function zeichneJahresvergleich(gewichte, heute) {
  const { paare, fehlen } = monatsvergleich(gewichte, heute);
  if (fehlen > 0) return noch(fehlen, 'Monat', 'Monate', 'bis zum Vergleich mit dem Vorjahr');
  if (paare.length === 0) return '<p class="leer">Dafür braucht es Einträge aus demselben Monat in zwei Jahren.</p>';
  return `${zeichneListe(paare, 1, ({ ab, wert, vorjahr }) =>
    textzeile(alsMonat(ab), `${Number(ab.slice(0, 4)) - 1} waren es ${beschreibeGewicht(gerundet(vorjahr))}`, beschreibeGewicht(gerundet(wert))))}
    <p class="leise">Beides ist das Mittel deiner Einträge in diesem Monat.</p>${ENTDECKUNG}`;
}

const gerundet = (wert) => Math.round(wert * 10) / 10;
const alsPunkt = ({ datum, wert, neu: neueLinie }) => ({ zeit: new Date(`${datum}T12:00:00`).getTime(), datum, wert, neu: neueLinie });

// S25. gewichte: das älteste zuerst. Antwort: Funktionen zum Aufräumen
const zeichneGewichtskurve = (bereich, gewichte) => (gewichte.length === 0 ? [] : [baueKurve(bereich.querySelector('#gewichtskurve'), {
  name: 'Körpergewicht', ueberschrift: false, beschreibe: beschreibeGewicht, schritt: 1,
  werte: gewichte.map(({ datum, kg }) => alsPunkt({ datum, wert: kg })),
  linie: { name: 'Mittel aus 7 Tagen', werte: gewichtsmittel(gewichte).map((punkt) => alsPunkt({ ...punkt, wert: gerundet(punkt.wert) })) },
})]);

// S27. Erst nach dem Einschalten zu sehen, je Stelle und Seite für sich
const nenneStelle = ({ stelle, seite }) => [stelle, seite].filter(Boolean).join(' ');
const zeichneMassverlauf = (masse, mitVerlauf) => `
  <label class="haken"><input type="checkbox" id="massverlauf" ${mitVerlauf ? 'checked' : ''}> Verlauf deiner Maße zeigen</label>
  ${mitVerlauf ? massreihen(masse).map((reihe, nummer) => (reihe.fehlen > 0
    ? `<p class="leer">${sicher(nenneStelle(reihe))}: noch ${reihe.fehlen === 1 ? '1 Messung' : `${reihe.fehlen} Messungen`} bis zum Verlauf.</p>`
    : `<div data-massverlauf="${nummer}"></div>`)).join('') : ''}`;
const zeichneMasskurven = (bereich, masse) => massreihen(masse).flatMap((reihe, nummer) => (reihe.fehlen > 0 ? []
  : [baueKurve(bereich.querySelector(`[data-massverlauf="${nummer}"]`), {
    name: nenneStelle(reihe), beschreibe: (wert) => beschreibeKoerpermass({ werte: [wert], einheit: reihe.einheit }), schritt: 1, werte: reihe.punkte.map(alsPunkt),
  })]));

const zeichne = ({ koerpergewicht, stammdaten: [ich], tageswerte, ruhepuls, koerpermasse, hubmessungen }, katalog, { heute, mitVerlauf }) => `
  <p>Alles hier ist freiwillig. Je mehr du einträgst, desto genauer werden später deine Statistiken.</p>
  ${zeichneGewicht(koerpergewicht, heute)}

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
  ${koerpermasse.length === 0 ? '' : zeichneMassverlauf(koerpermasse, mitVerlauf)}

  <h2 class="abschnitt">Über dich</h2>
  ${zeichneStammdaten(ich, 'koerper')}

  <h2 class="abschnitt">Höhen deiner Hilfsmittel</h2>
  <p>„Geschätzt“ heißt: Die App nimmt diesen Wert, bis du selbst misst.</p>
  ${zeichneStammdaten(ich, 'hoehen')}

  <h2 class="abschnitt">Hub-Messungen</h2>
  <p>Der Hub ist der Weg, um den sich dein Körper bei einer Wiederholung hebt. Damit rechnet die App in den Fun Facts aus, wie viele Meter du geklettert bist.</p>
  ${liste('hubmessungen', hubmessungen, 'Noch keine Messung. Bis dahin gelten übliche Werte.',
    (eintrag) => [`${nenneUebung(eintrag, katalog)}: ${eintrag.cm.toLocaleString('de-DE')} cm`, `Weg der ${MESSPUNKTE[eintrag.punkt]}, ${alsDatum(eintrag.datum)}`])}
  ${neu('hubmessungen', 'Hub eintragen')}`;
