// Die fünf Trainingsmethoden (Konzept, Kapitel 4.2 und 4.3).
// dauer: übliche Dauer eines Timers in Sekunden.
// dauerKurz: dasselbe im Kurztraining, falls es dort kürzer sein muss, um auf etwa 9 Minuten zu kommen.
// takt: Schritt, in dem sich die Dauer ändern lässt. So passen Sätze und Runden immer genau hinein.
// umfang: Name für das, was in einem Takt passiert, Einzahl und Mehrzahl. Nur diese Methoden haben einen Takt-Ton.
// training: So viele Sekunden eines Takts wird trainiert, der Rest ist Pause.
// platz: Name für das, wozu eine Zahl gehört.
// startwerte: Vorschläge ohne Vorgeschichte, je Übung des Übungspaars.
// startSekunden: dasselbe für Halteübungen, falls es von START_SEKUNDEN abweicht.
// uhr: Form der Uhr, siehe uhrform.js. licht: So pulsiert es bei „Zeit um“, siehe Kapitel 9.4.
export const methoden = {
  stufenintervall: { name: 'Stufenintervalle', dauer: 450, dauerKurz: 270, takt: 30, platz: 'Stufe', uhr: 'fuellstand', licht: 'atem' },
  intervallsatz: { name: 'Intervallsätze', dauer: 540, takt: 180, umfang: ['Satz', 'Sätze'], platz: 'Satz', startwerte: [[8, 10, 12]], uhr: 'bogen', licht: 'echo' },
  supersatz: { name: 'Supersätze', dauer: 480, takt: 240, umfang: ['Supersatz', 'Supersätze'], platz: 'Supersatz', startwerte: [[3, 4, 5], [8, 10, 12]], uhr: 'rahmen', licht: 'umlauf' },
  hochintensitaet: { name: 'Hochintensitätssätze', dauer: 240, takt: 30, umfang: ['Runde', 'Runden'], training: 20, platz: 'Runde', startwerte: [[8, 10, 12]], startSekunden: [10, 15, 20], uhr: 'doppelring', licht: 'herz' },
  zirkel: { name: 'Zirkel', dauer: 1200, dauerKurz: 540, takt: 60, platz: 'Runde', uhr: 'rahmen', licht: 'strahlen' },
};

export const START_SEKUNDEN = [20, 30, 40];

export const ueblicheDauer = (methode, kurz) => (kurz && methoden[methode].dauerKurz) || methoden[methode].dauer;
