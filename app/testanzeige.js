// Zeichnet die Stationen eines Testtermins (Auftrag, Schritt A3). Hier entsteht nur HTML, die Bedienung steht in bildschirme/testlauf.js.
import { alsUhr, sicher } from './format.js';
import { zeichneAuswahl } from './skala.js';
import { aktuelleStation, alsEintraege, felderDer, hatAusgelassen, hatSchmerz, massVon, naechsterPlatz, phaseImStufentest, versucheDer } from './testablauf.js';
import { feldname } from './testfragen.js';
import { MESSARTEN, MESSGROESSEN, nenneTestMitStufe, RUHIGES, stationVon, TESTS } from './testkatalog.js';
import { beschreibeErgebnis, beschreibeVersuch, ergebnisseVon } from './testwertung.js';
import { zeichneMitte } from './uhrbild.js';

// Uhr und Licht der Tests, siehe methoden.js
export const TEST_UHR = { uhr: 'ziffern', licht: 'rand' };

export const nenneStation = ({ name, stufe }) => (Object.hasOwn(TESTS, name) ? nenneTestMitStufe(name, stufe) : RUHIGES[name].name);

const liste = (punkte) => `<ul class="aenderungen">${punkte.map((punkt) => `<li>${sicher(punkt)}</li>`).join('')}</ul>`;

function beschreibeProben({ proben, seiten, messgroessen }) {
  const wie = proben === 1 ? 'eine Probe' : `${proben} Proben`;
  const wo = [messgroessen.length > 1 && 'Richtung', seiten && 'Seite'].filter(Boolean).join(' und ');
  return `Mach zuerst ${wie}${wo ? ` je ${wo}` : ''}. ${proben === 1 ? 'Sie wird' : 'Sie werden'} nicht eingetragen.`;
}

function beschreibeSeiten({ seite, wechsel, versuche, art }, startseite) {
  const andere = startseite === 'links' ? 'rechts' : 'links';
  const folge = versuche === 1 ? `Beginne mit ${startseite}, danach kommt ${andere}.`
    : wechsel ? `Beginne mit ${startseite} und wechsle nach jedem Versuch die Seite.` : `Erst alle Versuche ${startseite}, dann ${andere}.`;
  return `„Links“ und „rechts“ meint ${seite}.${art === 'messen' ? ` ${folge}` : ''}`;
}

function zeichneAnleitung(termin) {
  const { name, stufe, startseite } = aktuelleStation(termin);
  const angaben = stationVon(name);
  return `
    <h2>${sicher(nenneStation({ name, stufe }))}</h2>
    ${liste([
      ...angaben.anleitung, ...(angaben.teile ?? []).map((teil) => `${angaben.dauer / angaben.teile.length} Sekunden: ${teil}`), ...(stufe > 1 ? [angaben.schwerer.hinweis] : []),
      ...(angaben.proben ? [beschreibeProben(angaben)] : []), ...(angaben.seiten ? [beschreibeSeiten(angaben, startseite)] : []),
    ])}
    ${angaben.ende ? `<p><strong>Ende:</strong> ${sicher(angaben.ende)}</p>` : ''}`;
}

const zurueckKnopf = (termin) => (termin.station === 0 ? '' : `
  <button class="knopf knopf-ruhig" type="button" data-aktion="zurueck">Zurück zu „${sicher(nenneStation(termin.stationen[termin.station - 1]))}“</button>`);

const zeichneSchmerz = (termin) => (hatSchmerz(termin)
  ? '<p class="hinweis">Schmerz beendet diesen Test. Lass auch die nächsten Tests aus, die dieselbe Stelle belasten. Über das Kreuz oben kannst du den Termin beenden, deine Werte bleiben.</p>' : '');

const PAUSE = '<p class="hinweis" id="pause" hidden></p>';

// Versuche mit Stoppuhr oder Metronom, zum Antippen und Ändern
function zeichneVersuche(termin) {
  const { name } = aktuelleStation(termin);
  const zeilen = versucheDer(termin).map((versuch, stelle) => ({ versuch, stelle })).filter(({ versuch }) => !versuch.ausgelassen);
  if (zeilen.length === 0) return ''; // immer so beim Aufwärmen und Sitzen, dort gibt es keine Einheit
  const { einheit } = massVon(name, termin.messart);
  return `<ul class="ergebnisse">${zeilen.map(({ versuch: { seite, wert, grund, einheit: eigene }, stelle }) => {
    const inhalt = `
      <span class="karte-uebungen"><span>${sicher([seite, beschreibeVersuch({ test: name, einheit: eigene ?? einheit, wert })].filter(Boolean).join(': '))}</span>
        ${grund ? `<small class="leise">zählt nicht: ${sicher(grund)}</small>` : ''}</span>`;
    // Ein abgebrochener Stufentest ist keine Zahl, die sich verbessern ließe.
    return `<li>${eigene ? `<div class="zeile">${inhalt}</div>`
      : `<button type="button" data-aktion="aendern" data-stelle="${stelle}">${inhalt}<span class="karte-dauer"><small>Ändern</small></span></button>`}</li>`;
  }).join('')}</ul>`;
}

const TAKT_HINWEIS = `
  <p class="hinweis">Stummschalter aus? Sonst hörst du den Takt nicht. Mach das iPhone laut und leg es so hin, dass du es siehst.</p>
  <button class="knopf knopf-ruhig" type="button" data-aktion="takt">Takt anhören</button>`;

export function zeichneBereit(termin) {
  const { name } = aktuelleStation(termin);
  const { art, takt, versuche } = stationVon(name);
  const platz = art === 'takt' || art === 'halten' ? naechsterPlatz(termin) : undefined;
  const wer = [platz?.seite, (versuche > 1 || platz?.nummer > 1) && platz && `Versuch ${platz.nummer}`].filter(Boolean).join(', ');
  return `
    ${zeichneAnleitung(termin)}
    ${zeichneVersuche(termin)}
    ${art !== 'stufentest' ? '' : zeichneAuswahl({ name: 'messart', frage: 'Wie misst du deinen Puls?', optionen: Object.entries(MESSARTEN), gewaehlt: termin.messart, aktion: 'messart' })}
    ${art === 'stufentest' ? '<p class="leise">Bleib immer bei derselben Art, sonst lassen sich die Werte nicht vergleichen. Von Hand zählst du 15 Sekunden mit, die App gibt das Zeichen.</p>' : ''}
    ${takt ? TAKT_HINWEIS : ''}
    ${PAUSE}
    ${zurueckKnopf(termin)}
    <div class="los-leiste knopf-paar">
      <button class="knopf knopf-ruhig" type="button" data-aktion="${platz ? 'auslassen' : 'weiter'}">Auslassen</button>
      <button class="knopf" type="button" data-aktion="starten">Start${wer ? ` ${wer}` : ''}</button>
    </div>`;
}

// Alles, was sich beim Laufen ändert, füllt beschreibeLauf().
export function zeichneLauf(termin) {
  const { name } = aktuelleStation(termin);
  const { art, takt, ende } = stationVon(name);
  const platz = art === 'takt' || art === 'halten' ? naechsterPlatz(termin) : undefined;
  const stoppName = { takt: 'Fertig', halten: 'Stopp', stufentest: 'Abbrechen', zeit: 'Weiter' }[art];
  return `
    <section class="anzeige" data-zustand="bereit">
      <h2 class="anzeige-uebung"><span>${sicher(nenneStation(aktuelleStation(termin)))}</span>${platz?.seite ? `<span>${platz.seite}</span>` : ''}</h2>
      ${zeichneMitte(TEST_UHR.uhr, takt ? `<p class="takt" aria-hidden="true">${takt.worte.map((wort) => `<span>${wort}</span>`).join('')}</p>` : '')}
    </section>
    ${takt ? '<p class="hinweis" id="ton-hinweis" hidden>Kein Ton? Tipp einmal auf den Bildschirm.</p>' : ''}
    <p class="leise" id="wach-hinweis" hidden>Dein Bildschirm kann ausgehen. Tipp zwischendurch darauf, damit er an bleibt.</p>
    ${art === 'stufentest' ? `<div id="puls" hidden>${zeichnePuls(termin, true)}</div>` : ''}
    ${ende ? `<p class="leise" id="ende"><strong>Ende:</strong> ${sicher(ende)}</p>` : ''}
    <div class="los-leiste knopf-paar" id="stopp">
      <button class="knopf ${art === 'stufentest' ? 'knopf-ruhig' : ''}" type="button" data-aktion="${art === 'zeit' ? 'weiter' : 'stoppen'}">${stoppName}</button>
    </div>`;
}

// „Weiter“ steht hier fest unter den Feldern statt in der mitlaufenden Leiste (Fehler in Safari, siehe testeintrag.js).
// Solange die Uhr läuft, ist es versteckt. Wann es kommt, sagt pulsIstDa() in testablauf.js.
const zeichnePuls = (termin, laeuft = false) => `
  <form novalidate>
    ${zeichneFelder(termin)}
    <p class="hindernis" role="alert"></p>
    <button class="knopf" type="submit"${laeuft ? ' hidden' : ''}>Weiter</button>
  </form>`;

export const zeichnePulsFertig = (termin) => `<h2>Stufentest</h2>${zeichnePuls(termin)}${zurueckKnopf(termin)}`;

// Wie weit die Zahl gefüllt ist, von 0 bis 1. Ohne festes Ende ist sie immer ganz gefüllt.
export function anteilVon(termin, sekunden) {
  const { takt, dauer, hoechstens } = stationVon(aktuelleStation(termin).name);
  const ganz = takt?.dauer ?? dauer ?? hoechstens;
  return ganz ? Math.min(1, Math.max(0, sekunden / ganz)) : 1;
}

// Antwort: { uhr, lage, rest, zustand, puls } für die Anzeige, zehnmal pro Sekunde. sekunden seit 0:00, im Vorlauf negativ
export function beschreibeLauf(termin, sekunden) {
  const { art, dauer, teile, hoechstens } = stationVon(aktuelleStation(termin).name);
  if (sekunden < 0) return { uhr: String(Math.ceil(-sekunden)), lage: 'Mach dich bereit', rest: '', zustand: 'vorlauf' };
  if (art === 'stufentest') return beschreibeStufentest(phaseImStufentest(sekunden), termin.messart === 'gezaehlt');
  if (art === 'zeit') {
    const rest = Math.ceil(dauer - sekunden);
    if (rest <= 0) return { uhr: alsUhr(0), lage: 'Zeit um', rest: '', zustand: 'um' };
    const teil = teile && Math.floor(sekunden / (dauer / teile.length));
    return { uhr: alsUhr(rest), lage: teile?.[teil] ?? 'Bleib ruhig sitzen', rest: teile?.[teil + 1] ? `Danach: ${teile[teil + 1]}` : '', zustand: 'laeuft' };
  }
  return { uhr: alsUhr(Math.floor(sekunden)), lage: '', rest: hoechstens ? `höchstens ${alsUhr(hoechstens)}` : '', zustand: 'laeuft' };
}

function beschreibeStufentest({ name, rest, messgroesse }, vonHand) {
  const zweites = messgroesse === 'pulsNach60';
  const texte = {
    steigen: ['', '', 'laeuft'],
    hinsetzen: ['Sofort hinsetzen', vonHand ? 'Finger an den Puls' : 'Puls gleich ablesen', 'laeuft'],
    zaehlen: vonHand ? ['Jetzt zählen!', 'Jeden Schlag, bis der Ton kommt', 'training']
      : ['Puls jetzt ablesen', zweites ? 'Das ist der Puls nach 60 Sekunden' : 'Trag ihn unten ein', 'training'],
    warten: ['Ruhig sitzen bleiben', 'Trag deine erste Zahl ein', 'laeuft'],
    gleich: [vonHand ? 'Gleich noch einmal zählen' : 'Gleich noch einmal ablesen', vonHand ? 'Finger an den Puls' : '', 'laeuft'],
    fertig: ['Fertig', 'Trag deine Zahlen ein', 'laeuft'],
  };
  const [lage, zusatz, zustand] = texte[name];
  const eintragen = vonHand ? ['warten', 'gleich', 'fertig'].includes(name) || zweites : name !== 'steigen';
  return { uhr: alsUhr(rest), lage, rest: zusatz, zustand, puls: eintragen, steigt: name === 'steigen' };
}

// Zahl nach Stoppuhr oder Metronom. vorschlag: gestoppte Sekunden. moeglich: Wiederholungen, die im Takt höchstens gingen
export function zeichneEingabe(termin, { vorschlag, moeglich }) {
  const { name, stufe } = aktuelleStation(termin);
  const { einheit } = massVon(name, termin.messart);
  const { seite } = naechsterPlatz(termin);
  return `
    <h2>${sicher([nenneTestMitStufe(name, stufe), seite].filter(Boolean).join(', '))}</h2>
    <form novalidate>
      <label class="feld">${einheit === 'sekunden' ? 'Gehaltene Sekunden' : 'Saubere Wiederholungen'}
        <input type="text" inputmode="numeric" name="zahl" value="${vorschlag ?? ''}" maxlength="4" autocomplete="off" enterkeyhint="done"></label>
      <p class="leise">${einheit === 'sekunden' ? 'Hast du zu spät gestoppt, ändere die Zahl.' : `Im Takt gingen in dieser Zeit höchstens ${moeglich}.`}</p>
      <p class="hindernis" role="alert"></p>
      <button class="knopf" type="submit">Speichern</button>
      <button class="knopf knopf-ruhig" type="button" data-aktion="ungueltig">Der Versuch zählt nicht</button>
    </form>`;
}

// Eintragen in Felder, bei zwei Seiten nebeneinander
export function zeichneFelder(termin) {
  const { name } = aktuelleStation(termin);
  const { seiten, vorzeichen, versuche, art } = TESTS[name];
  const { einheit } = massVon(name, termin.messart);
  const zeichneZelle = (zelle, titel, sichtbar) => {
    if (!zelle) return '<div></div>';
    const { schluessel, text, vorzeichen: gewaehlt, grund } = zelle;
    return `
      <div class="feld ${grund ? 'zaehlt-nicht' : ''}">
        ${sichtbar ? `<label for="feld-${schluessel}">${titel}</label>` : ''}
        <input type="text" inputmode="${einheit === 'cm' ? 'decimal' : 'numeric'}" id="feld-${schluessel}" data-feld="${schluessel}" ${sichtbar ? '' : `aria-label="${sicher(titel)}"`}
          value="${sicher(text)}" maxlength="6" autocomplete="off" enterkeyhint="done">
        ${vorzeichen ? `<select data-vorzeichen="${schluessel}" aria-label="${sicher(titel)}: Richtung"><option value="">Bitte wählen</option>${Object.entries(vorzeichen)
          .map(([wert, wort]) => `<option value="${wert}" ${wert === gewaehlt ? 'selected' : ''}>${wort}</option>`).join('')}</select>` : ''}
        ${grund ? `<small>zählt nicht: ${sicher(grund)}</small>` : ''}
      </div>`;
  };
  return [...Map.groupBy(felderDer(termin), ({ messgroesse }) => messgroesse)].map(([messgroesse, zeilen]) => {
    const titel = MESSGROESSEN[messgroesse];
    if (!seiten) {
      return zeilen.map(({ nummer, zellen: [zelle] }) => zeichneZelle(zelle,
        [art === 'stufentest' ? `${titel}, ` : '', art === 'stufentest' || zeilen.length === 1 ? feldname(einheit) : `Versuch ${nummer}, ${feldname(einheit)}`].join(''), true)).join('');
    }
    const kopf = [...new Set(zeilen.flatMap(({ zellen }) => zellen.map((zelle) => zelle?.seite)).filter(Boolean))];
    return `
      ${titel ? `<h3 class="unterteilung">Weite ${titel}</h3>` : ''}
      <div class="raster" role="group" aria-label="${sicher(titel ?? TESTS[name].name)}">
        <span class="leise">${feldname(einheit) === 'Zentimeter' ? 'cm' : ''}</span>${kopf.map((seite) => `<strong>${seite}</strong>`).join('')}
        ${zeilen.map(({ nummer, zellen }) => `<span class="leise">${versuche > 1 ? nummer : ''}</span>${zellen.map((zelle) =>
          zeichneZelle(zelle, [titel, zelle?.seite, `Versuch ${nummer}`].filter(Boolean).join(', '), false)).join('')}`).join('')}
      </div>`;
  }).join('');
}

export const zeichneFeldstation = (termin) => `
  ${zeichneAnleitung(termin)}
  ${PAUSE}
  <form novalidate>
    ${zeichneFelder(termin)}
    ${zeichneSchmerz(termin)}
    <p class="hindernis" role="alert"></p>
    <button class="knopf" type="submit">Weiter</button>
    <button class="knopf knopf-ruhig" type="button" data-aktion="feldUngueltig">Ein Versuch zählt nicht</button>
  </form>
  ${zurueckKnopf(termin)}`;

export const zeichneFertig = (termin) => `
  <h2>${sicher(nenneStation(aktuelleStation(termin)))}</h2>
  ${zeichneVersuche(termin) || '<p class="leise">Ausgelassen.</p>'}
  ${zeichneSchmerz(termin)}
  ${hatAusgelassen(termin) ? '<button class="knopf knopf-ruhig" type="button" data-aktion="nachholen">Doch messen</button>' : ''}
  ${zurueckKnopf(termin)}
  <div class="los-leiste"><button class="knopf" type="button" data-aktion="weiter">Weiter</button></div>`;

// Ergebnisse je Test. zusatz(ergebnis): HTML neben dem Wert, zum Beispiel der Wert vom letzten Mal
export function zeichneErgebnisse(versuche, stammdaten, zusatz = () => '') {
  const nachTest = Map.groupBy(ergebnisseVon(versuche, stammdaten), ({ test, stufe }) => nenneTestMitStufe(test, stufe));
  return [...nachTest].map(([name, ergebnisse]) => `
    <section class="einheit">
      <h3>${sicher(name)}</h3>
      <dl class="testwerte">${ergebnisse.map((ergebnis) => `
        <div><dt>${sicher([MESSGROESSEN[ergebnis.messgroesse], ergebnis.seite].filter(Boolean).join(', ') || 'Ergebnis')}</dt>
          <dd><strong>${sicher(beschreibeErgebnis(ergebnis))}</strong>${zusatz(ergebnis)}</dd></div>`).join('')}</dl>
    </section>`).join('');
}

export function zeichneAbschluss(termin, stammdaten) {
  const versuche = alsEintraege(termin, { ende: Date.now() }).slice(1).map(([, eintrag]) => eintrag);
  return `
    <h2>Alles gemessen</h2>
    ${zeichneErgebnisse(versuche, stammdaten) || '<p class="leise">Kein gültiger Wert.</p>'}
    <form novalidate>
      <label class="feld">War etwas anders als sonst? <textarea name="notiz" rows="3" maxlength="500">${sicher(termin.notiz ?? '')}</textarea></label>
      <button class="knopf" type="submit">${versuche.length > 0 ? 'Termin speichern' : 'Schließen'}</button>
    </form>
    ${zurueckKnopf(termin)}`;
}
