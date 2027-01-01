// Timer, Zahlen und Zusammenfassung (Konzept, Kapitel 4, 9.4 und 9.5).
import { setzeAngabe } from '../angaben.js';
import { frageSchmerz } from '../angabenfragen.js';
import { letzteNachbrennerDauer } from '../auswertung.js';
import { schliesseAuswahl } from '../auswahl.js';
import { liesAntwort, schmerzKnopf, zeichneFrage } from '../befinden.js';
import { bild } from '../design.js';
import { frageDesign } from '../designauswahl.js';
import {
  frageAbbruch, frageDauer, frageNachbrennerDauer, frageNurHeute, frageVerwerfen, schliesseDialog,
} from '../dialoge.js';
import { beschreibeAbweichung, beschreibeUmfang, naechsteNachbrennerDauer } from '../einheit.js';
import { schliesseEintragMeldung } from '../eintraege.js';
import { alsUhr } from '../format.js';
import { planAenderung, schluesselVon } from '../fortschritt.js';
import { bereiteFundVor } from '../funddaten.js';
import { ladeKatalog } from '../katalog.js';
import { ladeHistorie, laufendesTraining, machBereit, merkeTraining, schliesseTrainingAb } from '../laufend.js';
import { buchVariantenVon } from '../levelup.js';
import { feiere, frageLevelups } from '../levelupfragen.js';
import { schliesseMeldung, zeigeMeldung } from '../meldung.js';
import { methoden } from '../methoden.js';
import { ladeProgramm } from '../programm.js';
import { istVergessen, signal, standVon, vergangen } from '../timer.js';
import { spieleTon, weckeTon } from '../ton.js';
import {
  aktuelleGruppe, aktuelleNummer, alsEintraege, beendeUebung, beendeVorzeitig, brichVorlaufAb, halteUebungAn, hatTrainiert,
  holeUebungZurueck, istAusgelassen, istFertig, korrigiereDauer, lassUebungAus, setzeUebungFort,
  starteUebung, zeitplanVon,
} from '../training.js';
import { frageUebung } from '../uebungswahl.js';
import { baueUhr, zeichneMitte } from '../uhrbild.js';
import { innenVon, stueckeVon } from '../uhrform.js';
import { bildschirmFrei } from '../wach.js';
import { ladeWochen } from '../wochen.js';
import { zeichneNachTraining } from '../wochenanzeige.js';
import { baueNachbrennerEin, kannZurueck, vergissSchritte } from '../zahlen.js';
import { baueZahlenfeld } from '../zahlenfeld.js';
import { zeichneErgebnisse, zeichneZusammenfassung } from '../zusammenfassung.js';

const PRUEFUNG_MS = 100;
const TIPPSPERRE_MS = 400; // Ein doppelter Tipp soll nicht den nächsten Knopf treffen.

export function zeige(ort) {
  let verlassen = false;
  let raeumeAuf;

  Promise.all([laufendesTraining(), ladeKatalog(), ladeHistorie(), ladeWochen()])
    .then(([training, katalog, historie, wochen]) => {
      if (verlassen) return;
      if (training) raeumeAuf = baueAuf(ort, training, katalog, historie, wochen);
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

function baueAuf(ort, geladenes, katalog, historie, wochen) {
  let training = geladenes;
  let bearbeitete; // Gruppe, deren Zahlen und Dauer der Nutzer nach dem Beenden ändert
  let gesperrtBis = 0;
  let schliesstAb = false;
  const jetzigerStand = () => training.timer && vergangen(training.timer, Date.now());
  let bisher = jetzigerStand(); // Stand der letzten Prüfung in Millisekunden, damit jeder Ton nur einmal kommt

  const { methode, teiler } = training;
  const uhr = baueUhr(ort, methoden[methode]);
  const geplant = (gruppe) => zeitplanVon(training, gruppe).dauer;
  const finde = (auswahl) => ort.querySelector(auswahl);
  const setze = (auswahl, wert) => {
    const element = finde(auswahl);
    if (element.textContent !== wert) element.textContent = wert;
  };

  // Aufbau

  const kopf = (titel, mehr = '', zu = 'verlassen', beschreibung = 'Training beenden') => `
    <header class="kopf">
      <button class="kopf-knopf" type="button" data-aktion="${zu}" aria-label="${beschreibung}">${bild('symbolSchliessen')}</button>
      <h1>${titel}</h1>
      ${mehr}
    </header>`;

  const zaehler = () => {
    const [nummer, anzahl] = [aktuelleNummer(training) + 1, training.gruppen.length];
    return anzahl > 1 ? `<p class="stelle" aria-label="Übung ${nummer} von ${anzahl}">${nummer} / ${anzahl}</p>` : '';
  };

  const designKnopf = () =>
    `<button class="kopf-knopf" type="button" data-aktion="design" aria-label="Design wechseln">${bild('symbolEinstellungen')}</button>`;

  const uebungsKopf = () => kopf(teiler ? 'Schnelltest' : methoden[methode].name, zaehler() + designKnopf());

  // Beim Übungspaar stehen die Namen über den Zahlen, solange die zu sehen sind.
  const istPaar = ({ uebungen }) => methode !== 'zirkel' && uebungen.length > 1;
  const namen = ({ uebungen }) => uebungen.map((uebung) => `<span>${katalog.alsHtml(uebung)}</span>`).join('');

  // Welcher Knopf der Leiste gefüllt ist und was links steht, füllt beschrifteLeiste().
  const leiste = () => (training.timer ? `
    <div class="los-leiste knopf-paar knopf-drei">
      <button class="knopf knopf-ruhig" type="button" id="zuletzt"></button>
      <button class="knopf knopf-ruhig" type="button" id="anhalten"></button>
      <button class="knopf knopf-ruhig" type="button" id="beenden" data-aktion="beenden">Beenden</button>
    </div>` : `
    <div class="los-leiste knopf-paar">
      <button class="knopf knopf-ruhig" type="button" data-aktion="auslassen">Auslassen</button>
      <button class="knopf" type="button" data-aktion="starten">Übung starten</button>
    </div>`);

  function zeichneUebung() {
    const { zuletzt } = training;
    const mitPaar = training.timer && istPaar(aktuelleGruppe(training));
    ort.innerHTML = `
      ${uebungsKopf()}
      <section class="anzeige ${mitPaar ? 'anzeige-paar' : ''}" data-zustand="bereit">
        ${mitPaar ? '' : `<h2 class="anzeige-uebung">${namen(aktuelleGruppe(training))}</h2>`}
        ${zeichneMitte(methoden[methode].uhr)}
      </section>
      ${training.timer ? '<section class="eingabe" id="eingabe"></section>' : ''}
      ${!training.timer && zuletzt !== undefined ? `<p class="leise">Zuletzt</p>${zeichneErgebnisse(training, [zuletzt], katalog)}` : ''}
      <p class="leise" id="wach-hinweis" hidden>Dein Bildschirm kann ausgehen. Der Timer läuft trotzdem richtig weiter.</p>
      ${leiste()}`;
    if (!training.timer) {
      setze('.anzeige-uhr', alsUhr(geplant()));
      setze('.anzeige-lage', 'geplant');
      setze('.anzeige-rest', beschreibeUmfang(methode, aktuelleGruppe(training).dauerSekunden));
    }
  }

  function zeichneBearbeitung() {
    const gruppe = training.gruppen[bearbeitete];
    ort.innerHTML = `
      ${kopf('Zahlen und Dauer', '', 'weiter', 'Schließen')}
      ${istPaar(gruppe) ? '' : `<h2 class="anzeige-uebung">${namen(gruppe)}</h2>`}
      <section class="eingabe" id="eingabe"></section>
      <button class="knopf knopf-ruhig" type="button" data-aktion="korrigieren">Dauer ${alsUhr(training.dauern[bearbeitete])} ändern</button>
      <div class="los-leiste"><button class="knopf" type="button" data-aktion="weiter">Weiter</button></div>`;
    zeichneZahlen();
  }

  function zeichneEnde() {
    const lohntSich = hatTrainiert(training);
    const vollstaendig = training.gruppen.every((_, gruppe) => !istAusgelassen(training, gruppe));
    ort.innerHTML = `
      ${kopf(vollstaendig ? 'Geschafft!' : 'Zusammenfassung', '', 'verwerfen', 'Training verwerfen')}
      ${zeichneZusammenfassung(training, katalog, historie, (eintrag) => zeichneNachTraining(wochen, eintrag),
    teiler ? '' : zeichneFrage('anstrengung', training.angaben))}
      ${lohntSich && !teiler ? '<button class="knopf knopf-ruhig" type="button" data-aktion="schmerz"></button>' : ''}
      <div class="los-leiste">
        <button class="knopf" type="button" data-aktion="${lohntSich ? 'fertig' : 'verwerfen'}">${lohntSich ? 'Fertig' : 'Schließen'}</button>
      </div>`;
    beschrifteSchmerz();
  }

  function beschrifteSchmerz() {
    const knopf = finde('[data-aktion="schmerz"]');
    if (knopf) knopf.textContent = schmerzKnopf(training.angaben);
  }

  // Eine Angabe ändert nichts an der Zusammenfassung. Sie bleibt stehen, damit die Seite nicht springt.
  function merkeAngabe(name, wert) {
    training = setzeAngabe(training, name, wert);
    merkeTraining(training);
  }

  function zeichne() {
    if (bearbeitete !== undefined) {
      zeichneBearbeitung();
    } else if (istFertig(training)) {
      bildschirmFrei();
      zeichneEnde();
    } else {
      zeichneUebung();
      aktualisiere();
    }
    uhr.miss();
    zeigeUhr();
    // Für die Bedienung mit der Tastatur
    finde('.los-leiste .knopf:last-child').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  // Zahlen

  const gruppeDerEingabe = () => bearbeitete ?? aktuelleNummer(training);

  function eingabeZustand() {
    if (bearbeitete !== undefined) return 'offen';
    const { zustand } = standVon(zeitplanVon(training), training.timer, Date.now());
    if (zustand === 'vorlauf') return 'vorlauf';
    // Beim Hochintensitätssatz sind dafür in 10 Sekunden Pause keine Hände frei.
    return methode === 'hochintensitaet' && zustand !== 'um' ? 'spaeter' : 'offen';
  }

  function zeichneZahlen() {
    beschrifteLeiste();
    const eingabe = finde('#eingabe');
    const zustand = eingabeZustand();
    const { uebungen } = training.gruppen[gruppeDerEingabe()];
    eingabe.dataset.zustand = zustand; // Im Vorlauf sind die Knöpfe noch verborgen.
    if (methode === 'hochintensitaet' && zustand !== 'offen') {
      eingabe.innerHTML = '<p class="leise">Deine Zahl trägst du nach der letzten Runde ein.</p>';
      return;
    }
    const mitLeiste = bearbeitete === undefined;
    feld.zeichne(eingabe, { nachbrenner: methode === 'stufenintervall' && uebungen.length === 1 && mitLeiste && !teiler, mitLeiste });
    if (mitLeiste) return;
    // Nach dem Beenden ist „Weiter“ gefüllt, außer die Zahl des Hochintensitätssatzes fehlt noch.
    const fehlt = methode === 'hochintensitaet' && Boolean(finde('#eingabe [data-dran="fehlt"]'));
    eingabe.toggleAttribute('data-ruhig', !fehlt);
    finde('.los-leiste .knopf').classList.toggle('knopf-ruhig', fehlt);
  }

  // Gefüllt ist immer nur der Knopf, der als Nächstes dran ist: „Fortsetzen“ beim Anhalten, sonst die vorgeschlagene Zahl.
  // „Beenden“ ist es erst, wenn die Zeit um ist und keine Zahl mehr fehlt. Bei Stufen und Zirkelrunden genügt, dass die Zeit um ist.
  function fuelleKnopf({ um, angehalten }) {
    const dran = finde('#eingabe [data-dran]')?.dataset.dran;
    const beenden = !angehalten && um && (!dran || dran === 'offen');
    finde('#anhalten').classList.toggle('knopf-ruhig', !angehalten);
    finde('#beenden').classList.toggle('knopf-ruhig', !beenden);
    finde('#eingabe').toggleAttribute('data-ruhig', angehalten || beenden);
  }

  // Links steht „Zurück“. Hat der Nutzer eine Zahl zum Ändern ausgewählt, kann er sie dort löschen.
  function beschrifteLeiste() {
    const knopf = finde('#zuletzt');
    if (!knopf) return;
    const aendert = feld.aendert();
    knopf.dataset.aktion = aendert ? 'loeschen' : 'rueckgaengig';
    knopf.textContent = aendert ? 'Löschen' : 'Zurück';
    knopf.setAttribute('aria-label', aendert ? 'Zahl löschen' : 'Letzte Eingabe zurücknehmen');
    knopf.disabled = !aendert && !kannZurueck(training);
  }

  // Anzeige, zehnmal pro Sekunde

  function beschreibeLage({ zustand, abschnitt, rest }) {
    if (training.timer.angehalten !== undefined) return ['Angehalten', zustand === 'um' ? 'Zeit um' : `von ${alsUhr(geplant())}`];
    if (zustand === 'vorlauf') return ['Mach dich bereit', ''];
    if (zustand === 'um') return ['Zeit um', `Geplant waren ${alsUhr(geplant())}`];
    if (!abschnitt) return [`von ${alsUhr(geplant())}`, ''];

    const { umfang } = methoden[methode];
    const anzahl = zeitplanVon(training).abschnitte.at(-1).nummer;
    const stelle = `${umfang[0]} ${abschnitt.nummer} von ${anzahl}`;
    if (abschnitt.art) return [`${abschnitt.art === 'pause' ? 'Pause' : 'Training'}, noch ${rest}\u00a0s`, stelle];
    const danach = abschnitt.nummer < anzahl ? `Nächster ${umfang[0]} in ${alsUhr(rest)}` : `Noch ${alsUhr(rest)}`;
    return [stelle, danach];
  }

  function aktualisiere() {
    if (!training.timer) return;
    const stand = standVon(zeitplanVon(training), training.timer, Date.now());
    const angehalten = training.timer.angehalten !== undefined;
    const imVorlauf = stand.zustand === 'vorlauf';
    const [lage, rest] = beschreibeLage(stand);

    setze('.anzeige-uhr', imVorlauf ? String(stand.sekunden) : alsUhr(stand.sekunden));
    setze('.anzeige-lage', lage);
    setze('.anzeige-rest', rest);
    const zustand = stand.zustand === 'laeuft' && !angehalten ? stand.abschnitt?.art ?? 'laeuft' : stand.zustand;
    const anzeige = finde('.anzeige');
    if (anzeige.dataset.zustand !== zustand) anzeige.dataset.zustand = zustand;
    // Der vergangene Anteil der geplanten Zeit von 0 bis 1. Ein Design kann daraus ein Bild machen.
    const anteil = Math.min(1, Math.max(0, jetzigerStand() / 1000 / geplant())).toFixed(3);
    if (anzeige.style.getPropertyValue('--anteil') !== anteil) anzeige.style.setProperty('--anteil', anteil);
    if (finde('#eingabe').dataset.zustand !== eingabeZustand()) zeichneZahlen();

    const knopf = finde('#anhalten');
    const aktion = imVorlauf ? 'zurueck' : angehalten ? 'fortsetzen' : 'anhalten';
    if (knopf.dataset.aktion !== aktion) {
      knopf.dataset.aktion = aktion;
      knopf.textContent = { zurueck: 'Doch noch nicht', fortsetzen: 'Fortsetzen', anhalten: 'Anhalten' }[aktion];
      // Im Vorlauf gibt es nichts zu beenden und nichts zurückzunehmen. Der Platz bleibt frei, damit kein Knopf springt.
      for (const nachbar of ['#zuletzt', '#beenden']) finde(nachbar).classList.toggle('unsichtbar', imVorlauf);
    }
    fuelleKnopf({ um: stand.zustand === 'um', angehalten });
  }

  // Die Uhr als Bild und das Licht. Vor dem Start ist sie noch leer.
  function zeigeUhr() {
    if (bearbeitete !== undefined || istFertig(training)) {
      uhr.zeige({ zustand: 'aus' });
      return;
    }
    const plan = zeitplanVon(training);
    const sekunden = training.timer ? jetzigerStand() / 1000 : 0;
    uhr.zeige({
      zustand: training.timer ? finde('.anzeige').dataset.zustand : 'bereit',
      start: training.timer?.start, dauer: plan.dauer, steht: training.timer?.angehalten !== undefined,
      anteil: Math.min(1, Math.max(0, sekunden / plan.dauer)), stuecke: stueckeVon(plan),
      innen: methoden[methode].uhr === 'doppelring' ? innenVon(plan, sekunden) : undefined,
    });
  }

  function pruefe() {
    if (!training.timer) return;
    const jetzt = jetzigerStand();
    const ton = signal(zeitplanVon(training), bisher, jetzt);
    bisher = jetzt;
    aktualisiere();
    zeigeUhr();
    if (!ton) return;

    spieleTon(ton);
    // Das iPhone kann stumm sein. Deshalb ist jedes Zeichen auch zu sehen.
    const anzeige = finde('.anzeige');
    anzeige.classList.remove('blinkt-ende', 'blinkt-takt');
    void anzeige.offsetWidth; // startet die Animation neu
    anzeige.classList.add(ton === 'ende' ? 'blinkt-ende' : 'blinkt-takt');
  }

  // Bedienung

  const sperreKurz = () => { gesperrtBis = performance.now() + TIPPSPERRE_MS; };

  function uebernimm(neu) {
    if (neu.timer !== training.timer) bisher = neu.timer && vergangen(neu.timer, Date.now());
    training = neu;
    feld.vergissWahl();
    merkeTraining(training);
    sperreKurz();
    zeichne();
  }

  // Zeichnet nur die Zahlen neu, damit Timer und Blinken ungestört weiterlaufen.
  function uebernimmZahlen(neu) {
    if (neu.gruppen !== training.gruppen) {
      uebernimm(neu);
      return;
    }
    training = neu;
    feld.vergissWahl();
    merkeTraining(training);
    sperreKurz();
    zeichneZahlen();
  }

  const feld = baueZahlenfeld({
    katalog,
    historie,
    stand: () => ({ training, gruppe: gruppeDerEingabe() }),
    uebernimm: uebernimmZahlen,
    zeichneNeu: zeichneZahlen,
    jetzt: Date.now,
  });

  function bearbeite(gruppe) {
    bearbeitete = gruppe;
    uebernimm(vergissSchritte(training));
  }

  async function korrigiere(gruppe) {
    const dauer = await frageDauer({ gemessen: training.dauern[gruppe], geplant: geplant(gruppe) });
    if (dauer !== undefined) uebernimm(korrigiereDauer(training, gruppe, dauer));
  }

  function verlasse(adresse) {
    merkeTraining(undefined);
    location.replace(adresse);
  }

  function verwirf() {
    const verworfenes = training;
    verlasse(teiler ? '#/schnelltest' : '#/start');
    if (teiler) return;
    zeigeMeldung({
      id: 'training-ende',
      text: 'Training verworfen.',
      knopf: 'Rückgängig',
      ruhig: true,
      aktion: () => {
        schliesseMeldung('training-ende');
        merkeTraining(verworfenes);
        location.replace('#/training');
      },
    });
  }

  // Alle Fragen kommen vor dem Speichern, in der Reihenfolge aus dem Konzept (Kapitel 9.5).
  // Schließt der Nutzer eine davon, bleibt die Zusammenfassung stehen, und es ist noch nichts gespeichert.
  async function schliesseAb() {
    schliesstAb = true;
    try {
      const einheiten = (await ladeProgramm().catch(() => undefined))?.plan ?? [];
      const levelups = await frageLevelups({
        training: alsEintraege(training).eintrag, andere: historie, katalog, buchVarianten: buchVariantenVon(einheiten, training),
      });
      const antwort = levelups && await fragePlan(einheiten);
      if (antwort) await speichere(levelups, antwort === 'immer');
    } finally {
      schliesstAb = false;
    }
  }

  // Weicht das Training vom Plan ab, entscheidet der Nutzer einmal am Ende (Konzept, Kapitel 3.3).
  // Ausgelassene Übungen zählen nicht als Abweichung. Sie bleiben im Plan.
  // Antwort: 'heute', 'immer' oder undefined, wenn der Nutzer die Frage schließt
  async function fragePlan(einheiten) {
    const { art, plan, gruppen, einheitId } = training;
    const aenderungen = art === 'programm' ? beschreibeAbweichung(plan, gruppen, katalog.nameVon, katalog.nenneMenge) : [];
    if (aenderungen.length === 0) return 'heute';
    const nummer = einheiten.find(({ id }) => id === einheitId)?.nummer;
    return await frageNurHeute({ einheit: nummer ? `Einheit ${nummer}` : 'diese Einheit', aenderungen });
  }

  async function speichere(levelups, abJetztImmer) {
    schliesstAb = true;
    try {
      const einheit = abJetztImmer && (await ladeProgramm()).plan.find(({ id }) => id === training.einheitId);
      await schliesseTrainingAb(training, [
        ...levelups.map((levelup) => ['levelups', levelup]),
        ...(einheit ? planAenderung(einheit, training.gruppen) : []),
      ]);
    } catch (fehler) {
      schliesstAb = false;
      zeigeMeldung({
        id: 'training-ende',
        text: `Das Training konnte nicht gespeichert werden (${fehler?.name}). Deine Zahlen sind noch da.`,
        knopf: 'Noch einmal versuchen', // Die Meldung verdeckt den Knopf „Fertig“.
        aktion: () => speichere(levelups, abJetztImmer),
      });
      return;
    }
    // Läuft neben der Feier. Klappt es nicht, ist das Training trotzdem gespeichert, und es kommt nur keine Karte.
    const fund = bereiteFundVor(training.id).catch(() => {});
    await feiere(levelups, katalog);
    await fund;
    location.replace('#/start');
    zeigeMeldung({ id: 'training-ende', text: 'Training gespeichert.' });
  }

  // Nach dem Beenden: Hat der Nutzer es vergessen? Fehlt beim Hochintensitätssatz noch die Zahl?
  function pruefeEnde(gruppe) {
    if (methode === 'hochintensitaet' && !training.saetze.some((satz) => satz.gruppe === gruppe)) bearbeite(gruppe);
    if (istVergessen(zeitplanVon(training, gruppe), training.dauern[gruppe])) korrigiere(gruppe);
  }

  const aktionen = {
    starten: () => uebernimm(starteUebung(training, Date.now())),
    auslassen: () => uebernimm(lassUebungAus(training)),
    zurueckholen: ({ gruppe }) => uebernimm(holeUebungZurueck(training, Number(gruppe))),
    zurueck: () => uebernimm(brichVorlaufAb(training)),
    anhalten: () => uebernimm(halteUebungAn(training, Date.now())),
    fortsetzen: () => uebernimm(setzeUebungFort(training, Date.now())),
    beenden: () => {
      const gruppe = aktuelleNummer(training);
      uebernimm(beendeUebung(training, Date.now()));
      pruefeEnde(gruppe);
    },

    ...feld.aktionen,
    nachbrenner: async () => {
      const gruppe = aktuelleNummer(training);
      const bereich = katalog.bereichVon(training.gruppen[gruppe].uebungen[0].varianteId);
      const varianteId = await frageUebung({
        katalog, historie, gruppen: training.gruppen, titel: 'Zweite Übung wählen', zuerst: [bereich],
      });
      if (!varianteId) return;
      const mindestens = () => naechsteNachbrennerDauer(0, jetzigerStand() / 1000);
      const dauer = await frageNachbrennerDauer({
        vorschlag: Math.max(letzteNachbrennerDauer(historie), mindestens()), mindestens: mindestens(),
      });
      if (dauer) uebernimm(baueNachbrennerEin(training, gruppe, varianteId, Math.max(dauer, mindestens())));
    },

    // Farben und Töne wechseln von selbst, neu zu zeichnen sind nur die Symbole im Kopf. Alles andere bleibt unberührt.
    design: async () => {
      if (!await frageDesign()) return;
      const bisheriger = finde('[data-aktion="design"]')?.closest('.kopf');
      if (bisheriger) bisheriger.outerHTML = uebungsKopf();
    },

    bearbeiten: ({ gruppe }) => bearbeite(Number(gruppe)),
    korrigieren: () => korrigiere(bearbeitete),
    weiter: () => bearbeite(undefined),

    skala: (_, knopf) => merkeAngabe(...liesAntwort(knopf)),
    schmerz: async () => {
      const antwort = await frageSchmerz(training.angaben.schmerz);
      if (!antwort) return;
      merkeAngabe('schmerz', antwort === 'loeschen' ? undefined : antwort);
      beschrifteSchmerz();
    },

    fertig: () => (teiler ? verlasse('#/schnelltest') : schliesseAb()),
    verwerfen: async () => {
      if (teiler || !hatTrainiert(training) || await frageVerwerfen()) verwirf();
    },
    verlassen: async () => {
      const laeuft = training.timer && jetzigerStand() >= 0;
      if (!laeuft && !hatTrainiert(training)) {
        verlasse(teiler ? '#/schnelltest' : `#/vorschau/${schluesselVon(training)}`);
        return;
      }
      const antwort = await frageAbbruch({ schnelltest: Boolean(teiler) });
      if (antwort === 'verwerfen') verwirf();
      if (antwort === 'zaehlen') {
        const gruppe = aktuelleNummer(training);
        uebernimm(beendeVorzeitig(training, Date.now()));
        if (typeof training.dauern[gruppe] === 'number') pruefeEnde(gruppe);
      }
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
    if (knopf && !schliesstAb && performance.now() >= gesperrtBis) aktionen[knopf.dataset.aktion](knopf.dataset, knopf);
  }

  function beiRueckkehr() {
    if (document.visibilityState !== 'visible') return;
    weckeTon();
    pruefe();
  }

  ort.addEventListener('click', beimTippen);
  document.addEventListener('visibilitychange', beiRueckkehr);
  const takt = setInterval(pruefe, PRUEFUNG_MS);
  zeichne();

  return () => {
    clearInterval(takt);
    uhr.raeumeAuf();
    ort.removeEventListener('click', beimTippen);
    document.removeEventListener('visibilitychange', beiRueckkehr);
    schliesseAuswahl();
    schliesseDialog();
    schliesseEintragMeldung();
    bildschirmFrei();
  };
}
