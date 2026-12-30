// Regeln für „Neu anfangen“ (Auftrag, Schritt A10). Hier wird nichts gelöscht, das macht leereAlles() in speicher.js.

// Es bleibt nur, was die Bedienung dieses Geräts betrifft. Das Design steht außerhalb der Datenbank und bleibt auch.
// Alles andere fällt weg, auch laufende Trainings, Entwürfe und die Zeiten des letzten Exports.
const BLEIBT = ['erinnerung', 'massverlauf'];

export const bleibendeEinstellungen = (einstellungen) =>
  Object.fromEntries(Object.entries(einstellungen).filter(([name]) => BLEIBT.includes(name)));

export const istBestaetigt = (text = '') => text.trim().toUpperCase() === 'NEU';
