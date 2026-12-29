// Wochenwertung, Streak und Superwoche (Konzept, Kapitel 6 und Annahmen 1 bis 7).
//
// Alles entsteht aus Trainings, Bonusaktivitäten und Zeiträumen. Streak, Rekord und Superwochen werden nie gespeichert,
// deshalb stimmen sie auch nach Korrekturen, rückwirkender Krankheit und einem Import.
//
// trainings: { art, datum }. bonus: { id, artId, datum, tageslimit, erstellt }
// zeitraeume: { art: 'krankheit', 'urlaub' oder 'zykluspause', beginn, ende }, beides Kalendertage. Ohne ende läuft er noch.
import { montagVon, nachWochen, verschiebeTag } from './kalender.js';

const ZIEL = 2; // Trainings, damit der Streak wächst
const ZIEL_RUECKKEHR = 1;
const SUPERWOCHE = 4; // Trainings
const BONUS_ALS_ERSATZ = 2; // So viele Bonusaktivitäten ersetzen ein Training, aber höchstens eines.
const ZYKLUSPAUSE_TAGE = 14;

export const letzterPausentag = (beginn) => verschiebeTag(beginn, ZYKLUSPAUSE_TAGE - 1);

// Zeiträume, wie sie wirklich gelten. Eine Zykluspause dauert höchstens 14 Tage und endet am Tag vor der ersten
// Programmeinheit eines späteren Zyklus. Das wird nie gespeichert, deshalb stimmt es auch, wenn sich diese Einheit ändert.
export function wirksameZeitraeume(zeitraeume, trainings) {
  return zeitraeume.flatMap((zeitraum) => {
    if (zeitraum.art !== 'zykluspause') return [zeitraum];
    const { beginn, ende, zyklus = 1 } = zeitraum;
    const spaetere = trainings.filter((training) => training.art === 'programm' && (training.zyklus ?? 1) > zyklus)
      .map(({ datum }) => verschiebeTag(datum, -1));
    const [letzter] = [letzterPausentag(beginn), ...(ende ? [ende] : []), ...spaetere].sort();
    return letzter < beginn ? [] : [{ ...zeitraum, ende: letzter }];
  });
}

// Antwort: Funktion, die sagt, ob ein Tag in einem Zeitraum dieser Art liegt
function tageMit(art, zeitraeume) {
  const passende = zeitraeume.filter((zeitraum) => zeitraum.art === art);
  return (tag) => passende.some(({ beginn, ende }) => beginn <= tag && (!ende || tag <= ende));
}

// Krankheit geht vor Urlaub: Ein Tag mit beidem ist ein Krankheitstag.
function leseZeitraeume(zeitraeume) {
  const istKrank = tageMit('krankheit', zeitraeume);
  const imZeitraum = tageMit('urlaub', zeitraeume);
  return { istKrank, istUrlaub: (tag) => imZeitraum(tag) && !istKrank(tag), istPause: tageMit('zykluspause', zeitraeume) };
}

const zaehltImmer = ({ art }) => art !== 'kurz';

// Zählt ein Training voll? Kurztrainings tun das nur an Urlaubstagen, sonst zählen sie wie eine Bonusaktivität.
export const zaehltVoll = (training, zeitraeume) =>
  zaehltImmer(training) || leseZeitraeume(zeitraeume).istUrlaub(training.datum);

// Kennungen der Bonusaktivitäten, die über dem Tageslimit ihrer Art liegen. Es zählen die zuerst eingetragenen.
// Jeder Eintrag merkt sich das Limit, das beim Eintragen galt. Sind es an einem Tag verschiedene, gilt das höchste.
export function ueberTageslimit(bonus) {
  const gleiche = Map.groupBy(bonus, ({ artId, datum }) => `${datum} ${artId}`);
  return new Set([...gleiche.values()].flatMap((eintraege) => {
    const limit = Math.max(...eintraege.map(({ tageslimit = 1 }) => tageslimit));
    return eintraege.toSorted((a, b) => (a.erstellt < b.erstellt ? -1 : 1)).slice(limit).map(({ id }) => id);
  }));
}

const tageDerWoche = (montag) => Array.from({ length: 7 }, (_, stelle) => verschiebeTag(montag, stelle));

// Die erste Woche nach der Woche mit dem letzten Krankheitstag. Läuft die Krankheit weiter, ist sie es noch nicht.
function istRueckkehrwoche(montag, istKrank) {
  const sonntag = verschiebeTag(montag, -1);
  return tageDerWoche(verschiebeTag(montag, -7)).some(istKrank) && !(istKrank(sonntag) && istKrank(montag));
}

// Bewertet jede Kalenderwoche vom ersten Eintrag bis zur Woche mit „heute“.
// wochen: die älteste zuerst, die laufende zuletzt. Jede hat:
//   ergebnis: 'geschafft' (Streak +1), 'eingefroren', 'gerissen' oder 'offen' (läuft noch, Ziel nicht erreicht)
//   trainings: volle Trainings
//   bonus: was für die Superwoche als Bonus zählt. kurzeTage: wie viel davon Kurztrainings im Alltag sind
//   fuerStreak und ziel: zum Beispiel 1 von 2. In der Rückkehrwoche zählen dafür auch Kurztrainings, und das Ziel ist 1.
//   krank, pause, rueckkehr, superwoche: ja oder nein. vorher und streak: Streak vor und nach dieser Woche
export function bewerteWochen({ trainings, bonus, zeitraeume }, heute) {
  const { istKrank, istUrlaub, istPause } = leseZeitraeume(wirksameZeitraeume(zeitraeume, trainings));
  const zuViel = ueberTageslimit(bonus);
  const trainingsDerWoche = nachWochen(trainings);
  const bonusDerWoche = nachWochen(bonus.filter(({ id }) => !zuViel.has(id)));
  const laufende = montagVon(heute);
  const [erste] = [laufende, ...trainingsDerWoche.keys(), ...bonusDerWoche.keys()].sort();

  function bewerte(montag, vorher) {
    const tage = tageDerWoche(montag);
    const alle = trainingsDerWoche.get(montag) ?? [];
    const volle = alle.filter((training) => zaehltImmer(training) || istUrlaub(training.datum)).length;
    // Im Alltag zählt höchstens ein Kurztraining pro Tag (Annahme 5).
    const kurzeTage = new Set(alle.filter((training) => !zaehltImmer(training) && !istUrlaub(training.datum)).map(({ datum }) => datum)).size;
    const bonusZahl = (bonusDerWoche.get(montag) ?? []).length + kurzeTage;

    const rueckkehr = istRueckkehrwoche(montag, istKrank);
    const fuerStreak = rueckkehr ? alle.length : volle;
    const ziel = rueckkehr ? ZIEL_RUECKKEHR : ZIEL;
    const krank = tage.some(istKrank);
    const pause = tage.some(istPause);

    // Es gilt die erste Zeile, die zutrifft (Kapitel 6.2).
    let ergebnis = montag === laufende ? 'offen' : 'gerissen';
    if (fuerStreak >= ziel) ergebnis = 'geschafft';
    else if (krank || pause) ergebnis = 'eingefroren';

    return {
      montag, ergebnis, fuerStreak, ziel, krank, pause, rueckkehr, vorher,
      trainings: volle,
      bonus: bonusZahl,
      kurzeTage,
      superwoche: volle >= SUPERWOCHE || (volle === SUPERWOCHE - 1 && bonusZahl >= BONUS_ALS_ERSATZ),
      streak: { geschafft: vorher + 1, gerissen: 0 }[ergebnis] ?? vorher,
    };
  }

  const wochen = [];
  for (let montag = erste; montag <= laufende; montag = verschiebeTag(montag, 7)) {
    wochen.push(bewerte(montag, wochen.at(-1)?.streak ?? 0));
  }
  return {
    wochen,
    streak: wochen.at(-1).streak,
    rekord: wochen.reduce((hoechster, { streak }) => Math.max(hoechster, streak), 0),
    superwochen: wochen.filter(({ superwoche }) => superwoche).length,
  };
}
