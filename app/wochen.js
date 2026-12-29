// Lädt alles, was für Wochen und Streak zählt. Gerechnet wird in streak.js, gespeichert wird davon nichts.
import { stelleArtenZusammen } from './bonus.js';
import { alsTag } from './format.js';
import { montagVon } from './kalender.js';
import { alle, alleAuchGeloeschte } from './speicher.js';
import { bewerteWochen, wirksameZeitraeume } from './streak.js';

// Antwort: Rohdaten, heute, arten (siehe bonus.js) und alles aus bewerteWochen()
// zeitraeume: Die Zykluspause steht darin so, wie sie wirklich gilt.
export async function ladeWochen() {
  const [trainings, bonus, gespeicherteZeitraeume, gespeicherteArten] = await Promise.all([
    alle('trainings'), alle('bonusaktivitaeten'), alle('zeitraeume'), alleAuchGeloeschte('bonusarten'),
  ]);
  const heute = alsTag(Date.now());
  const zeitraeume = wirksameZeitraeume(gespeicherteZeitraeume, trainings);
  return {
    trainings, bonus, zeitraeume, gespeicherteArten, heute,
    arten: stelleArtenZusammen(gespeicherteArten),
    ...bewerteWochen({ trainings, bonus, zeitraeume }, heute),
  };
}

// Die Woche eines Tages, als wären die zusätzlichen Einträge schon gespeichert
export function wocheMit(stand, tag, { trainings = [], bonus = [] }) {
  const { wochen } = bewerteWochen({
    trainings: [...stand.trainings, ...trainings], bonus: [...stand.bonus, ...bonus], zeitraeume: stand.zeitraeume,
  }, stand.heute);
  return wochen.find(({ montag }) => montag === montagVon(tag));
}
