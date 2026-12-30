// Startbildschirm: Streak, Woche, nächstes Training und der Plus-Knopf für Bonus, Krankheit und Urlaub (Konzept, Kapitel 9.2).
import { mitZyklus } from '../bezeichnung.js';
import { gehWeiter, verlaengere } from '../blockfragen.js';
import { berechneBildstand } from '../bildstand.js';
import { bild } from '../design.js';
import { schliesseDialog } from '../dialoge.js';
import { gesamtDauer } from '../einheit.js';
import { meldeGesund, schliesseEintragMeldung } from '../eintraege.js';
import { entwuerfe } from '../entwurf.js';
import { alsDatum, alsMinuten, alsTag, sicher } from '../format.js';
import { blendeAus, FUND_GEAENDERT, offenerFund, schliesseFund } from '../funddaten.js';
import { zeigeHauptbild } from '../hauptbild.js';
import { laufendesTraining } from '../laufend.js';
import { schliesseMeldung, zeigeMeldung } from '../meldung.js';
import { methoden } from '../methoden.js';
import { beiNeuemTag } from '../neuertag.js';
import { ladeProgramm } from '../programm.js';
import { alle } from '../speicher.js';
import { letzterPausentag } from '../streak.js';
import { ladeStudie } from '../studiendaten.js';
import { beschreibeFaelliges } from '../studientexte.js';
import { nenneTerminImSatz } from '../testkatalog.js';
import { laufenderTermin } from '../testlaufend.js';
import { ordneTests } from '../testregeln.js';
import { aktuelleNummer, istFertig } from '../training.js';
import { waehleImportDatei } from '../uebertragung.js';
import { ladeWochen } from '../wochen.js';
import { zeichneStand } from '../wochenanzeige.js';
import { offeneKrankheit } from '../zeitraum.js';
import { schliesseZyklusAb } from '../zyklusfragen.js';

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <h1>Training</h1>
      <a class="kopf-knopf" href="#/einstellungen" aria-label="Einstellungen">${bild('symbolEinstellungen')}</a>
    </header>
    <div class="hauptbild" role="img"></div>
    <section id="stand"></section>
    <section id="fund"></section>
    <section id="faellig"></section>
    <section id="naechstes"></section>`;
  const hauptbild = ort.querySelector('.hauptbild');
  const stand = ort.querySelector('#stand');
  const fund = ort.querySelector('#fund');
  const faellig = ort.querySelector('#faellig');
  const bereich = ort.querySelector('#naechstes');

  const zeichneFund = () => zeigeFund(fund).catch(() => { fund.innerHTML = ''; });
  const zeichne = () => {
    zeigeStand(hauptbild, stand, zeichne).catch((fehler) => {
      stand.textContent = `Dein Streak lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
    });
    zeichneFund();
    // Ohne die Karte bleibt der Startbildschirm vollständig, deshalb steht hier keine Fehlermeldung.
    zeigeFaelliges(faellig).catch(() => { faellig.innerHTML = ''; });
    zeigeNaechstes(bereich, zeichne).catch((fehler) => {
      bereich.textContent = `Dein nächstes Training lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
    });
  };
  zeichne();
  const raeumeTagAuf = beiNeuemTag(zeichne);
  window.addEventListener(FUND_GEAENDERT, zeichneFund);

  return () => {
    raeumeTagAuf();
    window.removeEventListener(FUND_GEAENDERT, zeichneFund);
    schliesseDialog();
    schliesseEintragMeldung();
    schliesseMeldung('block');
    schliesseMeldung('training-ende'); // Sie würde in der Vorschau den Knopf „Los“ verdecken.
  };
}

const PLUS = () =>
  `<a class="knopf plus-knopf" href="#/eintragen" aria-label="Bonus, Krankheit oder Urlaub eintragen">${bild('symbolPlus')}</a>`;
const ANDERES = () => `
  <div class="knopf-paar">
    <a class="knopf knopf-ruhig" href="#/anderes">Anderes Training</a>
    ${PLUS()}
  </div>`;

async function zeigeStand(hauptbild, bereich, zeichneNeu) {
  const [programm, wochen] = await Promise.all([ladeProgramm(), ladeWochen()]);
  zeigeHauptbild(hauptbild, berechneBildstand(programm, wochen));
  bereich.hidden = programm.lage === 'ohne-plan';
  bereich.innerHTML = zeichneStand(wochen);
  bereich.querySelector('[data-aktion="gesund"]')?.addEventListener('click', () =>
    meldeGesund(offeneKrankheit(wochen.zeitraeume), wochen, zeichneNeu));
}

// Der Fun Fact nach einem Training, einem anderen Ereignis oder zum Jahreswechsel (Auftrag, Anhang 3).
// Höchstens einer und nie, während ein Training läuft
const zeichneFundlink = ({ fakt, stufe }) => (fakt === 'F57' ? `<a class="fund-aus" href="#/rueckblick/${stufe}">Zum Rückblick</a>` : '');
async function zeigeFund(bereich) {
  const fund = await laufendesTraining() ? undefined : await offenerFund();
  bereich.innerHTML = fund ? `
    <div class="fund">
      <div><p class="leise">Fun Fact</p><p>${sicher(fund.satz)}</p></div>
      <button class="meldung-zu" type="button" data-aktion="zu" aria-label="Fun Fact schließen">${bild('symbolSchliessen')}</button>
      ${zeichneFundlink(fund)}
      <button class="fund-aus" type="button" data-aktion="aus">So etwas nicht mehr zeigen</button>
    </div>` : '';
  const beiTipp = (aktion, tue) => bereich.querySelector(`[data-aktion="${aktion}"]`)?.addEventListener('click', async () => {
    bereich.innerHTML = '';
    await tue();
  });
  beiTipp('zu', schliesseFund);
  beiTipp('aus', async () => {
    await blendeAus(fund.fakt);
    zeigeMeldung({ id: 'training-ende', text: 'Kommt nicht mehr als Karte. Ändern kannst du das unter „Statistik“, „Fun Facts“.' });
  });
}

// Kleine Karte, wenn ein Test dran ist oder gerade läuft
async function zeigeFaelliges(bereich) {
  const [training, termin] = await Promise.all([laufendesTraining(), laufenderTermin()]);
  const { faellig, heute } = training || termin ? {} : await ladeStudie();
  const karte = termin && !training ? { titel: `Dein ${nenneTerminImSatz(termin.art)} läuft`, text: 'Weiter testen', ziel: '#/testlauf' }
    : faellig && beschreibeFaelliges(faellig, heute);
  bereich.innerHTML = karte ? `
    <ul class="ergebnisse"><li><a href="${karte.ziel}">
      <span class="karte-uebungen"><span>${sicher(karte.titel)}</span><small class="leise">${sicher(karte.text)}</small></span>
      <span class="karte-dauer"><small>Ansehen</small></span>
    </a></li></ul>` : '';
}

const beschreibeBlock = ({ zyklus, nummer, plaetze, offen }) =>
  mitZyklus(`Block ${sicher(nummer)}: ${plaetze.length - offen.length} von ${plaetze.length} Einheiten geschafft`, zyklus);

// Zwischen zwei Zyklen: Was ist geschafft, und wie lange schützt die Zykluspause den Streak (Kapitel 3.4)?
function beschreibePause({ zyklen, zyklus }) {
  const bis = letzterPausentag(zyklen.at(-2).abschluss.ende);
  const geschuetzt = bis >= alsTag(Date.now()) ? ` Dein Streak ist bis ${alsDatum(bis)} geschützt.` : '';
  return `<p class="start-angaben">Zyklus ${zyklus - 1} ist geschafft.${geschuetzt}</p>`;
}

// Vor der ersten Einheit eines Zyklus erinnert der Startbildschirm an den Test, danach steht er nur noch in der Statistik.
function zeichneTestHinweis({ zyklus, zyklen }, { aufgaben, tests }) {
  const angefangen = zyklen.at(-1).bloecke.some(({ plaetze }) => plaetze.some(({ training }) => training));
  if (angefangen || aufgaben.length === 0 || tests.some(({ vorZyklus }) => vorZyklus === zyklus)) return '';
  return `<a class="knopf knopf-ruhig" href="#/testeintrag/${zyklus}">${zyklus === 1 ? 'Starttest' : 'Abschlusstest'} eintragen</a>`;
}

async function zeigeNaechstes(bereich, zeichneNeu) {
  const laufendes = await laufendesTraining();
  if (laufendes) {
    const { gruppen, methode, teiler } = laufendes;
    const fertig = istFertig(laufendes);
    const lage = fertig ? 'Alle Übungen fertig, noch nicht gespeichert' : `Übung ${aktuelleNummer(laufendes) + 1} von ${gruppen.length}`;
    bereich.innerHTML = `
      <p class="leise start-titel">Dein ${teiler ? 'Schnelltest' : 'Training'} läuft</p>
      <h2>${methoden[methode].name}</h2>
      <p class="start-angaben">${lage}</p>
      <a class="knopf" href="#/training">${fertig ? 'Zur Zusammenfassung' : 'Weiter trainieren'}</a>
      ${PLUS()}`;
    return;
  }

  const [programm, eintraege] = await Promise.all([ladeProgramm(), alle('tests')]);
  const { lage, aktuell, folgender, naechster, begonnen, zyklus } = programm;
  const geordnet = ordneTests(eintraege);
  if (lage === 'ohne-plan') {
    bereich.innerHTML = `
      <p>Auf diesem Gerät ist noch kein Plan. Importiere die Plan-Datei oder einen Export von deinem anderen Gerät.</p>
      <button class="knopf" type="button">Importieren</button>`;
    bereich.querySelector('button').addEventListener('click', waehleImportDatei);
    return;
  }

  if (lage === 'laeuft') {
    const { einheit, schluessel, runde } = naechster;
    const entwurf = await entwuerfe.lies(schluessel);
    const dauer = alsMinuten(gesamtDauer(entwurf?.gruppen ?? einheit.gruppen));
    bereich.innerHTML = `
      ${begonnen ? '' : beschreibePause(programm)}
      <p class="leise start-titel">${begonnen ? `Nächstes Training${runde > 1 ? ', Zusatz-Einheit' : ''}` : `Damit beginnt Zyklus ${zyklus}`}</p>
      <h2>Block ${sicher(einheit.block)} · ${sicher(einheit.bereich)}</h2>
      <p class="start-angaben">
        ${methoden[einheit.methode].name}, ${dauer}${entwurf ? ', von dir angepasst' : ''}<br>
        <span class="leise">${beschreibeBlock(aktuell)}</span>
      </p>
      <a class="knopf" href="#/vorschau/${sicher(schluessel)}">Training starten</a>
      ${zeichneTestHinweis(programm, geordnet)}
      ${ANDERES()}`;
    return;
  }

  // Blockende (Kapitel 9.5). Die Frage steht hier, bis sie beantwortet ist, auch nach einem Neustart.
  // Nach dem letzten Block schließt der Abschlusstest den Zyklus ab, oder der Nutzer tut es ohne Test.
  const mitFrage = lage === 'blockende';
  const abschlusstest = geordnet.tests.find(({ vorZyklus }) => vorZyklus === zyklus + 1);
  bereich.innerHTML = `
    <p class="leise start-titel">${mitZyklus(mitFrage ? `Block ${sicher(aktuell.nummer)} geschafft` : 'Programm geschafft', zyklus)}</p>
    <h2>${mitFrage ? 'Weiter oder verlängern?' : 'Du hast alle vier Blöcke hinter dir!'}</h2>
    <p class="start-angaben">${mitFrage
      ? `Alle ${aktuell.plaetze.length} Einheiten von „${sicher(aktuell.name)}“ sind erledigt.`
      : `${abschlusstest ? 'Dein Abschlusstest ist eingetragen.' : 'Jetzt fehlt nur noch der Abschlusstest.'} Nach dem Abschluss ist dein Streak bis zu 14 Tage geschützt.`}</p>
    ${mitFrage ? `<button class="knopf" type="button" data-aktion="weiter">Weiter mit Block ${sicher(folgender.nummer)}: ${sicher(folgender.name)}</button>` : ''}
    ${mitFrage || abschlusstest ? '' : `<a class="knopf" href="#/testeintrag/${zyklus + 1}">Abschlusstest eintragen</a>`}
    ${mitFrage ? '' : `<button class="knopf ${abschlusstest ? '' : 'knopf-ruhig'}" type="button" data-aktion="abschliessen">${abschlusstest ? 'Zyklus abschließen' : 'Ohne Test abschließen'}</button>`}
    ${aktuell ? `<button class="knopf knopf-ruhig" type="button" data-aktion="verlaengern">Block ${sicher(aktuell.nummer)} verlängern</button>` : ''}
    ${ANDERES()}`;
  const beiTipp = (aktion, tue) => bereich.querySelector(`[data-aktion="${aktion}"]`)?.addEventListener('click', async () => {
    schliesseMeldung('training-ende');
    if (await tue()) zeichneNeu();
  });
  beiTipp('weiter', () => gehWeiter(aktuell));
  beiTipp('verlaengern', () => verlaengere(aktuell));
  beiTipp('abschliessen', () => schliesseZyklusAb(programm.zyklen.at(-1), abschlusstest));
}
