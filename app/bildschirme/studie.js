// Reiter „Studie“ (Auftrag, Schritte A3 und A4): Startphase, Tests, Kernwerte, Ruhepuls, Vorhersagen und alle bisherigen Termine.
import { teileInBereiche } from '../bereiche.js';
import { mitRueckgaengig, schliesseEintragMeldung, versuche as versucheSpeichern } from '../eintraege.js';
import { alsDatum, alsKurzdatum, sicher } from '../format.js';
import { beurteile, hauptreihe, kernreihen } from '../kernwerte.js';
import { baueKurve } from '../kurvenbild.js';
import { MINDESTENS } from '../messrauschen.js';
import { beiNeuemTag } from '../neuertag.js';
import { beurteileRuhepuls } from '../ruhepuls.js';
import { alle, speichere } from '../speicher.js';
import { nummerImStart } from '../starttermine.js';
import { ladeStudie } from '../studiendaten.js';
import { angeboteneArten } from '../studienplan.js';
import { beschreibeFaelliges, beschreibeKernwertlage } from '../studientexte.js';
import { aktuellerAufbau } from '../testaufbau.js';
import { KERNWERTE, nenneTermin, nenneTerminImSatz, TERMINARTEN, TESTS, testsIn } from '../testkatalog.js';
import { hatSicherheitGelesen, laufenderTermin } from '../testlaufend.js';
import { fruehesterBeginn, kurztestLage } from '../testplanung.js';
import { beschreibeKurz } from '../testwertung.js';

const NEUESTE = 5; // So viele Termine stehen gleich da, der Rest ist zugeklappt.

export function zeige(ort) {
  ort.innerHTML = '<header class="kopf"><h1>Studie</h1></header><div id="studie"></div>';
  const bereich = ort.querySelector('#studie');

  let stand;
  let raeumeKurveAuf = () => {};

  const lade = async () => {
    const [laufender, geladen, ruhepuls] = await Promise.all([laufenderTermin(), ladeStudie(), alle('ruhepuls')]);
    const gelesen = await hatSicherheitGelesen(geladen.termine);
    if (!bereich.isConnected) return;
    stand = { laufender, gelesen, ...geladen };
    raeumeKurveAuf();
    bereich.innerHTML = zeichne(stand);
    teileInBereiche(bereich);
    raeumeKurveAuf = laufender ? () => {} : zeichneRuhepuls(bereich.querySelector('#ruhepuls'), ruhepuls);
  };
  const zeichneNeu = () => lade().catch((fehler) => {
    bereich.textContent = `Deine Tests lassen sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });

  // Das Ende der Startphase steht am letzten Starttermin. Kommt noch einer dazu, läuft sie von selbst weiter.
  async function setzeStartphase(beendet) {
    const { startphaseBeendet: _, ...letzter } = stand.startphase.letzter;
    if (!await versucheSpeichern(() => speichere('testtermine', { ...letzter, ...(beendet && { startphaseBeendet: true }) }))) return;
    schliesseEintragMeldung();
    zeichneNeu();
    if (beendet) mitRueckgaengig('Startphase beendet. Dein Startwert kommt aus den Terminen bis hierher.', () => speichere('testtermine', letzter), zeichneNeu);
  }
  bereich.addEventListener('click', ({ target }) => {
    const aktion = target.closest('[data-aktion]')?.dataset.aktion;
    if (aktion === 'beenden' || aktion === 'fortsetzen') setzeStartphase(aktion === 'beenden');
  });

  zeichneNeu();
  const raeumeTagAuf = beiNeuemTag(zeichneNeu);
  return () => {
    raeumeTagAuf();
    raeumeKurveAuf();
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
    <p class="leise start-titel">Dein ${nenneTerminImSatz(art)} läuft</p>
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

const zeichneAngebot = (arten, termine, heute) => arten.map((art) => {
  const { name, dauer, wann } = TERMINARTEN[art];
  return `
    <section class="einheit">
      <h3>${name}</h3>
      <p>${testsIn(art).length} Tests, etwa ${dauer}\u00a0Minuten<br><span class="leise">${art === 'kurztest' ? lageDesKurztests(termine, heute) : wann}</span></p>
      <a class="knopf knopf-ruhig" href="#/testvorbereitung/${art}" aria-label="${name}: Vorbereiten">Vorbereiten</a>
    </section>`;
}).join('');

// Fortschritt und nächster Termin der Startphase (Anhang 1, Teil 5)
function zeichneStartphase({ startphase, termine, trainings, buchtests, jetzt, heute }) {
  const { lage, geschafft, von, gewertete, lernt, beendbar, naechster } = startphase;
  if (lage === 'fertig') return '';
  if (lage === 'beendet') {
    return `
      <section class="einheit">
        <h3>Startphase beendet</h3>
        <p>Dein Startwert kommt aus ${gewertete} gewerteten Terminen. Mit mehr Terminen wären deine Schwellen genauer.</p>
        <button class="knopf knopf-ruhig" type="button" data-aktion="fortsetzen">Startphase fortsetzen</button>
      </section>`;
  }
  const { nummer } = naechster;
  const ab = fruehesterBeginn({ trainings, termine, buchtests }, jetzt);
  const wann = beschreibeFaelliges({ art: 'startphase', nummer, ab }, heute).text;
  const { dauer } = TERMINARTEN[naechster.art];
  return `
    <section class="einheit">
      <h3>Startphase</h3>
      ${geschafft > 0 ? `
        <p><strong>${geschafft} von ${von}</strong> Terminen geschafft</p>
        <progress class="fortschritt" value="${geschafft}" max="${von}" aria-label="Startphase"></progress>` : ''}
      ${lage === 'offen' ? '<p>Sechs Termine zeigen, wo du stehst und wie stark deine Werte von allein schwanken. Etwa zwei je Woche passen gut, am besten vor deinem ersten Training. Der erste ist Übung und zählt nicht.</p>' : ''}
      ${lage === 'weitere' ? `<p>${lernt.map((name) => TESTS[name].name).join(', ')}: Hier wirst du noch bei jedem Termin besser, vermutlich durch Übung. Zwei weitere Termine machen deinen Startwert verlässlicher.</p>` : ''}
      <p>Termin ${nummer}: ${testsIn(naechster.art).length} Tests, etwa ${dauer}\u00a0Minuten${geschafft > 0 || ab ? `<br><span class="leise">${wann}</span>` : ''}</p>
      <a class="knopf" href="#/testvorbereitung/startphase">Termin ${nummer} vorbereiten</a>
      ${beendbar ? '<button class="knopf knopf-ruhig" type="button" data-aktion="beenden">Startphase hier beenden</button>' : ''}
    </section>`;
}

function zeichneTests(stand) {
  const { startphase, termine, heute } = stand;
  const angebot = zeichneAngebot(angeboteneArten(stand), termine, heute);
  // Solange die Startphase dran ist, soll niemand aus Versehen einen gewöhnlichen Termin beginnen.
  const nebenbei = Boolean(startphase.naechster);
  return `${zeichneStartphase(stand)}${nebenbei ? `<details class="woche"><summary>Andere Tests</summary>${angebot}</details>` : angebot}`;
}

const zeichneKernwerte = ({ termine, versuche, aufbauten }) => `<ul class="ergebnisse">${KERNWERTE.map((name) => {
  const reihe = hauptreihe(kernreihen(name, termine, versuche));
  return zeile(`#/kernwert/${name}`, TESTS[name].name, beschreibeKernwertlage(reihe && beurteile(reihe, aufbauten)),
    reihe ? beschreibeKurz(name, reihe.punkte.at(-1).wert) : 'Ansehen');
}).join('')}</ul>`;

// Antwort: Funktion zum Aufräumen
function zeichneRuhepuls(ort, eintraege) {
  const verlauf = beurteileRuhepuls(eintraege);
  if (!verlauf) {
    ort.innerHTML = '<p class="leer">Noch kein Eintrag. Trag einmal in der Woche das Mittel aus deiner Uhr ein, dann entsteht hier eine Kurve.</p>';
    return () => {};
  }
  const { punkte, start, band, aussage } = verlauf;
  ort.innerHTML = `
    <p>${aussage ?? 'Noch 1 Wochenmittel bis zum ersten Vergleich.'}</p>
    <div></div>
    <p class="leise">Das Band zeigt 5 Schläge um dein erstes Wochenmittel. So viel schwankt der Ruhepuls von allein.</p>`;
  return baueKurve(ort.querySelector('div'), {
    name: 'Schläge pro Minute, Wochenmittel', werte: punkte, schritt: 1, band, mitte: start, beschreibe: (wert) => wert.toLocaleString('de-DE'),
  });
}

function beschreibeVorhersagen({ vorhersagen, programm: { zyklus } }) {
  if (vorhersagen.length === 0) return 'Was erwartest du vor einem Zyklus, und was kommt heraus?';
  return vorhersagen.some((vorhersage) => vorhersage.zyklus === zyklus) ? `Für Zyklus ${zyklus} gesichert` : `Für Zyklus ${zyklus} noch offen`;
}

function zeichneTermine(termine) {
  if (termine.length === 0) return '<p class="leer">Noch keiner. Nach deinem ersten Test stehen hier alle Termine mit ihren Werten.</p>';
  const nummerVon = (termin) => nummerImStart(termin, termine);
  const liste = (einige) => `<ul class="ergebnisse">${einige.map((termin) => {
    const { id, art, datum, abgebrochen, rolle } = termin;
    const nummer = nummerVon(termin);
    return zeile(`#/testtermin/${encodeURIComponent(id)}`, nummer ? `Startphase, Termin ${nummer}` : nenneTermin(art),
      [alsDatum(datum), abgebrochen && 'abgebrochen', rolle === 'ueberlappung' && 'alte und neue Stufe'].filter(Boolean).join(', '), 'Ansehen');
  }).join('')}</ul>`;
  const aeltere = termine.slice(NEUESTE);
  return `
    ${liste(termine.slice(0, NEUESTE))}
    ${aeltere.length === 0 ? '' : `<details class="woche"><summary>${aeltere.length} ältere</summary>${liste(aeltere)}</details>`}`;
}

function zeichne(stand) {
  const { laufender, gelesen, heute, termine, aufbauten } = stand;
  const aufbau = aktuellerAufbau(aufbauten);
  const neu = !laufender && !(gelesen && aufbau);
  const mehr = [
    zeile('#/test', 'Test vor und nach jedem Zyklus', 'Die Aufgaben aus dem Programm, mit Vergleich und Fernzielen', 'Ansehen'),
    neu ? '' : zeile('#/testaufbau', 'Testaufbau', aufbau ? `Version ${aufbau.version}` : 'Noch nicht eingerichtet', 'Ansehen'),
    neu ? '' : zeile('#/sicherheit', 'Sicherheit', 'Wann du nicht testen oder sofort aufhören solltest', 'Lesen'),
  ].join('');
  if (laufender) {
    return `
      ${zeichneLaufenden(laufender, heute)}
      <h2 class="abschnitt">Deine Termine</h2>
      <p class="leise">Frühere Werte siehst du wieder, wenn dieser Termin fertig ist. So lenken sie dich beim Messen nicht ab.</p>
      <h2 class="abschnitt">Mehr</h2>
      <ul class="ergebnisse">${mehr}</ul>`;
  }
  return `
    ${neu ? ersteSchritte(gelesen, aufbau) : ''}
    ${zeichneTests(stand)}

    <h2 class="abschnitt">Deine Kernwerte</h2>
    ${termine.length === 0 ? `<p class="leise">Diese sechs Werte tragen deine Studie. Nach ${MINDESTENS} gewerteten Terminen steht jeweils dein Startwert.</p>` : ''}
    ${zeichneKernwerte(stand)}

    <h2 class="abschnitt">Vorhersagen</h2>
    <ul class="ergebnisse">${zeile('#/vorhersage', 'Deine Vorhersagen', beschreibeVorhersagen(stand), 'Ansehen')}</ul>

    <h2 class="abschnitt">Ruhepuls</h2>
    <div id="ruhepuls"></div>
    <a class="knopf knopf-ruhig" href="#/koerper">Zu „Körper und Messwerte“</a>

    <h2 class="abschnitt">Deine Termine</h2>
    ${zeichneTermine(termine)}

    <h2 class="abschnitt">Mehr</h2>
    <ul class="ergebnisse">${mehr}</ul>`;
}
