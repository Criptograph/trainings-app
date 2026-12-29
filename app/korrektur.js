// Gespeicherte Trainings ändern und fehlende nachtragen (Konzept, Kapitel 9.6).
//
// Zum Ändern bekommt ein Training dieselbe Form wie das laufende (siehe training.js). Deshalb arbeiten zahlen.js,
// eingabe.js und zusammenfassung.js damit genauso. Zusätzlich hat es:
// datum: gespeicherter Kalendertag, undefined, sobald sich der Beginn ändert
// pausen: Millisekunden zwischen Beginn und Ende, in denen kein Timer lief
// notiz, nachgetragen
//
// Alle Funktionen geben ein neues Training zurück. Geschrieben wird erst, was unterschiede() nennt.
import { angabenAus, FREIWILLIGE, zeitzoneVon } from './angaben.js';
import { trainierteSekunden } from './auswertung.js';
import {
  aendereVariante, aendereWiederholungen, entferneUebung, ergaenzeUebung, fuegeGruppeHinzu, tauscheUebung, verschiebeEintrag,
  verschiebeGruppe,
} from './einheit.js';
import { alsEintraege } from './training.js';
import { passeSatzAn } from './zahlen.js';

const alsMs = (zeit) => (zeit === undefined ? undefined : Date.parse(zeit));

// Öffnen und Speichern

export function oeffne({ eintrag, saetze }) {
  const { id, art, einheitId, runde, zyklus, methode, plan, datum, notiz = '', nachgetragen, tatsaechlich } = eintrag;
  const beginn = alsMs(eintrag.beginn);
  return {
    id, art, einheitId, runde, zyklus, methode, plan, beginn, datum, notiz, nachgetragen,
    pausen: alsMs(eintrag.ende) - beginn - trainierteSekunden(tatsaechlich) * 1000,
    gruppen: tatsaechlich.map(({ trainiertSekunden, ausgelassen, ...gruppe }) => gruppe),
    dauern: tatsaechlich.map(({ trainiertSekunden = 0, ausgelassen }) => (ausgelassen ? null : trainiertSekunden)),
    enden: [],
    saetze: saetze.map(({ gruppe, stelle, nummer, wiederholungen, sekunden, seiten, reserve, zeit }) => ({
      gruppe, stelle, nummer,
      ...(sekunden === undefined ? { wiederholungen } : { sekunden }),
      ...(seiten && { seiten }),
      ...(reserve !== undefined && { reserve }),
      zeit: alsMs(zeit),
    })),
    schritte: [],
    angaben: angabenAus(eintrag),
  };
}

export const beginneNachtrag = ({ art, einheitId, runde, zyklus, methode, gruppen, beginn }) => ({
  id: crypto.randomUUID(),
  art, einheitId, runde, zyklus, methode, plan: gruppen, beginn,
  datum: undefined, notiz: '', nachgetragen: true, pausen: 0,
  gruppen: structuredClone(gruppen),
  dauern: gruppen.map(({ dauerSekunden }) => dauerSekunden),
  enden: [], saetze: [], schritte: [],
  angaben: { zeitzone: zeitzoneVon(beginn) },
});

// Antwort: { eintrag, saetze }, wie sie gespeichert werden
export function baueEintraege(training) {
  const { art, beginn, datum, notiz, nachgetragen, pausen, gruppen } = training;
  // Ein freier Nachtrag hat keinen Plan. Es gilt, was der Nutzer eingetragen hat.
  const plan = nachgetragen && art !== 'programm' ? gruppen : training.plan;
  const { eintrag, saetze } = alsEintraege({ ...training, plan });
  const ende = beginn + pausen + trainierteSekunden(eintrag.tatsaechlich) * 1000;
  return {
    eintrag: {
      ...eintrag,
      datum: datum ?? eintrag.datum,
      ende: new Date(Math.max(beginn, ende)).toISOString(),
      ...(notiz.trim() && { notiz: notiz.trim() }),
      ...(nachgetragen && { nachgetragen }),
    },
    saetze,
  };
}

const VERWALTET = ['id', 'erstellt', 'geaendert', 'geloescht'];
const ohne = (eintrag, namen) => Object.fromEntries(Object.entries(eintrag).filter(([name]) => !namen.includes(name)));
const inhalt = (eintrag) => JSON.stringify(Object.entries(ohne(eintrag, VERWALTET)).toSorted(([a], [b]) => (a < b ? -1 : 1)));

// Was zu speichern ist: [[bereich, eintrag], …]. bisher: { eintrag, saetze } aus dem Speicher oder undefined
// Jede Änderung an den Sätzen schreibt auch das Training, damit der Import sie als eine Änderung zählt.
export function unterschiede(training, bisher) {
  const { eintrag, saetze } = baueEintraege(training);
  // Was die App nicht kennt, bleibt erhalten. Was wegfallen darf, kommt nur aus dem neuen Stand.
  const neuer = bisher ? { ...ohne(bisher.eintrag, ['einheitId', 'runde', 'zyklus', 'notiz', 'nachgetragen', ...FREIWILLIGE]), ...eintrag } : eintrag;

  const alte = new Map((bisher?.saetze ?? []).map((satz) => [satz.id, satz]));
  const neueIds = new Set(saetze.map(({ id }) => id));
  const geaenderte = [
    ...saetze.filter((satz) => !alte.has(satz.id) || inhalt(alte.get(satz.id)) !== inhalt(satz)),
    ...[...alte.values()].filter(({ id }) => !neueIds.has(id)).map((satz) => ({ ...satz, geloescht: true })),
  ];
  if (bisher && geaenderte.length === 0 && inhalt(bisher.eintrag) === inhalt(neuer)) return [];
  return [['trainings', neuer], ...geaenderte.map((satz) => ['saetze', satz])];
}

// Löschen heißt markieren. geloescht: false holt das Training mit allen Sätzen und Level-ups zurück.
export const markiereGeloescht = ({ eintrag, saetze, levelups = [] }, geloescht) =>
  [['trainings', eintrag], ...saetze.map((satz) => ['saetze', satz]), ...levelups.map((levelup) => ['levelups', levelup])].map(([bereich, einer]) =>
    [bereich, geloescht ? { ...einer, geloescht } : ohne(einer, ['geloescht'])]);

// Angaben

export function setzeBeginn(training, beginn) {
  const versatz = beginn - training.beginn;
  return {
    ...training,
    beginn,
    datum: undefined,
    // Alte Trainings ohne Zeitzone bekommen keine dazu.
    ...(training.angaben?.zeitzone && { angaben: { ...training.angaben, zeitzone: zeitzoneVon(beginn) } }),
    saetze: training.saetze.map((satz) => (satz.zeit === undefined ? satz : { ...satz, zeit: satz.zeit + versatz })),
  };
}

// gruppen: die Einheit, wie sie im Plan steht. Freie Einheiten behalten den Plan, nach dem trainiert wurde.
export const ordneZu = (training, { art, einheitId, runde, zyklus, gruppen }) =>
  ({ ...training, art, einheitId, runde, zyklus, plan: gruppen ?? training.plan });

// Übungen

// Die Zahlen folgen ihrer Übung. platzVon liefert den neuen Platz { gruppe, stelle } oder undefined, wenn sie wegfällt.
const mitSaetzen = (training, neu, platzVon) => ({
  ...training,
  ...neu,
  schritte: [],
  saetze: training.saetze.flatMap((satz) => {
    const platz = platzVon(satz);
    return platz ? [{ ...satz, ...platz }] : [];
  }),
});

const ohneSchritte = (training, gruppen) => ({ ...training, gruppen, schritte: [] });

// arten: { einseitig, halteuebung, reserve } der neuen Übung, siehe artenVon() in katalog.js
export const tausche = (training, gruppe, stelle, varianteId, arten = {}) => ({
  ...ohneSchritte(training, tauscheUebung(training.gruppen, gruppe, stelle, varianteId)),
  saetze: training.saetze.map((satz) => (satz.gruppe === gruppe && satz.stelle === stelle ? passeSatzAn(satz, arten) : satz)),
});

// Dieselbe Übung mit anderen Bausteinen
export const setzeVariante = (training, gruppe, stelle, varianteId) =>
  ohneSchritte(training, aendereVariante(training.gruppen, gruppe, stelle, varianteId));

export const ergaenzeIn = (training, gruppe, varianteId) =>
  ohneSchritte(training, ergaenzeUebung(training.gruppen, gruppe, varianteId));

const rueckeNach = (platz, weg) => (platz > weg ? platz - 1 : platz);

export function entferneAus(training, gruppe, stelle) {
  const gruppen = entferneUebung(training.gruppen, gruppe, stelle);
  if (gruppen.length < training.gruppen.length) {
    return mitSaetzen(training, { gruppen, dauern: training.dauern.toSpliced(gruppe, 1) }, (satz) =>
      (satz.gruppe === gruppe ? undefined : { gruppe: rueckeNach(satz.gruppe, gruppe) }));
  }
  return mitSaetzen(training, { gruppen }, (satz) => {
    if (satz.gruppe !== gruppe) return {};
    return satz.stelle === stelle ? undefined : { stelle: rueckeNach(satz.stelle, stelle) };
  });
}

// arten: wie bei tausche()
export function fuegeEin(training, varianteId, arten = {}) {
  const { methode, dauern, saetze } = training;
  const gruppen = fuegeGruppeHinzu(training.gruppen, methode, varianteId, training.art === 'kurz');
  if (gruppen.length > training.gruppen.length) {
    return { ...ohneSchritte(training, gruppen), dauern: [...dauern, gruppen.at(-1).dauerSekunden] };
  }
  // Im Zirkel gehört die neue Übung zu jeder Runde, die schon eingetragen ist.
  const stelle = gruppen[0].uebungen.length - 1;
  const { wiederholungen } = gruppen[0].uebungen[stelle];
  const runden = saetze.filter((satz) => satz.stelle === 0).map(({ gruppe, nummer, zeit }) =>
    ({ gruppe, stelle, nummer, ...(arten.halteuebung ? { sekunden: wiederholungen } : { wiederholungen }), zeit }));
  return { ...ohneSchritte(training, gruppen), saetze: [...saetze, ...runden] };
}

// Nur im Zirkel: Die Zahl gilt für alle Runden. schritt: siehe schrittVon() in katalog.js
export function stelleWiederholungen(training, gruppe, stelle, richtung, schritt) {
  const gruppen = aendereWiederholungen(training.gruppen, gruppe, stelle, richtung, schritt);
  const { wiederholungen } = gruppen[gruppe].uebungen[stelle];
  return mitSaetzen(training, { gruppen }, (satz) =>
    (satz.gruppe !== gruppe || satz.stelle !== stelle ? {} : satz.sekunden === undefined ? { wiederholungen } : { sekunden: wiederholungen }));
}

export function verschiebe(training, von, nach) {
  const reihenfolge = verschiebeEintrag([...training.gruppen.keys()], von, nach);
  return mitSaetzen(training, {
    gruppen: verschiebeGruppe(training.gruppen, von, nach),
    dauern: verschiebeEintrag(training.dauern, von, nach),
  }, ({ gruppe }) => ({ gruppe: reihenfolge.indexOf(gruppe) }));
}

export const lassAus = (training, gruppe) => ({ ...training, dauern: training.dauern.with(gruppe, null), schritte: [] });
export const holeZurueck = (training, gruppe) =>
  ({ ...training, dauern: training.dauern.with(gruppe, training.gruppen[gruppe].dauerSekunden), schritte: [] });
