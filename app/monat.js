// Ein Monat Tag für Tag (Konzept, Kapitel 9.1, „Dein Monat“). Hier wird nur gerechnet, nichts gespeichert.
// stand: Ergebnis von ladeWochen(), siehe wochen.js. Ein Monat heißt zum Beispiel „2026-12“.
import { trainierteSekunden } from './auswertung.js';
import { baueJahr } from './jahreskalender.js';
import { montagVon, tageZwischen, verschiebeTag } from './kalender.js';

const monatVon = (tag) => tag.slice(0, 7);

// Alle Monate seit dem ersten Training oder Bonus, der neueste zuerst
export function monateVon({ trainings, bonus, heute }) {
  const [erster] = [heute, ...[...trainings, ...bonus].map(({ datum }) => datum)].map(monatVon).sort();
  const monate = [monatVon(heute)];
  while (monate.at(-1) > erster) monate.push(monatVon(verschiebeTag(`${monate.at(-1)}-01`, -1)));
  return monate;
}

const minutenVon = (trainings) => Math.round(trainings.reduce((summe, { tatsaechlich = [] }) => summe + trainierteSekunden(tatsaechlich), 0) / 60);

// Ergänzt einen Tag aus baueJahr(). art: 'training', 'bonus', 'schutz' (krank, Urlaub, Zykluspause) oder 'leer'
// minuten: Übungszeit. wochentag: 0 ist Montag. gold: Training in einer Superwoche
export function ergaenzeTag(tag) {
  const art = (tag.trainings.length > 0 && 'training') || (tag.bonus.length > 0 && 'bonus') || (tag.zeitraum && 'schutz') || 'leer';
  const montag = montagVon(tag.tag);
  return { ...tag, art, montag, wochentag: tageZwischen(montag, tag.tag), minuten: minutenVon(tag.trainings), gold: tag.superwoche && art === 'training' };
}

// Antwort: { tage, wochen, trainings, minuten, bonus, schutz, streak }
// wochen: [{ montag, superwoche }], die im Monat vorkommen. streak: nach der letzten Woche des Monats, in der schon etwas war
// schutz: { krankheit: 3 } mit der Zahl der Tage, an denen sonst nichts war
export function baueMonat(stand, monat) {
  const tage = baueJahr(stand, Number(monat.slice(0, 4)))[Number(monat.slice(5)) - 1].tage.map(ergaenzeTag);
  const wochen = [...Map.groupBy(tage, ({ montag }) => montag)].map(([montag, [{ superwoche }]]) => ({ montag, superwoche }));
  const zaehle = (feld) => tage.reduce((summe, tag) => summe + tag[feld].length, 0);
  const schutz = {};
  for (const { art, zeitraum, kuenftig } of tage) if (art === 'schutz' && !kuenftig) schutz[zeitraum] = (schutz[zeitraum] ?? 0) + 1;
  return {
    tage, wochen, schutz,
    trainings: zaehle('trainings'), bonus: zaehle('bonus'),
    minuten: tage.reduce((summe, { minuten }) => summe + minuten, 0),
    streak: stand.wochen.findLast(({ montag }) => montag <= tage.at(-1).tag)?.streak ?? 0,
  };
}
