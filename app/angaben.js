// Freiwillige Angaben zu einem Training: vorher, nachher und bei Bedarf ein Schmerz (Auftrag, Kapitel 3).
// Hier wird nur gerechnet, nichts gespeichert. Im offenen Training stehen sie unter angaben, gespeichert direkt im Eintrag.
// Was der Nutzer nicht erfasst hat, fehlt. 0 und „nein“ sind echte Angaben.

// enden: was die kleinste und die größte Zahl bedeutet
export const SKALEN = {
  energieVorher: { kurz: 'Energie', frage: 'Energie', von: 1, bis: 5, enden: ['müde', 'voller Energie'] },
  muskelkaterVorher: { kurz: 'Muskelkater', frage: 'Muskelkater', von: 1, bis: 5, enden: ['keiner', 'stark'] },
  // Dieser Wortlaut darf sich nie ändern. Sonst sind alte und neue Werte nicht vergleichbar.
  anstrengung: { kurz: 'Anstrengung', frage: 'Wie hart war die ganze Einheit?', von: 0, bis: 10, enden: ['gar nicht', 'maximal'] },
};

export const SCHMERZ_SKALA = { frage: 'Wie stark?', von: 0, bis: 10, enden: ['kein Schmerz', 'unerträglich'] };
export const SCHMERZSTELLEN = ['Handgelenk', 'Ellbogen', 'Schulter', 'Nacken', 'Rücken', 'Hüfte', 'Knie', 'Fußgelenk'];

export const FREIWILLIGE = [...Object.keys(SKALEN), 'draussen', 'schmerz'];
const AUTOMATISCHE = ['zeitzone', 'appVersion', 'planStand'];

const nurErfasste = (angaben) => Object.fromEntries(Object.entries(angaben).filter(([, wert]) => wert !== undefined));

// Aus einem gespeicherten Training oder aus den Angaben eines offenen. Was fehlt, fehlt auch hier.
export const angabenAus = (quelle = {}) =>
  nurErfasste(Object.fromEntries([...FREIWILLIGE, ...AUTOMATISCHE].map((name) => [name, quelle[name]])));

// Ohne wert verschwindet die Angabe wieder.
export const setzeAngabe = (training, name, wert) => ({ ...training, angaben: nurErfasste({ ...training.angaben, [name]: wert }) });

// Abstand zur Weltzeit an diesem Zeitpunkt auf diesem Gerät, zum Beispiel „+01:00“
export function zeitzoneVon(ms) {
  const minuten = -new Date(ms).getTimezoneOffset();
  const zahl = (wert) => String(wert).padStart(2, '0');
  return `${minuten < 0 ? '-' : '+'}${zahl(Math.floor(Math.abs(minuten) / 60))}:${zahl(Math.abs(minuten) % 60)}`;
}

// Vorbelegung für drinnen oder draußen. historie: das neueste Training zuerst. Antwort: undefined, wenn es noch nie erfasst wurde
export const letztesDraussen = (historie) => historie.find(({ draussen }) => draussen !== undefined)?.draussen;

// Wann sich der Plan zuletzt geändert hat, im Buch oder durch den Nutzer. So ist später klar, nach welchem Plan trainiert wurde.
export const planStandAus = (buchplan, abweichungen) => [...buchplan, ...abweichungen].map(({ geaendert }) => geaendert).sort().at(-1);

// „Energie 4, Anstrengung 6, draußen, Schmerz Knie 3“, leer ohne Angaben
export const beschreibeAngaben = ({ draussen, schmerz, ...angaben } = {}) => [
  ...Object.entries(SKALEN).filter(([name]) => angaben[name] !== undefined).map(([name, skala]) => `${skala.kurz} ${angaben[name]}`),
  draussen !== undefined && (draussen ? 'draußen' : 'drinnen'),
  schmerz && `Schmerz ${schmerz.stelle} ${schmerz.staerke}`,
].filter(Boolean).join(', ');
