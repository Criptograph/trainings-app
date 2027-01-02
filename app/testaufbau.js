// Der Testaufbau: was bei jedem Termin gleich sein muss, damit sich die Werte vergleichen lassen (Auftrag, Schritt A3).
// Hier wird nur gerechnet, nichts gespeichert.
//
// Ein gespeicherter Aufbau ändert sich nie. Jede Änderung legt eine neue Version an, und jeder Termin merkt sich seine.
// stufen: Tests, bei denen der Nutzer die schwerere Stufe dazugenommen hat, zum Beispiel { liegestuetze: 2 }
import { liesZahl, pruefeZahl } from './messwerte.js';
import { TESTS, testsIn } from './testkatalog.js';

const CM = { art: 'zahl' };

// stammdaten: Hat der Nutzer dieses Maß schon eingetragen, steht es beim ersten Einrichten da.
export const AUFBAUFELDER = [
  { name: 'griffe', titel: 'Griffe bei Liegestützen', art: 'wahl', werte: ['hohe Griffe', 'flache Griffe'], hinweis: 'Vorgesehen sind hohe Griffe.' },
  { name: 'griffhoeheCm', titel: 'Griffhöhe', ...CM, von: 1, bis: 60, stammdaten: 'hoheGriffeCm', hinweis: 'Vom Boden bis zur Oberkante, dort wo deine Hand liegt.' },
  { name: 'tiefenmarkeCm', titel: 'Tiefenmarke', ...CM, von: 1, bis: 60, hinweis: 'Höhe von dem, was unter deiner Brust liegt, zum Beispiel ein Stapel Bücher.' },
  { name: 'stangenhoeheCm', titel: 'Stangenhöhe', ...CM, von: 50, bis: 400, hinweis: 'Vom Boden bis zur Klimmzugstange.' },
  { name: 'griffbreiteCm', titel: 'Griffbreite an der Stange', ...CM, von: 10, bis: 150, hinweis: 'Zwischen den beiden Zeigefingern.' },
  { name: 'teststufeCm', titel: 'Teststufe', ...CM, von: 5, bis: 60, stammdaten: 'teststufeCm', hinweis: 'Für den Stufentest. Vorschlag: 30 cm. Sie muss fest stehen.' },
  { name: 'stepdownCm', titel: 'Step-down-Stufe', ...CM, von: 5, bis: 60, hinweis: 'Nur für den Zusatztag. Vorschlag: 20 cm.' },
  { name: 'brusthoeheCm', titel: 'Höhe beim Brustheben', ...CM, von: 1, bis: 60, hinweis: 'Nur für den Zusatztag. Vom Boden bis zum Brustbein, so hoch du es gut halten kannst.' },
  { name: 'schuhe', titel: 'Schuhe', art: 'text', hinweis: 'Für Stufentest und Sprung immer dieselben.' },
  { name: 'untergrund', titel: 'Untergrund', art: 'text', hinweis: 'Zum Beispiel Parkett oder Matte.' },
];

export const liesFeld = ({ art }, text) => (art === 'zahl' ? liesZahl(text) : text.trim() || null);

export const beschreibeFeld = ({ art }, wert) => (art === 'zahl' ? `${wert.toLocaleString('de-DE')}\u00a0cm` : wert);

export const aktuellerAufbau = (eintraege) => eintraege.reduce((neuester, eintrag) =>
  (!neuester || eintrag.version > neuester.version ? eintrag : neuester), undefined);

// angaben: { [Feld]: Wert, null für leer oder undefined, wenn es keine brauchbare Zahl ist }. Antwort: was nicht stimmt, sonst leer
export function pruefeAufbau(angaben) {
  for (const { name, titel, art, von, bis } of AUFBAUFELDER) {
    const fehler = art === 'zahl' && pruefeZahl(angaben[name], { von, bis, einheit: ' cm' });
    if (fehler) return `${titel}: ${fehler}`;
  }
  return '';
}

const nurAusgefuellte = (angaben) => Object.fromEntries(AUFBAUFELDER.map(({ name }) => [name, angaben[name]])
  .filter(([, wert]) => wert !== undefined && wert !== null));

const schwerere = (stufen = {}) => Object.keys(stufen).sort().join();

export const istGleich = (bisher, angaben, stufen = bisher?.stufen) => Boolean(bisher)
  && schwerere(bisher.stufen) === schwerere(stufen) && AUFBAUFELDER.every(({ name }) => (bisher[name] ?? null) === (angaben[name] ?? null));

// Ein angefangener Aufbau: { version, felder: { Name: Text }, stufen: [Test, …] }. version: die Version, die er ändert, beim ersten Einrichten 0
// Gibt es inzwischen eine andere Version, passt er nicht mehr.
export const passenderEntwurf = (entwurf, aufbau) => (entwurf?.version === (aufbau?.version ?? 0) ? entwurf : undefined);

const TAKTE = Object.fromEntries(Object.entries(TESTS).filter(([, { takt }]) => takt).map(([name, { takt }]) => [name, takt.bpm]));

export function neueVersion(bisher, angaben, stufen = bisher?.stufen) {
  const version = (bisher?.version ?? 0) + 1;
  return { id: `aufbau-${version}`, version, ...nurAusgefuellte(angaben), takte: TAKTE, ...(schwerere(stufen) && { stufen }) };
}

export const nimmSchwerereStufe = (aufbau, test) => neueVersion(aufbau, aufbau, { ...aufbau.stufen, [test]: 2 });

// Welche Felder braucht ein Termin dieser Art, sind aber noch leer? Antwort: ihre Titel
export function fehlendeAngaben(aufbau, art) {
  const gebraucht = new Set(testsIn(art).flatMap((test) => TESTS[test].aufbau ?? []));
  return AUFBAUFELDER.filter(({ name }) => gebraucht.has(name) && aufbau[name] === undefined).map(({ titel }) => titel);
}

// Hat sich zwischen zwei Versionen etwas geändert, wovon dieser Test abhängt? Nur Ergänztes zählt nicht als Änderung.
export function hatAnderenAufbau(test, eineVersion, andereVersion, aufbauten) {
  const [eine, andere] = [eineVersion, andereVersion].map((version) => aufbauten.find((aufbau) => aufbau.version === version));
  return (TESTS[test].aufbau ?? []).some((name) => eine?.[name] !== undefined && andere?.[name] !== undefined && eine[name] !== andere[name]);
}
