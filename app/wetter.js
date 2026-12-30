// Regeln für das Wetter zu jedem Training (Auftrag, Schritt A5). Hier wird nur gerechnet, nichts geholt oder gespeichert.
// Gespeichert werden die Werte, wie sie von Open-Meteo kommen. Was dort fehlt, fehlt auch im Eintrag.
import { alsUhr } from './format.js';
import { tageZwischen, verschiebeTag } from './kalender.js';

export const QUELLE = 'Open-Meteo';
export const QUELLENANGABE = 'Wetterdaten: Open-Meteo.com, CC BY 4.0';

const STUNDE_MS = 60 * 60 * 1000;
const TAG_MS = 24 * STUNDE_MS;

const VORHERSAGE = 'https://api.open-meteo.com/v1/forecast'; // reicht 92 Tage zurück
const ARCHIV = 'https://archive-api.open-meteo.com/v1/archive';
const SUCHE = 'https://geocoding-api.open-meteo.com/v1/search';
const VORHERSAGE_TAGE = 90;
const TAGE_JE_ABRUF = 92;

// Unser Feld und sein Name bei Open-Meteo
const STUNDENWERTE = {
  temperatur: 'temperature_2m', gefuehlt: 'apparent_temperature', feuchte: 'relative_humidity_2m',
  wind: 'wind_speed_10m', luftdruck: 'pressure_msl',
};
// Diese beiden beschreiben dort die vergangene Stunde. Der Wert für 17 bis 18 Uhr steht also bei 18 Uhr.
const RUECKBLICKENDE = { niederschlag: 'precipitation', code: 'weather_code' };
const TAGESZEITEN = { sonnenaufgang: 'sunrise', sonnenuntergang: 'sunset' };
const TAGESDAUERN = { tageslaengeSekunden: 'daylight_duration', sonnenscheinSekunden: 'sunshine_duration' };

// Eine Nachkommastelle sind rund 10 km. Genauer verlässt der Ort das Gerät nie.
const runde = (grad) => Math.round(grad * 10) / 10;

// Was fehlt?

const inDerStunde = (beginn, stunde) => beginn >= Date.parse(stunde) && beginn < Date.parse(stunde) + STUNDE_MS;

// Nach einer Änderung an Datum oder Beginn passt das alte Wetter nicht mehr. beginn: Zeit als Text oder in Millisekunden
export const passtZu = (eintrag, { beginn, datum }) =>
  eintrag.datum === datum && inDerStunde(new Date(beginn).getTime(), eintrag.stunde);

// Am Trainingstag selbst ist zum Beispiel der Sonnenschein noch eine Vorhersage. Einen Tag später gilt der Wert.
function istAktuell(eintrag, training, jetzt) {
  const endgueltigAb = Date.parse(training.beginn) + TAG_MS;
  const vorlaeufig = Date.parse(eintrag.abgerufen) < endgueltigAb && jetzt >= endgueltigAb;
  return passtZu(eintrag, training) && !vorlaeufig;
}

// ort: { breite, laenge } oder undefined. Ohne Ort passiert kein Abruf.
// Antwort: [{ trainingId, beginn, datum, breite, laenge }]. Ein Training behält den Ort, für den sein Wetter geholt wurde.
export function fehlende({ trainings, wetter, ort, jetzt }) {
  if (!ort) return [];
  const vorhandenes = new Map(wetter.map((eintrag) => [eintrag.trainingId, eintrag]));
  return trainings.flatMap((training) => {
    const eintrag = vorhandenes.get(training.id);
    if (eintrag && istAktuell(eintrag, training, jetzt)) return [];
    const { breite, laenge } = eintrag ?? ort;
    return [{ trainingId: training.id, beginn: training.beginn, datum: training.datum, breite, laenge }];
  });
}

// Während des Abrufs kann sich ein Training oder der Ort geändert haben. offen: fehlende() nach dem Abruf
export const nochGefragt = (eintraege, offen) => eintraege.filter((eintrag) => offen.some((auftrag) =>
  auftrag.trainingId === eintrag.trainingId && auftrag.breite === eintrag.breite && auftrag.laenge === eintrag.laenge && passtZu(eintrag, auftrag)));

// Nach einem falschen Ort: Gelten die Einträge als gelöscht, holt die App das Wetter für den neuen Ort.
export const ohneWetterVon = (wetter) => wetter.map((eintrag) => ['wetter', { ...eintrag, geloescht: true }]);

// Abrufe

function baueAdresse(basis, auftraege) {
  const [{ breite, laenge }] = auftraege;
  const angaben = new URLSearchParams({
    latitude: runde(breite).toFixed(1),
    longitude: runde(laenge).toFixed(1),
    hourly: [...Object.values(STUNDENWERTE), ...Object.values(RUECKBLICKENDE)].join(','),
    daily: [...Object.values(TAGESZEITEN), ...Object.values(TAGESDAUERN)].join(','),
    timezone: 'auto',
    timeformat: 'unixtime',
    // Ein Tag Rand, falls Ort und Gerät in verschiedenen Zeitzonen liegen
    start_date: verschiebeTag(auftraege[0].datum, -1),
    end_date: verschiebeTag(auftraege.at(-1).datum, 1),
  });
  return `${basis}?${angaben}`;
}

// auftraege: aus fehlende(). Antwort: [{ adresse, auftraege }], möglichst viele Tage in einem Abruf
export function planeAbrufe(auftraege, heute) {
  const gruppen = [];
  for (const auftrag of auftraege.toSorted((a, b) => (a.beginn < b.beginn ? -1 : 1))) {
    const basis = tageZwischen(auftrag.datum, heute) < VORHERSAGE_TAGE ? VORHERSAGE : ARCHIV;
    const gruppe = gruppen.find(({ basis: andere, auftraege: [erster] }) => andere === basis
      && erster.breite === auftrag.breite && erster.laenge === auftrag.laenge
      && tageZwischen(erster.datum, auftrag.datum) < TAGE_JE_ABRUF);
    if (gruppe) gruppe.auftraege.push(auftrag);
    else gruppen.push({ basis, auftraege: [auftrag] });
  }
  return gruppen.map(({ basis, auftraege: eigene }) => ({ adresse: baueAdresse(basis, eigene), auftraege: eigene }));
}

// Antwort lesen

const istZahl = (wert) => typeof wert === 'number' && Number.isFinite(wert);
const alsZeit = (sekunden) => new Date(sekunden * 1000).toISOString();

// felder: unser Name → Name bei Open-Meteo. Nur echte Zahlen kommen mit.
const liesFelder = (quelle, felder, stelle, wandle = (wert) => wert) => Object.fromEntries(Object.entries(felder)
  .map(([name, fremder]) => [name, quelle[fremder]?.[stelle]])
  .filter(([, wert]) => istZahl(wert))
  .map(([name, wert]) => [name, wandle(wert)]));

// Antwort: Einträge für den Bereich „wetter“. Ein Training, zu dem nichts Brauchbares da ist, fehlt darin.
export function liesWetter(antwort, auftraege, jetzt) {
  const { hourly, daily, utc_offset_seconds: verschiebung = 0 } = antwort ?? {};
  if (!Array.isArray(hourly?.time) || !Array.isArray(daily?.time)) return [];
  // Die Tage zählen ganzjährig mit der Verschiebung von heute. Nur so gelesen ergibt sich ihr richtiges Datum.
  const tage = daily.time.map((sekunden) => alsZeit(sekunden + verschiebung).slice(0, 10));

  return auftraege.flatMap(({ trainingId, beginn, datum, breite, laenge }) => {
    const stelle = hourly.time.findIndex((sekunden) => inDerStunde(Date.parse(beginn), alsZeit(sekunden)));
    const stunde = liesFelder(hourly, STUNDENWERTE, stelle);
    if (stunde.temperatur === undefined) return [];
    const tag = tage.indexOf(datum);
    return [{
      id: `wetter-${trainingId}`, // Feste Kennung, damit zwei Geräte nie doppelte anlegen
      trainingId, breite, laenge, datum,
      stunde: alsZeit(hourly.time[stelle]),
      ...stunde,
      ...liesFelder(hourly, RUECKBLICKENDE, stelle + 1),
      ...liesFelder(daily, TAGESZEITEN, tag, alsZeit),
      ...liesFelder(daily, TAGESDAUERN, tag, Math.round),
      abgerufen: new Date(jetzt).toISOString(),
      quelle: QUELLE,
    }];
  });
}

// Ort suchen

export const suchAdresse = (name) => `${SUCHE}?${new URLSearchParams({ name: name.trim(), count: 8, language: 'de', format: 'json' })}`;

// Antwort: [{ name, zusatz, breite, laenge }]
export const liesOrte = (antwort) => (antwort?.results ?? [])
  .filter(({ name, latitude, longitude }) => name && istZahl(latitude) && istZahl(longitude))
  .map(({ name, admin1, country, latitude, longitude }) => ({
    name, zusatz: [admin1, country].filter(Boolean).join(', '), breite: runde(latitude), laenge: runde(longitude),
  }));

// Texte

// Wettercodes der Weltorganisation für Meteorologie, wie Open-Meteo sie benutzt
const CODES = {
  0: 'klar', 1: 'meist klar', 2: 'teils bewölkt', 3: 'bedeckt', 45: 'Nebel', 48: 'Nebel mit Reif',
  51: 'leichter Nieselregen', 53: 'Nieselregen', 55: 'starker Nieselregen', 56: 'gefrierender Nieselregen', 57: 'gefrierender Nieselregen',
  61: 'leichter Regen', 63: 'Regen', 65: 'starker Regen', 66: 'gefrierender Regen', 67: 'gefrierender Regen',
  71: 'leichter Schneefall', 73: 'Schneefall', 75: 'starker Schneefall', 77: 'Schneegriesel',
  80: 'leichte Regenschauer', 81: 'Regenschauer', 82: 'starke Regenschauer', 85: 'Schneeschauer', 86: 'starke Schneeschauer',
  95: 'Gewitter', 96: 'Gewitter mit Hagel', 99: 'Gewitter mit Hagel',
};

const nenneTrainings = (zahl) => (zahl === 1 ? '1 Training' : `${zahl} Trainings`);

// Was auf der Wetterseite noch fehlt. trainings und mitWetter: wie viele. Leer, wenn alles da ist
export function beschreibeStand({ trainings, mitWetter, ort }) {
  const ohne = trainings - mitWetter;
  if (trainings === 0) return `Noch 1 Training, dann steht hier das erste Wetter.${ort ? '' : ' Such vorher deinen Ort.'}`;
  if (!ort) return ohne > 0 ? `Such deinen Ort, dann holt die App das Wetter für ${nenneTrainings(ohne)} nach.` : 'Ohne Ort holt die App kein neues Wetter.';
  return ohne > 0 ? `Das Wetter für ${nenneTrainings(ohne)} kommt, sobald die App offen ist und Internet hat.` : '';
}

// „+ 0“ macht aus −0 eine 0.
export const ganze = (wert) => (Math.round(wert) + 0).toLocaleString('de-DE');
export const grad = (wert) => `${ganze(wert)}\u00a0°C`;
const alsStunden = (sekunden) => `${alsUhr(Math.round(sekunden / 60))}\u00a0h`;
const alsUhrzeit = (zeit) => new Date(zeit).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

// „7 °C, leichter Regen“
export const beschreibeWetter = ({ temperatur, code }) => [grad(temperatur), CODES[code]].filter(Boolean).join(', ');

// Leer, wenn nichts davon da ist
export const beschreibeWetterGenau = ({ gefuehlt, wind, feuchte, niederschlag, luftdruck }) => [
  gefuehlt !== undefined && `Gefühlt ${grad(gefuehlt)}`,
  wind !== undefined && `Wind ${ganze(wind)}\u00a0km/h`,
  feuchte !== undefined && `Luftfeuchte ${ganze(feuchte)}\u00a0%`,
  niederschlag !== undefined && `Niederschlag ${niederschlag.toLocaleString('de-DE', { maximumFractionDigits: 1 })}\u00a0mm`,
  luftdruck !== undefined && `Luftdruck ${ganze(luftdruck)}\u00a0hPa`,
].filter(Boolean).join(', ');

export const beschreibeSonne = ({ sonnenaufgang, sonnenuntergang, tageslaengeSekunden, sonnenscheinSekunden }) => [
  sonnenaufgang && sonnenuntergang && `Sonne von ${alsUhrzeit(sonnenaufgang)} bis ${alsUhrzeit(sonnenuntergang)}`,
  tageslaengeSekunden !== undefined && `${alsStunden(tageslaengeSekunden)} Tageslicht`,
  sonnenscheinSekunden !== undefined && `${tageslaengeSekunden === undefined ? '' : 'davon '}${alsStunden(sonnenscheinSekunden)} Sonnenschein`,
].filter(Boolean).join(', ');
