// Der Timer während des Trainings (Konzept, Kapitel 4.1, 4.2 und 9.4).
// Zahleneingabe, Nachbrenner und Speichern kommen in Schritt 5 dazu.
import { bild } from '../design.js';
import { frageAbbruch, frageDauer, schliesseDialog } from '../dialoge.js';
import { beschreibeUmfang } from '../einheit.js';
import { alsUhr, sicher } from '../format.js';
import { ladeKatalog } from '../katalog.js';
import { laufendesTraining, machBereit, merkeTraining } from '../laufend.js';
import { methoden } from '../methoden.js';
import { istVergessen, signal, standVon, vergangen } from '../timer.js';
import { spieleTon, weckeTon } from '../ton.js';
import {
  aktuelleGruppe, beendeUebung, brichVorlaufAb, halteUebungAn, istFertig, korrigiereDauer, setzeUebungFort,
  starteUebung, zeitplanVon,
} from '../training.js';
import { bildschirmFrei } from '../wach.js';

const PRUEFUNG_MS = 100;
const TIPPSPERRE_MS = 400; // Ein doppelter Tipp soll nicht den nächsten Knopf treffen.

export function zeige(ort) {
  let verlassen = false;
  let raeumeAuf;

  Promise.all([laufendesTraining(), ladeKatalog()])
    .then(([training, katalog]) => {
      if (verlassen) return;
      if (training) raeumeAuf = baueAuf(ort, training, katalog);
      else location.replace('#/start');
    })
    .catch((fehler) => {
      if (!verlassen) ort.textContent = `Das Training lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
    });

  return () => {
    verlassen = true;
    raeumeAuf?.();
  };
}

function baueAuf(ort, geladenes, katalog) {
  let training = geladenes;
  const jetzigerStand = () => training.timer && vergangen(training.timer, Date.now());
  let bisher = jetzigerStand(); // Stand der letzten Prüfung in Millisekunden, damit jeder Ton nur einmal kommt
  let gesperrtBis = 0;

  const ziel = training.teiler ? '#/schnelltest' : '#/start';
  const geplant = (stelle) => zeitplanVon(training, stelle).dauer;
  const finde = (auswahl) => ort.querySelector(auswahl);
  const setze = (auswahl, wert) => {
    const element = finde(auswahl);
    if (element.textContent !== wert) element.textContent = wert;
  };

  // Aufbau

  const kopf = () => {
    const nummer = Math.min(training.dauern.length + 1, training.gruppen.length);
    return `
      <header class="kopf">
        <button class="kopf-knopf" type="button" data-aktion="${istFertig(training) ? 'fertig' : 'verlassen'}" aria-label="${istFertig(training) ? 'Schließen' : 'Training abbrechen'}">${bild('symbolSchliessen')}</button>
        <h1>${training.teiler ? 'Schnelltest' : methoden[training.methode].name}</h1>
        ${training.gruppen.length > 1 ? `<p class="stelle" aria-label="Übung ${nummer} von ${training.gruppen.length}">${nummer} / ${training.gruppen.length}</p>` : ''}
      </header>`;
  };

  const namen = ({ uebungen }) => uebungen.map((uebung) => `<span>${katalog.alsHtml(uebung)}</span>`).join('');

  const zeiten = (stellen) => `
    <ul class="zeiten">${stellen.map((stelle) => `
      <li><button type="button" data-aktion="korrigieren" data-stelle="${stelle}">
        <span class="karte-uebungen">${namen(training.gruppen[stelle])}</span>
        <span class="karte-dauer">${alsUhr(training.dauern[stelle])}<small>Ändern</small></span>
      </button></li>`).join('')}
    </ul>`;

  const knoepfe = () => {
    if (!training.timer) return '<button class="knopf" type="button" data-aktion="starten">Übung starten</button>';
    return `
      <button class="knopf knopf-ruhig" type="button" id="anhalten"></button>
      <button class="knopf" type="button" id="beenden" data-aktion="beenden">Beenden</button>`;
  };

  function zeichneUebung() {
    const letzte = training.dauern.length - 1;
    ort.innerHTML = `
      ${kopf()}
      <section class="anzeige" data-zustand="bereit">
        <h2 class="anzeige-uebung">${namen(aktuelleGruppe(training))}</h2>
        <p class="anzeige-uhr" role="timer"></p>
        <p class="anzeige-lage"></p>
        <p class="anzeige-rest"></p>
      </section>
      ${!training.timer && letzte >= 0 ? `<p class="leise">Zuletzt</p>${zeiten([letzte])}` : ''}
      <p class="leise" id="wach-hinweis" hidden>Dein Bildschirm kann ausgehen. Der Timer läuft trotzdem richtig weiter.</p>
      <div class="los-leiste">${knoepfe()}</div>`;
    if (!training.timer) {
      setze('.anzeige-uhr', alsUhr(geplant()));
      setze('.anzeige-lage', 'geplant');
      setze('.anzeige-rest', beschreibeUmfang(training.methode, aktuelleGruppe(training).dauerSekunden));
    }
  }

  function zeichneEnde() {
    ort.innerHTML = `
      ${kopf()}
      <h2>Geschafft! Alle Übungen sind fertig.</h2>
      <p>Deine Zeiten. Tippe auf eine, um sie zu korrigieren.</p>
      ${zeiten([...training.dauern.keys()])}
      ${training.teiler ? '' : '<p class="leise">Dieses Training wird noch nicht gespeichert. Das kommt mit dem nächsten Schritt der App.</p>'}
      <div class="los-leiste"><button class="knopf" type="button" data-aktion="fertig">Fertig</button></div>`;
  }

  function zeichne() {
    if (istFertig(training)) {
      bildschirmFrei();
      zeichneEnde();
    } else {
      zeichneUebung();
      aktualisiere();
    }
    // Für die Bedienung mit der Tastatur
    finde('.los-leiste .knopf').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  // Anzeige, zehnmal pro Sekunde

  function beschreibeLage({ zustand, abschnitt, rest }) {
    if (training.timer.angehalten !== undefined) return ['Angehalten', zustand === 'um' ? 'Zeit um' : `von ${alsUhr(geplant())}`];
    if (zustand === 'vorlauf') return ['Mach dich bereit', ''];
    if (zustand === 'um') return ['Zeit um', `Geplant waren ${alsUhr(geplant())}`];
    if (!abschnitt) return [`von ${alsUhr(geplant())}`, ''];

    const { umfang } = methoden[training.methode];
    const anzahl = zeitplanVon(training).abschnitte.at(-1).nummer;
    const zaehler = `${umfang[0]} ${abschnitt.nummer} von ${anzahl}`;
    if (abschnitt.art) return [`${abschnitt.art === 'pause' ? 'Pause' : 'Training'}, noch ${rest}\u00a0s`, zaehler];
    const danach = abschnitt.nummer < anzahl ? `Nächster ${umfang[0]} in ${alsUhr(rest)}` : `Noch ${alsUhr(rest)}`;
    return [zaehler, danach];
  }

  function aktualisiere() {
    if (!training.timer) return;
    const plan = zeitplanVon(training);
    const stand = standVon(plan, training.timer, Date.now());
    const angehalten = training.timer.angehalten !== undefined;
    const imVorlauf = stand.zustand === 'vorlauf';
    const [lage, rest] = beschreibeLage(stand);

    setze('.anzeige-uhr', imVorlauf ? String(stand.sekunden) : alsUhr(stand.sekunden));
    setze('.anzeige-lage', lage);
    setze('.anzeige-rest', rest);
    const zustand = stand.zustand === 'laeuft' && !angehalten ? stand.abschnitt?.art ?? 'laeuft' : stand.zustand;
    if (finde('.anzeige').dataset.zustand !== zustand) finde('.anzeige').dataset.zustand = zustand;

    const knopf = finde('#anhalten');
    const aktion = imVorlauf ? 'zurueck' : angehalten ? 'fortsetzen' : 'anhalten';
    if (knopf.dataset.aktion !== aktion) {
      knopf.dataset.aktion = aktion;
      knopf.textContent = { zurueck: 'Doch noch nicht', fortsetzen: 'Fortsetzen', anhalten: 'Anhalten' }[aktion];
      // Im Vorlauf gibt es nichts zu beenden. Der Platz bleibt frei, damit kein Knopf springt.
      finde('#beenden').classList.toggle('unsichtbar', imVorlauf);
    }
  }

  function pruefe() {
    if (!training.timer) return;
    const jetzt = jetzigerStand();
    const ton = signal(zeitplanVon(training), bisher, jetzt);
    bisher = jetzt;
    aktualisiere();
    if (!ton) return;

    spieleTon(ton);
    // Das iPhone kann stumm sein. Deshalb ist jedes Zeichen auch zu sehen.
    const anzeige = finde('.anzeige');
    anzeige.classList.remove('blinkt-ende', 'blinkt-takt');
    void anzeige.offsetWidth; // startet die Animation neu
    anzeige.classList.add(ton === 'ende' ? 'blinkt-ende' : 'blinkt-takt');
  }

  // Bedienung

  function uebernimm(neu) {
    training = neu;
    bisher = jetzigerStand();
    merkeTraining(training);
    gesperrtBis = performance.now() + TIPPSPERRE_MS;
    zeichne();
  }

  async function korrigiere(stelle) {
    const dauer = await frageDauer({ gemessen: training.dauern[stelle], geplant: geplant(stelle) });
    if (dauer !== undefined) uebernimm(korrigiereDauer(training, stelle, dauer));
  }

  function verlasse(adresse) {
    merkeTraining(undefined);
    location.replace(adresse);
  }

  const aktionen = {
    starten: () => uebernimm(starteUebung(training, Date.now())),
    zurueck: () => uebernimm(brichVorlaufAb(training)),
    anhalten: () => uebernimm(halteUebungAn(training, Date.now())),
    fortsetzen: () => uebernimm(setzeUebungFort(training, Date.now())),
    beenden: () => {
      const stelle = training.dauern.length;
      const plan = zeitplanVon(training);
      uebernimm(beendeUebung(training, Date.now()));
      if (istVergessen(plan, training.dauern[stelle])) korrigiere(stelle);
    },
    korrigieren: ({ stelle }) => korrigiere(Number(stelle)),
    fertig: () => verlasse(ziel),
    verlassen: async () => {
      const begonnen = training.timer || training.dauern.length > 0;
      if (!begonnen || await frageAbbruch()) verlasse(training.teiler ? ziel : '#/vorschau');
    },
  };

  function beimTippen({ target }) {
    if (!istFertig(training)) {
      machBereit().then((bleibtAn) => {
        const hinweis = finde('#wach-hinweis');
        if (hinweis) hinweis.hidden = bleibtAn;
      });
    }
    const knopf = target.closest('[data-aktion]');
    if (knopf && performance.now() >= gesperrtBis) aktionen[knopf.dataset.aktion](knopf.dataset);
  }

  function beiRueckkehr() {
    if (document.visibilityState !== 'visible') return;
    weckeTon();
    pruefe();
  }

  ort.addEventListener('click', beimTippen);
  document.addEventListener('visibilitychange', beiRueckkehr);
  const uhr = setInterval(pruefe, PRUEFUNG_MS);
  zeichne();

  return () => {
    clearInterval(uhr);
    ort.removeEventListener('click', beimTippen);
    document.removeEventListener('visibilitychange', beiRueckkehr);
    schliesseDialog();
    bildschirmFrei();
  };
}
