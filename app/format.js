// Text aus gespeicherten Daten für HTML unschädlich machen. Immer verwenden, bevor er in innerHTML landet.
const ERSATZ = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const sicher = (text) => String(text).replace(/[&<>"']/g, (zeichen) => ERSATZ[zeichen]);

// Zum Beispiel „27. Dezember um 10:15“
export const alsZeitpunkt = (zeit) => new Date(zeit).toLocaleString('de-DE', {
  day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
});
