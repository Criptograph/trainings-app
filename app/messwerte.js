// Stammdaten, Tageswerte, Ruhepuls, Körpermaße und Hub-Messungen (Auftrag, Kapitel 3). Hier wird nur gerechnet, nichts gespeichert.
// Gespeichert wird, was der Nutzer gemessen hat. Schätzwerte und Mittel entstehen erst beim Anzeigen.
// Körpermaße stehen ohne Ziel und ohne Bewertung da.
import { verschiebeTag } from './kalender.js';
import { pruefeTag } from './zeitraum.js';

const zahl = (wert) => wert.toLocaleString('de-DE');
const nurErfasste = (angaben) => Object.fromEntries(Object.entries(angaben).filter(([, wert]) => wert !== undefined && wert !== null));

// Antwort: Zahl, null für ein leeres Feld oder undefined, wenn es keine brauchbare Zahl ist
export function liesZahl(text) {
  const sauber = text.trim().replace(',', '.');
  if (sauber === '') return null;
  return /^\d+(\.\d+)?$/.test(sauber) ? Math.round(Number(sauber) * 100) / 100 : undefined;
}

// Antwort: was an der Zahl nicht stimmt, sonst leer
export const pruefeZahl = (wert, { von, bis, einheit = '' }) => {
  if (wert === undefined) return 'Trage eine Zahl ein, zum Beispiel 12,5.';
  if (wert !== null && (wert < von || wert > bis)) return `Prüfe die Zahl. Möglich sind ${von} bis ${bis}${einheit}.`;
  return '';
};

// Stammdaten: ein einziger Eintrag „ich“. Der Heimatort steht auch darin und kommt mit dem Wetter dazu.

const SEITEN = ['links', 'rechts'];

// startwert: gilt, bis der Nutzer selbst misst. herkunft: wie er dann gekennzeichnet ist
export const STAMMFELDER = [
  { name: 'groesseCm', titel: 'Größe', gruppe: 'koerper', von: 100, bis: 230 },
  { name: 'armlaengeCm', titel: 'Armlänge', gruppe: 'koerper', von: 30, bis: 110, hinweis: 'Von der Schulter bis zum Handgelenk, bei hängendem Arm.' },
  { name: 'beinlaengeLinksCm', titel: 'Beinlänge links', gruppe: 'koerper', von: 50, bis: 130, hinweis: 'Vom vorderen Hüftknochen bis zum Innenknöchel, im Liegen.' },
  { name: 'beinlaengeRechtsCm', titel: 'Beinlänge rechts', gruppe: 'koerper', von: 50, bis: 130, hinweis: 'Vom vorderen Hüftknochen bis zum Innenknöchel, im Liegen.' },
  { name: 'dominanteHand', titel: 'Stärkere Hand', gruppe: 'koerper', werte: SEITEN, hinweis: 'Die Hand, mit der du schreibst oder wirfst.' },
  { name: 'dominantesBein', titel: 'Stärkeres Bein', gruppe: 'koerper', werte: SEITEN, hinweis: 'Das Bein, mit dem du einen Ball schießt.' },
  { name: 'hoheGriffeCm', titel: 'Hohe Griffe', gruppe: 'hoehen', von: 1, bis: 60, startwert: 12, herkunft: 'geschätzt', hinweis: 'Vom Boden bis zur Oberkante, dort wo deine Hand liegt.' },
  { name: 'flacheGriffeCm', titel: 'Flache Griffe', gruppe: 'hoehen', von: 1, bis: 60, startwert: 4, herkunft: 'geschätzt', hinweis: 'Vom Boden bis zur Oberkante, dort wo deine Hand liegt.' },
  { name: 'fussauflageCm', titel: 'Fußauflage', gruppe: 'hoehen', von: 5, bis: 150, startwert: 45, herkunft: 'geschätzt', hinweis: 'Worauf deine Füße bei „Füße erhöht“ stehen.' },
  { name: 'handauflageCm', titel: 'Handauflage', gruppe: 'hoehen', von: 5, bis: 150, startwert: 45, herkunft: 'geschätzt', hinweis: 'Worauf deine Hände bei „Hände erhöht“ liegen.' },
  { name: 'kisteCm', titel: 'Kiste', gruppe: 'hoehen', von: 5, bis: 150, startwert: 45, herkunft: 'geschätzt', hinweis: 'Worauf du beim Kistensprung springst.' },
  { name: 'teststufeCm', titel: 'Teststufe', gruppe: 'hoehen', von: 5, bis: 60, startwert: 30, herkunft: 'Vorschlag', hinweis: 'Eine feste Stufe für den Stufentest. Nimm immer dieselbe.' },
];

// Antwort: { wert, herkunft }. herkunft steht nur bei Schätzwerten dabei.
export function stammwertVon(ich, { name, startwert, herkunft }) {
  if (ich?.[name] !== undefined) return { wert: ich[name] };
  return startwert === undefined ? { wert: undefined } : { wert: startwert, herkunft };
}

export const beschreibeStammwert = ({ werte }, wert) => (werte ? wert : `${zahl(wert)}\u00a0cm`);

// wert: siehe liesZahl(), bei links oder rechts der Text
export const pruefeStammwert = ({ werte, ...grenzen }, wert) => (werte ? '' : pruefeZahl(wert, { ...grenzen, einheit: ' cm' }));

// Ohne wert gilt wieder der Schätzwert. Antwort: [bereich, eintrag]
export const aendereStammdaten = (ich, name, wert) => ['stammdaten', { ...nurErfasste({ ...ich, [name]: wert }), id: 'ich' }];

// Tageswerte und Ruhepuls: je Tag höchstens ein Eintrag mit fester Kennung, damit zwei Geräte nie doppelte anlegen

export const tageskennung = (bereich, datum) => `${bereich}-${datum}`;

// bisher: der Eintrag, der gerade geändert wird. Antwort: [[bereich, eintrag], …]
export function tagesAenderung(bereich, bisher, angaben) {
  const neuer = [bereich, { id: tageskennung(bereich, angaben.datum), ...nurErfasste(angaben) }];
  return bisher && bisher.datum !== angaben.datum ? [[bereich, { ...bisher, geloescht: true }], neuer] : [neuer];
}

// Der letzte Tag bis heute, an dem noch nichts steht. Ihn schlägt die App für einen neuen Eintrag vor.
export function freierTag(eintraege, heute) {
  const belegte = new Set(eintraege.map(({ datum }) => datum));
  let tag = heute;
  while (belegte.has(tag)) tag = verschiebeTag(tag, -1);
  return tag;
}

export const TAGESSKALEN = {
  schlafqualitaet: { kurz: 'Schlafqualität', frage: 'Schlafqualität', von: 1, bis: 5, enden: ['schlecht', 'sehr gut'] },
  stress: { kurz: 'Stress', frage: 'Stress', von: 1, bis: 5, enden: ['keiner', 'viel'] },
};

// schlafStunden: siehe liesZahl()
export function pruefeTageswert({ datum, schlafStunden, schlafqualitaet, stress }, heute) {
  const fehler = pruefeZahl(schlafStunden, { von: 0, bis: 24, einheit: ' Stunden' });
  if (fehler) return fehler;
  if ([schlafStunden, schlafqualitaet, stress].every((wert) => wert === undefined || wert === null)) return 'Trage mindestens eine Angabe ein.';
  return pruefeTag(datum, heute);
}

// „7,5 h Schlaf, Schlafqualität 4, Stress 2“, leer ohne Angaben
export const beschreibeTageswert = ({ schlafStunden, ...skalen } = {}) => [
  schlafStunden !== undefined && `${zahl(schlafStunden)}\u00a0h Schlaf`,
  ...Object.entries(TAGESSKALEN).filter(([name]) => skalen[name] !== undefined).map(([name, skala]) => `${skala.kurz} ${skalen[name]}`),
].filter(Boolean).join(', ');

const SCHLAF_BEGINN = 7;

// Halbe Stunden. Der erste Tipp beginnt in der Mitte, damit wenige genügen.
export function verstelleSchlaf(stunden, richtung) {
  if (stunden === undefined) return SCHLAF_BEGINN;
  const halbe = stunden * 2;
  const neue = richtung > 0 ? Math.floor(halbe) + 1 : Math.ceil(halbe) - 1;
  return Math.min(24, Math.max(0, neue / 2));
}

// Schlafdauer aus der Vorschau in den Tageswert übernehmen. bisher: was für den Tag schon da ist, oder undefined
// Antwort: was zu speichern ist, [[bereich, eintrag], …]
export function schlafAenderung(bisher, datum, schlafStunden) {
  if (schlafStunden === bisher?.schlafStunden) return [];
  const neuer = { ...bisher, datum, schlafStunden };
  return beschreibeTageswert(neuer) ? tagesAenderung('tageswerte', undefined, neuer) : [['tageswerte', { ...bisher, geloescht: true }]];
}

export const pruefeRuhepuls = ({ datum, schlaege }, heute) => {
  if (schlaege === null) return 'Trage deinen Ruhepuls ein.';
  return pruefeZahl(schlaege, { von: 25, bis: 150 }) || pruefeTag(datum, heute);
};

// Körpermaße

const LAENGE = { einheit: 'cm', zeichen: 'cm', von: 5, bis: 250 };
const ANTEIL = { einheit: 'prozent', zeichen: '%', von: 1, bis: 80 };

// seitig: Die Stelle gibt es links und rechts.
export const MESSSTELLEN = [
  { name: 'Bauch', hinweis: 'Auf Höhe des Bauchnabels, nach dem Ausatmen, ohne einzuziehen.' },
  { name: 'Hals' }, { name: 'Schultern' }, { name: 'Brust' }, { name: 'Hüfte' },
  { name: 'Oberarm', seitig: true }, { name: 'Unterarm', seitig: true },
  { name: 'Oberschenkel', seitig: true }, { name: 'Wade', seitig: true },
  { name: 'Körperfett', anteil: true, hinweis: 'Von der Waage, in Prozent.' },
];
export const messstelleVon = (name) => MESSSTELLEN.find((stelle) => stelle.name === name);
export const einheitVon = (name) => (messstelleVon(name)?.anteil ? ANTEIL : LAENGE);

export const BEDINGUNG = 'morgens nüchtern';

export const mittelVon = (werte) => werte.reduce((summe, wert) => summe + wert, 0) / werte.length;

// Standardabweichung einer Stichprobe, mindestens zwei Werte
export function streuungVon(werte) {
  const mittel = mittelVon(werte);
  return Math.sqrt(werte.reduce((summe, wert) => summe + (wert - mittel) ** 2, 0) / (werte.length - 1));
}

// werte: zwei Zahlen aus liesZahl(), die zweite ist freiwillig
export function pruefeKoerpermass({ datum, werte: [erste, zweite], einheit }, heute) {
  if (erste === null) return 'Trage die erste Messung ein.';
  const { von, bis, zeichen } = einheit === ANTEIL.einheit ? ANTEIL : LAENGE;
  const grenzen = { von, bis, einheit: ` ${zeichen}` };
  return pruefeZahl(erste, grenzen) || pruefeZahl(zweite, grenzen) || pruefeTag(datum, heute);
}

export const beschreibeKoerpermass = ({ werte, einheit }) =>
  `${zahl(Math.round(mittelVon(werte) * 100) / 100)}\u00a0${einheit === ANTEIL.einheit ? ANTEIL.zeichen : LAENGE.zeichen}`;

// Hub: Gespeichert wird der gemessene Weg und woran er gemessen ist. Das Umrechnen auf den Hub kommt mit den Fun Facts.

export const MESSPUNKTE = { schulter: 'Schulter', huefte: 'Hüfte' };

export function pruefeHubmessung({ datum, cm, punkt }, heute) {
  if (cm === null) return 'Trage den gemessenen Weg ein.';
  const fehler = pruefeZahl(cm, { von: 1, bis: 200, einheit: ' cm' });
  if (fehler) return fehler;
  return Object.hasOwn(MESSPUNKTE, punkt ?? '') ? pruefeTag(datum, heute) : 'Wähle Schulter oder Hüfte.';
}
