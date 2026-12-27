// Die fünf Trainingsmethoden (Konzept, Kapitel 4.2).
// dauer: übliche Dauer eines Timers in Sekunden.
// takt: Schritt, in dem sich die Dauer ändern lässt. So passen Sätze und Runden immer genau hinein.
// umfang: Name für das, was in einem Takt passiert, Einzahl und Mehrzahl.
export const methoden = {
  stufenintervall: { name: 'Stufenintervalle', dauer: 450, takt: 30 },
  intervallsatz: { name: 'Intervallsätze', dauer: 540, takt: 180, umfang: ['Satz', 'Sätze'] },
  supersatz: { name: 'Supersätze', dauer: 480, takt: 240, umfang: ['Supersatz', 'Supersätze'] },
  hochintensitaet: { name: 'Hochintensitätssätze', dauer: 240, takt: 30, umfang: ['Runde', 'Runden'] },
  zirkel: { name: 'Zirkel', dauer: 1200, takt: 60 },
};
