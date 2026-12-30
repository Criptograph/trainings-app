// Text aus gespeicherten Daten für HTML unschädlich machen. Immer verwenden, bevor er in innerHTML landet.
const ERSATZ = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const sicher = (text) => String(text).replace(/[&<>"']/g, (zeichen) => ERSATZ[zeichen]);

// Zum Beispiel „27. Dezember um 10:15“
export const alsZeitpunkt = (zeit) => new Date(zeit).toLocaleString('de-DE', {
  day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
});

// „2026-12-28“ wird zu „Montag, 28. Dezember“, in anderen Jahren mit Jahreszahl
export function alsDatum(tag) {
  const datum = new Date(`${tag}T12:00:00`);
  const jahr = datum.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' };
  return datum.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', ...jahr });
}

// „28. Dez.“, in anderen Jahren „28. Dez. 2025“. monat: 'long' schreibt ihn aus
export function alsKurzdatum(tag, monat = 'short') {
  const datum = new Date(`${tag}T12:00:00`);
  const jahr = datum.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' };
  return datum.toLocaleDateString('de-DE', { day: 'numeric', month: monat, ...jahr });
}

// „2026-12-01“ wird zu „Dezember 2026“, mit laenge: 'short' zu „Dez“
export const alsMonat = (tag, laenge = 'long') =>
  new Date(`${tag}T12:00:00`).toLocaleDateString('de-DE', { month: laenge, ...(laenge === 'long' && { year: 'numeric' }) });

// „2026-12-01“ wird zu „1.12.“
export const alsTagUndMonat = (tag) => `${Number(tag.slice(8))}.${Number(tag.slice(5, 7))}.`;

// 450 wird zu „7:30“
export const alsUhr = (sekunden) =>
  `${Math.floor(sekunden / 60)}:${String(sekunden % 60).padStart(2, '0')}`;

// 1800 wird zu „30 min“, 1830 zu „30,5 min“
export const alsMinuten = (sekunden) => `${(sekunden / 60).toLocaleString('de-DE')}\u00a0min`;

// Kalendertag auf diesem Gerät, zum Beispiel „2026-12-28“
export function alsTag(zeit) {
  const datum = new Date(zeit);
  const zahl = (wert) => String(wert).padStart(2, '0');
  return [datum.getFullYear(), zahl(datum.getMonth() + 1), zahl(datum.getDate())].join('-');
}
