// Welche Termine zur Startphase gehören (Auftrag, Anhang 1, Teil 5). Hier wird nur gerechnet.
// Die Nummer entsteht immer aus der Reihenfolge. So stimmt sie auch, wenn ein Termin gelöscht oder importiert wird.
export const ROLLEN = ['uebung', 'start'];

export const istStarttermin = ({ rolle, abgebrochen }) => ROLLEN.includes(rolle) && !abgebrochen;

// Der älteste zuerst
export const starttermineIn = (termine) => termine.filter(istStarttermin).sort((a, b) => (a.beginn < b.beginn ? -1 : 1));

// Antwort: { nummer, gewertet } oder undefined. Der erste ist Übung und zählt nicht.
export function startterminVon(termin, termine) {
  const nummer = starttermineIn(termine).findIndex(({ id }) => id === termin.id) + 1;
  return nummer > 0 ? { nummer, gewertet: nummer > 1 } : undefined;
}

export const nummerImStart = (termin, termine) => startterminVon(termin, termine)?.nummer;
