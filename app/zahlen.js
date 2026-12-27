// Wiederholungen eintragen, ändern und zurücknehmen (Konzept, Kapitel 4.3 und 4.4).
//
// Jede Zahl gehört zu einer Gruppe, einer Übung darin (stelle) und einem Platz (nummer): Stufe, Satz oder Runde.
// Sätze und Runden haben feste Plätze, die leer bleiben dürfen. Stufen und Zirkelrunden reihen sich lückenlos aneinander.
// Alle Funktionen geben ein neues Training zurück. schritte merkt sich den Stand vor jedem Tipp für „Rückgängig“.
import { methoden } from './methoden.js';

const hatFestePlaetze = (methode) => Boolean(methoden[methode].umfang);
const fuelltAlle = (methode) => methode === 'hochintensitaet';

const mitSchritt = (training, neu) =>
  ({ ...training, ...neu, schritte: [...training.schritte, { saetze: training.saetze, gruppen: training.gruppen }] });

const gehoertZu = (gruppe, stelle) => (satz) => satz.gruppe === gruppe && satz.stelle === stelle;

// Alle Plätze einer Übung: [{ nummer, wiederholungen }]. Ohne Eintrag ist wiederholungen undefined.
export function reiheVon({ methode, gruppen, saetze }, gruppe, stelle) {
  const werte = new Map(saetze.filter(gehoertZu(gruppe, stelle)).map((satz) => [satz.nummer, satz.wiederholungen]));
  const feste = hatFestePlaetze(methode) ? Math.floor(gruppen[gruppe].dauerSekunden / methoden[methode].takt) : 0;
  const anzahl = Math.max(feste, ...werte.keys());
  return Array.from({ length: anzahl }, (_, platz) => ({ nummer: platz + 1, wiederholungen: werte.get(platz + 1) }));
}

const istLeer = ({ wiederholungen }) => wiederholungen === undefined;

// Platz für die nächste Zahl. Beim Hochintensitätssatz undefined, weil eine Zahl alle Runden füllt.
export function offenerPlatz(training, gruppe, stelle) {
  if (fuelltAlle(training.methode)) return undefined;
  const reihe = reiheVon(training, gruppe, stelle);
  const letzte = reihe.findLastIndex((platz) => !istLeer(platz));
  // Was der Nutzer übersprungen hat, kommt erst wieder dran, wenn dahinter alles voll ist.
  return (reihe[letzte + 1] ?? reihe.find(istLeer))?.nummer ?? reihe.length + 1;
}

// „10 · – · 8 pro Seite“ oder im Zirkel „7 Runden“. Leer, wenn nichts eingetragen ist.
export function beschreibeReihe(methode, reihe, proSeite) {
  const werte = new Map(reihe.filter((platz) => !istLeer(platz)).map(({ nummer, wiederholungen }) => [nummer, wiederholungen]));
  if (werte.size === 0) return '';
  if (methode === 'zirkel') return `${werte.size} ${werte.size === 1 ? 'Runde' : 'Runden'}`;
  const anzahl = Math.max(...reihe.map(({ nummer }) => nummer));
  const folge = Array.from({ length: anzahl }, (_, platz) => werte.get(platz + 1) ?? '–').join(' · ');
  return proSeite ? `${folge} pro Seite` : folge;
}

// Vorschläge

const umgebung = (zahl) => {
  const mitte = Math.max(1, zahl);
  const erste = Math.max(1, mitte - 1);
  return { zahlen: [erste, erste + 1, erste + 2], wahrscheinlich: mitte };
};

function schlageStufeVor(stufen) {
  if (stufen.length === 0) return { zahlen: [1, 2, 3], wahrscheinlich: 1 };
  const letzte = stufen.at(-1);
  const davor = stufen.findLast((stufe) => stufe !== letzte);
  // Unten angekommen beginnt die nächste Leiter.
  const abwaerts = davor > letzte && letzte > 1;
  return { zahlen: umgebung(letzte).zahlen, wahrscheinlich: abwaerts ? letzte - 1 : letzte + 1 };
}

const durchschnitt = (zahlen) => Math.round(zahlen.reduce((summe, zahl) => summe + zahl, 0) / zahlen.length);

// Drei Zahlen, die wahrscheinlichste ist hervorgehoben.
// nummer: nur, wenn der Nutzer einen bestimmten Platz ausgewählt hat
// zuletzt: Reihe derselben Übung aus dem letzten Training, falls es eine gibt
export function schlageVor(training, { gruppe, stelle, nummer, zuletzt = [] }) {
  const { methode } = training;
  const heute = reiheVon(training, gruppe, stelle).filter((platz) => !istLeer(platz));
  const eingetragen = heute.find((platz) => platz.nummer === nummer);
  if (eingetragen) return umgebung(eingetragen.wiederholungen);

  const zahlenVon = (reihe) => reihe.map(({ wiederholungen }) => wiederholungen);
  if (methode === 'stufenintervall') return schlageStufeVor(zahlenVon(heute));

  const platz = nummer ?? offenerPlatz(training, gruppe, stelle);
  if (platz === undefined) {
    const reihe = heute.length > 0 ? heute : zuletzt;
    if (reihe.length > 0) return umgebung(durchschnitt(zahlenVon(reihe)));
  } else {
    const bisher = (reihe) => reihe.findLast((eintrag) => eintrag.nummer <= platz) ?? reihe[0];
    const vergleich = bisher(zuletzt) ?? bisher(heute);
    if (vergleich) return umgebung(vergleich.wiederholungen);
  }
  const zahlen = methoden[methode].startwerte[stelle] ?? methoden[methode].startwerte.at(-1);
  return { zahlen, wahrscheinlich: zahlen[1] };
}

// Eintragen

// Ohne nummer landet die Zahl auf dem nächsten Platz, beim Hochintensitätssatz in allen Runden.
export function trageEin(training, { gruppe, stelle, nummer, wiederholungen }, jetzt) {
  const plaetze = nummer === undefined && fuelltAlle(training.methode)
    ? reiheVon(training, gruppe, stelle).map((platz) => platz.nummer)
    : [nummer ?? offenerPlatz(training, gruppe, stelle)];
  const istGemeint = (satz) => gehoertZu(gruppe, stelle)(satz) && plaetze.includes(satz.nummer);
  const vorhanden = new Set(training.saetze.filter(istGemeint).map((satz) => satz.nummer));
  return mitSchritt(training, {
    saetze: [
      ...training.saetze.map((satz) => (istGemeint(satz) ? { ...satz, wiederholungen } : satz)),
      ...plaetze.filter((platz) => !vorhanden.has(platz)).map((platz) =>
        ({ gruppe, stelle, nummer: platz, wiederholungen, zeit: jetzt })),
    ],
  });
}

// Im Zirkel gelten die Zahlen aus der Einheit.
export function trageRundeEin(training, gruppe, jetzt) {
  const nummer = offenerPlatz(training, gruppe, 0);
  return mitSchritt(training, {
    saetze: [
      ...training.saetze,
      ...training.gruppen[gruppe].uebungen.map(({ wiederholungen }, stelle) =>
        ({ gruppe, stelle, nummer, wiederholungen, zeit: jetzt })),
    ],
  });
}

export function loescheZahl(training, { gruppe, stelle, nummer }) {
  const istBetroffen = (satz) => satz.gruppe === gruppe && (training.methode === 'zirkel' || satz.stelle === stelle);
  const rueckt = (satz) => !hatFestePlaetze(training.methode) && istBetroffen(satz) && satz.nummer > nummer;
  return mitSchritt(training, {
    saetze: training.saetze
      .filter((satz) => !(istBetroffen(satz) && satz.nummer === nummer))
      .map((satz) => (rueckt(satz) ? { ...satz, nummer: satz.nummer - 1 } : satz)),
  });
}

// Nachbrenner während des Timers: Die zweite Übung bekommt ihre eigene Zahlenreihe.
export const baueNachbrennerEin = (training, gruppe, varianteId, dauerSekunden) => mitSchritt(training, {
  gruppen: training.gruppen.with(gruppe, {
    ...training.gruppen[gruppe], dauerSekunden, uebungen: [...training.gruppen[gruppe].uebungen, { varianteId }],
  }),
});

// Rückgängig

export const kannZurueck = ({ schritte }) => schritte.length > 0;

// Rückgängig gilt immer nur für die Übung, die gerade zu sehen ist.
export const vergissSchritte = (training) => ({ ...training, schritte: [] });

export const nimmZurueck = (training) =>
  ({ ...training, ...training.schritte.at(-1), schritte: training.schritte.slice(0, -1) });
