// Rechnet alle Beispiele aus Kapitel 6.7 des Konzepts mit den Regeln der App nach und zeigt das Ergebnis als Tabelle.
// Start: node werkzeuge/streak-tabelle.mjs
import { rechneEinzelfaelle, rechneKette } from './tests/beispielwochen.mjs';

const beschreibe = (angaben) => {
  if (!angaben) return 'fehlt';
  const { ergebnis, streak } = angaben;
  return streak === undefined ? ergebnis : `${ergebnis}, Streak ${streak}`;
};

function zeige(titel, faelle) {
  console.log(`\n${titel}\n`);
  console.log('| Woche oder Fall | Was passiert | Erwartet | Berechnet | Stimmt |');
  console.log('|---|---|---|---|---|');
  for (const { name, text, erwartet, berechnet } of faelle) {
    const [soll, ist] = [beschreibe(erwartet), beschreibe(berechnet)];
    console.log(`| ${name} | ${text} | ${soll} | ${ist} | ${soll === ist ? 'ja' : 'NEIN'} |`);
    if (soll !== ist) process.exitCode = 1;
  }
}

zeige('Das fortlaufende Beispiel', rechneKette());
zeige('Weitere Einzelfälle', rechneEinzelfaelle());
