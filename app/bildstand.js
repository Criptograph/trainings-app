// Stand des wachsenden Bildes (Konzept, Kapitel 8.3). Er wird nie gespeichert, sondern entsteht immer aus den Trainings.
// Wie das Bild dazu aussieht, entscheidet das Design.

// fortschritt: siehe berechneFortschritt(). wochenstand: siehe bewerteWochen()
// stufe: erledigte Programmeinheiten. Ein abgeschlossener Block zählt ganz, auch wenn Einheiten fehlen.
// zusatz: erledigte Zusatz-Einheiten aus verlängerten Blöcken
// superwochen: nur die im laufenden Streak
export function berechneBildstand({ bloecke, gesamt }, { wochen, streak }) {
  const plaetze = bloecke.flatMap(({ abgeschlossen, plaetze: imBlock }) =>
    imBlock.map(({ runde, training }) => ({ imBuch: runde === 1, erledigt: Boolean(training), abgeschlossen })));
  const seitRiss = wochen.slice(wochen.findLastIndex(({ ergebnis }) => ergebnis === 'gerissen') + 1);
  return {
    stufe: plaetze.filter(({ imBuch, erledigt, abgeschlossen }) => imBuch && (erledigt || abgeschlossen)).length,
    gesamt,
    zusatz: plaetze.filter(({ imBuch, erledigt }) => !imBuch && erledigt).length,
    streak,
    superwochen: seitRiss.filter(({ superwoche }) => superwoche).length,
  };
}
