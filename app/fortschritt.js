// Fortschritt im Programm und persönlicher Plan (Konzept, Kapitel 3).
//
// Alles entsteht aus Buchplan, Abweichungen, Block-Entscheidungen und Trainings. Gespeichert wird der Fortschritt nie,
// deshalb stimmt er auch nach Korrekturen und nach einem Import.
//
// Ein Block besteht aus Plätzen. Jeder Platz ist eine Einheit in einer Runde: Runde 1 steht im Buch, ab Runde 2 sind es
// Zusatz-Einheiten aus einer Verlängerung. Ein Training ohne Runde gehört zu Runde 1.
// Gerechnet wird immer für einen Zyklus. Wie die Zyklen aufeinander folgen, steht in zyklus.js.
import { weichtAb } from './einheit.js';

const SUCHE_BIS = 200; // So weit wird nach erledigten Zusatz-Einheiten gesucht, das reicht für 40 Planwochen.

// Zyklus eines Trainings oder einer Block-Entscheidung. Im ersten Zyklus steht keine Nummer dabei.
export const zyklusVon = ({ zyklus = 1 }) => zyklus;

// Kennung eines Platzes, zum Beispiel „einheit-05“, „einheit-05/2“ oder ab dem zweiten Zyklus „zyklus-2/einheit-05“.
// Außerhalb des Programms: „frei“ oder „kurz“
export function schluesselVon({ art = 'programm', einheitId, runde = 1, zyklus = 1 }) {
  if (art !== 'programm') return art;
  return `${zyklus > 1 ? `zyklus-${zyklus}/` : ''}${einheitId}${runde > 1 ? `/${runde}` : ''}`;
}

// Persönlicher Plan

// Der Buchplan bleibt als buchGruppen erhalten.
// uebernimm(gruppen, abZyklus): setzt die Varianten ein, die seit diesem Zyklus erreicht wurden, siehe zyklus.js
// ausgangsGruppen: die Einheit ohne eigene Änderung, also das Buch mit den übernommenen Varianten
export function persoenlicherPlan(buchplan, abweichungen, { zyklus = 1, uebernimm = (gruppen) => gruppen } = {}) {
  const nachEinheit = new Map(abweichungen.map((abweichung) => [abweichung.einheitId, abweichung]));
  return buchplan.toSorted((a, b) => a.nummer - b.nummer).map((einheit) => {
    const eigene = nachEinheit.get(einheit.id);
    const ausgangsGruppen = uebernimm(einheit.gruppen, 1);
    return {
      ...einheit,
      zyklus,
      buchGruppen: einheit.gruppen,
      ausgangsGruppen,
      gruppen: eigene ? uebernimm(eigene.gruppen, zyklusVon(eigene)) : ausgangsGruppen,
      angepasst: Boolean(eigene),
    };
  });
}

// Was zu speichern ist, damit die Einheit ab jetzt so aussieht. Antwort: [[bereich, eintrag]], höchstens einer
// Ab dem zweiten Zyklus steht er dabei. Was davor erreicht wurde, hat der Nutzer beim Ändern schon gesehen.
export function planAenderung({ id, zyklus, ausgangsGruppen, angepasst }, gruppen) {
  const eintrag = { id: `abweichung-${id}`, einheitId: id, gruppen, ...(zyklus > 1 && { zyklus }) };
  if (weichtAb(ausgangsGruppen, gruppen)) return [['planabweichungen', eintrag]];
  return angepasst ? [['planabweichungen', { ...eintrag, geloescht: true }]] : [];
}

// Fortschritt

// Zusatz-Einheiten wiederholen die letzte Planwoche des Blocks, so oft wie nötig.
const zusatzPlatz = (woche, stelle) => ({
  einheit: woche[stelle % woche.length], runde: 2 + Math.floor(stelle / woche.length), stelle,
});

function baueBlock(nummer, einheiten, { zusatz = 0, abgeschlossen = false } = {}, zyklus, trainingVon) {
  const woche = einheiten.filter(({ planwoche }) => planwoche === einheiten.at(-1).planwoche);
  const fertig = ({ einheit, runde, ...mehr }) => {
    const schluessel = schluesselVon({ einheitId: einheit.id, runde, zyklus });
    return { schluessel, einheit, runde, ...mehr, training: trainingVon(schluessel) };
  };

  const plaetze = einheiten.map((einheit) => fertig({ einheit, runde: 1 }));
  // Erledigte Zusatz-Einheiten bleiben stehen, auch wenn die Verlängerung zurückgenommen ist.
  for (let stelle = 0; stelle < SUCHE_BIS; stelle += 1) {
    const platz = fertig(zusatzPlatz(woche, stelle));
    if (stelle < zusatz || platz.training) plaetze.push(platz);
  }
  return {
    zyklus, nummer, name: einheiten[0].blockName, zusatz, abgeschlossen, plaetze,
    wochenlaenge: woche.length,
    offen: plaetze.filter(({ training }) => !training),
  };
}

// lage: 'ohne-plan', 'laeuft', 'blockende' (alles erledigt, noch nicht entschieden) oder 'geschafft'
// aktuell: Block, in dem der Nutzer gerade ist. folgender: der Block danach
// naechster: Platz, den die App vorschlägt
// wiederholungen: Kennungen der Trainings, deren Platz schon durch ein früheres erledigt war
// Trainings und Entscheidungen aus anderen Zyklen zählen nicht mit.
export function berechneFortschritt(plan, entscheidungen, trainings, zyklus = 1) {
  const imZyklus = (eintrag) => zyklusVon(eintrag) === zyklus;
  const imProgramm = trainings.filter((training) => training.art === 'programm' && imZyklus(training))
    .toSorted((a, b) => (a.beginn < b.beginn ? -1 : 1));
  const nachPlatz = Map.groupBy(imProgramm, schluesselVon);
  const nachBlock = new Map(entscheidungen.filter(imZyklus).map((entscheidung) => [entscheidung.block, entscheidung]));

  const bloecke = [...Map.groupBy(plan, ({ block }) => block)].map(([nummer, einheiten]) =>
    baueBlock(nummer, einheiten, nachBlock.get(nummer), zyklus, (schluessel) => nachPlatz.get(schluessel)?.[0]));
  const aktuell = bloecke.find(({ abgeschlossen }) => !abgeschlossen);
  const folgender = bloecke[bloecke.indexOf(aktuell) + 1];
  const naechster = aktuell?.offen[0];

  let lage = 'geschafft';
  if (plan.length === 0) lage = 'ohne-plan';
  else if (naechster) lage = 'laeuft';
  else if (aktuell && folgender) lage = 'blockende';

  const ausDemBuch = bloecke.flatMap(({ plaetze }) => plaetze).filter(({ runde }) => runde === 1);
  return {
    zyklus, lage, bloecke, aktuell, naechster,
    folgender: aktuell && folgender,
    erledigt: ausDemBuch.filter(({ training }) => training).length,
    gesamt: plan.length,
    wiederholungen: new Set([...nachPlatz.values()].flatMap((gleiche) => gleiche.slice(1).map(({ id }) => id))),
  };
}

// Neuer Wert für „zusatz“, damit genau so viele offene Zusatz-Einheiten dazukommen, wie der Nutzer will.
export function neuerZusatz({ plaetze, zusatz }, zahl) {
  const erledigt = new Set(plaetze.filter(({ runde, training }) => runde > 1 && training).map(({ stelle }) => stelle));
  let neu = zusatz;
  for (let fehlen = zahl; fehlen > 0; neu += 1) {
    if (!erledigt.has(neu)) fehlen -= 1;
  }
  return neu;
}
