// Ablauf eines Trainings: eine Gruppe nach der anderen, jede mit eigenem Timer (Konzept, Kapitel 9.4).
//
// Alle Funktionen geben ein neues Training zurück. Gespeichert wird es in laufend.js.
// id: Kennung, unter der das Training später gespeichert wird. Sie steht von Anfang an fest, damit es nie doppelt entsteht.
// art: 'programm', 'frei' oder 'kurz'. einheitId, runde (ab 2 für Zusatz-Einheiten) und zyklus gibt es nur im Programm.
// plan: die Gruppen, wie sie im Plan stehen. Bei freien Einheiten und Kurztrainings: wie der Nutzer sie zusammengestellt hat.
// gruppen: was der Nutzer daraus gemacht hat.
// dauern: tatsächliche Sekunden je Gruppe, null für ausgelassen, undefined für „kommt noch“
// enden: Uhrzeit, zu der die Gruppe fertig war
// zuletzt: Gruppe, die zuletzt fertig war oder ausgelassen wurde
// timer: nur vorhanden, solange eine Übung läuft oder angehalten ist
// teiler: nur im Schnelltest, verkürzt alle Zeiten. Er wird nie gespeichert.
// saetze und schritte: siehe zahlen.js
// angaben: was der Nutzer freiwillig erfasst, siehe angaben.js
import { angabenAus, zeitzoneVon } from './angaben.js';
import { alsTag } from './format.js';
import { halteAn, neuerTimer, setzeFort, vergangen, zeitplan } from './timer.js';

export function neuesTraining({ id, art = 'programm', runde, zyklus, methode, gruppen: plan }, gruppen, { jetzt, teiler, angaben }) {
  return {
    id: crypto.randomUUID(),
    art,
    einheitId: id,
    runde,
    zyklus,
    methode,
    plan: structuredClone(plan),
    gruppen: structuredClone(gruppen),
    beginn: jetzt,
    teiler,
    dauern: [],
    enden: [],
    zuletzt: undefined,
    timer: undefined,
    saetze: [],
    schritte: [],
    angaben: { ...angaben, zeitzone: zeitzoneVon(jetzt) },
  };
}

// Trainings aus der App-Version ohne Zahlen kennen die neuen Angaben noch nicht.
export const ergaenzeAltes = (training) =>
  ({ id: crypto.randomUUID(), art: 'programm', plan: training.gruppen, enden: [], saetze: [], schritte: [], angaben: {}, ...training });

const setze = (liste, stelle, wert) => {
  const neu = [...liste];
  neu[stelle] = wert;
  return neu;
};

// -1, wenn alle Übungen fertig oder ausgelassen sind
export const aktuelleNummer = ({ gruppen, dauern }) => gruppen.findIndex((_, nummer) => dauern[nummer] === undefined);
export const aktuelleGruppe = (training) => training.gruppen[aktuelleNummer(training)];
export const istFertig = (training) => aktuelleNummer(training) === -1;
export const istAusgelassen = ({ dauern }, gruppe) => dauern[gruppe] === null;
export const hatTrainiert = ({ dauern }) => dauern.some((dauer) => typeof dauer === 'number');

// Ohne Angabe für die Gruppe, die gerade an der Reihe ist
export const zeitplanVon = (training, gruppe = aktuelleNummer(training)) =>
  zeitplan(training.methode, training.gruppen[gruppe].dauerSekunden, training.teiler);

export const starteUebung = (training, jetzt) => ({ ...training, timer: neuerTimer(jetzt), schritte: [] });
export const brichVorlaufAb = (training) => ({ ...training, timer: undefined });
export const halteUebungAn = (training, jetzt) => ({ ...training, timer: halteAn(training.timer, jetzt) });
export const setzeUebungFort = (training, jetzt) => ({ ...training, timer: setzeFort(training.timer, jetzt) });

const schliesseGruppe = (training, dauer) => {
  const gruppe = aktuelleNummer(training);
  return { ...training, timer: undefined, dauern: setze(training.dauern, gruppe, dauer), zuletzt: gruppe, schritte: [] };
};

export function beendeUebung(training, jetzt) {
  const sekunden = Math.max(0, Math.floor(vergangen(training.timer, jetzt) / 1000));
  const enden = setze(training.enden, aktuelleNummer(training), training.timer.angehalten ?? jetzt);
  return { ...schliesseGruppe(training, sekunden), enden };
}

export const lassUebungAus = (training) => schliesseGruppe(training, null);

// Eine ausgelassene Übung kommt doch noch dran.
export const holeUebungZurueck = (training, gruppe) =>
  ({ ...training, dauern: setze(training.dauern, gruppe, undefined), zuletzt: undefined, schritte: [] });

// Mittendrin aufhören: Was läuft, zählt bis hier. Der Rest gilt als ausgelassen.
export function beendeVorzeitig(training, jetzt) {
  const laeuft = training.timer && vergangen(training.timer, jetzt) >= 0;
  let neu = laeuft ? beendeUebung(training, jetzt) : brichVorlaufAb(training);
  while (!istFertig(neu)) neu = lassUebungAus(neu);
  return neu;
}

// Hat der Nutzer das Beenden vergessen, rückt mit der Dauer auch das Ende.
export const korrigiereDauer = (training, gruppe, sekunden) => ({
  ...training,
  dauern: training.dauern.with(gruppe, sekunden),
  enden: training.enden[gruppe] === undefined
    ? training.enden
    : setze(training.enden, gruppe, training.enden[gruppe] - (training.dauern[gruppe] - sekunden) * 1000),
});

// Das Training in der Form, in der es gespeichert wird (Konzept, Kapitel 10.1 und 10.2).
// Summen und Vergleiche stehen nicht darin, sie werden immer neu berechnet.
export function alsEintraege({ id, art, einheitId, runde = 1, zyklus = 1, methode, beginn, plan, gruppen, dauern, enden, saetze, angaben }) {
  const alsZeit = (ms) => new Date(ms).toISOString();
  return {
    eintrag: {
      id,
      art,
      ...(einheitId !== undefined && { einheitId }),
      ...(runde > 1 && { runde }),
      ...(zyklus > 1 && { zyklus }), // Trainings ohne Angabe gehören zum ersten Zyklus.
      methode,
      datum: alsTag(beginn),
      beginn: alsZeit(beginn),
      ende: alsZeit(Math.max(beginn, ...enden.filter((ende, gruppe) => ende && dauern[gruppe] !== null))),
      plan,
      tatsaechlich: gruppen.map((gruppe, nummer) => (dauern[nummer] === null
        ? { ...gruppe, ausgelassen: true }
        : { ...gruppe, trainiertSekunden: dauern[nummer] })),
      ...angabenAus(angaben),
    },
    saetze: saetze.filter(({ gruppe }) => dauern[gruppe] !== null).map(({ gruppe, stelle, nummer, wiederholungen, sekunden, seiten, reserve, zeit }) => ({
      id: `${id}-${gruppe}-${stelle}-${nummer}`,
      trainingId: id,
      varianteId: gruppen[gruppe].uebungen[stelle].varianteId,
      gruppe,
      stelle,
      nummer,
      ...(sekunden === undefined ? { wiederholungen } : { sekunden }),
      ...(seiten && { seiten }),
      ...(reserve !== undefined && { reserve }),
      ...(zeit !== undefined && { zeit: alsZeit(zeit) }), // Nachgetragene Zahlen haben keine Uhrzeit.
    })),
  };
}
