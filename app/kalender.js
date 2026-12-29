// Kalenderwochen von Montag bis Sonntag (Konzept, Annahme 1). Ein Tag ist immer ein Text wie „2026-12-28“.
// Gerechnet wird in Weltzeit, damit die Umstellung auf Sommerzeit keinen Tag verschiebt.
const TAG_MS = 24 * 60 * 60 * 1000;

const alsZahl = (tag) => Date.parse(`${tag}T00:00:00.000Z`);
const alsText = (ms) => new Date(ms).toISOString().slice(0, 10);

export const verschiebeTag = (tag, tage) => alsText(alsZahl(tag) + tage * TAG_MS);

export const montagVon = (tag) => verschiebeTag(tag, -((new Date(alsZahl(tag)).getUTCDay() + 6) % 7));

const schreibe = (tag, angaben) => new Date(alsZahl(tag)).toLocaleDateString('de-DE', { timeZone: 'UTC', ...angaben });

// „7. bis 13. Dezember“ oder „30. November bis 6. Dezember“, in anderen Jahren mit Jahreszahl
function beschreibeSpanne(von, bis, heute) {
  const jahr = bis.slice(0, 4) === heute.slice(0, 4) ? {} : { year: 'numeric' };
  const ende = schreibe(bis, { day: 'numeric', month: 'long', ...jahr });
  if (von === bis) return ende;
  const gleicherMonat = von.slice(0, 7) === bis.slice(0, 7);
  return `${gleicherMonat ? `${Number(von.slice(8))}.` : schreibe(von, { day: 'numeric', month: 'long' })} bis ${ende}`;
}

// „Diese Woche“, „Letzte Woche“ oder „7. bis 13. Dezember“
export function beschreibeWoche(montag, heute) {
  const dieser = montagVon(heute);
  if (montag === dieser) return 'Diese Woche';
  if (montag === verschiebeTag(dieser, -7)) return 'Letzte Woche';
  return beschreibeSpanne(montag, verschiebeTag(montag, 6), heute);
}

// „7. bis 13. Dezember“, ohne Ende „seit 7. Dezember“
export function beschreibeZeitraum({ beginn, ende }, heute) {
  if (ende) return beschreibeSpanne(beginn, ende, heute);
  return `${beginn > heute ? 'ab' : 'seit'} ${beschreibeSpanne(beginn, beginn, heute)}`;
}

// Einträge mit Datum nach Kalenderwochen: Map vom Montag zur Liste. Die Reihenfolge der Einträge bleibt.
export const nachWochen = (eintraege) => Map.groupBy(eintraege, ({ datum }) => montagVon(datum));

// Tage von einem Tag bis zum anderen, zum Beispiel 2 vom 5. bis zum 7.
export const tageZwischen = (von, bis) => Math.round((alsZahl(bis) - alsZahl(von)) / TAG_MS);
