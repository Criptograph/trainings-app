// Startbildschirm (Konzept, Kapitel 9.2): Das Bild füllt den ganzen Bildschirm. Oben im Himmel steht, was als Nächstes kommt,
// unten stehen Streak, Woche und die Knöpfe. Hinter dem Plus liegen „Anderes Training“, Bonus, Krankheit und Urlaub.
import { mitZyklus } from '../bezeichnung.js';
import { feiereBlock } from '../blockfeier.js';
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
import { beschreibeFaelliges, beschreibeStartphase } from '../studientexte.js';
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
    <div class="hauptbild" role="img"></div>
    <header class="kopf start-kopf">
      <div id="titel"></div>
      <a class="kopf-knopf" href="#/einstellungen" aria-label="Einstellungen">${bild('symbolEinstellungen')}</a>
    </header>
    <div class="start-unten">
      <section id="fund"></section>
      <section id="faellig"></section>
      <section id="stand"></section>
      <section id="naechstes"></section>
    </div>`;
  const hauptbild = ort.querySelector('.hauptbild');
  const stand = ort.querySelector('#stand');
  const fund = ort.querySelector('#fund');
  const faellig = ort.querySelector('#faellig');
  const orte = { titel: ort.querySelector('#titel'), knoepfe: ort.querySelector('#naechstes') };

  const zeichneFund = () => zeigeFund(fund).catch(() => { fund.innerHTML = ''; });
  const zeichne = () => {
    zeigeStand(hauptbild, stand, zeichne).catch((fehler) => {
      stand.textContent = `Dein Streak lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
    });
    zeichneFund();
    // Ohne die Karte bleibt der Startbildschirm vollständig, deshalb steht hier keine Fehlermeldung.
    zeigeFaelliges(faellig).catch(() => { faellig.innerHTML = ''; });
    zeigeNaechstes(orte, zeichne).catch((fehler) => {
      orte.knoepfe.textContent = `Dein nächstes Training lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
    });
  };
  // Nach einem Block kommt zuerst das Feuerwerk, danach wächst das Bild. Ohne Feuerwerk geht es genauso weiter.
  let verlassen = false;
  feiereBlock().catch(() => undefined).then(() => {
    if (!verlassen) zeichne();
  });
  const raeumeTagAuf = beiNeuemTag(zeichne);
  window.addEventListener(FUND_GEAENDERT, zeichneFund);

  return () => {
    verlassen = true;
    raeumeTagAuf();
    window.removeEventListener(FUND_GEAENDERT, zeichneFund);
    schliesseDialog();
    schliesseEintragMeldung();
    schliesseMeldung('block');
    schliesseMeldung('training-ende'); // Sie würde in der Vorschau den Knopf „Los“ verdecken.
  };
}

// Der wichtigste Knopf steht immer an derselben Stelle: ganz unten, daneben das Plus.
const mitPlus = (knopf) => `
  <div class="knopf-paar">
    ${knopf}
    <a class="knopf knopf-ruhig plus-knopf" href="#/eintragen" aria-label="Anderes Training, Bonus, Krankheit oder Urlaub">${bild('symbolPlus')}</a>
  </div>`;

const zeichneTitel = (titel, ...zeilen) => `<h1>${titel}</h1>${zeilen.filter(Boolean).map((zeile) => `<p>${zeile}</p>`).join('')}`;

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
// Zu sehen ist eine Zeile. Ein Tipp darauf zeigt den ganzen Satz und die Knöpfe dazu.
const zeichneFundlink = ({ fakt, stufe }) => (fakt === 'F57' ? `<a href="#/rueckblick/${stufe}">Zum Rückblick</a>` : '');
async function zeigeFund(bereich) {
  const fund = await laufendesTraining() ? undefined : await offenerFund();
  bereich.innerHTML = fund ? `
    <details class="fund">
      <summary><span class="fund-satz"><span class="leise">Fun Fact:</span> ${sicher(fund.satz)}</span>${bild('symbolZurueck')}</summary>
      <div class="fund-knoepfe">
        ${zeichneFundlink(fund)}
        <button type="button" data-aktion="zu">Schließen</button>
        <button type="button" data-aktion="aus">So etwas nicht mehr zeigen</button>
      </div>
    </details>` : '';
  const beiTipp = (aktion, tue) => bereich.querySelector(`[data-aktion="${aktion}"]`)?.addEventListener('click', async () => {
    bereich.innerHTML = '';
    await tue();
  });
  beiTipp('zu', schliesseFund);
  beiTipp('aus', async () => {
    await blendeAus(fund.fakt);
    zeigeMeldung({ id: 'training-ende', text: 'Kommt nicht mehr auf den Startbildschirm. Ändern kannst du das unter „Statistik“, „Fun Facts“.' });
  });
}

// Kleine Karte, wenn ein Test dran ist oder gerade läuft. In der Startphase führt schon der große Knopf dorthin.
async function zeigeFaelliges(bereich) {
  const [training, termin] = await Promise.all([laufendesTraining(), laufenderTermin()]);
  const stand = training ? {} : await ladeStudie();
  const { faellig, heute } = stand;
  const karte = beschreibeStartphase(stand, termin) ? undefined
    : termin && !training ? { titel: `Dein ${nenneTerminImSatz(termin.art)} läuft`, text: 'Weiter testen', ziel: '#/testlauf' }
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
  return `Zyklus ${zyklus - 1} ist geschafft.${bis >= alsTag(Date.now()) ? ` Dein Streak ist bis ${alsDatum(bis)} geschützt.` : ''}`;
}

// Vor der ersten Einheit eines Zyklus erinnert der Startbildschirm an den Test, danach steht er nur noch in der Statistik.
function zeichneTestHinweis({ zyklus, zyklen }, { aufgaben, tests }) {
  const angefangen = zyklen.at(-1).bloecke.some(({ plaetze }) => plaetze.some(({ training }) => training));
  if (angefangen || aufgaben.length === 0 || tests.some(({ vorZyklus }) => vorZyklus === zyklus)) return '';
  return `<a class="knopf knopf-ruhig" href="#/testeintrag/${zyklus}">${zyklus === 1 ? 'Starttest' : 'Abschlusstest'} eintragen</a>`;
}

async function zeigeNaechstes({ titel, knoepfe }, zeichneNeu) {
  const laufendes = await laufendesTraining();
  if (laufendes) {
    const { gruppen, methode, teiler } = laufendes;
    const fertig = istFertig(laufendes);
    titel.innerHTML = zeichneTitel(methoden[methode].name, `Dein ${teiler ? 'Schnelltest' : 'Training'} läuft`,
      fertig ? 'Alle Übungen fertig, noch nicht gespeichert' : `Übung ${aktuelleNummer(laufendes) + 1} von ${gruppen.length}`);
    knoepfe.innerHTML = mitPlus(`<a class="knopf" href="#/training">${fertig ? 'Zur Zusammenfassung' : 'Weiter trainieren'}</a>`);
    return;
  }

  const [programm, eintraege] = await Promise.all([ladeProgramm(), alle('tests')]);
  const { lage, aktuell, folgender, naechster, begonnen, zyklus } = programm;
  const geordnet = ordneTests(eintraege);
  if (lage === 'ohne-plan') {
    titel.innerHTML = zeichneTitel('Training');
    knoepfe.innerHTML = `
      <p>Auf diesem Gerät ist noch kein Plan. Importiere die Plan-Datei oder einen Export von deinem anderen Gerät.</p>
      <button class="knopf" type="button">Importieren</button>`;
    knoepfe.querySelector('button').addEventListener('click', waehleImportDatei);
    return;
  }

  // Bis die Startphase fertig ist, führt der große Knopf dorthin. Ein Training beginnt dann über das Plus.
  const startphase = lage === 'laeuft' && beschreibeStartphase(await ladeStudie(), await laufenderTermin());
  if (startphase) {
    titel.innerHTML = zeichneTitel(startphase.titel, ...startphase.zeilen.map(sicher));
    knoepfe.innerHTML = mitPlus(`<a class="knopf" href="${startphase.ziel}">${startphase.knopf}</a>`);
    return;
  }

  if (lage === 'laeuft') {
    const { einheit, schluessel, runde } = naechster;
    const entwurf = await entwuerfe.lies(schluessel);
    const angaben = [
      methoden[einheit.methode].name, alsMinuten(gesamtDauer(entwurf?.gruppen ?? einheit.gruppen)),
      begonnen && runde > 1 && 'Zusatz-Einheit', entwurf && 'von dir angepasst',
    ];
    titel.innerHTML = zeichneTitel(sicher(einheit.bereich), angaben.filter(Boolean).join(', '), beschreibeBlock(aktuell),
      !begonnen && `Damit beginnt Zyklus ${zyklus}. ${beschreibePause(programm)}`);
    knoepfe.innerHTML = zeichneTestHinweis(programm, geordnet)
      + mitPlus(`<a class="knopf" href="#/vorschau/${sicher(schluessel)}">Training starten</a>`);
    return;
  }

  // Blockende (Kapitel 9.5). Die Frage steht hier, bis sie beantwortet ist, auch nach einem Neustart.
  // Nach dem letzten Block schließt der Abschlusstest den Zyklus ab, oder der Nutzer tut es ohne Test.
  const mitFrage = lage === 'blockende';
  const abschlusstest = geordnet.tests.find(({ vorZyklus }) => vorZyklus === zyklus + 1);
  titel.innerHTML = zeichneTitel(
    mitZyklus(mitFrage ? `Block ${sicher(aktuell.nummer)} geschafft` : 'Programm geschafft', zyklus),
    mitFrage ? `„${sicher(aktuell.name)}“: alle ${aktuell.plaetze.length} Einheiten erledigt`
      : 'Du hast alle vier Blöcke hinter dir!',
    mitFrage ? `Als Nächstes: Block ${sicher(folgender.nummer)}, ${sicher(folgender.name)}`
      : abschlusstest ? 'Dein Abschlusstest ist eingetragen.' : 'Jetzt fehlt nur noch der Abschlusstest.',
  );
  const abschliessen = (ruhig) =>
    `<button class="knopf ${ruhig ? 'knopf-ruhig' : ''}" type="button" data-aktion="abschliessen">${ruhig ? 'Ohne Test abschließen' : 'Zyklus abschließen'}</button>`;
  const naechsterSchritt = () => (abschlusstest ? abschliessen(false) : `<a class="knopf" href="#/testeintrag/${zyklus + 1}">Abschlusstest eintragen</a>`);
  knoepfe.innerHTML = `
    ${mitFrage ? '' : '<p class="leise">Nach dem Abschluss ist dein Streak bis zu 14 Tage geschützt.</p>'}
    <div class="knopf-paar">
      ${aktuell ? `<button class="knopf knopf-ruhig" type="button" data-aktion="verlaengern">Block ${sicher(aktuell.nummer)} verlängern</button>` : ''}
      ${mitFrage || abschlusstest ? '' : abschliessen(true)}
    </div>
    ${mitPlus(mitFrage ? `<button class="knopf" type="button" data-aktion="weiter">Weiter mit Block ${sicher(folgender.nummer)}</button>` : naechsterSchritt())}`;
  const beiTipp = (aktion, tue) => knoepfe.querySelector(`[data-aktion="${aktion}"]`)?.addEventListener('click', async () => {
    schliesseMeldung('training-ende');
    if (await tue()) zeichneNeu();
  });
  beiTipp('weiter', () => gehWeiter(aktuell));
  beiTipp('verlaengern', () => verlaengere(aktuell));
  beiTipp('abschliessen', () => schliesseZyklusAb(programm.zyklen.at(-1), abschlusstest));
}
