// Fun Facts zu Streak, Superwoche, Zyklus, Level-up, Bild und Bonus: F35, F37 bis F40, F48 bis F51 und F55
// (Auftrag, Anhang 3, Teil 10 und 12). Hier wird nur gerechnet, nichts gespeichert. trainings und melder: siehe funfacts.js
import { trainierteVarianten } from './auswertung.js';
import { stelleArtenZusammen, VOREINGESTELLT } from './bonus.js';
import { zyklusVon } from './fortschritt.js';
import { hoechste, nenneSummen, zahl } from './fundhilfen.js';
import { nachWochen, verschiebeTag } from './kalender.js';
import { bewerteWochen } from './streak.js';

const WOCHEN_JE_MONAT = 4.35;
const STREAKSTUFEN = [4, 13, 26, 52];
const OHNE_MONATE = 4; // Vier Wochen sind einfach ein Monat, das ist kein Vergleich.
const BONUSSTUFEN = [5, 10, 25, 50];
const SCHWIMMSTUFEN = [5, 10, 25];
const SCHRITTE = 20000;
const SCHRITT_KM = 0.0007;
const BONUSMONAT = 30; // Tage
const BILDTEILE = 10; // jede 10. Einheit

export function serienfunde({ trainings, katalog, bonus, gespeicherteArten, zeitraeume, levelups, zyklen, texte, heute, melder }) {
  wochenfunde({ trainings, bonus, zeitraeume, heute, melder });
  trainingsfunde({ trainings, katalog, levelups, texte, melder });
  zyklusfunde(trainings, zyklen, melder);
  bonusfunde(bonus, gespeicherteArten, melder);
}

// Der Reihe nach, wie eingetragen wurde. Für alte Daten ohne diese Angabe gilt der Beginn.
const eingetragenAm = ({ erstellt, beginn }) => erstellt ?? beginn;
const nachEintrag = (eintraege) => eintraege.toSorted((a, b) => (eingetragenAm(a) < eingetragenAm(b) ? -1 : 1));

// F35 und F37 gehören zu dem Eintrag, mit dem die Woche es geschafft hat, auch wenn das eine Bonusaktivität war.
function wochenfunde({ trainings, bonus, zeitraeume, heute, melder }) {
  if (trainings.length === 0) return;
  const alle = trainings.map(({ training }) => training);
  const [trainingsJeWoche, bonusJeWoche] = [nachWochen(alle), nachWochen(bonus)];

  function ausloeserIn(montag, istGeschafft) {
    const seine = nachEintrag([...trainingsJeWoche.get(montag) ?? [], ...bonusJeWoche.get(montag) ?? []]);
    return seine.find((_, stelle) => {
      const bisher = Object.groupBy(seine.slice(0, stelle + 1), (eintrag) => (eintrag.artId ? 'bonus' : 'trainings'));
      return istGeschafft(bewerteWochen({ trainings: [], bonus: [], ...bisher, zeitraeume }, montag).wochen[0]);
    });
  }

  let superwochen = 0;
  for (const { montag, superwoche, ergebnis, streak } of bewerteWochen({ trainings: alle, bonus, zeitraeume }, heute).wochen) {
    if (ergebnis === 'geschafft' && STREAKSTUFEN.includes(streak)) {
      const { id, datum } = ausloeserIn(montag, (woche) => woche.ergebnis === 'geschafft');
      const vergleich = streak === OHNE_MONATE ? '' : `: so lang wie ${Math.round(streak / WOCHEN_JE_MONAT)} Monate`;
      melder(id, datum).melde('F35', `${streak} Wochen Streak${vergleich}.`, { stufe: streak });
    }
    if (superwoche) {
      superwochen += 1;
      const { id, datum } = ausloeserIn(montag, (woche) => woche.superwoche);
      melder(id, datum).melde('F37', `Superwoche Nummer ${superwochen}!`, { stufe: superwochen });
    }
  }
}

function trainingsfunde({ trainings, katalog, levelups, texte, melder }) {
  const levelupsVon = Map.groupBy(levelups, ({ trainingId }) => trainingId);
  const varianten = new Set();
  const teileIm = new Map(); // Zyklus → Kennungen der erledigten Einheiten
  let zahlLevelups = 0;

  for (const { training } of trainings) {
    const { melde, meldeStufe } = melder(training.id, training.datum);
    for (const { alteVarianteId, neueVarianteId } of levelupsVon.get(training.id) ?? []) {
      zahlLevelups += 1;
      melde('F39', `Level-up Nummer ${zahlLevelups}: „${katalog.nameVon(alteVarianteId)}“ war gestern, jetzt „${katalog.nameVon(neueVarianteId)}“.`, { stufe: zahlLevelups });
    }

    const vorher = varianten.size;
    trainierteVarianten(training).forEach((id) => varianten.add(id));
    meldeStufe('F40', hoechste([10, 20, 30, 50]), vorher, varianten.size, () => `Du hast inzwischen ${varianten.size} verschiedene Varianten trainiert.`);

    // Nur Einheiten aus dem Buch sind Teile des Bildes, Zusatz-Einheiten sind Details (siehe bildstand.js).
    const { art, einheitId, runde = 1 } = training;
    if (art !== 'programm' || runde !== 1) continue;
    const zyklus = zyklusVon(training);
    const teile = teileIm.get(zyklus) ?? new Set();
    teileIm.set(zyklus, teile);
    if (teile.has(einheitId)) continue;
    teile.add(einheitId);
    if (teile.size % BILDTEILE === 0) melde('F55', texte.bildWaechst.replace('{n}', teile.size), { stufe: `${zyklus}.${teile.size}` });
  }
}

// Alle drei Zahlen kommen aus den Programmeinheiten dieses Zyklus. So passen sie zueinander.
function zyklusfunde(trainings, zyklen, melder) {
  for (const { id, nummer, ende } of zyklen) {
    const seine = trainings.filter(({ training }) => training.art === 'programm' && zyklusVon(training) === nummer);
    if (seine.length === 0) continue;
    const angaben = [`${zahl(seine.length)} ${seine.length === 1 ? 'Einheit' : 'Einheiten'}`, ...nenneSummen(seine)];
    melder(id, ende).melde('F38', `Zyklus ${nummer} ist voll: ${angaben.join(', ')}.`, { stufe: nummer });
  }
}

// Gezählt wird in der Reihenfolge des Eintragens. So gehört Nummer 10 immer zu dem Eintrag, der sie voll gemacht hat.
function bonusfunde(bonus, gespeicherteArten, melder) {
  const aktive = new Map(stelleArtenZusammen(gespeicherteArten).aktive.map((art) => [art.id, art]));
  const eintraege = nachEintrag(bonus);
  const zaehleBonus = (artId, fakt, stufen, satzVon, gilt = () => true) => {
    if (!aktive.has(artId)) return;
    eintraege.filter((eintrag, stelle) => eintrag.artId === artId && gilt(eintrag, stelle)).forEach(({ id, datum }, stelle) => {
      if (stufen.includes(stelle + 1)) melder(id, datum).melde(fakt, satzVon(stelle + 1), { stufe: stelle + 1 });
    });
  };
  const [eisbaden, , schritte, , schwimmen] = VOREINGESTELLT.map(({ id }) => id);
  zaehleBonus(eisbaden, 'F48', BONUSSTUFEN, (zahlBaeder) => `Eisbad Nummer ${zahlBaeder}. Kurz und klar gezählt.`);
  zaehleBonus(schwimmen, 'F49', SCHWIMMSTUFEN, (anzahl) => `${anzahl}-mal Schwimmen: Deine Bonusliste hat ein Seepferdchen verdient.`);
  // Hat der Nutzer die Art umbenannt und die Zahl der Schritte geändert, stimmt die Rechnung nicht mehr.
  if (aktive.get(schritte)?.name.replaceAll('.', '').includes(String(SCHRITTE))) {
    zaehleBonus(schritte, 'F50', BONUSSTUFEN, (tage) => `${tage} Tage mit 20.000 Schritten: rund ${zahl(Math.round(tage * SCHRITTE * SCHRITT_KM))}\u00a0km.`,
      ({ datum }, stelle) => !eintraege.slice(0, stelle).some((frueher) => frueher.artId === schritte && frueher.datum === datum));
  }

  if (!VOREINGESTELLT.every(({ id }) => aktive.has(id))) return;
  const zuletzt = new Map(); // Art → letzter Tag
  const jahre = new Set();
  for (const { id, artId, datum } of eintraege.toSorted((a, b) => (a.datum === b.datum ? 0 : a.datum < b.datum ? -1 : 1))) {
    zuletzt.set(artId, datum);
    const jahr = datum.slice(0, 4);
    const ab = verschiebeTag(datum, 1 - BONUSMONAT);
    if (jahre.has(jahr) || !VOREINGESTELLT.every((art) => zuletzt.get(art.id) >= ab)) continue;
    jahre.add(jahr);
    melder(id, datum).melde('F51', 'Alle fünf Bonusarten in einem Monat: Sammlerstück!', { kennung: jahr });
  }
}
