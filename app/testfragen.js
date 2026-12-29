// Fenster rund um einen Test: Versuch ändern, Versuch für ungültig erklären, Termin unterbrechen (Auftrag, Schritt A3).
import { frage } from './dialoge.js';
import { frageMesswert } from './messwertfragen.js';
import { pruefeWert } from './testablauf.js';
import { gruendeFuer, TESTS } from './testkatalog.js';

const ANDERER = 'Anderer Grund';

// Ungültig wird ein Versuch nur mit Grund. gueltig: Text für „Er zählt“, ohne ihn muss ein Grund gewählt werden
function grundFelder(test, grund, gueltig) {
  const gruende = gruendeFuer(test);
  const eigener = grund && !gruende.includes(grund);
  return [
    {
      art: 'wahl', name: 'grund', titel: gueltig ? 'Zählt der Versuch?' : 'Warum zählt er nicht?', wert: eigener ? ANDERER : grund,
      werte: [['', gueltig ?? 'Bitte wählen'], ...[...gruende, ANDERER].map((einer) => [einer, gueltig ? `Nein: ${einer}` : einer])],
    },
    { art: 'text', name: 'eigener', titel: `Bei „${ANDERER}“: Was war los?`, wert: eigener ? grund : undefined },
  ];
}
const pruefeGrund = ({ grund, eigener }) => (grund === ANDERER && !eigener ? 'Schreib kurz auf, warum der Versuch nicht zählt.' : '');
const grundAus = ({ grund, eigener }) => (grund === ANDERER ? eigener : grund);

const FELDNAMEN = { wiederholungen: 'Wiederholungen', sekunden: 'Sekunden', cm: 'Zentimeter', schlaegeIn15s: 'Schläge in 15 Sekunden', schlaegeProMinute: 'Schläge pro Minute' };
export const feldname = (einheit) => FELDNAMEN[einheit];

// versuch: { test, einheit, messart, wert, grund }. nurUngueltig: Der Nutzer hat schon gesagt, dass er nicht zählt.
// Antwort: { wert, grund } oder undefined
export async function frageVersuch(versuch, { ueberschrift, nurUngueltig }) {
  const { test, einheit, messart, wert, grund } = versuch;
  const { vorzeichen } = TESTS[test];
  const antwort = await frageMesswert({
    ueberschrift,
    hinweise: [nurUngueltig && 'Der Wert bleibt sichtbar, zählt aber nicht mit.'],
    felder: [
      { art: 'zahl', name: 'zahl', titel: feldname(einheit), wert: wert === undefined ? undefined : Math.abs(wert) },
      ...(vorzeichen ? [{ art: 'wahl', name: 'richtung', titel: 'Richtung', wert: wert < 0 ? 'minus' : 'plus', werte: Object.entries(vorzeichen) }] : []),
      ...grundFelder(test, grund, nurUngueltig ? undefined : 'Ja'),
    ],
    pruefe: (angaben) => {
      if (angaben.zahl === null) return 'Trage eine Zahl ein.';
      if (nurUngueltig && !angaben.grund) return 'Wähle einen Grund.';
      return pruefeWert(test, messart, angaben.zahl) || pruefeGrund(angaben);
    },
  });
  if (!antwort) return undefined;
  return { wert: antwort.richtung === 'minus' && antwort.zahl ? -antwort.zahl : antwort.zahl, grund: grundAus(antwort) };
}

// zellen: ausgefüllte Felder als [{ schluessel, name, grund }]. Antwort: { schluessel, grund }, ohne Grund zählt er wieder
export async function frageUngueltig(test, zellen) {
  const antwort = await frageMesswert({
    ueberschrift: 'Ein Versuch zählt nicht',
    hinweise: ['Der Wert bleibt sichtbar, zählt aber nicht mit. Dafür bekommst du einen weiteren Versuch, den du auch auslassen darfst. Nur Schmerz beendet den Test.'],
    felder: [
      { art: 'wahl', name: 'schluessel', titel: 'Welcher Versuch?', werte: zellen.map(({ schluessel, name, grund }) => [schluessel, `${name}${grund ? ' (zählt nicht)' : ''}`]) },
      ...grundFelder(test, undefined, 'Doch, er zählt'),
    ],
    pruefe: pruefeGrund,
  });
  return antwort && { schluessel: antwort.schluessel, grund: grundAus(antwort) };
}

// Antwort: 'spaeter', 'beenden' oder undefined, wenn es weitergehen soll
export async function frageTestabbruch(mitWerten) {
  const antwort = await frage(`
    <h2 id="frage-titel">Test unterbrechen?</h2>
    <p>Deine Werte sind auf diesem Gerät gesichert. Eine Messung, die gerade läuft, beginnt danach von vorn.</p>
    <button class="knopf" type="button" data-antwort="">Weiter testen</button>
    <button class="knopf knopf-ruhig" type="button" data-antwort="spaeter">Später weitermachen</button>
    <button class="knopf knopf-ruhig" type="button" data-antwort="beenden">Termin beenden</button>
    <p class="leise">${mitWerten ? 'Beendest du ihn jetzt, bleibt er mit allen Werten als abgebrochener Termin stehen.' : 'Du hast noch nichts gemessen. Beendest du ihn, wird nichts gespeichert.'}</p>`);
  return antwort || undefined;
}
