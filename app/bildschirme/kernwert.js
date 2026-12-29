// Vergleich eines Kernwerts mit dem eigenen Start (Auftrag, Schritt A4, und Anhang 2, S39, S40, S42 und S43).
// Adresse: „#/kernwert/liegestuetze“. Gerechnet wird in kernwerte.js, Rohwerte stehen immer sichtbar da.
import { bild } from '../design.js';
import { alsKurzdatum, sicher } from '../format.js';
import { ladeKatalog } from '../katalog.js';
import { beurteile, hauptreihe, kernreihen, pulserholung, seitenhinweis, unterschiedAb, unterschiedDerSeiten } from '../kernwerte.js';
import { baueKurve } from '../kurvenbild.js';
import { ladeHistorie } from '../laufend.js';
import { methoden } from '../methoden.js';
import { bereichAus, MINDESTENS } from '../messrauschen.js';
import { passendeReihe, standVerlauf } from '../reihen.js';
import { beschreibeKernwertlage } from '../studientexte.js';
import { KERNWERTE, MESSARTEN, nenneTermin, nenneTestMitStufe, TESTS } from '../testkatalog.js';
import { ladeTermine, laufenderTermin } from '../testlaufend.js';
import { beschreibeKurz } from '../testwertung.js';

const GEWERTET_GUT = 5;
const PULSERHOLUNG_AB = 2;
const NEBEN_TRAINING_AB = 3;

export function zeige(ort, name) {
  if (!KERNWERTE.includes(name)) {
    location.replace('#/studie');
    return undefined;
  }
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/studie" aria-label="Zurück zur Studie">${bild('symbolZurueck')}</a>
      <h1>${sicher(TESTS[name].name)}</h1>
    </header>
    <div id="kernwert"></div>`;
  const bereich = ort.querySelector('#kernwert');
  let raeumeAuf = () => {};

  Promise.all([laufenderTermin(), ladeTermine(), ladeHistorie(), ladeKatalog()]).then(([laufender, gespeichert, historie, katalog]) => {
    if (!bereich.isConnected) return;
    if (laufender) location.replace('#/studie'); // Während eines Tests bleiben alte Werte verborgen.
    else raeumeAuf = zeichne(bereich, name, { ...gespeichert, historie, katalog });
  }).catch((fehler) => {
    bereich.textContent = `Der Vergleich lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  return () => raeumeAuf();
}

const zeitVon = ({ beginn }) => Date.parse(beginn);
const alsWerte = (punkte) => punkte.map((punkt) => ({ zeit: zeitVon(punkt), datum: punkt.datum, wert: punkt.wert, leise: punkt.gewertet === false }));
const nenneReihe = ({ test, stufe, messart }) => [nenneTestMitStufe(test, stufe), messart && `Puls: ${MESSARTEN[messart]}`].filter(Boolean).join(', ');
const EINHEITEN = { wiederholungen: 'Wiederholungen', sekunden: 'Haltezeit', cm: 'Abstand' };
const nenneGroesse = (name) => `${EINHEITEN[TESTS[name].einheit] ?? 'Puls nach 60 Sekunden'}${TESTS[name].seiten ? ', schwächere Seite' : ''}`;

const mehrzahl = (zahl, eins, viele) => `${zahl} ${zahl === 1 ? eins : viele}`;
const angabe = (name, wert) => `<div><dt>${name}</dt><dd>${wert}</dd></div>`;

function zeichneVergleich(name, beurteilung) {
  const { startwerte, startmittel, besserAb, eigene, grob } = beurteilung;
  const kurz = (wert) => sicher(beschreibeKurz(name, wert));
  if (startwerte === 0) return '';
  const { von, bis } = bereichAus(name, beurteilung);
  const genauigkeit = !eigene
    ? `Bis ${MINDESTENS} gewertete Termine da sind, gilt eine geschätzte Schwelle. Danach rechnet die App mit deinem eigenen Schwanken.`
    : grob ? `Deine Schwelle ist noch grob. Ab ${GEWERTET_GUT} gewerteten Terminen ist sie verlässlich.` : 'Das Band zeigt, wie stark deine Werte von allein schwanken.';
  return `
    <dl class="lage">
      ${angabe(startwerte >= MINDESTENS ? 'Dein Startwert' : 'Startwert bisher', kurz(startmittel))}
      ${angabe('Üblicher Bereich', `${kurz(von)} bis ${kurz(bis)}`)}
      ${angabe('Fortschritt', `${kurz(besserAb)} oder ${TESTS[name].wenigerIstBesser ? 'weniger' : 'mehr'}`)}
    </dl>
    <p class="leise">${genauigkeit}</p>`;
}

function zeichneRauschen(name, { s, start, zwischen, eigene, startwerte, nachtests }) {
  const { einheit } = TESTS[name];
  const mitZeichen = (wert) => sicher(beschreibeKurz(name, wert));
  const fehlen = MINDESTENS - startwerte;
  return `
    <h2 class="abschnitt">Dein Messrauschen</h2>
    <p>So stark schwanken deine Werte, ohne dass sich etwas verändert hat.</p>
    <dl class="lage">
      ${eigene ? angabe('Übliche Schwankung', `±\u00a0${mitZeichen(s)}`) : ''}
      ${angabe('Schwelle gegen deinen Startwert', mitZeichen(start))}
      ${angabe('Schwelle zwischen zwei Tests', `ab ${mitZeichen(unterschiedAb(name, zwischen))}`)}
    </dl>
    <p class="leise">${eigene ? `Berechnet aus ${startwerte} gewerteten Terminen${nachtests > 0 ? ` und ${mehrzahl(nachtests, 'Nachtest', 'Nachtests')}` : ''}${einheit === 'cm' ? '' : '. Verglichen wird in ganzen Zahlen'}.`
      : `Beides ist noch geschätzt. ${fehlen === 1 ? 'Es fehlt' : 'Es fehlen'} ${fehlen} ${fehlen === 1 ? 'gewerteter Termin' : 'gewertete Termine'} bis zu deinen eigenen Zahlen.`}</p>`;
}

function zeichneSeiten(name, beurteilung) {
  if (!TESTS[name].seiten) return '';
  const { punkte } = beurteilung;
  const { links, rechts } = punkte.at(-1).seiten;
  const unterschied = Math.round(Math.abs(unterschiedDerSeiten({ links, rechts })));
  const hinweis = seitenhinweis(beurteilung);
  const kurz = (wert) => sicher(beschreibeKurz(name, wert));
  return `
    <h2 class="abschnitt">Links und rechts</h2>
    <dl class="lage">${angabe('Links, zuletzt', kurz(links))}${angabe('Rechts, zuletzt', kurz(rechts))}${angabe('Unterschied', `${unterschied}\u00a0%`)}</dl>
    ${hinweis ? `<p class="hinweis">An den letzten drei Terminen lag ${hinweis.seite} jedes Mal deutlich vorn, zuletzt um ${hinweis.prozent}\u00a0%. Gib der anderen Seite im Training etwas mehr Aufmerksamkeit.</p>`
      : '<p class="leise">Für deinen Vergleich zählt die schwächere Seite. Ein Hinweis erscheint erst, wenn dieselbe Seite dreimal nacheinander deutlich vorn liegt.</p>'}`;
}

// Jeder Rohwert mit seinem Abstand zum Startwert (S39)
function zeichneTermine(name, { punkte, startmittel }) {
  const abstand = (wert) => {
    const unterschied = Math.round((wert - startmittel) * 10) / 10;
    return `${unterschied > 0 ? '+' : unterschied < 0 ? '−' : '±'}${beschreibeKurz(name, Math.abs(unterschied))}`;
  };
  return `
    <h2 class="abschnitt">Alle Termine</h2>
    <ul class="ergebnisse">${punkte.toReversed().map(({ terminId, art, datum, wert, seiten, nummer, gewertet }) => `
      <li><a href="#/testtermin/${encodeURIComponent(terminId)}">
        <span class="karte-uebungen"><span>${sicher(beschreibeKurz(name, wert))}${seiten ? ` <small class="leise">links ${sicher(beschreibeKurz(name, seiten.links))}, rechts ${sicher(beschreibeKurz(name, seiten.rechts))}</small>` : ''}</span>
          <small class="leise">${sicher(`${alsKurzdatum(datum)}, ${nummer ? `Startphase, Termin ${nummer}` : nenneTermin(art)}${gewertet === false ? ', Übung' : ''}`)}</small></span>
        ${startmittel === undefined || gewertet === false ? '' : `<span class="karte-dauer"><small>${sicher(abstand(wert))} zum Start</small></span>`}
      </a></li>`).join('')}</ul>`;
}

const ENTDECKUNG = '<p class="leise">Entdeckung, kann Zufall sein.</p>';

// Antwort: { html, kurven: [[platz, Angaben für baueKurve()]] }
function pulserholungsteil(termine, versuche) {
  const reihen = pulserholung(termine, versuche);
  const genug = reihen.filter(({ punkte }) => punkte.length >= PULSERHOLUNG_AB);
  const meiste = Math.max(0, ...reihen.map(({ punkte }) => punkte.length));
  return {
    html: `
      <h2 class="abschnitt">Pulserholung</h2>
      <p>So viele Schläge pro Minute fällt dein Puls in der ersten Minute nach dem Stufentest.</p>
      ${genug.length === 0 ? `<p class="leer">Noch ${mehrzahl(PULSERHOLUNG_AB - meiste, 'Stufentest', 'Stufentests')} mit beiden Pulswerten bis zur Kurve.</p>` : `${genug.map((_, stelle) => `<div data-kurve="erholung-${stelle}"></div>`).join('')}${ENTDECKUNG}`}`,
    kurven: genug.map(({ messart, punkte }, stelle) => [`erholung-${stelle}`, {
      name: `Abfall in 60 Sekunden, ${MESSARTEN[messart]}`, werte: alsWerte(punkte), schritt: 1, beschreibe: (wert) => wert.toLocaleString('de-DE'),
    }]),
  };
}

// Trainingsstand und Testwert stehen übereinander, jeder mit eigener Skala und demselben Zeitraum. Umgerechnet wird nichts.
function trainingsteil(name, punkte, { historie, katalog }) {
  if (!katalog.alleUebungen.some(({ kernwert }) => kernwert === name)) return { html: '', kurven: [] };
  const reihe = passendeReihe(historie, katalog, name);
  const kopf = '<h2 class="abschnitt">Training neben Test</h2>';
  if (punkte.length < NEBEN_TRAINING_AB || !reihe) {
    const fehlt = [
      punkte.length < NEBEN_TRAINING_AB && `noch ${mehrzahl(NEBEN_TRAINING_AB - punkte.length, 'Test', 'Tests')}`,
      !reihe && 'drei Trainings mit derselben passenden Übung und Methode',
    ].filter(Boolean).join(' und ');
    return { html: `${kopf}<p class="leer">Hier siehst du später, ob Training und Test zusammen steigen. Dafür ${punkte.length < NEBEN_TRAINING_AB && NEBEN_TRAINING_AB - punkte.length === 1 && reihe ? 'fehlt' : 'fehlen'} ${fehlt}.</p>`, kurven: [] };
  }
  const stand = standVerlauf(reihe.punkte);
  const zeiten = [...stand, ...punkte].map(zeitVon);
  const zeitraum = { von: Math.min(...zeiten), bis: Math.max(...zeiten) };
  return {
    html: `${kopf}<p>Oben der Stand im Training, unten der Test, beide über denselben Zeitraum.</p>
      <div data-kurve="training"></div><div data-kurve="test"></div>
      <p class="leise">Der Stand ist der Median deiner letzten 5 Trainings mit „${sicher(katalog.nameVon(reihe.varianteId))}“.</p>${ENTDECKUNG}`,
    kurven: [
      ['training', { name: `Training, ${methoden[reihe.methode].name}`, werte: alsWerte(stand), schritt: reihe.methode === 'stufenintervall' ? 0.5 : 1, zeitraum, beschreibe: (wert) => (Math.round(wert * 10) / 10).toLocaleString('de-DE') }],
      ['test', { name: `Test, ${nenneGroesse(name)}`, werte: alsWerte(punkte), schritt: schrittVon(name), zeitraum, beschreibe: (wert) => beschreibeKurz(name, wert) }],
    ],
  };
}

const schrittVon = (name) => (TESTS[name].einheit === 'cm' ? 0.5 : 1);

// Antwort: Funktion zum Aufräumen
function zeichne(bereich, name, { termine, versuche, aufbauten, historie, katalog }) {
  const reihen = kernreihen(name, termine, versuche);
  const haupt = hauptreihe(reihen);
  const beschreibe = (wert) => beschreibeKurz(name, wert);
  const kurveVon = (reihe, mehr) => ({ name: nenneGroesse(name), werte: alsWerte(reihe.punkte), schritt: schrittVon(name), beschreibe, ...mehr });
  const beurteilung = haupt && beurteile(haupt, aufbauten);
  const erholung = name === 'stufentest' ? pulserholungsteil(termine, versuche) : { html: '', kurven: [] };
  const training = trainingsteil(name, haupt?.punkte ?? [], { historie, katalog });
  // Andere Stufen oder Messarten und der Kurztest haben eigene Linien, weil nie umgerechnet wird.
  const andere = [
    ...reihen.filter((reihe) => reihe !== haupt).map((reihe) => ({ titel: nenneReihe(reihe), reihe })),
    ...kernreihen(name, termine, versuche, 'kurztest').map((reihe) => ({ titel: `Kurztest: ${nenneReihe(reihe)}`, reihe })),
  ];

  // Den Namen des Tests nennt schon die Überschrift.
  const zusatz = haupt && [haupt.stufe > 1 && TESTS[name].schwerer.name, haupt.messart && `Puls: ${MESSARTEN[haupt.messart]}`].filter(Boolean).join(', ');

  bereich.innerHTML = `
    ${haupt ? `
      ${zusatz ? `<p class="leise vorschau-angaben">${sicher(zusatz)}</p>` : ''}
      <h2 class="kernaussage">${sicher(beschreibeKernwertlage(beurteilung))}</h2>
      <div data-kurve="haupt"></div>
      ${zeichneVergleich(name, beurteilung)}
      ${beurteilung.andererAufbau ? '<p class="hinweis">Dein Testaufbau hat sich seit der Startphase geändert. Ein Teil des Unterschieds kann daran liegen.</p>' : ''}
      ${zeichneSeiten(name, beurteilung)}
      ${zeichneRauschen(name, beurteilung)}
      ${zeichneTermine(name, beurteilung)}`
    : `<p class="leer">Noch kein Wert. Nach ${MINDESTENS} gewerteten Terminen der Startphase stehen hier dein Startwert und deine Schwelle.</p>
      <a class="knopf knopf-ruhig" href="#/studie">Zur Studie</a>`}
    ${erholung.html}
    ${training.html}
    ${andere.length === 0 ? '' : `
      <h2 class="abschnitt">Eigene Linien</h2>
      <p class="leise">Andere Stufen, andere Messarten und der Kurztest werden nicht mit deinem Startwert vermischt.</p>
      ${andere.map(({ titel, reihe }, stelle) => `
        <details class="woche"><summary>${sicher(titel)} <small class="leise">${reihe.punkte.length}×</small></summary><div data-kurve="andere-${stelle}"></div></details>`).join('')}`}`;

  const kurven = [
    ...(haupt ? [['haupt', kurveVon(haupt, { band: beurteilung.band, mitte: beurteilung.startmittel })]] : []),
    ...erholung.kurven, ...training.kurven,
    ...andere.map(({ reihe }, stelle) => [`andere-${stelle}`, kurveVon(reihe)]),
  ];
  const abbauen = kurven.map(([platz, angaben]) => baueKurve(bereich.querySelector(`[data-kurve="${platz}"]`), angaben));
  return () => abbauen.forEach((baueAb) => baueAb());
}
