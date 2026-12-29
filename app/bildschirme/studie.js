// Reiter „Studie“ (Auftrag, Schritt A3): Hier beginnt jeder Test, und hier stehen alle bisherigen Termine.
import { schliesseEintragMeldung } from '../eintraege.js';
import { alsDatum, alsKurzdatum, alsTag, sicher } from '../format.js';
import { beiNeuemTag } from '../neuertag.js';
import { aktuellerAufbau } from '../testaufbau.js';
import { ANGEBOT, nenneTermin, TERMINARTEN, testsIn } from '../testkatalog.js';
import { hatSicherheitGelesen, ladeTermine, laufenderTermin } from '../testlaufend.js';
import { kurztestLage } from '../testplanung.js';

const NEUESTE = 5; // So viele Termine stehen gleich da, der Rest ist zugeklappt.

export function zeige(ort) {
  ort.innerHTML = '<header class="kopf"><h1>Studie</h1></header><div id="studie"></div>';
  const bereich = ort.querySelector('#studie');

  const lade = async () => {
    const [laufender, gespeichert] = await Promise.all([laufenderTermin(), ladeTermine()]);
    const gelesen = await hatSicherheitGelesen(gespeichert.termine);
    if (bereich.isConnected) bereich.innerHTML = zeichne({ laufender, gelesen, heute: alsTag(Date.now()), ...gespeichert });
  };
  const versuche = () => lade().catch((fehler) => {
    bereich.textContent = `Deine Tests lassen sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  versuche();
  const raeumeTagAuf = beiNeuemTag(versuche);
  return () => {
    raeumeTagAuf();
    schliesseEintragMeldung();
  };
}

const zeile = (ziel, name, zusatz, rechts) => `
  <li><a href="${ziel}">
    <span class="karte-uebungen"><span>${sicher(name)}</span><small class="leise">${sicher(zusatz)}</small></span>
    <span class="karte-dauer"><small>${rechts}</small></span>
  </a></li>`;

function zeichneLaufenden(termin, heute) {
  const { stationen, station, datum, art } = termin;
  const stelle = station < stationen.length ? `Station ${station + 1} von ${stationen.length}` : 'Alles gemessen, noch nicht gespeichert';
  return `
    <p class="leise start-titel">Dein ${nenneTermin(art)} läuft</p>
    <h2>${stelle}</h2>
    <p class="start-angaben">${datum === heute ? 'Mach ihn möglichst ohne lange Pause zu Ende.'
      : `Er ist vom ${alsDatum(datum)}. Beende ihn am besten über das Kreuz und fang neu an, damit alle Werte vom selben Tag sind.`}</p>
    <a class="knopf" href="#/testlauf">Weiter testen</a>`;
}

const ersteSchritte = (gelesen, aufbau) => `
  <p>Mit den Tests hier misst du alle paar Wochen auf immer dieselbe Weise, was sich bei dir verändert. Vor dem ersten Termin kommen zwei Dinge:</p>
  <ul class="ergebnisse">
    ${zeile('#/sicherheit', 'Sicherheit', gelesen ? 'Gelesen' : 'Worauf du beim Testen achtest', gelesen ? 'Ansehen' : 'Lesen')}
    ${zeile('#/testaufbau', 'Testaufbau', aufbau ? 'Eingerichtet' : 'Höhen, Griffe und Schuhe, die immer gleich bleiben', aufbau ? 'Ansehen' : 'Einrichten')}
  </ul>`;

function lageDesKurztests(termine, heute) {
  const { lage, datum } = kurztestLage(termine, heute);
  if (lage === 'gemacht') return `Für diesen Monat erledigt, am ${alsKurzdatum(datum, 'long')}.`;
  if (lage === 'entfaellt') return `Dein Großer Test vom ${alsKurzdatum(datum, 'long')} ist nah genug, der Kurztest darf diesen Monat entfallen.`;
  return TERMINARTEN.kurztest.wann;
}

const zeichneAngebot = (termine, heute) => ANGEBOT.map((art) => {
  const { name, dauer, wann } = TERMINARTEN[art];
  return `
    <section class="einheit">
      <h3>${name}</h3>
      <p>${testsIn(art).length} Tests, etwa ${dauer}\u00a0Minuten<br><span class="leise">${art === 'kurztest' ? lageDesKurztests(termine, heute) : wann}</span></p>
      <a class="knopf knopf-ruhig" href="#/testvorbereitung/${art}" aria-label="${name}: Vorbereiten">Vorbereiten</a>
    </section>`;
}).join('');

function zeichneTermine(termine) {
  if (termine.length === 0) return '<p class="leer">Noch keiner. Nach deinem ersten Test stehen hier alle Termine mit ihren Werten.</p>';
  const liste = (einige) => `<ul class="ergebnisse">${einige.map(({ id, art, datum, abgebrochen, rolle }) =>
    zeile(`#/testtermin/${encodeURIComponent(id)}`, nenneTermin(art),
      [alsDatum(datum), abgebrochen && 'abgebrochen', rolle === 'ueberlappung' && 'alte und neue Stufe'].filter(Boolean).join(', '), 'Ansehen')).join('')}</ul>`;
  const aeltere = termine.slice(NEUESTE);
  return `
    ${liste(termine.slice(0, NEUESTE))}
    ${aeltere.length === 0 ? '' : `<details class="woche"><summary>${aeltere.length} ältere</summary>${liste(aeltere)}</details>`}`;
}

function zeichne({ laufender, gelesen, heute, termine, aufbauten }) {
  const aufbau = aktuellerAufbau(aufbauten);
  const neu = !laufender && !(gelesen && aufbau);
  return `
    ${laufender ? zeichneLaufenden(laufender, heute) : `${neu ? ersteSchritte(gelesen, aufbau) : ''}${zeichneAngebot(termine, heute)}`}

    <h2 class="abschnitt">Deine Termine</h2>
    ${laufender ? '<p class="leise">Frühere Werte siehst du wieder, wenn dieser Termin fertig ist. So lenken sie dich beim Messen nicht ab.</p>' : zeichneTermine(termine)}

    <h2 class="abschnitt">Mehr</h2>
    <ul class="ergebnisse">
      ${zeile('#/test', 'Test vor und nach jedem Zyklus', 'Die Aufgaben aus dem Programm, mit Vergleich und Fernzielen', 'Ansehen')}
      ${neu ? '' : `${zeile('#/testaufbau', 'Testaufbau', aufbau ? `Version ${aufbau.version}` : 'Noch nicht eingerichtet', 'Ansehen')}
      ${zeile('#/sicherheit', 'Sicherheit', 'Wann du nicht testen oder sofort aufhören solltest', 'Lesen')}`}
    </ul>`;
}
