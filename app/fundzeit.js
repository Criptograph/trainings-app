// Fun Facts zu Zeit, Kalender und Jahr: F25 bis F34, F36, F56 bis F58 (Auftrag, Anhang 3, Teil 9, 10, 12 und 13).
// Hier wird nur gerechnet, nichts gespeichert. trainings und melder: siehe funfacts.js
import { trainierteSekunden } from './auswertung.js';
import { ganze, hoechste, jahreSeit, nenneSummen, summe, TONNE, zahl } from './fundhilfen.js';
import { tageZwischen, verschiebeTag } from './kalender.js';
import { beschreibeLeistungswert, trainingsreihen } from './reihen.js';
import { LIEBLINGSZEIT_AB, stundeVon, uhrzeitVon } from './trainingsstatistik.js';

const STUNDE = 3600;
const TAG = 24 * STUNDE;
const ZU_FUSS_KMH = 5;
const MARATHON_KM = 42.195;
const FRUEH_AB = '05:00'; // Davor war es eher eine späte Nacht.
const REKORD_AB = 5; // Vergleichswerte, mit dem heutigen
const KLIMMZUEGE_AB = 100;
const TAGESZEITEN = [11, 17]; // früh, mittags ab 11 Uhr, abends ab 17 Uhr
const ALLE_FELDER = 7 * (TAGESZEITEN.length + 1);
const RUECKKEHR_TAGE = 10;
// Vor 365 Tagen, sonst so nah daran wie möglich
const VOR_EINEM_JAHR = [365, 366, 364, 367, 363, 368, 362];

const wochentagVon = (tag) => (new Date(`${tag}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 ist Montag
const WOCHENTAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const alsTagImJahr = (tag) => new Date(`${tag}T12:00:00Z`).toLocaleDateString('de-DE', { timeZone: 'UTC', day: 'numeric', month: 'long' });

const monateSeit = (start, tag) => (Number(tag.slice(0, 4)) - Number(start.slice(0, 4))) * 12
  + Number(tag.slice(5, 7)) - Number(start.slice(5, 7)) - (tag.slice(8) < start.slice(8) ? 1 : 0);

const tagesstufe = (tage) => (tage >= 1000 ? Math.floor(tage / 500) * 500 : hoechste([100, 500])(tage));

// Schlüssel mit der höchsten Zahl oder undefined bei Gleichstand
function klarerSieger(zahlen) {
  const [erster, zweiter] = [...zahlen].sort(([, a], [, b]) => b - a);
  return erster && erster[1] !== zweiter?.[1] ? erster[0] : undefined;
}
const zaehle = (zahlen, schluessel, mehr = 1) => zahlen.set(schluessel, (zahlen.get(schluessel) ?? 0) + mehr);

// F31: Kennung des Trainings → der größte Zuwachs gegen die Zeit vor einem Jahr
function vergleicheMitVorjahr(historie, katalog) {
  const beste = new Map();
  for (const reihe of trainingsreihen(historie, katalog)) {
    const nachTag = new Map(reihe.punkte.map((punkt) => [punkt.datum, punkt]));
    for (const { id, datum, wert } of reihe.punkte) {
      const alter = VOR_EINEM_JAHR.map((tage) => nachTag.get(verschiebeTag(datum, -tage))).find(Boolean);
      if (!alter || wert <= alter.wert || wert / alter.wert <= (beste.get(id)?.zuwachs ?? 0)) continue;
      const genau = alter.datum.slice(5) === datum.slice(5);
      beste.set(id, {
        zuwachs: wert / alter.wert,
        satz: `${genau ? 'Heute vor einem Jahr' : 'Vor einem Jahr'} bei „${katalog.nameVon(reihe.varianteId)}“: ${beschreibeLeistungswert(reihe, alter.wert)}. Heute: ${beschreibeLeistungswert(reihe, wert)}.`,
      });
    }
  }
  return beste;
}

export function zeitfunde({ trainings, historie, katalog, texte, heute, melder }) {
  if (trainings.length === 0) return;
  const start = trainings[0].training.datum;
  const vorjahr = vergleicheMitVorjahr(historie, katalog);
  const stunden = new Map();
  const klimmzugtage = new Map();
  const felder = new Set(); // „0/2“ für Montag abends
  const winter = new Map(); // Jahr, in dem der Winter endet → kg
  const gemeldet = {}; // F28 und F29: Vierteljahr der letzten Meldung
  let sekunden = 0;
  let frueheste;
  let uhrzeiten = 0;
  let maerz;

  for (const [stelle, { training, teile, kg }] of trainings.entries()) {
    const { datum, nachgetragen } = training;
    const davor = trainings[stelle - 1]?.training.datum;
    const { melde, meldeStufe } = melder(training.id, datum);
    const jahre = jahreSeit(start, datum);
    const jahrestag = davor !== undefined && jahre > jahreSeit(start, davor);
    const bisher = sekunden;
    sekunden += trainierteSekunden(training.tatsaechlich);

    if (jahrestag) {
      const angaben = `${jahre} ${jahre === 1 ? 'Jahr' : 'Jahre'}, ${zahl(stelle + 1)} Trainings.`;
      melde('F32', datum.slice(5) === start.slice(5) ? `Heute ist dein Trainingsgeburtstag: ${angaben}`
        : `Dein Trainingsgeburtstag war am ${alsTagImJahr(verschiebeTag(datum, -tageSeitJahrestag(start, datum)))}: ${angaben}`);
      const km = (sekunden / STUNDE) * ZU_FUSS_KMH;
      const marathons = zahl(km / MARATHON_KM, 1);
      if (sekunden > 0) melde('F26', `In deiner Übungszeit wärst du zu Fuß rund ${zahl(Math.round(km))}\u00a0km weit gekommen: ${marathons} ${marathons === '1' ? 'Marathon' : 'Marathons'}.`);
    }
    meldeStufe('F25', hoechste([1, 2, 5, 10]), bisher / TAG, sekunden / TAG,
      (stufe) => `Du hast schon ${stufe === 1 ? 'einen ganzen Tag' : `${stufe} ganze Tage`} geübt.`);

    if (!nachgetragen) {
      const uhrzeit = uhrzeitVon(training);
      if (uhrzeit >= FRUEH_AB) {
        uhrzeiten += 1;
        if (frueheste !== undefined && uhrzeit < frueheste) {
          melde('F27', `Dein Training begann um ${uhrzeit.replace(/^0/, '')}\u00a0Uhr, deine bisher früheste Zeit.`, { zeigbar: uhrzeiten >= REKORD_AB });
        }
        if (frueheste === undefined || uhrzeit < frueheste) frueheste = uhrzeit;
      }
      const stunde = stundeVon(training);
      zaehle(stunden, stunde);
      const vorher = felder.size;
      felder.add(`${wochentagVon(datum)}/${TAGESZEITEN.filter((ab) => stunde >= ab).length}`);
      if (felder.size === ALLE_FELDER && vorher < ALLE_FELDER) melde('F30', 'Jetzt hast du an jedem Wochentag früh, mittags und abends trainiert.');
    }
    const klimmzuege = summe(teile.filter(({ uebung }) => uebung?.last?.art === 'klimmzug'), 'zahl');
    if (klimmzuege > 0) zaehle(klimmzugtage, wochentagVon(datum), klimmzuege);

    // Alle drei Monate. Gibt es gerade keinen klaren Sieger, kommt der Satz beim nächsten Training, das einen hat.
    const vierteljahr = Math.floor(monateSeit(start, datum) / 3);
    const meldeVierteljahr = (fakt, zahlen, ab, satzVon) => {
      const alle = [...zahlen.values()].reduce((bis, eine) => bis + eine, 0);
      const sieger = klarerSieger(zahlen);
      if (vierteljahr <= (gemeldet[fakt] ?? 0) || alle < ab || sieger === undefined) return;
      gemeldet[fakt] = vierteljahr;
      melde(fakt, satzVon(sieger, zahlen.get(sieger), alle));
    };
    meldeVierteljahr('F28', stunden, LIEBLINGSZEIT_AB, (stunde, anzahl) => `Deine Lieblingsstunde ist ${stunde}\u00a0Uhr: ${zahl(anzahl)}-mal begonnen.`);
    meldeVierteljahr('F29', klimmzugtage, KLIMMZUEGE_AB,
      (tag, anzahl, alle) => `${WOCHENTAGE[tag]} ist dein Klimmzugtag: ${zahl(Math.round((100 * anzahl) / alle))}\u00a0% aller Klimmzüge.`);

    if (vorjahr.has(training.id)) melde('F31', vorjahr.get(training.id).satz);
    const tage = tageZwischen(start, datum);
    meldeStufe('F33', tagesstufe, davor === undefined ? 0 : tageZwischen(start, davor), tage,
      (stufe) => `Seit deinem ersten Training sind ${tage === stufe ? '' : 'mehr als '}${zahl(stufe)} Tage vergangen: eine runde Zahl.`);
    if (datum.endsWith('-02-29')) melde('F34', 'Du hast am 29. Februar trainiert. Nächste Chance erst in vier Jahren.', { stufe: Number(datum.slice(0, 4)) });
    if (davor !== undefined && tageZwischen(davor, datum) >= RUECKKEHR_TAGE) melde('F36', 'Schön, dass du wieder da bist.');

    const [jahr, monat] = [Number(datum.slice(0, 4)), Number(datum.slice(5, 7))];
    if (monat === 12 || monat <= 2) zaehle(winter, monat === 12 ? jahr + 1 : jahr, kg);
    if (monat === 3 && maerz !== jahr) {
      maerz = jahr;
      if (winter.get(jahr) > 0) melde('F56', texte.winterlast.replace('{t}', zahl(winter.get(jahr) / TONNE, 1)), { stufe: jahr });
    }
  }
  jahresfunde(trainings, heute, melder);
}

// Tage seit dem letzten Jahrestag. Wer am 29. Februar begonnen hat, feiert in anderen Jahren am 1. März.
function tageSeitJahrestag(start, tag) {
  let tage = 0;
  while (jahreSeit(start, verschiebeTag(tag, -tage - 1)) === jahreSeit(start, tag)) tage += 1;
  return tage;
}

export const letzterTagIn = (jahr) => `${jahr}-12-31`;
export const jahresanker = (jahr) => `jahr-${jahr}`;

// Welches Jahr heute als Karte dran ist: vom 31. Dezember bis Ende Januar, sonst keines
export function jahrFuerRueckblick(heute) {
  const jahr = heute.slice(0, 4);
  if (heute === letzterTagIn(jahr)) return jahr;
  return heute.slice(5, 7) === '01' ? String(Number(jahr) - 1) : undefined;
}

// F57 und F58: jedes Jahr, sobald sein letzter Tag da ist. F58 steht nur auf der Seite des Jahresrückblicks und in der Sammlung.
function jahresfunde(trainings, heute, melder) {
  for (const [jahr, seine] of Map.groupBy(trainings, ({ training }) => training.datum.slice(0, 4))) {
    if (heute < letzterTagIn(jahr)) continue;
    const { melde } = melder(jahresanker(jahr), letzterTagIn(jahr));
    const uebungszeit = zahl(seine.reduce((bisher, { training }) => bisher + trainierteSekunden(training.tatsaechlich), 0) / STUNDE, 1);
    const teile = [`${zahl(seine.length)} ${seine.length === 1 ? 'Training' : 'Trainings'}`, ...nenneSummen(seine), `${uebungszeit} ${uebungszeit === '1' ? 'Stunde' : 'Stunden'} Übungszeit`];
    melde('F57', `Dein Jahr ${jahr}: ${teile.join(', ')}.`, { stufe: Number(jahr) });

    const [namen, zahlen] = [new Map(), new Map()];
    for (const { uebung, zahl: anzahl } of seine.flatMap((einer) => einer.teile)) {
      if (!uebung) continue;
      namen.set(uebung.id, uebung.name);
      zaehle(zahlen, uebung.id, anzahl);
    }
    const [haeufigste] = [...zahlen].sort(([, a], [, b]) => b - a);
    if (haeufigste) {
      melde('F58', `Deine häufigste Übung des Jahres: „${namen.get(haeufigste[0])}“, ${zahl(ganze((100 * haeufigste[1]) / summe(seine, 'wiederholungen') + 0.5))}\u00a0% aller Wiederholungen.`,
        { stufe: Number(jahr), zeigbar: false });
    }
  }
}
