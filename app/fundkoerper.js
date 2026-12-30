// Fun Facts zu Körper, Tests und Wetter: F41 bis F47 und F52 bis F54 (Auftrag, Anhang 3, Teil 11 und 12).
// Hier wird nur gerechnet, nichts gespeichert. trainings und melder: siehe funfacts.js, rechner: siehe last.js
import { haltezeitVon } from './auswertung.js';
import { ganze, hoechste, summe, zahl } from './fundhilfen.js';
import { SEITEN } from './testkatalog.js';
import { ergebnisseVon } from './testwertung.js';
import { grad } from './wetter.js';
import { mitWetter } from './wetterstatistik.js';

const HANDY_KJ = 54;
const ATEMZUG = 4; // Sekunden
const REKORD_AB = 5; // Vergleichswerte, mit dem heutigen
const SEITEN_GLEICH = 0.02;
const KUERZESTE_TAGE = ['12-20', '12-21', '12-22'];
const HALBER_TAG = 12 * 3600;
// Wettercodes, siehe wetter.js
const WETTERTRIO = [
  (code) => (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95, // Regen
  (code) => (code >= 71 && code <= 77) || code === 85 || code === 86, // Schnee
  (code) => code <= 1, // Sonne
];

export function koerperfunde({ trainings, katalog, rechner, ich, termine, versuche, wetter, melder }) {
  lastfunde(trainings, katalog, rechner, melder);
  haengefunde(trainings, katalog, termine, versuche, melder);
  testfunde(termine, versuche, ich, melder);
  wetterfunde(trainings, wetter, melder);
}

function lastfunde(trainings, katalog, rechner, melder) {
  const bekannte = new Set();
  let fuesseErhoeht = false;
  let kj = 0;
  for (const { training, teile, kj: heute } of trainings) {
    const { melde, meldeStufe } = melder(training.id, training.datum);
    for (const { varianteId, uebung, kg } of teile) {
      if (uebung?.last?.art !== 'liegestuetz' || kg === undefined || bekannte.has(varianteId)) continue;
      bekannte.add(varianteId);
      const name = katalog.nameVon(varianteId);
      melde('F41', `Bei jedem Liegestütz drücken deine Hände rund ${zahl(Math.round(rechner.lastVon(varianteId, 1, training.datum)))}\u00a0kg.${name === 'Liegestütz' ? '' : ` Variante: „${name}“.`}`,
        { kennung: varianteId });
      const mehr = Math.round((rechner.mehrDurchFuesse(varianteId) ?? 0) * rechner.kgAm(training.datum));
      if (!fuesseErhoeht && mehr > 0) {
        fuesseErhoeht = true;
        melde('F42', `Mit erhöhten Füßen drückst du ${zahl(mehr)}\u00a0kg mehr als normal.`);
      }
    }
    meldeStufe('F43', hoechste([1, 10, 50, 100]), kj / HANDY_KJ, (kj + heute) / HANDY_KJ, () => {
      const handys = ganze((kj + heute) / HANDY_KJ);
      return `Deine Hubarbeit seit Beginn würde rechnerisch ${handys === 1 ? 'ein Handy' : `${zahl(handys)} Handys`} laden.`;
    });
    kj += heute;
    seitenfund(training, katalog, melde);
  }
}

// F47: nur Sätze, bei denen links und rechts einzeln eingetragen sind
function seitenfund({ saetze }, katalog, melde) {
  const einzelne = saetze.filter(({ seiten, wiederholungen }) => seiten && wiederholungen !== undefined);
  const passende = [...Map.groupBy(einzelne, ({ varianteId }) => katalog.uebungVon(varianteId)?.name)].flatMap(([name, seine]) => {
    const [links, rechts] = SEITEN.map((seite) => summe(seine.map(({ seiten }) => seiten), seite));
    const unterschied = Math.abs(links - rechts);
    return name && links > 0 && rechts > 0 && unterschied / Math.max(links, rechts) <= SEITEN_GLEICH ? [{ name, beide: links + rechts, unterschied }] : [];
  });
  if (passende.length === 0) return;
  const { name, beide, unterschied } = passende.reduce((beste, eine) => (eine.beide > beste.beide ? eine : beste));
  melde('F47', `Links und rechts zusammen: ${zahl(beide)} × ${name}, ${unterschied === 0 ? 'ganz ohne Unterschied' : `Unterschied nur ${zahl(unterschied)}`}.`);
}

// F44: Hängen erkennt die App am Namen, gehaltene Klimmzüge an der Übung.
function haengefunde(trainings, katalog, termine, versuche, melder) {
  const haengt = (varianteId) => {
    const uebung = katalog.uebungVon(varianteId);
    return uebung?.last?.art === 'klimmzug' || /h[aä]ng/i.test(uebung?.name.normalize('NFC') ?? '');
  };
  const gehalten = [
    ...trainings.map(({ training: { id, datum, beginn, methode, saetze } }) =>
      ({ id, datum, beginn, sekunden: haltezeitVon(methode, saetze.filter(({ varianteId }) => haengt(varianteId)), katalog.istEinseitig) })),
    ...termine.map(({ id, datum, beginn }) =>
      ({ id, datum, beginn, sekunden: summe(versuche.filter(({ terminId, test, gueltig }) => terminId === id && test === 'hang' && gueltig), 'wert') })),
  ].sort((a, b) => (a.beginn < b.beginn ? -1 : 1));
  let bisher = 0;
  for (const { id, datum, sekunden } of gehalten) {
    melder(id, datum).meldeStufe('F44', hoechste([10, 30, 60]), bisher / 60, (bisher + sekunden) / 60,
      () => `Alle Hängezeiten zusammen: ${zahl(ganze((bisher + sekunden) / 60))} Minuten an der Stange.`);
    bisher += sekunden;
  }
}

// F45 und F46: Der erste Wert ist noch kein Rekord. Verglichen wird nur dieselbe Stufe, mit zwei Seiten zählt die schwächere.
function testfunde(termine, versuche, ich, melder) {
  const beste = new Map(); // „seitstuetz/1“ → { wert, zahl }
  for (const { id, datum } of termine.toSorted((a, b) => (a.beginn < b.beginn ? -1 : 1))) {
    const ergebnisse = ergebnisseVon(versuche.filter(({ terminId }) => terminId === id), ich);
    const { melde } = melder(id, datum);
    const pruefe = (test, seiten, meldeRekord) => {
      for (const [stufe, seine] of Map.groupBy(ergebnisse.filter((ergebnis) => ergebnis.test === test), (ergebnis) => ergebnis.stufe)) {
        if (seine.length < seiten) continue;
        const wert = Math.min(...seine.map((ergebnis) => ergebnis.wert));
        const bisher = beste.get(`${test}/${stufe}`) ?? { wert: Infinity, zahl: 0 };
        if (wert > bisher.wert) meldeRekord(wert, { zeigbar: bisher.zahl + 1 >= REKORD_AB });
        beste.set(`${test}/${stufe}`, { wert: bisher.zahl === 0 ? wert : Math.max(wert, bisher.wert), zahl: bisher.zahl + 1 });
      }
    };
    pruefe('seitstuetz', SEITEN.length, (wert, angaben) => {
      const zuege = Math.round(wert / ATEMZUG);
      melde('F45', `Neuer Bestwert im Seitstütz: ${zahl(wert, 1)}\u00a0s. So lang wie ${zahl(zuege)} ${zuege === 1 ? 'Atemzug' : 'Atemzüge'}.`, angaben);
    });
    pruefe('sprung', 1, (wert, angaben) => {
      if (ich?.groesseCm) melde('F46', `Dein Standweitsprung: ${zahl(wert, 1)}\u00a0cm, also ${zahl(wert / ich.groesseCm, 2)}-mal deine Körpergröße.`, angaben);
    });
  }
}

function wetterfunde(trainings, wetter, melder) {
  const wiederholungen = new Map(trainings.map((einer) => [einer.training.id, einer.wiederholungen]));
  const erlebt = new Set();
  let kaeltester = -Infinity;
  let tage = 0;
  for (const { training: { id, datum }, wetter: { temperatur, tageslaengeSekunden, code } } of mitWetter(trainings.map(({ training }) => training), wetter)) {
    const { melde } = melder(id, datum);
    tage += 1;
    const anzahl = wiederholungen.get(id);
    if (temperatur < kaeltester && anzahl > 0) {
      melde('F52', `Draußen waren ${grad(temperatur)}, du hast ${zahl(anzahl)} ${anzahl === 1 ? 'Wiederholung' : 'Wiederholungen'} gemacht.`, { zeigbar: tage >= REKORD_AB });
    }
    kaeltester = tage === 1 ? temperatur : Math.min(kaeltester, temperatur);

    // Auf der Südhalbkugel ist es im Dezember lange hell.
    if (KUERZESTE_TAGE.includes(datum.slice(5)) && tageslaengeSekunden < HALBER_TAG) {
      melde('F53', `Kürzester Tag, ${zahl(tageslaengeSekunden / 3600, 1)} Stunden Licht, und du hast trainiert.`);
    }
    const vorher = erlebt.size;
    WETTERTRIO.forEach((passt, stelle) => { if (code !== undefined && passt(code)) erlebt.add(stelle); });
    if (erlebt.size === WETTERTRIO.length && vorher < erlebt.size) melde('F54', 'Du hast schon bei Regen, Schnee und Sonne trainiert: Wettertrio komplett.');
  }
}
