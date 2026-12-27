// Die fünf Trainingsmethoden (Konzept, Kapitel 4.2 und 4.3).
// dauer: übliche Dauer eines Timers in Sekunden.
// takt: Schritt, in dem sich die Dauer ändern lässt. So passen Sätze und Runden immer genau hinein.
// umfang: Name für das, was in einem Takt passiert, Einzahl und Mehrzahl. Nur diese Methoden haben einen Takt-Ton.
// training: So viele Sekunden eines Takts wird trainiert, der Rest ist Pause.
// platz: Name für das, wozu eine Zahl gehört.
// startwerte: Vorschläge ohne Vorgeschichte, je Übung des Übungspaars.
export const methoden = {
  stufenintervall: { name: 'Stufenintervalle', dauer: 450, takt: 30, platz: 'Stufe' },
  intervallsatz: { name: 'Intervallsätze', dauer: 540, takt: 180, umfang: ['Satz', 'Sätze'], platz: 'Satz', startwerte: [[8, 10, 12]] },
  supersatz: { name: 'Supersätze', dauer: 480, takt: 240, umfang: ['Supersatz', 'Supersätze'], platz: 'Supersatz', startwerte: [[3, 4, 5], [8, 10, 12]] },
  hochintensitaet: { name: 'Hochintensitätssätze', dauer: 240, takt: 30, umfang: ['Runde', 'Runden'], training: 20, platz: 'Runde', startwerte: [[8, 10, 12]] },
  zirkel: { name: 'Zirkel', dauer: 1200, takt: 60, platz: 'Runde' },
};
