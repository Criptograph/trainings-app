// Krankheit und Urlaub: Namen und Prüfung der Eingaben (Konzept, Kapitel 6.5 und 6.6).
// Ein Zeitraum hat art, beginn und ende als Kalendertage. Nur bei Krankheit darf das Ende fehlen.
import { verschiebeTag } from './kalender.js';

// Die Zykluspause legt die App beim Abschluss eines Zyklus selbst an. Sie hat hier nur einen Namen für den Verlauf.
export const zeitraumArten = {
  krankheit: {
    name: 'Krankheit', tag: 'Krankheitstag',
    erklaerung: 'Eine Woche mit mindestens einem Krankheitstag reißt nicht. In der Woche danach reicht ein leichtes Training.',
  },
  urlaub: {
    name: 'Urlaub', tag: 'Urlaubstag',
    erklaerung: 'Im Urlaub zählt auch ein Kurztraining als volles Training. Für den Streak brauchst du weiter 2 Trainings pro Woche.',
  },
  zykluspause: { name: 'Zykluspause' },
};

const TAG = /^20\d\d-\d\d-\d\d$/; // Ein vertipptes Jahr wie 0026 würde Tausende Wochen ergeben.
export const istTag = (wert) => TAG.test(wert);

// Für alles, was schon passiert ist: Bonus, Test, Körpergewicht. Antwort: was am Datum nicht stimmt, sonst leer
export function pruefeTag(tag, heute) {
  if (!istTag(tag)) return tag ? 'Prüfe das Jahr.' : 'Trage ein Datum ein.';
  return tag > heute ? 'Dieser Tag liegt in der Zukunft.' : '';
}

const beruehrenSich = (a, b) => a.beginn <= (b.ende ?? '9') && b.beginn <= (a.ende ?? '9');

// Antwort: was an den Angaben nicht stimmt, sonst leer. vorhandene: alle gespeicherten Zeiträume
export function pruefeZeitraum({ id, art, beginn, ende }, vorhandene, heute) {
  const { name, tag } = zeitraumArten[art];
  if (!beginn) return `Trage den ersten ${tag} ein.`;
  if (!ende && art !== 'krankheit') return `Trage den letzten ${tag} ein.`;
  if (!istTag(beginn) || (ende && !istTag(ende))) return 'Prüfe das Jahr.';
  if (ende && ende < beginn) return `Der letzte ${tag} liegt vor dem ersten.`;
  if (art === 'krankheit' && beginn > heute) return `Der erste ${tag} liegt in der Zukunft.`;
  const doppelt = vorhandene.some((anderer) => anderer.id !== id && anderer.art === art && beruehrenSich(anderer, { beginn, ende }));
  return doppelt ? `${name} ist für einen Teil dieser Tage schon eingetragen. Du kannst den Eintrag im Verlauf ändern.` : '';
}

export const offeneKrankheit = (zeitraeume) => zeitraeume.find(({ art, ende }) => art === 'krankheit' && !ende);

// Wer sich wieder gesund meldet, war meistens gestern zuletzt krank.
export function vorschlagFuerEnde({ beginn }, heute) {
  const gestern = verschiebeTag(heute, -1);
  return gestern < beginn ? beginn : gestern;
}
