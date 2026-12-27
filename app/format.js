// Text aus gespeicherten Daten für HTML unschädlich machen. Immer verwenden, bevor er in innerHTML landet.
const ERSATZ = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const sicher = (text) => String(text).replace(/[&<>"']/g, (zeichen) => ERSATZ[zeichen]);

// Zum Beispiel „27. Dezember um 10:15“
export const alsZeitpunkt = (zeit) => new Date(zeit).toLocaleString('de-DE', {
  day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
});

// 450 wird zu „7:30“
export const alsUhr = (sekunden) =>
  `${Math.floor(sekunden / 60)}:${String(sekunden % 60).padStart(2, '0')}`;

// 1800 wird zu „30 min“, 1830 zu „30,5 min“
export const alsMinuten = (sekunden) => `${(sekunden / 60).toLocaleString('de-DE')}\u00a0min`;
