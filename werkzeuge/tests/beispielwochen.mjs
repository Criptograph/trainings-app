// Alle Beispiele aus Kapitel 6.7 des Konzepts. Sie sind Testfälle (streak.test.mjs) und füllen die Ergebnistabelle
// (werkzeuge/streak-tabelle.mjs). Deshalb stehen sie nur hier.
import { bewerteWochen } from '../../app/streak.js';
import { verschiebeTag } from '../../app/kalender.js';

const [MO, DI, MI, DO, FR, SA, SO] = [0, 1, 2, 3, 4, 5, 6];
let zaehler = 0;
const kennung = () => { zaehler += 1; return `id-${zaehler}`; };

// Bausteine einer Woche. Jeder bekommt den Montag und liefert [bereich, eintrag].
export const normal = (tag) => (montag) => ['trainings', { id: kennung(), art: 'programm', datum: verschiebeTag(montag, tag) }];
export const frei = (tag) => (montag) => ['trainings', { id: kennung(), art: 'frei', datum: verschiebeTag(montag, tag) }];
export const kurz = (tag) => (montag) => ['trainings', { id: kennung(), art: 'kurz', datum: verschiebeTag(montag, tag) }];
export const bonus = (artId, tag, tageslimit = 1) => (montag) => {
  const id = kennung();
  return ['bonus', { id, artId, datum: verschiebeTag(montag, tag), tageslimit, erstellt: id }];
};
// bis: Tag, gezählt ab dem Montag dieser Woche. 13 ist der Sonntag der nächsten Woche. Ohne Angabe bleibt das Ende offen.
export const zeitraum = (art, von, bis) => (montag) => ['zeitraeume', {
  id: kennung(), art, beginn: verschiebeTag(montag, von), ...(bis !== undefined && { ende: verschiebeTag(montag, bis) }),
}];

// wochen: je Woche eine Liste von Bausteinen. Antwort: Rohdaten, wie sie der Speicher liefert
export function baueWochen(ersterMontag, wochen) {
  const daten = { trainings: [], bonus: [], zeitraeume: [] };
  wochen.forEach((bausteine, stelle) => bausteine.forEach((baustein) => {
    const [bereich, eintrag] = baustein(verschiebeTag(ersterMontag, stelle * 7));
    daten[bereich].push(eintrag);
  }));
  return daten;
}

const schwimmen = (tag) => bonus('bonusart-schwimmen', tag, 2);

// Das fortlaufende Beispiel. Der Streak startet bei 0.
export const KETTE = [
  { text: '2 normale Trainings', bausteine: [normal(MO), normal(DO)], ergebnis: '+1', streak: 1 },
  { text: '4 normale Trainings', bausteine: [normal(MO), normal(DI), normal(DO), normal(SA)], ergebnis: '+1, Gold', streak: 2 },
  {
    text: '3 normale, Eisbaden, Yoga', ergebnis: '+1, Gold', streak: 3,
    bausteine: [normal(MO), normal(MI), normal(FR), bonus('bonusart-eisbaden', DI), bonus('bonusart-yoga', SA)],
  },
  {
    text: '3 normale, 2× Schwimmen am selben Tag', ergebnis: '+1, Gold', streak: 4,
    bausteine: [normal(MO), normal(MI), normal(FR), schwimmen(SO), schwimmen(SO)],
  },
  {
    text: '2 normale, 4 Bonusaktivitäten', ergebnis: '+1, kein Gold', streak: 5,
    bausteine: [normal(MO), normal(MI), bonus('bonusart-eisbaden', DI), bonus('bonusart-yoga', DO), bonus('bonusart-joggen', FR), bonus('bonusart-schritte', SA)],
  },
  { text: '1 normales am Montag, ab Dienstag krank', bausteine: [normal(MO), zeitraum('krankheit', DI, 13)], ergebnis: 'eingefroren', streak: 5 },
  { text: 'die ganze Woche krank', bausteine: [], ergebnis: 'eingefroren', streak: 5 }, // Die Krankheit der Vorwoche läuft bis zum Sonntag.
  { text: 'Rückkehrwoche mit 1 Kurztraining', bausteine: [kurz(MI)], ergebnis: '+1', streak: 6 },
  { text: 'Urlaub, 2 Kurztrainings', bausteine: [zeitraum('urlaub', MO, 13), kurz(DI), kurz(FR)], ergebnis: '+1', streak: 7 },
  { text: 'Urlaub, 4 Kurztrainings', bausteine: [kurz(MO), kurz(DI), kurz(DO), kurz(SO)], ergebnis: '+1, Gold', streak: 8 },
  { text: 'Zykluspause, kein Training', bausteine: [zeitraum('zykluspause', MO, SO)], ergebnis: 'eingefroren', streak: 8 },
  { text: 'Alltag: 1 normales, 1 Kurztraining', bausteine: [normal(DI), kurz(DO)], ergebnis: 'reißt', streak: 0 },
  { text: '2 normale Trainings', bausteine: [normal(MO), normal(DO)], ergebnis: '+1', streak: 1 },
];

// Weitere Einzelfälle. davor: Wochen vor der bewerteten. Sie bringen den Streak auf 1, damit ein Riss zu sehen ist.
const GUTE_WOCHE = [normal(MO), normal(DO)];
export const EINZELFAELLE = [
  {
    text: 'Alltag: 1 normales, 3 Bonusaktivitäten', davor: [GUTE_WOCHE], ergebnis: 'reißt',
    bausteine: [normal(MO), bonus('bonusart-eisbaden', DI), bonus('bonusart-yoga', MI), bonus('bonusart-joggen', DO)],
  },
  { text: 'Urlaub: 1 Kurztraining', davor: [GUTE_WOCHE], bausteine: [zeitraum('urlaub', MO, SO), kurz(MI)], ergebnis: 'reißt' },
  {
    text: 'Alltag: 3 normale, 1 Kurztraining, 1× Yoga', davor: [GUTE_WOCHE], ergebnis: '+1, Gold',
    bausteine: [normal(MO), normal(MI), normal(FR), kurz(DI), bonus('bonusart-yoga', SA)],
  },
  {
    text: '3 normale, 2× Eisbaden am selben Tag', davor: [GUTE_WOCHE], ergebnis: '+1, kein Gold',
    bausteine: [normal(MO), normal(MI), normal(FR), bonus('bonusart-eisbaden', SA), bonus('bonusart-eisbaden', SA)],
  },
  {
    text: 'Krank am Mittwoch, trotzdem 2 normale Trainings', davor: [GUTE_WOCHE], ergebnis: '+1',
    bausteine: [zeitraum('krankheit', MI, MI), normal(MO), normal(SA)],
  },
  { text: 'Rückkehrwoche ohne Training', davor: [GUTE_WOCHE, [zeitraum('krankheit', MO, SO)]], bausteine: [], ergebnis: 'reißt' },
];

const ERSTER_MONTAG = '2026-03-02'; // Die Kette läuft über die Umstellung auf Sommerzeit.
const nachWochenZahl = (zahl) => verschiebeTag(ERSTER_MONTAG, zahl * 7);

// Übersetzt eine bewertete Woche in die Worte aus dem Konzept. „kein Gold“ steht dort nur, wo es überraschen könnte.
export function alsErgebnis({ ergebnis, superwoche }, erwartet) {
  if (ergebnis === 'geschafft') {
    if (superwoche) return '+1, Gold';
    return erwartet.endsWith('kein Gold') ? '+1, kein Gold' : '+1';
  }
  return { eingefroren: 'eingefroren', gerissen: 'reißt' }[ergebnis] ?? ergebnis;
}

export function rechneKette() {
  const daten = baueWochen(ERSTER_MONTAG, KETTE.map(({ bausteine }) => bausteine));
  const { wochen } = bewerteWochen(daten, nachWochenZahl(KETTE.length));
  return KETTE.map(({ text, ergebnis, streak }, stelle) => ({
    name: `Woche ${stelle + 1}`, text, erwartet: { ergebnis, streak },
    berechnet: wochen[stelle] && { ergebnis: alsErgebnis(wochen[stelle], ergebnis), streak: wochen[stelle].streak },
  }));
}

export function rechneEinzelfaelle() {
  return EINZELFAELLE.map(({ text, davor, bausteine, ergebnis }, stelle) => {
    const { wochen } = bewerteWochen(baueWochen(ERSTER_MONTAG, [...davor, bausteine]), nachWochenZahl(davor.length + 1));
    const woche = wochen[davor.length];
    return {
      name: `Fall ${stelle + 1}`, text, erwartet: { ergebnis },
      berechnet: woche && { ergebnis: alsErgebnis(woche, ergebnis) },
    };
  });
}
