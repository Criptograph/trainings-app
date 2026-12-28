// Worte für Woche und Streak, überall gleich (Konzept, Kapitel 7.2 und 9.2). woche: siehe bewerteWochen() in streak.js
const trainings = (zahl) => `${zahl} ${zahl === 1 ? 'Training' : 'Trainings'}`;

// Fehlt für die Superwoche nur noch ein Training oder etwas Bonus? Sonst leer.
function beschreibeWegZurSuperwoche({ trainings: zahl, bonus, superwoche }) {
  if (superwoche) return '';
  if (zahl === 3) return ` Noch 1 Training oder ${2 - bonus}× Bonus bis zur Superwoche.`;
  return zahl === 2 && bonus >= 2 ? ' Noch 1 Training bis zur Superwoche.' : '';
}

// Ein Satz für den Startbildschirm. imUrlaub: Zählt heute auch ein Kurztraining?
export function beschreibeStand(woche, imUrlaub = false) {
  const { ergebnis, fuerStreak, ziel, rueckkehr, krank, vorher } = woche;
  if (ergebnis === 'geschafft') return `Streak gesichert.${beschreibeWegZurSuperwoche(woche)}`;
  if (rueckkehr) return 'Rückkehrwoche: Ein leichtes Training reicht für deinen Streak.';
  if (ergebnis === 'eingefroren') return `${krank ? 'Krankheit' : 'Zykluspause'}: Dein Streak ist diese Woche eingefroren.`;
  const fehlen = ziel - fuerStreak;
  const auchKurz = fehlen === 1 ? ', auch ein kurzes' : ', auch kurze';
  return `Noch ${trainings(fehlen)}${imUrlaub ? auchKurz : ''}, dann ${vorher > 0 ? 'wächst' : 'startet'} dein Streak.`;
}

// Eine Zeile für den Verlauf
export function beschreibeErgebnis({ ergebnis, fuerStreak, ziel, rueckkehr, trainings: volle, bonus, kurzeTage, vorher, streak }) {
  const erreicht = ergebnis === 'geschafft' || ergebnis === 'eingefroren';
  // In der Rückkehrwoche zählen Kurztrainings für den Streak. Sie stehen dann nicht noch einmal beim Bonus.
  const [zahl, zusatz] = rueckkehr ? [fuerStreak, bonus - kurzeTage] : [volle, bonus];
  const teile = [
    rueckkehr && 'Rückkehrwoche',
    erreicht ? trainings(zahl) : `${zahl} von ${trainings(ziel)}`,
    zusatz > 0 && `${zusatz}× Bonus`,
  ].filter(Boolean).join(', ');
  const folge = {
    geschafft: `Streak\u00a0${streak}`,
    eingefroren: vorher > 0 && `Streak bleibt bei\u00a0${streak}`,
    gerissen: vorher > 0 && 'Streak gerissen',
  }[ergebnis];
  return folge ? `${teile} · ${folge}` : teile;
}

// Eine Zeile für die Zusammenfassung nach dem Training
export function beschreibeNachTraining({ ergebnis, fuerStreak, ziel }) {
  const zahl = fuerStreak > ziel ? trainings(fuerStreak) : `${fuerStreak} von ${ziel}`;
  const folge = { geschafft: ', Streak gesichert', eingefroren: ', Streak eingefroren' }[ergebnis] ?? '';
  return `Woche: ${zahl}${folge}`;
}
