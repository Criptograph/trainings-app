// Export, Import und Erinnerung (Konzept, Kapitel 9.8).
import { baueDatei, beschreibeImport, istExportFaellig, liesDatei } from './abgleich.js';
import { alsTag } from './format.js';
import { schliesseMeldung, zeigeMeldung } from './meldung.js';
import {
  alleBereiche, liesEinstellung, macheImportRueckgaengig, setzeEinstellung, uebernimmImport,
} from './speicher.js';
import { teileDatei } from './teilen.js';

const aufDemIPhone = /iPhone|iPod/.test(navigator.userAgent);
export const sendenName = aufDemIPhone ? 'Ans MacBook senden' : 'Ans iPhone senden';

const melde = (text, mehr) => zeigeMeldung({ id: 'uebertragung', text, ...mehr });

// Der sichtbare Bildschirm zeichnet sich daraufhin neu.
const meldeNeueDaten = () => window.dispatchEvent(new Event('daten-geaendert'));

// Export

async function baueExport() {
  // Die Zeit steht vor dem Lesen fest. Was danach geändert wird, gilt als noch nicht exportiert.
  const jetzt = new Date();
  const erstellt = jetzt.toISOString();
  const bereiche = await alleBereiche();
  const zahl = (wert) => String(wert).padStart(2, '0');
  return {
    erstellt,
    name: `trainings-app-export-${alsTag(jetzt)}-${zahl(jetzt.getHours())}${zahl(jetzt.getMinutes())}`,
    inhalt: JSON.stringify(baueDatei(bereiche, erstellt)),
    leer: Object.values(bereiche).every((eintraege) => eintraege.length === 0),
  };
}

let wartenderExport;

// danach: läuft nur, wenn die Datei wirklich gesendet oder gespeichert ist
export async function sendeExport({ danach } = {}) {
  const datei = wartenderExport ?? await baueExport().catch(() => undefined);
  wartenderExport = undefined;
  if (!datei) {
    melde('Der Export hat nicht geklappt. Öffne die App neu und versuche es noch einmal.');
    return;
  }
  if (datei.leer) {
    melde('Es gibt noch nichts zu senden. Importiere zuerst deinen Plan.');
    return;
  }

  try {
    const { ergebnis, name } = await teileDatei(datei.name, datei.inhalt);
    if (ergebnis === 'abgebrochen') return;
    await setzeEinstellung('letzterExport', datei.erstellt);
    schliesseMeldung('erinnerung');
    melde(ergebnis === 'gesendet'
      ? 'Export gesendet.'
      : `Export gespeichert: ${name} liegt im Ordner „Downloads“.`);
    meldeNeueDaten();
    danach?.();
  } catch (fehler) {
    if (fehler.name === 'NotAllowedError') {
      // Das Vorbereiten hat zu lange gedauert. Beim nächsten Tipp ist die Datei sofort bereit.
      wartenderExport = datei;
      setTimeout(() => { wartenderExport = undefined; }, 60000);
      melde('Die Datei ist fertig.', { knopf: sendenName, aktion: () => sendeExport({ danach }) });
    } else {
      melde(`Das Senden hat nicht geklappt (${fehler.name}).`);
    }
  }
}

// Import

export async function importiere(datei) {
  let bereiche;
  try {
    ({ bereiche } = liesDatei(await datei.text()));
  } catch (fehler) {
    melde(fehler.message);
    return;
  }
  try {
    const aenderungen = await uebernimmImport(bereiche);
    const text = beschreibeImport(aenderungen);
    if (aenderungen.length === 0) {
      melde(text);
      return;
    }
    melde(text, { knopf: 'Rückgängig', aktion: nimmImportZurueck, ruhig: true });
    meldeNeueDaten();
  } catch (fehler) {
    melde(`Der Import hat nicht geklappt (${fehler?.name}). Es wurde nichts verändert.`);
  }
}

export async function nimmImportZurueck() {
  try {
    await macheImportRueckgaengig();
    melde('Der letzte Import ist rückgängig gemacht.');
    meldeNeueDaten();
  } catch (fehler) {
    melde(`Das Rückgängigmachen hat nicht geklappt (${fehler?.name}). Es wurde nichts verändert.`);
  }
}

export function waehleImportDatei() {
  const auswahl = document.getElementById('import-auswahl');
  auswahl.value = '';
  auswahl.click();
}

export function starteUebertragung() {
  document.getElementById('import-auswahl').addEventListener('change', ({ target }) => {
    if (target.files[0]) importiere(target.files[0]);
  });

  // Eine Datei darf überall ins Fenster gezogen werden.
  const hatDatei = (ereignis) => ereignis.dataTransfer?.types.includes('Files');
  window.addEventListener('dragover', (ereignis) => {
    if (!hatDatei(ereignis)) return;
    ereignis.preventDefault();
    document.body.classList.add('zieht-datei');
  });
  window.addEventListener('dragleave', (ereignis) => {
    if (!ereignis.relatedTarget) document.body.classList.remove('zieht-datei');
  });
  window.addEventListener('drop', (ereignis) => {
    document.body.classList.remove('zieht-datei');
    if (!hatDatei(ereignis)) return;
    ereignis.preventDefault();
    if (ereignis.dataTransfer.files[0]) importiere(ereignis.dataTransfer.files[0]);
  });

  pruefeErinnerung();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') pruefeErinnerung();
  });
}

// Erinnerung

let geschlossenAm;

async function pruefeErinnerung() {
  if (geschlossenAm === new Date().toDateString()) return;
  try {
    const [an, letzterExport, ersteAenderung, letzteAenderung] = await Promise.all(
      ['erinnerung', 'letzterExport', 'ersteAenderung', 'letzteAenderung'].map(liesEinstellung));
    if (an === false || !istExportFaellig({ letzterExport, ersteAenderung, letzteAenderung })) return;

    const tage = Math.floor((Date.now() - Date.parse(letzterExport)) / (24 * 60 * 60 * 1000));
    zeigeMeldung({
      id: 'erinnerung',
      spaeter: true,
      text: letzterExport
        ? `Dein letzter Export ist ${tage} Tage her.`
        : 'Du hast deine Daten auf diesem Gerät noch nie exportiert.',
      knopf: sendenName,
      aktion: () => sendeExport(),
      beimSchliessen: () => { geschlossenAm = new Date().toDateString(); },
    });
  } catch { /* Ohne Speicher gibt es nichts zu erinnern. */ }
}
