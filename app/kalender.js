// Kalenderwochen von Montag bis Sonntag (Konzept, Annahme 1). Ein Tag ist immer ein Text wie „2026-12-28“.
// Gerechnet wird in Weltzeit, damit die Umstellung auf Sommerzeit keinen Tag verschiebt.
const TAG_MS = 24 * 60 * 60 * 1000;

const alsZahl = (tag) => Date.parse(`${tag}T00:00:00.000Z`);
const alsText = (ms) => new Date(ms).toISOString().slice(0, 10);

export const verschiebeTag = (tag, tage) => alsText(alsZahl(tag) + tage * TAG_MS);

export const montagVon = (tag) => verschiebeTag(tag, -((new Date(alsZahl(tag)).getUTCDay() + 6) % 7));

const schreibe = (tag, angaben) => new Date(alsZahl(tag)).toLocaleDateString('de-DE', { timeZone: 'UTC', ...angaben });

// „Diese Woche“, „Letzte Woche“ oder „7. bis 13. Dezember“
export function beschreibeWoche(montag, heute) {
  const dieser = montagVon(heute);
  if (montag === dieser) return 'Diese Woche';
  if (montag === verschiebeTag(dieser, -7)) return 'Letzte Woche';

  const sonntag = verschiebeTag(montag, 6);
  const gleicherMonat = montag.slice(0, 7) === sonntag.slice(0, 7);
  const jahr = sonntag.slice(0, 4) === heute.slice(0, 4) ? {} : { year: 'numeric' };
  const von = gleicherMonat ? `${Number(montag.slice(8))}.` : schreibe(montag, { day: 'numeric', month: 'long' });
  return `${von} bis ${schreibe(sonntag, { day: 'numeric', month: 'long', ...jahr })}`;
}

// Trainings nach Kalenderwochen. Die Reihenfolge der Trainings bleibt.
export const nachWochen = (trainings) => [...Map.groupBy(trainings, ({ datum }) => montagVon(datum))]
  .map(([montag, diese]) => ({ montag, trainings: diese }))
  .sort((a, b) => (a.montag < b.montag ? 1 : -1));
