// Führt durch einen Testtermin: eine Station nach der anderen, mit Anleitung, Stoppuhr, Metronom und Eingabe (Auftrag, Schritt A3).
// Regeln: testablauf.js. Aussehen: testanzeige.js. Alte Werte kommen hier bewusst nicht vor, sie würden beim Messen beeinflussen.
import { bild } from '../design.js';
import { schliesseDialog } from '../dialoge.js';
import { alsUhr, sicher } from '../format.js';
import { machBereit } from '../laufend.js';
import { schliesseMeldung, zeigeMeldung } from '../meldung.js';
import { liesZahl } from '../messwerte.js';
import { starteMetronom, stelleIm, vorzaehlerVon } from '../metronom.js';
import { alle } from '../speicher.js';
import {
  aendereVersuch, aktuelleStation, brichMessungAb, felderDer, gemesseneSekunden, hatWerte, holeNach, lageVon, markiere, massVon, merkeMessart, naechsterPlatz,
  nimmWiederAuf, pausenlage, pruefeFelder, pruefeWert, pulsIstDa, setzeFeld, starteMessung, stoppeMessung, trageVersuchEin, ueberspringe, unterbrich,
  versucheDer, weiter, zeichenImStufentest, zurueck,
} from '../testablauf.js';
import {
  anteilVon, beschreibeLauf, TEST_UHR, zeichneAbschluss, zeichneBereit, zeichneEingabe, zeichneFeldstation, zeichneFertig, zeichneLauf, zeichnePulsFertig,
} from '../testanzeige.js';
import { frageTestabbruch, frageUngueltig, frageVersuch } from '../testfragen.js';
import { bereiteEreignisVor } from '../funddaten.js';
import { MESSGROESSEN, nenneTermin, stationVon } from '../testkatalog.js';
import { laufenderTermin, merkeTermin, schliesseTerminAb } from '../testlaufend.js';
import { signal, vergangen } from '../timer.js';
import { spieleTon, tonkontext, weckeTon } from '../ton.js';
import { baueUhr } from '../uhrbild.js';
import { bildschirmFrei } from '../wach.js';

const PRUEFUNG_MS = 100;
const TIPPSPERRE_MS = 400; // Ein doppelter Tipp soll nicht den nächsten Knopf treffen.

export function zeige(ort) {
  let verlassen = false;
  let raeumeAuf;
  Promise.all([laufenderTermin(), alle('stammdaten')]).then(([termin, [ich]]) => {
    if (verlassen) return;
    if (termin) raeumeAuf = baueAuf(ort, nimmWiederAuf(termin), ich);
    else location.replace('#/studie');
  }).catch((fehler) => {
    if (verlassen) return;
    // Die Navigation ist hier ausgeblendet. Deshalb braucht es einen eigenen Weg zurück.
    ort.innerHTML = `<p>Der Test lässt sich nicht anzeigen (${sicher(fehler?.name)}). Deine Werte sind noch da. Öffne die App neu.</p><a class="knopf" href="#/studie">Zurück zur Studie</a>`;
  });
  return () => {
    verlassen = true;
    raeumeAuf?.();
  };
}

function baueAuf(ort, geladener, stammdaten) {
  let termin = geladener;
  let gesperrtBis = 0;
  let beschaeftigt = false;
  let metronom; // { start, takt, halte }
  const jetzigerStand = () => termin.timer && vergangen(termin.timer, Date.now());
  let bisher = jetzigerStand(); // Stand der letzten Prüfung in Millisekunden, damit jeder Ton nur einmal kommt

  const bildUhr = baueUhr(ort, TEST_UHR);
  const finde = (auswahl) => ort.querySelector(auswahl);
  const setze = (auswahl, wert) => {
    const element = finde(auswahl);
    if (element && element.textContent !== wert) element.textContent = wert;
  };
  const verstecke = (auswahl, versteckt) => {
    const element = finde(auswahl);
    if (element && element.hidden !== versteckt) element.hidden = versteckt;
  };
  const angaben = () => stationVon(aktuelleStation(termin).name);

  // Aufbau

  const kopf = () => {
    const { art, stationen, station } = termin;
    return `
      <header class="kopf">
        <button class="kopf-knopf" type="button" data-aktion="verlassen" aria-label="Test unterbrechen">${bild('symbolSchliessen')}</button>
        <h1>${nenneTermin(art)}</h1>
        ${station < stationen.length ? `<p class="stelle" aria-label="Station ${station + 1} von ${stationen.length}">${station + 1} / ${stationen.length}</p>` : ''}
      </header>`;
  };

  function moeglicheWiederholungen() {
    const { bpm, worte } = angaben().takt;
    return Math.floor((gemesseneSekunden(termin) * bpm) / 60 / worte.length);
  }

  const inhalte = {
    bereit: () => zeichneBereit(termin),
    laeuft: () => zeichneLauf(termin),
    eingabe: () => zeichneEingabe(termin, angaben().art === 'halten' ? { vorschlag: gemesseneSekunden(termin) } : { moeglich: moeglicheWiederholungen() }),
    felder: () => zeichneFeldstation(termin),
    fertig: () => (angaben().art === 'stufentest' ? zeichnePulsFertig(termin) : zeichneFertig(termin)),
    abschluss: () => zeichneAbschluss(termin, stammdaten),
  };

  function zeichne() {
    const lage = lageVon(termin);
    if (lage === 'abschluss') bildschirmFrei();
    ort.innerHTML = kopf() + inhalte[lage]();
    schalteMetronom();
    aktualisiere();
    bildUhr.miss();
    zeigeLicht();
    window.scrollTo(0, 0);
  }

  // Metronom: Es läuft genau so lange wie die Messung und beginnt nach einem Neustart der App an der richtigen Stelle.

  function schalteMetronom(probe) {
    const takt = probe?.takt ?? (lageVon(termin) === 'laeuft' ? angaben().takt : undefined);
    const start = probe?.start ?? termin.timer?.start;
    if (takt && metronom?.start === start) return;
    metronom?.halte();
    metronom = takt && { takt, start, halte: starteMetronom(takt, start) };
    if (takt) requestAnimationFrame(zeigeSchlag);
  }

  // Der sichtbare Puls: Bei jedem Schlag leuchtet das nächste Wort auf.
  function zeigeSchlag() {
    if (!metronom || !ort.isConnected) return;
    const worte = ort.querySelectorAll('.takt span');
    const sekunden = (Date.now() - metronom.start) / 1000;
    const stelle = sekunden < (metronom.takt.dauer ?? Infinity) ? stelleIm(metronom.takt, sekunden) : undefined;
    worte.forEach((wort, nummer) => wort.toggleAttribute('data-an', nummer === stelle));
    requestAnimationFrame(zeigeSchlag);
  }

  // Zwei Wiederholungen zum Probehören
  function hoereTakt() {
    const { takt } = angaben();
    const vorlauf = (vorzaehlerVon(takt) * 60) / takt.bpm;
    schalteMetronom({ start: Date.now() + vorlauf * 1000 + 200, takt: { ...takt, dauer: (takt.worte.length * 60) / takt.bpm } });
  }

  // Anzeige, zehnmal pro Sekunde

  function aktualisiere() {
    const lage = lageVon(termin);
    if (lage === 'laeuft') {
      const { uhr, lage: text, rest, zustand, puls, steigt } = beschreibeLauf(termin, jetzigerStand() / 1000);
      setze('.anzeige-uhr', uhr);
      setze('.anzeige-lage', text);
      setze('.anzeige-rest', rest);
      if (finde('.anzeige').dataset.zustand !== zustand) finde('.anzeige').dataset.zustand = zustand;
      finde('.anzeige').style.setProperty('--anteil', anteilVon(termin, jetzigerStand() / 1000).toFixed(3));
      verstecke('#ton-hinweis', !angaben().takt || tonkontext()?.state === 'running');
      if (angaben().art === 'stufentest' && zustand !== 'vorlauf') {
        verstecke('#puls', !puls);
        verstecke('#puls [type="submit"]', !pulsIstDa(termin, jetzigerStand() / 1000));
        verstecke('#stopp', !steigt);
        verstecke('#ende', !steigt);
        verstecke('.takt', !steigt);
      }
    } else if (lage === 'bereit' || lage === 'felder') {
      const pause = pausenlage(termin, Date.now());
      verstecke('#pause', !pause);
      if (pause) {
        const { sekunden, von, bis } = pause;
        const gut = von === bis ? `${von / 60} ${von === 60 ? 'Minute' : 'Minuten'}` : `${von / 60} bis ${bis / 60} Minuten`;
        setze('#pause', `Pause seit ${alsUhr(sekunden)}. ${sekunden < von ? `Gut sind ${gut}.` : 'Du kannst weitermachen.'}`);
      }
    }
  }

  // Alles, was bei dieser Messung ein Zeichen gibt, in der Form von zeitplan() in timer.js
  function zeichen() {
    const { art, dauer, teile, hoechstens } = angaben();
    if (art === 'stufentest') return zeichenImStufentest(termin.messart);
    if (art === 'zeit') return { dauer, takte: (teile ?? []).slice(1).map((_, stelle) => ((stelle + 1) * dauer) / teile.length) };
    return { dauer: hoechstens ?? Infinity, takte: [] };
  }

  function zeigeLicht() {
    const laeuft = lageVon(termin) === 'laeuft';
    bildUhr.zeige(laeuft ? { zustand: finde('.anzeige').dataset.zustand, start: termin.timer.start, dauer: angaben().dauer } : { zustand: 'aus' });
  }

  function pruefe() {
    aktualisiere();
    zeigeLicht();
    if (lageVon(termin) !== 'laeuft') return;
    const jetzt = jetzigerStand();
    const ton = signal(zeichen(), bisher, jetzt);
    bisher = jetzt;
    if (ton) spieleTon(ton);
    const { art, hoechstens } = angaben();
    if (hoechstens && jetzt >= hoechstens * 1000) {
      uebernimm(stoppeMessung(termin, Date.now()));
    } else if (ton) {
      // Das iPhone kann stumm sein. Deshalb ist jedes Zeichen auch zu sehen. Rot blinkt nur „Zeit um“.
      const anzeige = finde('.anzeige');
      anzeige.classList.remove('blinkt-ende', 'blinkt-takt');
      void anzeige.offsetWidth; // startet die Animation neu
      anzeige.classList.add(ton === 'ende' && art === 'zeit' ? 'blinkt-ende' : 'blinkt-takt');
    }
  }

  // Bedienung

  function uebernimm(neu) {
    if (neu.timer?.start !== termin.timer?.start) bisher = neu.timer && vergangen(neu.timer, Date.now());
    termin = neu;
    merkeTermin(termin);
    gesperrtBis = performance.now() + TIPPSPERRE_MS;
    zeichne();
  }

  // Beim Tippen in ein Feld bleibt die Seite stehen, sonst ginge die Tastatur zu.
  function uebernimmStill(neu) {
    termin = neu;
    merkeTermin(termin);
  }

  const meldeHindernis = (text) => {
    setze('.hindernis', text);
    if (text) finde('.hindernis').scrollIntoView({ block: 'center' });
  };

  function speichereFelder() {
    const fehler = pruefeFelder(termin);
    meldeHindernis(fehler);
    if (!fehler) uebernimm(weiter(termin, Date.now()));
  }

  function speichereZahl() {
    const { name } = aktuelleStation(termin);
    const wert = liesZahl(finde('[name="zahl"]').value);
    const fehler = wert === null ? 'Trage eine Zahl ein.' : pruefeWert(name, termin.messart, wert);
    meldeHindernis(fehler);
    if (!fehler) uebernimm(trageVersuchEin(termin, { wert }, Date.now()));
  }

  // Speichert den Termin. Schlägt das fehl, bleibt alles stehen, und der Nutzer kann es noch einmal versuchen.
  async function beende(abgebrochen) {
    if (beschaeftigt) return;
    beschaeftigt = true;
    const { id, art } = termin;
    try {
      if (hatWerte(termin)) {
        await schliesseTerminAb(termin, { abgebrochen });
        if (!abgebrochen) bereiteEreignisVor(id);
        location.replace(`#/testtermin/${id}`);
        zeigeMeldung({ id: 'testlauf', text: `${nenneTermin(art)} ${abgebrochen ? 'beendet. Deine Werte bleiben stehen.' : 'gespeichert.'}` });
      } else {
        await merkeTermin(undefined);
        location.replace('#/studie');
        zeigeMeldung({ id: 'testlauf', text: 'Du hast nichts gemessen, deshalb ist auch nichts gespeichert.' });
      }
    } catch (fehler) {
      beschaeftigt = false;
      zeigeMeldung({
        id: 'testlauf', text: `Der Termin konnte nicht gespeichert werden (${fehler?.name}). Deine Werte sind noch da.`,
        knopf: 'Noch einmal versuchen', aktion: () => { schliesseMeldung('testlauf'); beende(abgebrochen); },
      });
    }
  }

  const nenneZelle = ({ messgroesse, nummer }, { seite, text }) =>
    `${[MESSGROESSEN[messgroesse], seite, `Versuch ${nummer}`].filter(Boolean).join(', ')}: ${text}`;

  const aktionen = {
    starten: () => {
      machBereit();
      uebernimm(starteMessung(termin, Date.now()));
    },
    stoppen: () => uebernimm((angaben().art === 'stufentest' ? brichMessungAb : stoppeMessung)(termin, Date.now())),
    auslassen: () => uebernimm(ueberspringe(termin)),
    nachholen: () => uebernimm(holeNach(termin)),
    weiter: () => uebernimm(weiter(termin, Date.now())),
    zurueck: () => uebernimm(zurueck(termin)),
    takt: hoereTakt,
    messart: ({ wert }) => uebernimm(merkeMessart(termin, wert)),

    aendern: async ({ stelle }) => {
      const { name } = aktuelleStation(termin);
      const versuch = versucheDer(termin)[Number(stelle)];
      const antwort = await frageVersuch({ test: name, messart: termin.messart, ...massVon(name, termin.messart), ...versuch }, { ueberschrift: 'Versuch ändern' });
      if (antwort) uebernimm(aendereVersuch(termin, Number(stelle), antwort));
    },
    ungueltig: async () => {
      const { name } = aktuelleStation(termin);
      const wert = liesZahl(finde('[name="zahl"]').value) ?? undefined;
      const antwort = await frageVersuch({ test: name, ...massVon(name, termin.messart), wert }, { ueberschrift: 'Der Versuch zählt nicht', nurUngueltig: true });
      if (antwort) uebernimm(trageVersuchEin(termin, antwort, Date.now()));
    },
    feldUngueltig: async () => {
      const zellen = felderDer(termin).flatMap((zeile) => zeile.zellen.filter((zelle) => zelle?.text.trim())
        .map((zelle) => ({ schluessel: zelle.schluessel, grund: zelle.grund, name: nenneZelle(zeile, zelle) })));
      const fehler = zellen.length === 0 ? 'Trag den Versuch zuerst ein. Der Wert bleibt sichtbar.' : pruefeFelder(termin);
      meldeHindernis(fehler);
      const antwort = fehler ? undefined : await frageUngueltig(aktuelleStation(termin).name, zellen);
      if (antwort) uebernimm(markiere(termin, antwort.schluessel, antwort.grund));
    },

    verlassen: async () => {
      const antwort = await frageTestabbruch(hatWerte(termin));
      if (antwort === 'spaeter') {
        uebernimmStill(unterbrich(termin));
        location.replace('#/studie');
      } else if (antwort === 'beenden') {
        // Eine Zahl, die nicht stimmen kann, soll nicht unbemerkt im Termin landen.
        const mitFeldern = finde('[data-feld]') && lageVon(termin) !== 'abschluss';
        const fehler = mitFeldern ? pruefeFelder(termin) : '';
        meldeHindernis(fehler);
        if (!fehler) await beende(true);
      }
    },
  };

  function beimTippen({ target }) {
    const knopf = target.closest('[data-aktion]');
    // Jeder Tipp weckt Ton und Bildschirm, falls das iPhone sie abgeschaltet hat.
    if (lageVon(termin) !== 'abschluss') {
      machBereit().then((bleibtAn) => verstecke('#wach-hinweis', bleibtAn));
    }
    if (knopf && !beschaeftigt && performance.now() >= gesperrtBis) aktionen[knopf.dataset.aktion](knopf.dataset);
  }

  function beiEingabe({ target }) {
    if (target.dataset.feld) uebernimmStill(setzeFeld(termin, target.dataset.feld, { text: target.value }));
    else if (target.dataset.vorzeichen) uebernimmStill(setzeFeld(termin, target.dataset.vorzeichen, { vorzeichen: target.value || undefined }));
    else if (target.name === 'notiz') uebernimmStill({ ...termin, notiz: target.value });
    setze('.hindernis', '');
  }

  function beimSpeichern(ereignis) {
    ereignis.preventDefault();
    if (performance.now() < gesperrtBis) return;
    const lage = lageVon(termin);
    if (lage === 'abschluss') beende(false);
    else if (lage === 'eingabe') speichereZahl();
    else if (lage === 'laeuft' && !pulsIstDa(termin, jetzigerStand() / 1000)) document.activeElement?.blur(); // Die Eingabetaste schließt nur das Feld.
    else speichereFelder();
  }

  function beiRueckkehr() {
    if (document.visibilityState !== 'visible') return;
    weckeTon();
    pruefe();
  }

  ort.addEventListener('click', beimTippen);
  ort.addEventListener('input', beiEingabe);
  ort.addEventListener('submit', beimSpeichern);
  document.addEventListener('visibilitychange', beiRueckkehr);
  const uhr = setInterval(pruefe, PRUEFUNG_MS);
  zeichne();

  return () => {
    clearInterval(uhr);
    bildUhr.raeumeAuf();
    metronom?.halte();
    metronom = undefined;
    ort.removeEventListener('click', beimTippen);
    ort.removeEventListener('input', beiEingabe);
    ort.removeEventListener('submit', beimSpeichern);
    document.removeEventListener('visibilitychange', beiRueckkehr);
    schliesseDialog();
    bildschirmFrei();
  };
}
