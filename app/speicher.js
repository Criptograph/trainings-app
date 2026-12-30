// Datenspeicher der App. Alles liegt nur auf diesem Gerät (Konzept, Kapitel 10).
//
// Regeln für jeden Eintrag (Kapitel 10.3):
// - Er hat id, erstellt und geaendert. Darum kümmern sich speichere() und speichereZusammen().
// - Gelöscht heißt „geloescht: true“. Der Eintrag bleibt erhalten, damit der Import davon erfährt.
// - Berechnetes wie Streak oder Bestwerte wird nicht gespeichert.
import { BEREICHE, berechneImport, berechneRueckgaengig, fehlendeBereiche, FORMAT, naechsteZeit } from './abgleich.js';
import { bleibendeEinstellungen } from './neuanfang.js';

const NAME = 'trainings-app';

// Die Datenbank trägt dieselbe Version wie das Datenformat. Neue Bereiche stehen in abgleich.js, Vorhandenes bleibt.
const VERSION = FORMAT;

const EINSTELLUNGEN = 'einstellungen'; // gilt nur für dieses Gerät
const SICHERUNG = 'sicherung'; // alter Stand vor dem letzten Import

function richteEin(datenbank, alteVersion) {
  for (const bereich of fehlendeBereiche(alteVersion)) datenbank.createObjectStore(bereich, { keyPath: 'id' });
  if (alteVersion < 1) {
    datenbank.createObjectStore(EINSTELLUNGEN);
    datenbank.createObjectStore(SICHERUNG);
  }
}

function oeffne() {
  return new Promise((erfolg, fehler) => {
    const anfrage = indexedDB.open(NAME, VERSION);
    anfrage.onupgradeneeded = ({ oldVersion }) => richteEin(anfrage.result, oldVersion);
    anfrage.onsuccess = () => erfolg(anfrage.result);
    anfrage.onerror = () => fehler(anfrage.error);
  });
}

const warteAuf = (anfrage) => new Promise((erfolg, fehler) => {
  anfrage.onsuccess = () => erfolg(anfrage.result);
  anfrage.onerror = () => fehler(anfrage.error);
});

// Führt alles in einem Vorgang aus: Entweder wird alles gespeichert oder nichts.
// Die Datenbank wird jedes Mal neu geöffnet, weil iOS offene Verbindungen im Hintergrund kappt.
async function fuehreAus(bereiche, modus, aktion) {
  const datenbank = await oeffne();
  try {
    const vorgang = datenbank.transaction(bereiche, modus);
    const fertig = new Promise((erfolg, fehler) => {
      vorgang.oncomplete = erfolg;
      vorgang.onabort = () => fehler(vorgang.error ?? new Error('Speichern abgebrochen'));
    });
    let ergebnis;
    try {
      ergebnis = await aktion((bereich) => vorgang.objectStore(bereich));
    } catch (fehler) {
      fertig.catch(() => {});
      try { vorgang.abort(); } catch { /* war schon beendet */ }
      throw fehler;
    }
    await fertig;
    return ergebnis;
  } finally {
    datenbank.close();
  }
}

async function liesBereiche(lager, bereiche) {
  const inhalte = await Promise.all(bereiche.map((bereich) => warteAuf(lager(bereich).getAll())));
  return Object.fromEntries(bereiche.map((bereich, stelle) => [bereich, inhalte[stelle]]));
}

// Einträge

export const alleAuchGeloeschte = (bereich) =>
  fuehreAus([bereich], 'readonly', (lager) => warteAuf(lager(bereich).getAll()));

export const alle = async (bereich) => (await alleAuchGeloeschte(bereich)).filter((eintrag) => !eintrag.geloescht);

// Speichert mehrere Einträge in einem Vorgang: Entweder sind danach alle da oder keiner.
// eintraege: [[bereich, eintrag], …]
// einstellungen: Angaben dieses Geräts, die sich im selben Vorgang ändern, zum Beispiel { entwurf: undefined }
export function speichereZusammen(eintraege, einstellungen = {}) {
  const bereiche = new Set(eintraege.map(([bereich]) => bereich));
  return fuehreAus([...bereiche, EINSTELLUNGEN], 'readwrite', async (lager) => {
    const neue = [];
    for (const [bereich, eintrag] of eintraege) {
      const id = eintrag.id ?? crypto.randomUUID();
      const bisher = await warteAuf(lager(bereich).get(id));
      const zeit = naechsteZeit(bisher?.geaendert);
      const neu = { ...eintrag, id, erstellt: bisher?.erstellt ?? zeit, geaendert: zeit };
      lager(bereich).put(neu);
      neue.push(neu);
    }
    for (const [name, wert] of Object.entries(einstellungen)) lager(EINSTELLUNGEN).put(wert, name);

    // Für die Erinnerung an den Export. Wetter holt die App jederzeit neu, daran muss sie niemanden erinnern.
    if (eintraege.length > 0 && eintraege.every(([bereich]) => bereich === 'wetter')) return neue;
    const zeit = neue.map(({ geaendert }) => geaendert).sort().at(-1);
    if (!await warteAuf(lager(EINSTELLUNGEN).get('ersteAenderung'))) lager(EINSTELLUNGEN).put(zeit, 'ersteAenderung');
    lager(EINSTELLUNGEN).put(zeit, 'letzteAenderung');
    return neue;
  });
}

export async function speichere(bereich, eintrag) {
  const [neu] = await speichereZusammen([[bereich, eintrag]]);
  return neu;
}

export async function loesche(bereich, id) {
  const eintrag = await fuehreAus([bereich], 'readonly', (lager) => warteAuf(lager(bereich).get(id)));
  if (eintrag) await speichere(bereich, { ...eintrag, geloescht: true });
}

// Einstellungen dieses Geräts

export const liesEinstellung = (name) =>
  fuehreAus([EINSTELLUNGEN], 'readonly', (lager) => warteAuf(lager(EINSTELLUNGEN).get(name)));

export const setzeEinstellung = (name, wert) =>
  fuehreAus([EINSTELLUNGEN], 'readwrite', (lager) => warteAuf(lager(EINSTELLUNGEN).put(wert, name)));

// Export und Import

// Enthält auch gelöschte Einträge.
export const alleBereiche = () => fuehreAus(BEREICHE, 'readonly', (lager) => liesBereiche(lager, BEREICHE));

// Sichert den alten Stand und übernimmt dann, was fehlt oder neuer ist.
export function uebernimmImport(neu) {
  return fuehreAus([...BEREICHE, SICHERUNG], 'readwrite', async (lager) => {
    const aenderungen = berechneImport(await liesBereiche(lager, BEREICHE), neu);
    if (aenderungen.length === 0) return aenderungen;

    lager(SICHERUNG).put({
      zeit: new Date().toISOString(),
      eintraege: aenderungen.map(({ bereich, vorher, nachher }) =>
        ({ bereich, id: nachher.id, vorher, geaendert: nachher.geaendert })),
    }, 'letzter-import');
    for (const { bereich, nachher } of aenderungen) lager(bereich).put(nachher);
    return aenderungen;
  });
}

export async function letzterImport() {
  const sicherung = await fuehreAus([SICHERUNG], 'readonly', (lager) => warteAuf(lager(SICHERUNG).get('letzter-import')));
  return sicherung?.zeit;
}

export function macheImportRueckgaengig() {
  return fuehreAus([...BEREICHE, SICHERUNG], 'readwrite', async (lager) => {
    const sicherung = await warteAuf(lager(SICHERUNG).get('letzter-import'));
    if (!sicherung) return;
    const schritte = berechneRueckgaengig(await liesBereiche(lager, BEREICHE), sicherung.eintraege);
    for (const { bereich, id, eintrag } of schritte) {
      if (eintrag) lager(bereich).put(eintrag);
      else lager(bereich).delete(id);
    }
    lager(SICHERUNG).delete('letzter-import');
  });
}

// Neu anfangen

// Entfernt alles wirklich, nicht nur als gelöscht markiert. Danach muss die App neu laden, sonst weiß sie noch vom laufenden Training.
export function leereAlles() {
  return fuehreAus([...BEREICHE, EINSTELLUNGEN, SICHERUNG], 'readwrite', async (lager) => {
    const einstellungen = lager(EINSTELLUNGEN);
    const [namen, werte] = await Promise.all([warteAuf(einstellungen.getAllKeys()), warteAuf(einstellungen.getAll())]);
    for (const bereich of [...BEREICHE, EINSTELLUNGEN, SICHERUNG]) lager(bereich).clear();
    const bleibt = bleibendeEinstellungen(Object.fromEntries(namen.map((name, stelle) => [name, werte[stelle]])));
    for (const [name, wert] of Object.entries(bleibt)) einstellungen.put(wert, name);
  });
}
