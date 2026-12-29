// Regeln für Export, Import, Rückgängig und Erinnerung (Konzept, Kapitel 9.8 und 10.3).
// Hier wird nur gerechnet, nichts gespeichert. Tests: werkzeuge/tests/abgleich.test.mjs

export const APP = 'trainings-app';

// Version des Datenformats und der Datenbank. Ändert sich das Format, muss sie steigen, und liesDatei()
// muss ältere Dateien weiter annehmen. Alte Exporte müssen immer lesbar bleiben.
// Format 2 hat nur Bereiche und freiwillige Felder dazubekommen. Dateien im Format 1 gelten darum unverändert.
export const FORMAT = 2;

// Alle Bereiche, die gespeichert und übertragen werden (Konzept, Kapitel 10.1), nach dem Format, das sie gebracht hat.
// Hier kommt nur dazu, nie etwas weg. Die Einstellungen fehlen, weil sie für jedes Gerät einzeln gelten.
const BEREICHE_SEIT = {
  1: [
    'uebungen', 'varianten', 'buchplan', 'planabweichungen', 'zyklen', 'blockentscheidungen',
    'trainings', 'saetze', 'bonusarten', 'bonusaktivitaeten', 'zeitraeume', 'koerpergewicht',
    'tests', 'levelups',
  ],
  2: [
    'stammdaten', 'hubmessungen', 'tageswerte', 'ruhepuls', 'koerpermasse', 'wetter',
    'testaufbau', 'testtermine', 'testversuche', 'vorhersagen', 'funde',
  ],
};

// Bereiche, die einer Datenbank mit dieser Version noch fehlen. 0 heißt: Es gibt noch keine.
export const fehlendeBereiche = (version) =>
  Object.entries(BEREICHE_SEIT).filter(([seit]) => Number(seit) > version).flatMap(([, bereiche]) => bereiche);

export const BEREICHE = fehlendeBereiche(0);

const ERINNERUNG_NACH_MS = 7 * 24 * 60 * 60 * 1000;
const ZEITFORMAT = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;

const istZeit = (wert) => typeof wert === 'string' && ZEITFORMAT.test(wert) && !Number.isNaN(Date.parse(wert));
const istEintrag = (wert) =>
  typeof wert?.id === 'string' && wert.id !== '' && istZeit(wert.erstellt) && istZeit(wert.geaendert);

export function baueDatei(bereiche, erstellt) {
  return { app: APP, art: 'export', format: FORMAT, erstellt, bereiche };
}

// Prüft die ganze Datei, bevor irgendetwas übernommen wird.
export function liesDatei(text) {
  let datei;
  try {
    datei = JSON.parse(text);
  } catch {
    throw new Error('Die Datei ist beschädigt. Es wurde nichts übernommen.');
  }
  if (datei?.app !== APP) throw new Error('Diese Datei gehört nicht zur Trainings-App.');
  if (datei.format > FORMAT) {
    throw new Error('Diese Datei stammt aus einer neueren Version. Aktualisiere zuerst die App auf diesem Gerät.');
  }
  const bereiche = Object.entries(datei.bereiche ?? {});
  const gueltig = Number.isInteger(datei.format) && datei.format >= 1 && bereiche.every(([name, eintraege]) =>
    BEREICHE.includes(name) && Array.isArray(eintraege) && eintraege.every(istEintrag));
  if (!gueltig) throw new Error('Die Datei ist beschädigt. Es wurde nichts übernommen.');
  return datei;
}

const nachId = (eintraege) => new Map((eintraege ?? []).map((eintrag) => [eintrag.id, eintrag]));

// Übernommen wird, was fehlt oder neuer ist. Das gilt auch für gelöschte Einträge.
export function berechneImport(vorhanden, neu) {
  return Object.entries(neu).flatMap(([bereich, eintraege]) => {
    const hier = nachId(vorhanden[bereich]);
    const uebernehmen = new Map();
    for (const eintrag of eintraege) {
      const bisher = uebernehmen.get(eintrag.id) ?? hier.get(eintrag.id);
      if (!bisher || eintrag.geaendert > bisher.geaendert) uebernehmen.set(eintrag.id, eintrag);
    }
    return [...uebernehmen.values()].map((nachher) =>
      ({ bereich, vorher: hier.get(nachher.id) ?? null, nachher }));
  });
}

// eintrag: null heißt, dass es ihn vor dem Import nicht gab.
// Was nach dem Import geändert wurde, bleibt unangetastet.
export function berechneRueckgaengig(vorhanden, sicherung) {
  const hier = Object.fromEntries(Object.entries(vorhanden).map(([bereich, eintraege]) => [bereich, nachId(eintraege)]));
  return sicherung
    .filter(({ bereich, id, geaendert }) => hier[bereich]?.get(id)?.geaendert === geaendert)
    .map(({ bereich, id, vorher }) => ({ bereich, id, eintrag: vorher }));
}

const NAMEN = {
  buchplan: ['Buchplan mit 1 Einheit', (zahl) => `Buchplan mit ${zahl} Einheiten`],
  trainings: ['1 neues Training', (zahl) => `${zahl} neue Trainings`],
  bonusaktivitaeten: ['1 neue Bonusaktivität', (zahl) => `${zahl} neue Bonusaktivitäten`],
  zeitraeume: ['1 neuer Zeitraum', (zahl) => `${zahl} neue Zeiträume`],
  koerpergewicht: ['1 neuer Gewichtseintrag', (zahl) => `${zahl} neue Gewichtseinträge`],
  tests: ['1 neuer Test', (zahl) => `${zahl} neue Tests`],
  aufgabe: ['1 Testaufgabe', (zahl) => `${zahl} Testaufgaben`],
  fernziel: ['1 Fernziel', (zahl) => `${zahl} Fernziele`],
  levelups: ['1 Level-up', (zahl) => `${zahl} Level-ups`],
  stammdaten: ['Stammdaten', () => 'Stammdaten'],
  tageswerte: ['1 Tageswert', (zahl) => `${zahl} Tageswerte`],
  ruhepuls: ['1 Ruhepuls-Eintrag', (zahl) => `${zahl} Ruhepuls-Einträge`],
  koerpermasse: ['1 Körpermaß', (zahl) => `${zahl} Körpermaße`],
  hubmessungen: ['1 Hub-Messung', (zahl) => `${zahl} Hub-Messungen`],
  wetter: ['1 Wetter-Eintrag', (zahl) => `${zahl} Wetter-Einträge`],
  testaufbau: ['Testaufbau', () => 'Testaufbau'],
  testtermine: ['1 Testtermin', (zahl) => `${zahl} Testtermine`],
  vorhersagen: ['1 Vorhersage', (zahl) => `${zahl} Vorhersagen`],
  funde: ['1 Fund', (zahl) => `${zahl} Funde`],
};

// Sie gehören zu einem Training oder Testtermin. Sonst wäre ein geändertes Training „12 geänderte Einträge“.
const UNSELBSTSTAENDIGE = ['saetze', 'levelups', 'testversuche', 'wetter'];

// Im Bereich „tests“ liegen auch die Aufgaben und die Fernziele (siehe testregeln.js). Sie haben eigene Namen.
const namensgruppe = ({ bereich, nachher }) => (bereich === 'tests' && Object.hasOwn(NAMEN, nachher.art) ? nachher.art : bereich);

export function beschreibeImport(aenderungen) {
  const neue = aenderungen.filter(({ vorher, nachher }) => !vorher && !nachher.geloescht);
  const eigenstaendige = aenderungen.filter(({ bereich }) => !UNSELBSTSTAENDIGE.includes(bereich));
  const zaehlbare = eigenstaendige.length > 0 ? eigenstaendige : aenderungen;
  // Eine voreingestellte Bonusart ist da, auch wenn sie noch nie gespeichert wurde (siehe bonus.js).
  const geloeschte = zaehlbare.filter(({ bereich, vorher, nachher }) =>
    nachher.geloescht && (vorher ? !vorher.geloescht : bereich === 'bonusarten'));
  const geaenderte = zaehlbare.filter(({ vorher, nachher }) => vorher && !nachher.geloescht);

  const teile = Object.entries(NAMEN).flatMap(([gruppe, [einzahl, mehrzahl]]) => {
    const zahl = neue.filter((aenderung) => namensgruppe(aenderung) === gruppe).length;
    if (zahl === 0) return [];
    return [zahl === 1 ? einzahl : mehrzahl(zahl)];
  });
  if (teile.length === 0 && neue.length > 0) {
    teile.push(neue.length === 1 ? '1 neuer Eintrag' : `${neue.length} neue Einträge`);
  }

  const uebrige = [[geaenderte.length, 'geändert'], [geloeschte.length, 'gelöscht']].filter(([zahl]) => zahl > 0);
  if (uebrige.length > 0) {
    const woerter = uebrige.map(([zahl, wort]) => `${zahl} ${wort}${zahl === 1 ? 'er' : 'e'}`);
    teile.push(`${woerter.join(' und ')} ${uebrige.at(-1)[0] === 1 ? 'Eintrag' : 'Einträge'}`);
  }

  if (teile.length === 0) return 'Nichts Neues. Alles aus dieser Datei ist schon da.';
  return `${teile.join(', ')} übernommen.`;
}

// Eine neue Änderung muss immer jünger sein als die letzte. Sonst ginge sie beim Import
// verloren, wenn die Uhr des anderen Geräts vorging.
export function naechsteZeit(letzte, jetzt = new Date()) {
  const zeit = letzte ? Math.max(jetzt.getTime(), Date.parse(letzte) + 1) : jetzt.getTime();
  return new Date(zeit).toISOString();
}

// Es zählen nur Änderungen auf diesem Gerät. Importiertes liegt ja schon auf dem anderen.
export function istExportFaellig({ letzterExport, ersteAenderung, letzteAenderung, jetzt = new Date() }) {
  if (!letzteAenderung) return false;
  if (letzterExport && letzteAenderung <= letzterExport) return false;
  return jetzt.getTime() - Date.parse(letzterExport ?? ersteAenderung) >= ERINNERUNG_NACH_MS;
}
