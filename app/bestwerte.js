// Bestwerte, für jede Variante und Methode ein eigener (Konzept, Kapitel 5.2).
//
// Sie entstehen jedes Mal neu aus den Trainings und werden nie gespeichert. So stimmen sie auch nach Korrekturen,
// Löschungen und Importen.
// Sind links und rechts einzeln eingetragen, gilt die schwächere Seite für beide. So hebt eine starke Seite allein keinen Bestwert.
// training: gespeicherte Form mit { methode, beginn, tatsaechlich, saetze }. historie: Liste davon
import { zaehltDoppelt } from './auswertung.js';

const GEZAEHLTE_PLAETZE = { intervallsatz: 3, hochintensitaet: 8 }; // Summe der drei Sätze, Summe der acht Runden

const summeAus = (saetze) => saetze.reduce((summe, { wiederholungen }) => summe + wiederholungen, 0);
const gerundet = (zahl) => Math.round(zahl * 10) / 10;

// Was mit einer Zahlenreihe erreicht wurde: { stufe, proMinute }, { summe }, { runden } oder bei Halteübungen { sekunden }.
// Ohne Zahlen undefined
function leistungAus(methode, saetze, sekunden, doppelt) {
  const zahlen = saetze.filter(({ wiederholungen }) => wiederholungen > 0);
  const gehaltene = saetze.map((satz) => satz.sekunden ?? 0).filter((gehalten) => gehalten > 0);
  if (methode === 'zirkel' && zahlen.length + gehaltene.length > 0) return { runden: zahlen.length + gehaltene.length };
  if (zahlen.length === 0) return gehaltene.length > 0 ? { sekunden: Math.max(...gehaltene) } : undefined;
  const faktor = doppelt ? 2 : 1;
  if (methode !== 'stufenintervall') {
    const summe = faktor * summeAus(zahlen.filter(({ nummer }) => nummer <= (GEZAEHLTE_PLAETZE[methode] ?? Infinity)));
    return summe > 0 ? { summe } : undefined;
  }
  return {
    stufe: Math.max(...zahlen.map(({ wiederholungen }) => wiederholungen)),
    // Beim Nachbrenner teilen sich zwei Übungen die Zeit. Gerechnet wird für jede mit der ganzen Dauer.
    ...(sekunden > 0 && { proMinute: gerundet((faktor * summeAus(zahlen) * 60) / sekunden) }),
  };
}

// Jede Übung an ihrem Platz im Training: [{ gruppe, stelle, varianteId, leistung }]
export const leistungenIn = ({ methode, tatsaechlich, saetze }, istEinseitig) =>
  [...Map.groupBy(saetze, ({ gruppe, stelle }) => `${gruppe}/${stelle}`).values()].map((reihe) => {
    const [{ gruppe, stelle, varianteId }] = reihe;
    const doppelt = zaehltDoppelt(methode, istEinseitig(varianteId));
    return { gruppe, stelle, varianteId, leistung: leistungAus(methode, reihe, tatsaechlich[gruppe]?.trainiertSekunden, doppelt) };
  }).filter(({ leistung }) => leistung);

// Höchste Stufe und Wiederholungen pro Minute dürfen aus verschiedenen Trainings stammen.
export const besteAus = (leistungen) => leistungen.reduce((beste, leistung) => {
  const neu = { ...beste };
  for (const [art, wert] of Object.entries(leistung)) neu[art] = Math.max(neu[art] ?? 0, wert);
  return neu;
}, undefined);

export const bestwertVon = (historie, { methode, varianteId, istEinseitig }) => besteAus(historie
  .filter((training) => training.methode === methode)
  .flatMap((training) => leistungenIn({ ...training, saetze: training.saetze.filter((satz) => satz.varianteId === varianteId) }, istEinseitig))
  .map(({ leistung }) => leistung));

// Jede Übung eines Trainings, verglichen mit allem davor: [{ gruppe, stelle, leistung, bisher }]
export function beurteile(training, historie, istEinseitig) {
  const { methode, id, beginn } = training;
  const davor = historie.filter((anderes) => anderes.id !== id && anderes.beginn < beginn);
  const heutige = leistungenIn(training, istEinseitig);
  return heutige.map(({ gruppe, stelle, varianteId, leistung }, nummer) => {
    const heuteSchon = heutige.slice(0, nummer).filter((andere) => andere.varianteId === varianteId).map((andere) => andere.leistung);
    const frueher = bestwertVon(davor, { methode, varianteId, istEinseitig });
    return { gruppe, stelle, leistung, bisher: besteAus([frueher, ...heuteSchon].filter(Boolean)) };
  });
}

// Texte

const zahl = (wert) => wert.toLocaleString('de-DE');
const EINHEITEN = {
  stufe: (wert) => `Stufe ${zahl(wert)}`,
  proMinute: (wert) => `${zahl(wert)} pro\u00a0Minute`,
  summe: zahl,
  runden: (wert) => `${zahl(wert)} ${wert === 1 ? 'Runde' : 'Runden'}`,
  sekunden: (wert) => `${zahl(wert)}\u00a0s gehalten`,
};
const ARTEN = Object.keys(EINHEITEN);

// „Stufe 6 · 4,8 pro Minute“, „30“ oder „9 Runden“
export const beschreibeBestwert = (leistung) =>
  ARTEN.filter((art) => leistung[art] !== undefined).map((art) => EINHEITEN[art](leistung[art])).join(' · ');

// bisher: Bestwert davor oder undefined. Antwort: { neu, text }
export function beschreibeVergleich(leistung, bisher) {
  if (!bisher) return { neu: true, text: `Erster Bestwert: ${beschreibeBestwert(leistung)}` };
  const verbesserte = ARTEN.filter((art) => leistung[art] > (bisher[art] ?? 0));
  if (verbesserte.length === 0) return { neu: false, text: `Bestwert: ${beschreibeBestwert(bisher)}` };
  const teile = verbesserte.map((art) =>
    `${EINHEITEN[art](leistung[art])}${bisher[art] === undefined ? '' : ` (bisher ${zahl(bisher[art])})`}`);
  return { neu: true, text: `Neuer Bestwert: ${teile.join(' · ')}` };
}
