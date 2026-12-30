// Wetterseite (Auftrag, Schritte A5 und A7): der Ort, das Wetter zu jedem Training und die Auswertungen (Anhang 2, S35 bis S38).
import { zeichneBalken, zeichneBalkengruppen } from '../balkenbild.js';
import { teileInBereiche } from '../bereiche.js';
import { bild } from '../design.js';
import { schliesseDialog } from '../dialoge.js';
import { mitRueckgaengig, schliesseEintragMeldung, versuche } from '../eintraege.js';
import { alsDatum, alsTag, sicher } from '../format.js';
import { ladeKatalog } from '../katalog.js';
import { ladeHistorie } from '../laufend.js';
import { aendereStammdaten } from '../messwerte.js';
import { beiNeuemTag } from '../neuertag.js';
import { frageGeltung, frageOrt } from '../ortsfragen.js';
import { alle, speichereZusammen } from '../speicher.js';
import { abschnitt, ENTDECKUNG, linkzeile, noch, prozent, zeichneVergleich } from '../statistikteile.js';
import { formenVon } from '../tagesformstatistik.js';
import {
  beschreibeSonne, beschreibeStand, beschreibeWetter, beschreibeWetterGenau, ganze, grad, ohneWetterVon, QUELLENANGABE,
} from '../wetter.js';
import { holeWetter, WETTER_GEAENDERT } from '../wetterabruf.js';
import { jahreszeiten, mitWetter, nachTemperatur, tageslicht, wetterbuch } from '../wetterstatistik.js';

const NEUESTE = 5; // So viele Trainings stehen gleich da, der Rest ist zugeklappt.
const TAGESLICHT_AB = 20;
const WETTERBUCH_AB = 10;

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/statistik" aria-label="Zurück zur Statistik">${bild('symbolZurueck')}</a>
      <h1>Wetter</h1>
    </header>
    <div id="wetterseite"></div>
    <p class="leise"><a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">${QUELLENANGABE}</a></p>`;
  const bereich = ort.querySelector('#wetterseite');
  let ich;
  let wetter = [];

  const lade = () => Promise.all([alle('stammdaten'), alle('wetter'), ladeHistorie(), ladeKatalog()]).then(([[stammdaten], geladenes, historie, katalog]) => {
    if (!bereich.isConnected) return;
    const warOffen = bereich.querySelector('details')?.open;
    ich = stammdaten;
    wetter = geladenes;
    const paare = mitWetter(historie, wetter);
    bereich.innerHTML = zeichneOrt(ich?.heimatort) + zeichneTrainings(paare.map((paar) => paar.wetter), historie.length, ich?.heimatort)
      + zeichneAuswertungen(historie, paare, formenVon(historie, katalog));
    teileInBereiche(bereich);
    if (warOffen && bereich.querySelector('details')) bereich.querySelector('details').open = true;
  }).catch((fehler) => {
    bereich.textContent = `Das Wetter lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  lade();
  window.addEventListener(WETTER_GEAENDERT, lade);
  const raeumeTagAuf = beiNeuemTag(lade);

  // weitere: Änderungen am Wetter, die im selben Vorgang dazugehören
  const setzeOrt = async (heimatort, weitere = []) => {
    if (!await versuche(() => speichereZusammen([aendereStammdaten(ich, 'heimatort', heimatort), ...weitere]))) return false;
    await lade();
    holeWetter();
    return true;
  };

  const aktionen = {
    suchen: async () => {
      const neuer = await frageOrt();
      if (!neuer) return;
      const anderswo = wetter.filter(({ breite, laenge }) => breite !== neuer.breite || laenge !== neuer.laenge);
      const geltung = anderswo.length > 0 ? await frageGeltung(neuer.name) : 'neue';
      if (geltung) await setzeOrt(neuer, geltung === 'alle' ? ohneWetterVon(anderswo) : []);
    },
    loeschen: async () => {
      const bisheriger = ich.heimatort;
      if (await setzeOrt(undefined)) mitRueckgaengig('Ort gelöscht. Das bisherige Wetter bleibt.', () => setzeOrt(bisheriger), () => {});
    },
  };
  bereich.addEventListener('click', ({ target }) => aktionen[target.closest('[data-aktion]')?.dataset.aktion]?.());

  return () => {
    window.removeEventListener(WETTER_GEAENDERT, lade);
    raeumeTagAuf();
    schliesseDialog();
    schliesseEintragMeldung();
  };
}

const zeichneOrt = (heimatort) => `
  <h2>Dein Ort</h2>
  ${heimatort
    ? `<p>${sicher(heimatort.name)}</p>`
    : '<p class="leer">Noch kein Ort. Die App ortet dich nie, du suchst ihn einmal selbst.</p>'}
  <button class="knopf ${heimatort ? 'knopf-ruhig' : ''}" type="button" data-aktion="suchen">Ort ${heimatort ? 'ändern' : 'suchen'}</button>
  ${heimatort ? '<button class="knopf knopf-ruhig" type="button" data-aktion="loeschen">Ort löschen</button>' : ''}`;

const zeichneListe = (eintraege) => `
  <ul class="ergebnisse">${eintraege.map((eintrag) => `
    <li><a href="#/bearbeiten/${encodeURIComponent(eintrag.trainingId)}"><span class="karte-uebungen">
      <span>${sicher(beschreibeWetter(eintrag))}</span>
      <small class="leise">${alsDatum(eintrag.datum)}</small>
      ${[beschreibeWetterGenau(eintrag), beschreibeSonne(eintrag)].filter(Boolean).map((text) => `<small class="leise">${sicher(text)}</small>`).join('')}
    </span></a></li>`).join('')}</ul>`;

// eintraege: das neueste Training zuerst
function zeichneTrainings(eintraege, trainings, ort) {
  const stand = beschreibeStand({ trainings, mitWetter: eintraege.length, ort });
  const aeltere = eintraege.slice(NEUESTE);
  return `
    <h2 class="abschnitt">Bei deinen Trainings</h2>
    ${stand ? `<p class="leer">${stand}</p>` : ''}
    ${eintraege.length === 0 ? '' : zeichneListe(eintraege.slice(0, NEUESTE))}
    ${aeltere.length === 0 ? '' : `<details class="woche"><summary>${aeltere.length} ältere</summary>${zeichneListe(aeltere)}</details>`}`;
}

// S35
const QUARTALE = ['Januar bis März', 'April bis Juni', 'Juli bis September', 'Oktober bis Dezember'];
function zeichneJahreszeiten(historie) {
  const { fehlen, quartale } = jahreszeiten(historie, alsTag(Date.now()));
  if (fehlen > 0) return noch(fehlen, 'Tag', 'Tage', 'bis zu einem ganzen Jahr');
  return `
    <p>So oft hast du trainiert:</p>
    ${zeichneBalkengruppen(quartale.map(({ jahre }, nummer) => ({
      name: QUARTALE[nummer], balken: jahre.map(({ jahr, zahl, laeuft }) => ({ name: `${jahr}${laeuft ? ' bisher' : ''}`, wert: zahl, text: `${zahl}×` })),
    })))}${ENTDECKUNG}`;
}

// S36
function zeichneTageslicht(paare) {
  const { zahl, vorher, hell, nachher } = tageslicht(paare);
  if (zahl < TAGESLICHT_AB) return noch(TAGESLICHT_AB - zahl, 'Training', 'Trainings', 'mit Wetter und Uhrzeit bis zum Vergleich');
  return `
    ${zeichneBalken([['Vor Sonnenaufgang', vorher], ['Bei Tageslicht', hell], ['Nach Sonnenuntergang', nachher]]
      .map(([name, wert]) => ({ name, wert, text: `${prozent(wert / zahl)} · ${wert}×` })))}
    <p class="leise">Es zählt der Beginn. Nachgetragene Trainings fehlen, bei ihnen ist die Uhrzeit geschätzt.</p>${ENTDECKUNG}`;
}

// S37
const WETTERBUCH = {
  kaeltester: ['Kältester Trainingstag', grad],
  waermster: ['Wärmster Trainingstag', grad],
  nassester: ['Nassester Trainingstag', (wert) => `${wert.toLocaleString('de-DE', { maximumFractionDigits: 1 })}\u00a0mm`],
  windigster: ['Windigster Trainingstag', (wert) => `${ganze(wert)}\u00a0km/h`],
};
function zeichneWetterbuch(paare) {
  if (paare.length < WETTERBUCH_AB) return noch(WETTERBUCH_AB - paare.length, 'Training', 'Trainings', 'mit Wetter bis zu deinem Wetterbuch');
  return `
    <ul class="ergebnisse">${wetterbuch(paare).map(({ art, wert, training }) => {
      const [name, beschreibe] = WETTERBUCH[art];
      return linkzeile(`#/bearbeiten/${encodeURIComponent(training.id)}`, name, alsDatum(training.datum), beschreibe(wert));
    }).join('')}</ul>
    <p class="leise">Gemessen in der Stunde, in der du begonnen hast.</p>${ENTDECKUNG}`;
}

const zeichneAuswertungen = (historie, paare, formen) => [
  abschnitt('Jahreszeiten', zeichneJahreszeiten(historie)),
  abschnitt('Hell oder dunkel', zeichneTageslicht(paare)),
  abschnitt('Wetterbuch', zeichneWetterbuch(paare)),
  abschnitt('Temperatur und Tagesform', `<p>Nur Trainings draußen.</p>${zeichneVergleich(nachTemperatur(formen, paare), 'draußen mit Tagesform und Wetter')}`),
].join('');
