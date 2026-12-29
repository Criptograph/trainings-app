// Zahlen eintragen, ändern und zurücknehmen (Konzept, Kapitel 4.3 und 4.4, Seiten, Sekunden und Reserve aus dem Auftrag).
//
// Jede Zahl gehört zu einer Gruppe, einer Übung darin (stelle) und einem Platz (nummer): Stufe, Satz oder Runde.
// Ein Eintrag hat wiederholungen oder, bei Halteübungen, sekunden. Dazu kommen freiwillig:
// seiten: { links, rechts } bei einseitigen Übungen. wiederholungen oder sekunden ist dann die kleinere Zahl.
//   Ohne seiten hat der Nutzer nur eine Zahl eingetragen. Sie gilt für beide Seiten, aber nicht als gemessen gleich.
// wartet: true, solange nach links noch die Zahl für rechts kommt. Das steht nur im laufenden Training.
// reserve: Wiederholungen, die nach Satz 3 im Intervallsatz noch gegangen wären
// Sätze und Runden haben feste Plätze, die leer bleiben dürfen. Stufen und Zirkelrunden reihen sich lückenlos aneinander.
// Alle Funktionen geben ein neues Training zurück. schritte merkt sich den Stand vor jedem Tipp für „Rückgängig“.
import { methoden, START_SEKUNDEN } from './methoden.js';

export const RESERVE_SATZ = 3;
export const HALTE_SCHRITT = 5; // Halteübungen gehen in Schritten von 5 Sekunden.

// Wiederholungen oder Sekunden, undefined ohne Eintrag
export const wertVon = ({ wiederholungen, sekunden }) => wiederholungen ?? sekunden;

const hatFestePlaetze = (methode) => Boolean(methoden[methode].umfang);
const fuelltAlle = (methode) => methode === 'hochintensitaet';

const mitSchritt = (training, neu) =>
  ({ ...training, ...neu, schritte: [...training.schritte, { saetze: training.saetze, gruppen: training.gruppen }] });

const gehoertZu = (gruppe, stelle) => (satz) => satz.gruppe === gruppe && satz.stelle === stelle;

// Alle Plätze einer Übung: [{ nummer, wiederholungen, … }]. Leere Plätze haben keinen Wert, siehe wertVon().
export function reiheVon({ methode, gruppen, saetze }, gruppe, stelle) {
  const werte = new Map(saetze.filter(gehoertZu(gruppe, stelle)).map(({ gruppe: _, stelle: __, zeit, ...satz }) => [satz.nummer, satz]));
  const feste = hatFestePlaetze(methode) ? Math.floor(gruppen[gruppe].dauerSekunden / methoden[methode].takt) : 0;
  const anzahl = Math.max(feste, ...werte.keys());
  return Array.from({ length: anzahl }, (_, platz) => ({ nummer: platz + 1, wiederholungen: undefined, ...werte.get(platz + 1) }));
}

export const istLeer = (platz) => wertVon(platz) === undefined;

// Platz für die nächste Zahl. Beim Hochintensitätssatz undefined, weil eine Zahl alle Runden füllt.
export function offenerPlatz(training, gruppe, stelle) {
  if (fuelltAlle(training.methode)) return undefined;
  const reihe = reiheVon(training, gruppe, stelle);
  const letzte = reihe.findLastIndex((platz) => !istLeer(platz));
  // Was der Nutzer übersprungen hat, kommt erst wieder dran, wenn dahinter alles voll ist.
  return (reihe[letzte + 1] ?? reihe.find(istLeer))?.nummer ?? reihe.length + 1;
}

const hatZweiZahlen = ({ seiten }) => Boolean(seiten) && seiten.links !== seiten.rechts;

// „10“, bei verschiedenen Seiten „10/8“ (links/rechts), „10/–“, solange rechts noch fehlt, bei Halteübungen „30 s“
export function nenneWert(platz) {
  const { seiten, wartet, sekunden } = platz;
  const zahl = hatZweiZahlen(platz) ? `${seiten.links}/${seiten.rechts}` : `${wertVon(platz)}${wartet && !seiten ? '/–' : ''}`;
  return `${zahl}${sekunden === undefined ? '' : '\u00a0s'}`;
}

// „10 · – · 8 pro Seite“, „10/8 · 9 links/rechts“ oder im Zirkel „7 Runden“. Leer, wenn nichts eingetragen ist.
export function beschreibeReihe(methode, reihe, proSeite) {
  const werte = new Map(reihe.filter((platz) => !istLeer(platz)).map((platz) => [platz.nummer, nenneWert(platz)]));
  if (werte.size === 0) return '';
  if (methode === 'zirkel') return `${werte.size} ${werte.size === 1 ? 'Runde' : 'Runden'}`;
  const anzahl = Math.max(...reihe.map(({ nummer }) => nummer));
  const folge = Array.from({ length: anzahl }, (_, platz) => werte.get(platz + 1) ?? '–').join(' · ');
  if (!proSeite) return folge;
  return `${folge} ${reihe.some(hatZweiZahlen) ? 'links/rechts' : 'pro Seite'}`;
}

// Seiten

const wartende = ({ saetze }, gruppe, stelle) => saetze.filter((satz) => gehoertZu(gruppe, stelle)(satz) && satz.wartet);

// Platz, dessen Zahl für rechts noch fehlt, oder undefined
export const wartenderPlatz = (training, gruppe, stelle) => wartende(training, gruppe, stelle)[0]?.nummer;

// Für welche Seite die nächste Zahl gilt: 'links', 'rechts' oder undefined, wenn es keine Seiten gibt.
// Im Zirkel gelten die Zahlen aus der Einheit. Wählt der Nutzer einen Platz aus, fängt er wieder links an.
export function seiteVon(training, { gruppe, stelle, nummer, einseitig }) {
  if (!einseitig || training.methode === 'zirkel') return undefined;
  return nummer === undefined && wartende(training, gruppe, stelle).length > 0 ? 'rechts' : 'links';
}

// Die Zahl für links bleibt stehen, so wie früher eine Zahl für beide Seiten.
export const ueberspringeRechts = (training, { gruppe, stelle }) => mitSchritt(training, {
  saetze: training.saetze.map((satz) => (gehoertZu(gruppe, stelle)(satz) ? ohneWarten(satz) : satz)),
});

const ohneWarten = ({ wartet, ...satz }) => satz;

// Vorschläge

const umgebung = (zahl, schritt = 1, mindestens = 1) => {
  const mitte = Math.max(mindestens, zahl);
  const erste = mitte - schritt < mindestens ? mitte : mitte - schritt;
  return { zahlen: [erste, erste + schritt, erste + 2 * schritt], wahrscheinlich: mitte };
};

function schlageStufeVor(stufen, schritt) {
  if (stufen.length === 0) return { zahlen: [schritt, 2 * schritt, 3 * schritt], wahrscheinlich: schritt };
  const letzte = stufen.at(-1);
  const davor = stufen.findLast((stufe) => stufe !== letzte);
  // Unten angekommen beginnt die nächste Leiter.
  const abwaerts = davor > letzte && letzte > schritt;
  return { zahlen: umgebung(letzte, schritt).zahlen, wahrscheinlich: abwaerts ? letzte - schritt : letzte + schritt };
}

const durchschnitt = (zahlen) => Math.round(zahlen.reduce((summe, zahl) => summe + zahl, 0) / zahlen.length);

// Drei Zahlen, die wahrscheinlichste ist hervorgehoben.
// nummer: nur, wenn der Nutzer einen bestimmten Platz ausgewählt hat
// zuletzt: Reihe derselben Übung aus dem letzten Training, falls es eine gibt
// einseitig, halteuebung: Was für eine Übung ist es? Verglichen wird nur mit Zahlen derselben Zählart, bei Seiten mit links.
export function schlageVor(training, { gruppe, stelle, nummer, zuletzt: davor = [], einseitig, halteuebung = false }) {
  const { methode } = training;
  const schritt = halteuebung ? HALTE_SCHRITT : 1;
  const zahlVon = (platz) => platz.seiten?.links ?? wertVon(platz);
  const passende = (reihe) => reihe.filter((platz) => !istLeer(platz) && (platz.sekunden !== undefined) === halteuebung);
  if (seiteVon(training, { gruppe, stelle, nummer, einseitig }) === 'rechts') {
    const [satz] = wartende(training, gruppe, stelle);
    return umgebung(satz.seiten?.rechts ?? wertVon(satz), schritt, 0);
  }

  const heute = passende(reiheVon(training, gruppe, stelle));
  const zuletzt = passende(davor);
  const eingetragen = heute.find((platz) => platz.nummer === nummer);
  if (eingetragen) return umgebung(zahlVon(eingetragen), schritt);

  const zahlenVon = (reihe) => reihe.map(zahlVon);
  if (methode === 'stufenintervall') return schlageStufeVor(zahlenVon(heute), schritt);

  const platz = nummer ?? offenerPlatz(training, gruppe, stelle);
  if (platz === undefined) {
    const reihe = heute.length > 0 ? heute : zuletzt;
    if (reihe.length > 0) return umgebung(durchschnitt(zahlenVon(reihe)), schritt);
  } else {
    const bisher = (reihe) => reihe.findLast((eintrag) => eintrag.nummer <= platz) ?? reihe[0];
    const vergleich = bisher(zuletzt) ?? bisher(heute);
    if (vergleich) return umgebung(zahlVon(vergleich), schritt);
  }
  const { startwerte, startSekunden = START_SEKUNDEN } = methoden[methode];
  const zahlen = halteuebung ? startSekunden : startwerte[stelle] ?? startwerte.at(-1);
  return { zahlen, wahrscheinlich: zahlen[1] };
}

// Eintragen

const kleinere = ({ links, rechts }) => Math.min(links, rechts);

// Ohne nummer landet die Zahl auf dem nächsten Platz, beim Hochintensitätssatz in allen Runden.
// Die Zahl kommt als wiederholungen oder als sekunden. einseitig: Erst links, dann rechts, siehe seiteVon()
export function trageEin(training, { gruppe, stelle, nummer, wiederholungen, sekunden, einseitig }, jetzt) {
  const alsWert = (zahl) => (sekunden === undefined ? { wiederholungen: zahl } : { sekunden: zahl });
  const wert = wiederholungen ?? sekunden;
  const seite = seiteVon(training, { gruppe, stelle, nummer, einseitig });
  const ergaenzeRechts = ({ wartet, wiederholungen: anzahl, sekunden: dauer, ...satz }) => {
    const seiten = { links: satz.seiten?.links ?? anzahl ?? dauer, rechts: wert };
    return { ...satz, ...alsWert(kleinere(seiten)), seiten };
  };
  if (seite === 'rechts') {
    return mitSchritt(training, {
      saetze: training.saetze.map((satz) => (gehoertZu(gruppe, stelle)(satz) && satz.wartet ? ergaenzeRechts(satz) : satz)),
    });
  }

  // Bis die neue Zahl für rechts kommt, gilt die bisherige weiter.
  const ersetze = ({ wartet, wiederholungen: anzahl, sekunden: dauer, seiten: bisher, ...satz }) => {
    const seiten = seite && bisher && { links: wert, rechts: bisher.rechts };
    return { ...satz, ...alsWert(seiten ? kleinere(seiten) : wert), ...(seiten && { seiten }), ...(seite && { wartet: true }) };
  };
  const plaetze = nummer === undefined && fuelltAlle(training.methode)
    ? reiheVon(training, gruppe, stelle).map((platz) => platz.nummer)
    : [nummer ?? offenerPlatz(training, gruppe, stelle)];
  const istGemeint = (satz) => gehoertZu(gruppe, stelle)(satz) && plaetze.includes(satz.nummer);
  const vorhanden = new Set(training.saetze.filter(istGemeint).map((satz) => satz.nummer));
  return mitSchritt(training, {
    saetze: [
      // Auf rechts wartet in jeder Reihe höchstens der Platz, der zuletzt dran war.
      ...training.saetze.map((satz) => {
        if (istGemeint(satz)) return ersetze(satz);
        return gehoertZu(gruppe, stelle)(satz) && satz.wartet ? ohneWarten(satz) : satz;
      }),
      ...plaetze.filter((platz) => !vorhanden.has(platz)).map((platz) =>
        ({ gruppe, stelle, nummer: platz, ...alsWert(wert), ...(seite && { wartet: true }), zeit: jetzt })),
    ],
  });
}

// Im Zirkel gelten die Zahlen aus der Einheit, bei Halteübungen als Sekunden.
export function trageRundeEin(training, gruppe, jetzt, istHalteuebung = () => false) {
  const nummer = offenerPlatz(training, gruppe, 0);
  return mitSchritt(training, {
    saetze: [
      ...training.saetze,
      ...training.gruppen[gruppe].uebungen.map(({ varianteId, wiederholungen: zahl }, stelle) =>
        ({ gruppe, stelle, nummer, ...(istHalteuebung(varianteId) ? { sekunden: zahl } : { wiederholungen: zahl }), zeit: jetzt })),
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

// Reserve

const istReserveSatz = (gruppe, stelle) => (satz) => gehoertZu(gruppe, stelle)(satz) && satz.nummer === RESERVE_SATZ;

// reserve: Gehört die Übung zu denen, bei denen gefragt wird? Das steht an der Übung in der Plan-Datei.
export const fragtNachReserve = (training, { gruppe, stelle, reserve }) => Boolean(reserve) && training.methode === 'intervallsatz'
  && training.saetze.some((satz) => istReserveSatz(gruppe, stelle)(satz) && satz.wiederholungen !== undefined && !satz.wartet);

export const reserveVon = ({ saetze }, gruppe, stelle) => saetze.find(istReserveSatz(gruppe, stelle))?.reserve;

// wert: 0 bis 5 oder undefined, um die Angabe wieder zu entfernen
export const trageReserveEin = (training, { gruppe, stelle, wert }) => mitSchritt(training, {
  saetze: training.saetze.map((satz) => {
    if (!istReserveSatz(gruppe, stelle)(satz)) return satz;
    const { reserve, ...uebrige } = satz;
    return wert === undefined ? uebrige : { ...uebrige, reserve: wert };
  }),
});

// Nach einem Tausch gilt die Zahl weiter, aber in der Zählart der neuen Übung. arten: { einseitig, halteuebung, reserve }
export function passeSatzAn({ wartet, wiederholungen, sekunden, seiten, reserve, ...satz }, arten) {
  const zahl = wiederholungen ?? sekunden;
  return {
    ...satz,
    ...(arten.halteuebung ? { sekunden: zahl } : { wiederholungen: zahl }),
    ...(arten.einseitig && seiten && { seiten }),
    ...(arten.reserve && reserve !== undefined && { reserve }),
  };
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
