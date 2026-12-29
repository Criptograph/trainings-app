// Bausteine verändern eine Übung: Gewicht, Winkel, Griffe, Untergrund und Haltezeit (Konzept, Kapitel 5.1, Griffe aus dem Auftrag).
// Übung plus Bausteine ergibt eine Variante. Hier wird nur gerechnet, nichts gespeichert.

export const OHNE_BAUSTEINE = { gewichtKg: null, winkel: null, griffe: null, untergrund: null, haltezeit: null };

// Bausteine zum Auswählen, mit den Beispielen aus dem Konzept. Das Gewicht wird als Zahl eingetragen.
// Die Reihenfolge gilt auch in Kennung und Namen. nurBeispiele: Eigene Einträge gibt es hier nicht.
export const WAHLARTEN = {
  winkel: { name: 'Winkel', beispiele: ['Füße erhöht', 'Hände erhöht'] },
  griffe: {
    name: 'Griffe', beispiele: ['hohe Griffe', 'flache Griffe'], nurBeispiele: true,
    hinweis: 'Griffe nur auf den festen, rutschfreien Boden stellen, nie auf Stuhl oder Kiste.',
  },
  untergrund: { name: 'Untergrund', beispiele: ['Stuhl', 'Gymnastikball', 'Kissen'] },
  haltezeit: { name: 'Haltezeit', beispiele: ['1–3 s', '4–6 s'] },
};

const HOECHSTGEWICHT = 300;

export const bausteineVon = (variante) =>
  Object.fromEntries(Object.keys(OHNE_BAUSTEINE).map((art) => [art, variante[art] || null]));

// Kennungen

const UMSCHRIFT = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };

// „Füße erhöht“ wird zu „fuesse-erhoeht“. Großschreibung, Leerzeichen und Satzzeichen spielen keine Rolle.
// Andere Schriften und Bildzeichen werden zu ihrer Nummer, damit sie unterscheidbar bleiben.
export const kuerzel = (text) => String(text).normalize('NFC').toLocaleLowerCase('de')
  .replace(/[äöüß]/g, (zeichen) => UMSCHRIFT[zeichen])
  .normalize('NFKD').replace(/\p{M}/gu, '')
  .replace(/(\d)([a-z])/g, '$1 $2')
  .replace(/[\p{L}\p{N}\p{Extended_Pictographic}]/gu, (zeichen) =>
    (/[a-z0-9]/.test(zeichen) ? zeichen : ` u${zeichen.codePointAt(0).toString(16)} `))
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// „Hände eng, Füße erhöht“ ist dasselbe wie „Füße erhöht, Hände eng“.
const kuerzelVon = (wert) => [...new Set(wert.split(',').map(kuerzel).filter(Boolean))].sort().join('-');

// Dieselbe Kombination bekommt auf jedem Gerät dieselbe Kennung, zum Beispiel „variante-liegestuetz--fuesse-erhoeht--5-kg“.
export function kennungVon(uebungId, bausteine) {
  const { gewichtKg, ...uebrige } = bausteineVon(bausteine);
  const teile = Object.keys(WAHLARTEN).map((art) => (uebrige[art] ? kuerzelVon(uebrige[art]) : ''));
  if (gewichtKg) teile.push(`${kuerzel(gewichtKg)}-kg`);
  return ['variante', uebungId.replace(/^uebung-/, '')].join('-') + teile.filter(Boolean).map((teil) => `--${teil}`).join('');
}

// Verglichen werden die Bausteine, nicht die gespeicherte Kennung. So bleibt eine vorhandene Variante immer dieselbe.
export function findeVariante(varianten, uebungId, bausteine) {
  const gesucht = kennungVon(uebungId, bausteine);
  return varianten.find((variante) => variante.uebungId === uebungId && kennungVon(uebungId, variante) === gesucht);
}

// eigen: nicht aus der Plan-Datei
export const neueVariante = (uebungId, bausteine) =>
  ({ id: kennungVon(uebungId, bausteine), uebungId, eigen: true, ...bausteineVon(bausteine) });

export const nurGewichtAnders = (a, b) =>
  (a.gewichtKg || 0) !== (b.gewichtKg || 0)
  && kennungVon('', { ...a, gewichtKg: null }) === kennungVon('', { ...b, gewichtKg: null });

// Eingaben

// Antwort: Kilo, null für „ohne“ oder undefined, wenn es keine brauchbare Zahl ist
export function liesGewicht(text) {
  const zahl = text.trim().replace(/\s*kg$/i, '').replace(',', '.');
  if (zahl === '') return null;
  if (!/^\d+(\.\d*)?$/.test(zahl) || Number(zahl) > HOECHSTGEWICHT) return undefined;
  return Math.round(Number(zahl) * 100) / 100 || null;
}

// Antwort: was am eigenen Eintrag nicht stimmt, sonst leer
export const pruefeEintrag = (text) => (kuerzelVon(text) ? '' : 'Trage etwas ein oder wähle „Ohne“.');

const saeubere = (text) => text.normalize('NFC').trim().replace(/\s+/g, ' ');

// „2-4“ und „2 - 4 Sekunden“ werden zu „2–4 s“
function saeubereHaltezeit(text) {
  const [, von, bis] = text.match(/^(\d+)(?:\s*[-–]\s*(\d+))?\s*(?:s|sek\.?|sekunden?)?$/i) ?? [];
  if (!von) return text;
  return `${von}${bis ? `–${bis}` : ''} s`;
}

// Eigener Eintrag in der Form, in der er gespeichert wird. Gibt es ihn schon, gilt die bekannte Schreibweise.
export function vereinheitliche(art, text, bekannte) {
  const sauber = art === 'haltezeit' ? saeubereHaltezeit(saeubere(text)) : saeubere(text);
  return bekannte.find((wert) => kuerzelVon(wert) === kuerzelVon(sauber)) ?? sauber;
}

// Auswahl

// benutzte: Kennungen der Varianten, die in Trainings oder in dieser Einheit vorkommen. aktuell: was gerade gesetzt ist
// Eigene Einträge gelten für alle Übungen. Ein vertippter verschwindet, sobald ihn kein Training mehr benutzt.
export function waehlbareWerte(art, { varianten, uebungId, benutzte, aktuell }) {
  const ausBuch = varianten.filter(({ eigen }) => !eigen);
  const bekannt = new Set(ausBuch.map((variante) => variante[art]).filter(Boolean).map(kuerzelVon));
  const eigene = varianten.filter((variante) => variante.eigen && benutzte.has(variante.id) && variante[art])
    .map((variante) => variante[art]).filter((wert) => !bekannt.has(kuerzelVon(wert)));
  const alle = [
    ...WAHLARTEN[art].beispiele,
    ...ausBuch.filter((variante) => variante.uebungId === uebungId).map((variante) => variante[art]),
    ...eigene.sort((a, b) => a.localeCompare(b, 'de')),
    aktuell,
  ].filter(Boolean);
  return alle.filter((wert, stelle) => alle.findIndex((anderer) => kuerzelVon(anderer) === kuerzelVon(wert)) === stelle);
}
