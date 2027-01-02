// Ein gespeichertes Training ansehen und ändern oder einen Nachtrag ausfüllen (Konzept, Kapitel 9.6).
//
// Bis zum Speichern liegt alles als Entwurf auf dem Gerät. Schließt sich die App, geht nichts verloren,
// und das gespeicherte Training bleibt so lange, wie es war.
import { beschreibeAngaben, setzeAngabe, SKALEN } from '../angaben.js';
import { frageSchmerz } from '../angabenfragen.js';
import { ladeTraining, loescheTraining, speichereBearbeitung } from '../archiv.js';
import { schliesseAuswahl } from '../auswahl.js';
import { trainierteVarianten } from '../auswertung.js';
import { liesAntwort, schmerzKnopf, zeichneFrage, zeichneOrt } from '../befinden.js';
import { nenneTraining } from '../bezeichnung.js';
import { bild } from '../design.js';
import { frageDauer, frageLoeschen, frageSpeichern, schliesseDialog } from '../dialoge.js';
import { schliesseEintragMeldung } from '../eintraege.js';
import { bearbeitungen } from '../entwurf.js';
import { alsDatum, alsTag, alsUhr, sicher } from '../format.js';
import { schluesselVon } from '../fortschritt.js';
import { ladeKatalog } from '../katalog.js';
import { beschreibeGewicht, gewichtAm } from '../koerpergewicht.js';
import {
  baueEintraege, entferneAus, ergaenzeIn, fuegeEin, holeZurueck, lassAus, oeffne, ordneZu, setzeBeginn, setzeVariante,
  stelleWiederholungen, tausche, unterschiede, verschiebe,
} from '../korrektur.js';
import { ladeHistorie } from '../laufend.js';
import { buchVariantenVon } from '../levelup.js';
import { feiere, frageLevelups } from '../levelupfragen.js';
import { schliesseMeldung, zeigeMeldung } from '../meldung.js';
import { beschreibeTageswert } from '../messwerte.js';
import { bearbeiteTageswert } from '../messwerteintraege.js';
import { methoden } from '../methoden.js';
import { ladeProgramm } from '../programm.js';
import { regler } from '../regler.js';
import { alle } from '../speicher.js';
import { hatTrainiert, korrigiereDauer } from '../training.js';
import { bausteinKnopf, frageBausteine, frageUebung } from '../uebungswahl.js';
import { macheVerschiebbar } from '../verschieben.js';
import { vergissSchritte } from '../zahlen.js';
import { beschreibeSonne, beschreibeWetter, beschreibeWetterGenau, passtZu, QUELLENANGABE } from '../wetter.js';
import { WETTER_GEAENDERT } from '../wetterabruf.js';
import { baueZahlenfeld } from '../zahlenfeld.js';
import { liesZeitfelder, zeichneZeitfelder } from '../zeitfelder.js';
import { findePlatz, liesZuordnung, zeichneZuordnung } from '../zuordnung.js';
import { zeichneErgebnisse, zeichneGesamt } from '../zusammenfassung.js';

export function zeige(ort, id) {
  let verlassen = false;
  let raeumeAuf;

  Promise.all([ladeTraining(id), bearbeitungen.lies(id), ladeProgramm(), ladeKatalog(), ladeHistorie(), alle('koerpergewicht'), alle('tageswerte'), alle('wetter')])
    .then(([gespeichert, entwurf, programm, katalog, historie, gewichte, tageswerte, wetter]) => {
      if (verlassen) return;
      if (gespeichert || entwurf) raeumeAuf = baueAuf(ort, { gespeichert, entwurf, programm, katalog, historie, gewichte, tageswerte, wetter });
      else location.replace('#/verlauf');
    })
    .catch((fehler) => {
      if (!verlassen) ort.textContent = `Das Training lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
    });

  return () => {
    verlassen = true;
    raeumeAuf?.();
    schliesseAuswahl();
    schliesseDialog();
    schliesseMeldung('bearbeiten');
    schliesseEintragMeldung();
  };
}

function baueAuf(ort, { gespeichert, entwurf, programm, katalog, historie, gewichte, tageswerte: geladene, wetter: geladenesWetter }) {
  let training = entwurf ?? oeffne(gespeichert);
  let offene; // Gruppe, deren Zahlen und Übungen gerade zu sehen sind
  let beschaeftigt = false;
  let tageswerte = geladene;
  let wetter = geladenesWetter;
  const { id, methode } = training;
  // Verglichen wird mit dem, was davor war, nicht mit der alten Fassung.
  const andere = historie.filter((anderes) => anderes.id !== id);
  const bereich = document.createElement('div');
  ort.replaceChildren(bereich);
  const finde = (auswahl) => bereich.querySelector(auswahl);

  // Stand

  const hatAenderungen = () => !gespeichert || unterschiede(training, gespeichert).length > 0;

  function findeHindernis() {
    if (liesZeit() === undefined) return 'Trage Datum und Beginn ein.';
    if (training.beginn > Date.now()) return 'Dieser Zeitpunkt liegt in der Zukunft.';
    if (!hatTrainiert(training)) return 'Mindestens eine Übung muss dabei sein.';
    return '';
  }

  // Die Felder gibt es nur in der Übersicht. In einer Übung gilt, was dort zuletzt gültig war.
  const liesZeit = () => (finde('[name="datum"]') ? liesZeitfelder(bereich) : training.beginn);

  function merke(neu) {
    training = neu;
    bearbeitungen.merke(id, hatAenderungen() ? training : undefined).catch((fehler) => zeigeMeldung({
      id: 'bearbeiten', text: `Deine Änderung konnte nicht gesichert werden (${fehler?.name}). Speichere, bevor du die App schließt.`,
    }));
  }

  // Übersicht

  const kopf = (titel, aktion, beschreibung) => `
    <header class="kopf">
      <button class="kopf-knopf" type="button" data-aktion="${aktion}" aria-label="${beschreibung}">${bild('symbolZurueck')}</button>
      <h1>${titel}</h1>
    </header>`;

  // Alles, was von Datum und Zuordnung abhängt. Die Felder selbst bleiben stehen, sonst schließt sich auf dem iPhone die Auswahl.
  function aktualisiere() {
    const platz = findePlatz(programm, schluesselVon(training));
    const gewicht = gewichtAm(gewichte, alsTag(training.beginn));
    const erledigtVon = platz?.training && platz.training.id !== id ? platz.training : undefined;
    const hindernis = findeHindernis();
    finde('#name').textContent = nenneTraining(training, programm.plan);
    finde('#angaben').textContent = `${alsDatum(training.datum ?? alsTag(training.beginn))}, ${methoden[methode].name}`;
    finde('#gesamt').innerHTML = hatTrainiert(training)
      ? zeichneGesamt(training, katalog, andere, 'Davor gibt es kein gleiches Training zum Vergleichen.')
      : '';
    finde('#levelups').textContent = gespeicherteLevelups();
    finde('#gewicht').textContent = gewicht ? `Körpergewicht an dem Tag: ${beschreibeGewicht(gewicht.kg)}` : '';
    zeichneWetter();
    finde('#angaben-kurz').textContent = beschreibeAngaben(training.angaben) || 'nichts erfasst';
    finde('[data-aktion="schmerz"]').textContent = schmerzKnopf(training.angaben);
    finde('[data-aktion="schlaf"]').textContent = `Tageswert: ${beschreibeTageswert(tageswertDesTages()) || 'Schlaf und Stress eintragen'}`;
    finde('#zuordnung-hinweis').textContent = erledigtVon
      ? `Diese Einheit ist schon durch dein Training vom ${alsDatum(erledigtVon.datum)} erledigt. Wähle eine andere, wenn dieses Training im Programm zählen soll.`
      : '';
    finde('#hindernis').textContent = hindernis;
    finde('#speichern').disabled = Boolean(hindernis) || !hatAenderungen();
  }

  const tagDesTrainings = () => training.datum ?? alsTag(training.beginn);
  const tageswertDesTages = () => tageswerte.find(({ datum }) => datum === tagDesTrainings());

  // Das Wetter gehört zur gespeicherten Zeit. Zu einer eben geänderten passt es nicht und bleibt weg.
  function zeichneWetter() {
    const eintrag = wetter.find(({ trainingId }) => trainingId === id);
    const passt = eintrag && passtZu(eintrag, { beginn: training.beginn, datum: tagDesTrainings() });
    const feldWetter = finde('#wetter');
    if (!feldWetter) return; // Gerade ist eine einzelne Übung offen.
    feldWetter.hidden = !passt;
    if (!passt) return;
    finde('#wetter-kurz').textContent = beschreibeWetter(eintrag);
    finde('#wetter-genau').textContent = beschreibeWetterGenau(eintrag);
    finde('#wetter-sonne').textContent = beschreibeSonne(eintrag);
  }

  // Der Knopf „Schlaf“ speichert sofort, denn der Tageswert gehört nicht zum Training. Alles andere wartet auf „Speichern“.
  const zeichneAngaben = () => `
    <details class="woche abschnitt">
      <summary>Angaben <small class="leise" id="angaben-kurz"></small></summary>
      ${Object.keys(SKALEN).map((name) => zeichneFrage(name, training.angaben)).join('')}
      ${zeichneOrt(training.angaben)}
      <button class="knopf knopf-ruhig" type="button" data-aktion="schmerz"></button>
      <button class="knopf knopf-ruhig" type="button" data-aktion="schlaf"></button>
    </details>`;

  // „Level-up: Liegestütz, 5 kg“. Eine Variante, die nicht mehr dabei ist, verliert es beim Speichern.
  function gespeicherteLevelups() {
    const varianten = trainierteVarianten(baueEintraege(training).eintrag);
    const namen = (gespeichert?.levelups ?? []).filter(({ neueVarianteId }) => varianten.has(neueVarianteId))
      .map(({ neueVarianteId }) => katalog.nameVon(neueVarianteId));
    return namen.length > 0 ? `Level-up: ${namen.join(' · ')}` : '';
  }

  // „Speichern“ steht fest unter den Feldern statt in der mitlaufenden Leiste (Fehler in Safari, siehe testeintrag.js).
  function zeichneUebersicht() {
    bereich.innerHTML = `
      ${kopf(gespeichert ? 'Training' : 'Nachtragen', 'zurueck', 'Zurück zum Verlauf')}
      <div class="spalten">
        <div class="spalte">
          <h2 id="name"></h2>
          <p class="vorschau-angaben leise" id="angaben"></p>
          <div id="gesamt"></div>
          <p id="levelups"></p>
          <p class="leise" id="gewicht"></p>
          ${training.gruppen.length > 0
            ? zeichneErgebnisse(training, [...training.gruppen.keys()], katalog, { historie: andere, zurueckholen: 'Doch gemacht' })
            : '<p>Hier ist noch keine Übung. Füge mindestens eine hinzu.</p>'}
          ${training.gruppen.length > 1 ? `<p class="leise">Zum Verschieben ${methode === 'supersatz' ? 'ein Übungspaar' : 'eine Übung'} gedrückt halten und ziehen.</p>` : ''}
          <button class="knopf knopf-ruhig" type="button" data-aktion="hinzufuegen">${methode === 'supersatz' ? 'Übungspaar hinzufügen' : 'Übung hinzufügen'}</button>
        </div>
        <div class="spalte">
          ${zeichneAngaben()}
          <details class="woche" id="wetter" hidden>
            <summary>Wetter <small class="leise" id="wetter-kurz"></small></summary>
            <p id="wetter-genau"></p>
            <p id="wetter-sonne"></p>
            <p class="leise">${QUELLENANGABE}</p>
          </details>
          <div class="felder abschnitt">
            ${zeichneZeitfelder(training.beginn)}
            <label class="feld feld-breit">Zählt als ${zeichneZuordnung(programm, { methode, gewaehlt: schluesselVon(training), ausser: id })}</label>
            <p class="feld-breit" id="zuordnung-hinweis"></p>
            <label class="feld feld-breit">Notiz <textarea name="notiz" rows="3" maxlength="1000">${sicher(training.notiz)}</textarea></label>
          </div>
          <p id="hindernis"></p>
          <button class="knopf" type="button" id="speichern" data-aktion="speichern">Speichern</button>
          <button class="knopf knopf-ruhig" type="button" data-aktion="${gespeichert ? 'loeschen-training' : 'verwerfen'}">${gespeichert ? 'Training löschen' : 'Nachtrag verwerfen'}</button>
        </div>
      </div>`;
    aktualisiere();
  }

  // Eine Übung

  function zeichneGruppe() {
    const { uebungen } = training.gruppen[offene];
    const istPaar = methode !== 'zirkel' && uebungen.length > 1;
    const namen = uebungen.map((uebung) => `<span>${katalog.alsHtml(uebung)}</span>`).join('');
    const zweite = { supersatz: 'Zweite Übung hinzufügen', stufenintervall: 'Nachbrenner ergänzen' }[methode];
    bereich.innerHTML = `
      ${kopf('Zahlen und Dauer', 'weiter', 'Zurück zur Übersicht')}
      ${istPaar ? '' : `<h2 class="anzeige-uebung">${namen}</h2>`}
      <section class="eingabe" id="eingabe" data-ruhig></section>
      <button class="knopf knopf-ruhig" type="button" data-aktion="dauer">Dauer ${alsUhr(training.dauern[offene])} ändern</button>
      <h2 class="abschnitt">${uebungen.length > 1 ? 'Übungen' : 'Übung'} ändern</h2>
      ${uebungen.map((uebung, stelle) => `
        <div class="aendern-uebung">
          ${uebungen.length > 1 ? `<p>${katalog.alsHtml(uebung)}</p>` : ''}
          ${methode === 'zirkel' ? regler('wiederholungen', stelle, sicher(katalog.nenneMenge(uebung.varianteId, uebung.wiederholungen)), 'in jeder Runde', ['Weniger', 'Mehr']) : ''}
          ${bausteinKnopf(katalog, uebung.varianteId, stelle)}
          <div class="knopf-paar">
            <button class="knopf knopf-ruhig" type="button" data-aktion="tauschen" data-stelle="${stelle}">Tauschen</button>
            <button class="knopf knopf-ruhig" type="button" data-aktion="entfernen" data-stelle="${stelle}">Entfernen</button>
          </div>
        </div>`).join('')}
      ${zweite && uebungen.length < 2 ? `<button class="knopf knopf-ruhig" type="button" data-aktion="ergaenzen">${zweite}</button>` : ''}
      <button class="knopf knopf-ruhig" type="button" data-aktion="auslassen">Als ausgelassen markieren</button>
      <div class="los-leiste"><button class="knopf" type="button" data-aktion="weiter">Weiter</button></div>`;
    feld.zeichne(finde('#eingabe'));
  }

  const zeichne = () => (offene === undefined ? zeichneUebersicht() : zeichneGruppe());

  function uebernimm(neu) {
    merke(neu);
    feld.vergissWahl();
    zeichne();
  }

  const feld = baueZahlenfeld({
    katalog,
    historie: andere.filter(({ beginn }) => Date.parse(beginn) < training.beginn),
    stand: () => ({ training, gruppe: offene }),
    uebernimm: (neu) => {
      merke(neu);
      feld.vergissWahl();
      feld.zeichne(finde('#eingabe'));
    },
    zeichneNeu: () => feld.zeichne(finde('#eingabe')),
    jetzt: () => undefined, // Die echte Uhrzeit ist nachträglich nicht bekannt.
  });

  function oeffneGruppe(gruppe) {
    offene = gruppe;
    uebernimm(vergissSchritte(training));
    window.scrollTo(0, 0);
  }

  const waehle = (titel, zuerst, aktuell) =>
    frageUebung({ katalog, historie, gruppen: training.gruppen, titel, zuerst, aktuell });
  const bereicheDerGruppe = () => training.gruppen[offene].uebungen.map(({ varianteId }) => katalog.bereichVon(varianteId)).slice(0, 1);

  // Speichern und Löschen

  const verlasse = () => location.replace('#/verlauf');

  // Verhindert doppeltes Tippen und meldet Fehler, ohne dass etwas verloren geht.
  async function fuehreAus(aktion, fehlertext) {
    if (beschaeftigt) return;
    beschaeftigt = true;
    try {
      await aktion();
    } catch (fehler) {
      zeigeMeldung({ id: 'bearbeiten', text: `${fehlertext} (${fehler?.name}). Versuche es noch einmal.` });
    } finally {
      beschaeftigt = false;
    }
  }

  // Auch nachträglich fragt die App nach einer Kombination, die es noch nie gab. Was schon gespeichert war, ist geklärt.
  const speichere = () => fuehreAus(async () => {
    const levelups = await frageLevelups({
      training: baueEintraege(training).eintrag, andere, katalog,
      buchVarianten: buchVariantenVon(programm.plan, training),
      schonDa: gespeichert && trainierteVarianten(gespeichert.eintrag),
    });
    if (!levelups) return;
    await speichereBearbeitung(training, levelups);
    await feiere(levelups, katalog);
    verlasse();
    zeigeMeldung({ id: 'verlauf', text: gespeichert ? 'Änderungen gespeichert.' : 'Training nachgetragen.' });
  }, 'Das Training konnte nicht gespeichert werden');

  const verwirf = () => fuehreAus(async () => {
    await bearbeitungen.merke(id, undefined);
    verlasse();
  }, 'Das Verwerfen hat nicht geklappt');

  const loesche = () => fuehreAus(async () => {
    const macheRueckgaengig = await loescheTraining(id);
    verlasse();
    zeigeMeldung({
      id: 'verlauf', text: 'Training gelöscht.', knopf: 'Rückgängig', ruhig: true,
      aktion: async () => {
        try {
          await macheRueckgaengig();
          schliesseMeldung('verlauf');
          window.dispatchEvent(new Event('daten-geaendert'));
        } catch (fehler) {
          zeigeMeldung({ id: 'verlauf', text: `Das Zurückholen hat nicht geklappt (${fehler?.name}).` });
        }
      },
    });
  }, 'Das Training konnte nicht gelöscht werden');

  // Bedienung

  const aktionen = {
    ...feld.aktionen,

    bearbeiten: ({ gruppe }) => oeffneGruppe(Number(gruppe)),
    zurueckholen: ({ gruppe }) => uebernimm(holeZurueck(training, Number(gruppe))),
    weiter: () => oeffneGruppe(undefined),
    dauer: async () => {
      const gemessen = training.dauern[offene];
      const dauer = await frageDauer({ gemessen, geplant: training.gruppen[offene].dauerSekunden, herkunft: 'bisher eingetragen' });
      if (dauer !== undefined) uebernimm(korrigiereDauer(training, offene, dauer));
    },
    auslassen: () => {
      const neu = lassAus(training, offene);
      offene = undefined;
      uebernimm(neu);
    },
    wiederholungen: ({ stelle, richtung }) => uebernimm(stelleWiederholungen(
      training, offene, Number(stelle), Number(richtung), katalog.schrittVon(training.gruppen[offene].uebungen[stelle].varianteId))),
    bausteine: async ({ stelle }) => {
      const { varianteId } = training.gruppen[offene].uebungen[stelle];
      const neue = await frageBausteine({ katalog, historie, gruppen: training.gruppen, varianteId });
      if (neue) uebernimm(setzeVariante(training, offene, Number(stelle), neue));
    },
    tauschen: async ({ stelle }) => {
      const { varianteId: aktuell } = training.gruppen[offene].uebungen[stelle];
      const neue = await waehle('Übung tauschen', [katalog.bereichVon(aktuell)], aktuell);
      if (neue && neue !== aktuell) uebernimm(tausche(training, offene, Number(stelle), neue, katalog.artenVon(neue)));
    },
    entfernen: ({ stelle }) => {
      const neu = entferneAus(training, offene, Number(stelle));
      if (neu.gruppen.length < training.gruppen.length) offene = undefined;
      uebernimm(neu);
    },
    ergaenzen: async () => {
      const neue = await waehle('Zweite Übung wählen', bereicheDerGruppe());
      if (neue) uebernimm(ergaenzeIn(training, offene, neue));
    },
    hinzufuegen: async () => {
      const neue = await waehle(methode === 'supersatz' ? 'Erste Übung wählen' : 'Übung hinzufügen', []);
      if (!neue) return;
      const neu = fuegeEin(training, neue, katalog.artenVon(neue));
      const zweite = methode === 'supersatz' ? await waehle('Zweite Übung wählen', []) : undefined;
      uebernimm(zweite ? ergaenzeIn(neu, neu.gruppen.length - 1, zweite) : neu);
    },

    skala: (_, knopf) => {
      merke(setzeAngabe(training, ...liesAntwort(knopf)));
      aktualisiere();
    },
    schmerz: async () => {
      const antwort = await frageSchmerz(training.angaben?.schmerz);
      if (!antwort) return;
      merke(setzeAngabe(training, 'schmerz', antwort === 'loeschen' ? undefined : antwort));
      aktualisiere();
    },
    schlaf: () => bearbeiteTageswert({ datum: tagDesTrainings() }, tageswerte, alsTag(Date.now()), async () => {
      tageswerte = await alle('tageswerte');
      if (bereich.isConnected && offene === undefined) aktualisiere();
    }),

    speichern: speichere,
    verwerfen: async () => {
      if (await frageSpeichern({ moeglich: false }) === 'verwerfen') verwirf();
    },
    'loeschen-training': async () => {
      const { eintrag } = gespeichert;
      if (await frageLoeschen({ name: nenneTraining(eintrag, programm.plan), tag: alsDatum(eintrag.datum) })) loesche();
    },
    zurueck: async () => {
      if (!hatAenderungen()) {
        verlasse();
        return;
      }
      const antwort = await frageSpeichern({ moeglich: !findeHindernis() });
      if (antwort === 'speichern') speichere();
      if (antwort === 'verwerfen') verwirf();
    },
  };

  bereich.addEventListener('click', ({ target }) => {
    const knopf = target.closest('[data-aktion]');
    if (knopf && !beschaeftigt) aktionen[knopf.dataset.aktion](knopf.dataset, knopf);
  });

  bereich.addEventListener('change', ({ target }) => {
    if (target.name === 'datum' || target.name === 'uhrzeit') {
      const beginn = liesZeitfelder(bereich);
      if (beginn !== undefined) merke(setzeBeginn(training, beginn));
      aktualisiere();
    }
    if (target.name === 'zuordnung') {
      const ziel = liesZuordnung(programm, target.value);
      if (ziel) merke(ordneZu(training, ziel));
      aktualisiere();
    }
  });
  bereich.addEventListener('input', ({ target }) => {
    if (target.name !== 'notiz') return;
    merke({ ...training, notiz: target.value });
    aktualisiere();
  });

  macheVerschiebbar(bereich, {
    findeEintrag: (ziel) => {
      const element = ziel.closest('.ergebnisse > li');
      return element && { element, eintraege: [...element.parentElement.children] };
    },
    beimAblegen: (element, von, nach) => uebernimm(verschiebe(training, von, nach)),
  });

  zeichne();

  // Kommt das Wetter erst an, während das Training offen ist, erscheint es ohne Neuzeichnen. Eingaben bleiben stehen.
  const ladeWetter = () => alle('wetter').then((neues) => {
    wetter = neues;
    if (bereich.isConnected) zeichneWetter();
  }).catch(() => {});
  window.addEventListener(WETTER_GEAENDERT, ladeWetter);
  return () => window.removeEventListener(WETTER_GEAENDERT, ladeWetter);
}
