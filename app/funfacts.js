// Alle 58 Fun Facts, dazu Sätze und Rechenregeln für F1 bis F24 (Auftrag, Anhang 3, Teil 3, 4 und 6 bis 8).
// F25 bis F58 stehen in fundzeit.js, fundserien.js und fundkoerper.js.
// Alles entsteht jedes Mal neu aus den Rohdaten und wird nie gespeichert. Was davon gezeigt wird, regelt fundauswahl.js.
//
// Ein Treffer ist ein Fun Fact, den ein bestimmtes Ereignis erreicht hat:
// { fakt, fund, stufe, anker, datum, zeigbar, satz }
// anker: Kennung des Trainings, der Bonusaktivität oder des Testtermins, bei Zyklus und Jahr „zyklus-1“ und „jahr-2026“
// fakt: „F9“. fund: Kennung mit Stufe, „F9-5“. stufe: nur bei Zählern. zeigbar: false heißt „nur in die Sammlung“
import { summeVon } from './auswertung.js';
import {
  baueMelder, erreicht, ganze, hoechste, jahreSeit, mal, meter, prozent, summe, TONNE, UNSCHAERFE, zaehlerstufe, zahl,
} from './fundhilfen.js';
import { koerperfunde } from './fundkoerper.js';
import { serienfunde } from './fundserien.js';
import { zeitfunde } from './fundzeit.js';
import { montagVon } from './kalender.js';
import { baueLastrechner, hubarbeitKj } from './last.js';

// Vergleichswerte in Metern und Kilogramm. Quellen stehen im Auftrag.
const EIFFELTURM = { hoehe: 330, stufen: 1665, kg: 7300000 };
const KOELNER_DOM = 157.22;
const PETERSGLOCKE = 24000;
const ZUGSPITZE = 2962;
const SEILBAHN = 1945;
const MOUNT_EVEREST = 8848.86;
const WELTRAUM = 100000;
const ELEFANT = 6000;
const BLAUWAL = 180000;
const ICE = 670000;
const AUTO = 1500; // geschätzt
const STOCKWERK = 3; // geschätzt
const TREPPENSTUFE = 0.17; // geschätzt

const REKORD_AB = 5; // Vergleichswerte, mit dem heutigen
const UEBERHOLEN_AB = 100;
const PLAETZE = 3;
const PRIMZAHL_AB = 101;
const SCHNAPSZAHL_AB = 111;
const SPIEGELZAHL_AB = 1001;
const TREPPE_AB = 3; // Kürzere Aufstiege sind keine Erwähnung wert.

// anlass: siehe Reihenfolge in fundauswahl.js. „jahrestag“ ist alles, was am Kalender hängt.
// einmalig: Derselbe Fund kommt nie wieder. vergleich: Fun Facts mit demselben Vergleich halten Abstand voneinander.
export const FAKTEN = [
  { id: 'F1', anlass: 'meilenstein', vergleich: 'eiffelturm', einmalig: true },
  { id: 'F2', anlass: 'meilenstein', vergleich: 'dom' },
  { id: 'F3', anlass: 'meilenstein', vergleich: 'zugspitze' },
  { id: 'F4', anlass: 'meilenstein', vergleich: 'zugspitze', einmalig: true },
  { id: 'F5', anlass: 'meilenstein', vergleich: 'everest', einmalig: true },
  { id: 'F6', anlass: 'jahrestag', vergleich: 'weltraum' },
  { id: 'F7', anlass: 'rekord', vergleich: 'stockwerke' },
  { id: 'F8', anlass: 'zufall', vergleich: 'eiffelturm' },
  { id: 'F9', anlass: 'meilenstein', vergleich: 'elefant' },
  { id: 'F10', anlass: 'meilenstein', vergleich: 'auto', einmalig: true },
  { id: 'F11', anlass: 'meilenstein', vergleich: 'blauwal', einmalig: true },
  { id: 'F12', anlass: 'meilenstein', vergleich: 'dom' },
  { id: 'F13', anlass: 'meilenstein', vergleich: 'ice', einmalig: true },
  { id: 'F14', anlass: 'jahrestag', vergleich: 'eiffelturm' },
  { id: 'F15', anlass: 'rekord' },
  { id: 'F16', anlass: 'meilenstein' },
  { id: 'F17', anlass: 'meilenstein' },
  { id: 'F18', anlass: 'rekord' },
  { id: 'F19', anlass: 'zufall' },
  { id: 'F20', anlass: 'zufall' },
  { id: 'F21', anlass: 'meilenstein' },
  { id: 'F22', anlass: 'meilenstein' },
  { id: 'F23', anlass: 'sammlung' },
  { id: 'F24', anlass: 'meilenstein' },
  { id: 'F25', anlass: 'meilenstein' },
  { id: 'F26', anlass: 'jahrestag' },
  { id: 'F27', anlass: 'rekord' },
  { id: 'F28', anlass: 'jahrestag' },
  { id: 'F29', anlass: 'jahrestag' },
  { id: 'F30', anlass: 'meilenstein', einmalig: true },
  { id: 'F31', anlass: 'jahrestag' },
  { id: 'F32', anlass: 'jahrestag' },
  { id: 'F33', anlass: 'jahrestag' },
  { id: 'F34', anlass: 'jahrestag' },
  { id: 'F35', anlass: 'meilenstein' },
  { id: 'F36', anlass: 'jahrestag' },
  { id: 'F37', anlass: 'erfolg' },
  { id: 'F38', anlass: 'meilenstein' },
  { id: 'F39', anlass: 'erfolg' },
  { id: 'F40', anlass: 'meilenstein' },
  { id: 'F41', anlass: 'meilenstein', einmalig: true },
  { id: 'F42', anlass: 'meilenstein', einmalig: true },
  { id: 'F43', anlass: 'meilenstein' },
  { id: 'F44', anlass: 'meilenstein' },
  { id: 'F45', anlass: 'rekord' },
  { id: 'F46', anlass: 'rekord' },
  { id: 'F47', anlass: 'zufall' },
  { id: 'F48', anlass: 'meilenstein' },
  { id: 'F49', anlass: 'meilenstein' },
  { id: 'F50', anlass: 'meilenstein' },
  { id: 'F51', anlass: 'meilenstein', einmalig: true },
  { id: 'F52', anlass: 'wetter' },
  { id: 'F53', anlass: 'wetter' },
  { id: 'F54', anlass: 'wetter', einmalig: true },
  { id: 'F55', anlass: 'meilenstein' },
  { id: 'F56', anlass: 'jahrestag' },
  { id: 'F57', anlass: 'jahrestag' },
  { id: 'F58', anlass: 'sammlung' },
];

const ZEHNTAUSEND = 10000;
const wiederholungsstufe = (wert) => (wert >= ZEHNTAUSEND
  ? Math.floor(wert / ZEHNTAUSEND) * ZEHNTAUSEND : hoechste([100, 500, 1000, 5000])(wert));
const tonnenstufe = hoechste([1, 10, 50, 100, 250, 500]);

function istPrimzahl(wert) {
  for (let teiler = 2; teiler * teiler <= wert; teiler += 1) if (wert % teiler === 0) return false;
  return wert > 1;
}
const istSchnapszahl = (wert) => /^(\d)\1+$/.test(wert);
const istSpiegelzahl = (wert) => String(wert) === [...String(wert)].reverse().join('');

// Was in einem Training zusammenkam

// Sätze in der Reihenfolge von Platz und Satz, jeder mit { varianteId, uebung, zahl, kg, hoehe, kj }. Halteübungen fehlen.
function zerlege({ methode, datum, saetze }, katalog, rechner) {
  return saetze.filter(({ wiederholungen }) => wiederholungen > 0)
    .toSorted((a, b) => a.gruppe - b.gruppe || a.stelle - b.stelle || a.nummer - b.nummer)
    .map((satz) => {
      const { varianteId } = satz;
      const anzahl = summeVon(methode, [satz], katalog.istEinseitig);
      const werte = rechner.werteVon(varianteId);
      const [koerper, hoehe] = [rechner.kgAm(datum), rechner.hoeheVon(varianteId, anzahl) ?? 0];
      return {
        varianteId, uebung: katalog.uebungVon(varianteId), zahl: anzahl, kg: rechner.lastVon(varianteId, anzahl, datum), hoehe,
        kj: werte && koerper !== undefined ? hubarbeitKj(koerper + werte.zusatzKg, hoehe) : 0,
        ohneGewicht: Boolean(werte) && koerper === undefined,
      };
    });
}

// Zahlenreihen eines Stufenintervalls, eine je Übung an ihrem Platz: [[1, 2, 3, 2, 1], …]
const stufenreihen = ({ methode, saetze }) => (methode !== 'stufenintervall' ? []
  : [...Map.groupBy(saetze.filter(({ wiederholungen }) => wiederholungen > 0), ({ gruppe, stelle }) => `${gruppe}/${stelle}`).values()]
    .map((reihe) => reihe.toSorted((a, b) => a.nummer - b.nummer).map(({ wiederholungen }) => wiederholungen)));

// Höchste Stufe, wenn die Reihe genau 1 … k … 1 ist, sonst 0
function pyramidenspitze(reihe) {
  const k = (reihe.length + 1) / 2;
  return k >= 2 && Number.isInteger(k) && reihe.every((wert, stelle) => wert === k - Math.abs(k - 1 - stelle)) ? k : 0;
}

// So weit geht es von 1 an ohne Lücke nach oben.
function aufstiegBis(reihe) {
  const ende = reihe.findIndex((wert, stelle) => wert !== stelle + 1);
  return ende < 0 ? reihe.length : ende;
}

const groesste = (werte) => Math.max(0, ...werte);

// Alle Treffer der Reihe nach, dazu die Summen bis heute
// daten: { historie, katalog, texte, heute } und Einträge aus dem Speicher: gewichte, ich, hubmessungen, bonus, zeitraeume,
// levelups, zyklen, termine, versuche, wetter und gespeicherteArten (Bereich „bonusarten“ samt gelöschten)
// historie: siehe auswertung.js. texte: { bildWaechst, winterlast } aus dem Design. heute: ohne Angabe der Tag des letzten Trainings
// Antwort: { treffer, gesamt }, der älteste Treffer zuerst
export function berechneFunde({
  historie, katalog, gewichte, ich, hubmessungen, bonus = [], gespeicherteArten = [], zeitraeume = [], levelups = [], zyklen = [],
  termine = [], versuche = [], wetter = [], texte, heute: stichtag = historie[0]?.datum,
}) {
  const rechner = baueLastrechner({ katalog, gewichte, ich, hubmessungen });
  const treffer = [];
  const melder = baueMelder(treffer);
  // Der Reihe nach, das älteste zuerst: { training, teile, wiederholungen, kg, hoehe, kj }
  const trainings = historie.toReversed().map((training) => {
    const teile = zerlege(training, katalog, rechner);
    return { training, teile, wiederholungen: summe(teile, 'zahl'), kg: summe(teile, 'kg'), hoehe: summe(teile, 'hoehe'), kj: summe(teile, 'kj') };
  });

  zeitfunde({ trainings, historie, katalog, texte, heute: stichtag, melder });
  serienfunde({ trainings, katalog, bonus, gespeicherteArten, zeitraeume, levelups, zyklen, texte, heute: stichtag, melder });
  koerperfunde({ trainings, katalog, rechner, ich, termine, versuche, wetter, melder });
  const gesamt = grundfunde(trainings, melder);
  return { treffer: treffer.sort((a, b) => (a.datum === b.datum ? 0 : a.datum < b.datum ? -1 : 1)), gesamt };
}

// F1 bis F24. Antwort: die Summen bis heute
function grundfunde(trainings, melder) {
  const gesamt = { wiederholungen: 0, kg: 0, hoehe: 0, klimmzuege: 0, klimmzughoehe: 0, zirkel: 0, ohneGewicht: 0 };
  const jeUebung = new Map(); // Kennung → { name, zahl }
  let rangliste = []; // Kennungen, die häufigste zuerst. Bei Gleichstand bleibt vorn, wer schon vorn war.
  const tage = new Map(); // Tag → { kg, hoehe }
  const wochen = new Map(); // Montag → kg
  let pyramiden = 0;
  let hoechstePyramide = 0;
  let autoBewegt = false;
  let jahre = 0;
  const start = trainings[0]?.training.datum;

  for (const { training, teile, ...heute } of trainings) {
    const { datum } = training;
    const { melde, meldeStufe, meldeEinmal } = melder(training.id, datum);
    const klimmzuege = teile.filter(({ uebung }) => uebung?.last?.art === 'klimmzug');
    const davor = { ...gesamt };
    gesamt.wiederholungen += heute.wiederholungen;
    gesamt.kg += heute.kg;
    gesamt.hoehe += heute.hoehe;
    gesamt.klimmzuege += summe(klimmzuege, 'zahl');
    gesamt.klimmzughoehe += summe(klimmzuege, 'hoehe');
    if (training.methode === 'zirkel' && teile.length > 0) gesamt.zirkel += 1;
    if (teile.some(({ ohneGewicht }) => ohneGewicht)) gesamt.ohneGewicht += 1;

    // Höhe
    meldeEinmal('F1', EIFFELTURM.hoehe, davor.klimmzughoehe, gesamt.klimmzughoehe, 'Du hast den Eiffelturm in Klimmzügen erklommen.');
    meldeStufe('F2', hoechste([1, 2, 5, 10, 25]), davor.klimmzughoehe / KOELNER_DOM, gesamt.klimmzughoehe / KOELNER_DOM,
      () => `Mit deinen Klimmzügen warst du jetzt ${mal(ganze(gesamt.klimmzughoehe / KOELNER_DOM))} oben auf dem Kölner Dom.`);
    meldeStufe('F3', hoechste([25, 50, 75, 100]), (100 * davor.hoehe) / ZUGSPITZE, (100 * gesamt.hoehe) / ZUGSPITZE,
      () => `Alle Übungen zusammen haben dich ${meter(gesamt.hoehe)} hochgehoben: ${zahl(ganze((100 * gesamt.hoehe) / ZUGSPITZE))}\u00a0% der Zugspitze.`);
    meldeEinmal('F4', SEILBAHN, davor.hoehe, gesamt.hoehe, 'Vom Eibsee auf die Zugspitze, 1.945 Höhenmeter: Andere nehmen die Seilbahn.');
    meldeEinmal('F5', MOUNT_EVEREST, davor.hoehe, gesamt.hoehe, 'Du stehst rechnerisch auf dem Mount Everest.');

    const jahrestag = jahreSeit(start, datum) > jahre;
    jahre = jahreSeit(start, datum);
    if (jahrestag && gesamt.hoehe > 0 && gesamt.hoehe < WELTRAUM) {
      melde('F6', `Bis zum Weltraum fehlen dir noch ${zahl((WELTRAUM - gesamt.hoehe) / 1000, 1)}\u00a0km. Du bist schon bei ${prozent(gesamt.hoehe / WELTRAUM)}.`);
    }

    const tag = tage.get(datum) ?? { kg: 0, hoehe: 0 };
    const tagDavor = { ...tag };
    tag.kg += heute.kg;
    tag.hoehe += heute.hoehe;
    tage.set(datum, tag);
    const andereTage = [...tage].filter(([anderer, { hoehe }]) => anderer !== datum && hoehe > 0);
    const stockwerke = ganze(tag.hoehe / STOCKWERK);
    if (heute.hoehe > 0 && andereTage.length > 0 && stockwerke > 0 && tag.hoehe > groesste(andereTage.map(([, { hoehe }]) => hoehe)) + UNSCHAERFE) {
      melde('F7', `Heute ging es für dich ${meter(tag.hoehe)} nach oben: etwa ${zahl(stockwerke)} ${stockwerke === 1 ? 'Stockwerk' : 'Stockwerke'}.`,
        { zeigbar: andereTage.length + 1 >= REKORD_AB });
    }
    const treppe = EIFFELTURM.stufen * TREPPENSTUFE;
    meldeStufe('F8', zaehlerstufe, davor.hoehe / treppe, gesamt.hoehe / treppe,
      () => `Deine Höhenmeter entsprechen ${gesamt.hoehe / treppe < 1.05 ? 'einmal' : `${zahl(gesamt.hoehe / treppe, 1)}-mal`} der Treppe im Eiffelturm.`);

    // Last
    meldeStufe('F9', hoechste([1, 5, 10, 25, 40, 100]), davor.kg / ELEFANT, gesamt.kg / ELEFANT, () => {
      const elefanten = ganze(gesamt.kg / ELEFANT);
      return `Du hast insgesamt ${elefanten === 1 ? 'einen' : zahl(elefanten)} Elefanten bewegt.`;
    });
    if (!autoBewegt && erreicht(tag.kg, AUTO) && !erreicht(tagDavor.kg, AUTO)) {
      autoBewegt = true;
      melde('F10', 'Heute hast du ein Auto bewegt. In Raten.');
    }
    meldeEinmal('F11', BLAUWAL, davor.kg, gesamt.kg, 'Deine Gesamtlast wiegt so viel wie ein sehr schwerer Blauwal.');
    meldeStufe('F12', hoechste([1, 5, 10, 25, 50]), davor.kg / PETERSGLOCKE, gesamt.kg / PETERSGLOCKE,
      () => `Die Petersglocke des Kölner Doms hast du jetzt ${mal(ganze(gesamt.kg / PETERSGLOCKE))} bewegt.`);
    meldeEinmal('F13', ICE, davor.kg, gesamt.kg, 'Ein ganzer ICE 4 mit 12 Teilen: Du hast sein Gewicht bewegt.');
    if (jahrestag && gesamt.kg > 0) melde('F14', `Vom Stahl des Eiffelturms hast du ${prozent(gesamt.kg / EIFFELTURM.kg)} bewegt.`);

    if (heute.kg > 0) {
      const montag = montagVon(datum);
      const dieseWoche = (wochen.get(montag) ?? 0) + heute.kg;
      wochen.set(montag, dieseWoche);
      const andere = [...wochen].filter(([anderer]) => anderer !== montag).map(([, kg]) => kg);
      if (andere.length > 0 && dieseWoche > groesste(andere) + UNSCHAERFE) {
        melde('F15', `Diese Woche waren es ${zahl(dieseWoche / TONNE, 1)} Tonnen: dein neuer Wochenrekord.`, { zeigbar: andere.length + 1 >= REKORD_AB });
      }
    }
    meldeStufe('F16', tonnenstufe, davor.kg / TONNE, gesamt.kg / TONNE, (stufe) => {
      let bisher = davor.kg;
      const volle = teile.find(({ kg = 0 }) => { bisher += kg; return erreicht(bisher, stufe * TONNE); })
        ?? teile.findLast(({ kg = 0 }) => kg > 0); // Kommazahlen: Einzeln addiert kann am Ende ein Hauch fehlen.
      return `Deine ${stufe}. Tonne ist voll, geschafft mit „${volle.uebung.name}“.`;
    });

    // Zahlen
    meldeStufe('F17', wiederholungsstufe, davor.wiederholungen, gesamt.wiederholungen, (stufe) => `Wiederholung Nummer ${zahl(stufe)} ist geschafft.`);

    const reihen = stufenreihen(training);
    const spitze = groesste(reihen.map(pyramidenspitze));
    if (spitze > 0) {
      pyramiden += 1;
      if (spitze > hoechstePyramide) {
        hoechstePyramide = spitze;
        melde('F18', `Stufe ${spitze} rauf und runter sind genau ${spitze}² Wiederholungen. Heute: ${zahl(spitze * spitze)}.`, { zeigbar: pyramiden >= REKORD_AB });
      }
    }
    const aufstieg = groesste(reihen.map(aufstiegBis));
    if (aufstieg >= TREPPE_AB) melde('F19', `Dein Aufstieg war eine Dreieckszahl: 1 bis ${aufstieg} sind ${zahl((aufstieg * (aufstieg + 1)) / 2)}.`);

    const heutige = new Set();
    for (const { uebung, zahl: anzahl } of teile) {
      if (!uebung) continue;
      heutige.add(uebung.id);
      const bisher = jeUebung.get(uebung.id);
      jeUebung.set(uebung.id, { name: uebung.name, zahl: (bisher?.zahl ?? 0) + anzahl });
    }
    const stand = (id) => jeUebung.get(id).zahl;
    const primzahl = [...heutige].filter((id) => stand(id) >= PRIMZAHL_AB && istPrimzahl(stand(id))).sort((a, b) => stand(b) - stand(a))[0];
    if (primzahl) melde('F20', `${zahl(stand(primzahl))} × ${jeUebung.get(primzahl).name}: eine Primzahl, nur durch 1 und sich selbst teilbar.`);
    if (gesamt.klimmzuege > davor.klimmzuege && gesamt.klimmzuege >= SCHNAPSZAHL_AB && istSchnapszahl(gesamt.klimmzuege)) {
      melde('F21', `Schnapszahl! Genau ${zahl(gesamt.klimmzuege)} Klimmzüge insgesamt.`);
    }
    if (heute.wiederholungen > 0) {
      if (gesamt.wiederholungen >= SPIEGELZAHL_AB && istSpiegelzahl(gesamt.wiederholungen)) {
        melde('F22', `Deine Gesamtzahl liest sich vorwärts wie rückwärts: ${zahl(gesamt.wiederholungen)}.`);
      }
      const wurzel = Math.sqrt(gesamt.wiederholungen);
      if (Number.isInteger(wurzel)) melde('F23', `Heute hast du die Quadratzahl ${zahl(wurzel)}² voll.`, { zeigbar: false });
    }

    const vorher = rangliste;
    const platzVorher = (id) => (vorher.includes(id) ? vorher.indexOf(id) : Infinity);
    rangliste = [...vorher, ...[...heutige].filter((id) => !vorher.includes(id))].sort((a, b) => stand(b) - stand(a));
    for (const [platz, id] of rangliste.slice(0, PLAETZE).entries()) {
      const ueberholt = rangliste.slice(platz + 1).filter((andere) => platzVorher(andere) < platzVorher(id) && stand(andere) >= UEBERHOLEN_AB)
        .sort((a, b) => platzVorher(a) - platzVorher(b))[0];
      if (!ueberholt) continue;
      melde('F24', `„${jeUebung.get(id).name}“ hat „${jeUebung.get(ueberholt).name}“ überholt: ${zahl(stand(id))} zu ${zahl(stand(ueberholt))}.`);
      break;
    }
  }
  return gesamt;
}

export const berechneTreffer = (daten) => berechneFunde(daten).treffer;
